const FarmZone = require('../../models/FarmZone');
const Crop = require('../../models/Crop');
const CropVariety = require('../../models/CropVariety');
const SoilReading = require('../../models/SoilReading');
const WeatherRecord = require('../../models/WeatherRecord');
const IrrigationRecord = require('../../models/IrrigationRecord');
const Prediction = require('../../models/Prediction');
const { predictYieldMultiplierTF, predictMoisture24hTF } = require('../ai/tfModelsService');

async function gatherZoneContext(zoneId) {
  const zone = await FarmZone.findById(zoneId).populate('farm');
  if (!zone) throw new Error('Farm zone not found');

  const [crop, variety, recentSoil, recentWeather, recentIrrigations] = await Promise.all([
    Crop.findOne({ zone: zone._id, isDeleted: false }).sort({ createdAt: -1 }),
    CropVariety.findOne({ name: new RegExp(zone.cropType.split(' ')[0], 'i') }),
    SoilReading.find({ zone: zone._id }).sort({ recordedAt: -1 }).limit(10),
    WeatherRecord.find({ farm: zone.farm._id }).sort({ recordedAt: -1 }).limit(5),
    IrrigationRecord.find({ zone: zone._id }).sort({ executedAt: -1 }).limit(5),
  ]);

  const latestWeather = recentWeather[0] || {
    temperature: zone.twinState.airTemperature,
    humidity: zone.twinState.humidity,
    rainfallMm: 0,
  };

  return { zone, crop, variety, recentSoil, latestWeather, recentIrrigations };
}

async function runPrediction({ zoneId, ownerId, predictionType }) {
  const { zone, crop, variety, recentSoil, latestWeather, recentIrrigations } = await gatherZoneContext(zoneId);
  const t = zone.twinState;
  const baselineYieldPerAcre = variety?.baselineYieldTonsPerAcre || 2.2;
  const optMinM = variety?.optimalMoistureMin || 42;
  const optMaxM = variety?.optimalMoistureMax || 68;

  let predictedResult = {};
  let confidenceOrRange = '';
  let algorithmUsed = '';
  let modelType = 'Rule-Based Agronomic';
  let importantFactors = [];

  const inputData = {
    zoneName: zone.name,
    areaAcres: zone.area,
    cropType: zone.cropType,
    growthStage: zone.growthStage,
    soilMoisture: t.soilMoisture,
    soilTemperature: t.soilTemperature,
    airTemperature: latestWeather.temperature || t.airTemperature,
    humidity: latestWeather.humidity || t.humidity,
    rainfallMm: latestWeather.rainfallMm || 0,
    soilPH: t.soilPH,
    npk: { n: t.nitrogen, p: t.phosphorus, k: t.potassium },
    cropHealthScore: t.cropHealthScore,
  };

  if (predictionType === 'crop_yield') {
    const npkAvg = (t.nitrogen + t.phosphorus + t.potassium) / 3;
    const tfOut = await predictYieldMultiplierTF({
      moisturePct: t.soilMoisture,
      healthScore: t.cropHealthScore,
      npkAvg,
      airTemp: inputData.airTemperature,
    });
    const yieldPerAcre = Number((baselineYieldPerAcre * tfOut.multiplier).toFixed(2));
    const totalYield = Number((yieldPerAcre * zone.area).toFixed(2));
    const low = Number((totalYield * 0.9).toFixed(2));
    const high = Number((totalYield * 1.1).toFixed(2));

    predictedResult = {
      estimatedYieldTons: totalYield,
      yieldPerAcreTons: yieldPerAcre,
      baselinePotentialTons: Number((baselineYieldPerAcre * zone.area).toFixed(2)),
      unit: 'tons',
    };
    confidenceOrRange = `${low} – ${high} tons (±10% environmental variance)`;
    algorithmUsed = tfOut.algorithmUsed;
    modelType = tfOut.modelType;
    importantFactors = [
      {
        factor: 'Soil Moisture Alignment',
        impact: t.soilMoisture >= optMinM && t.soilMoisture <= optMaxM ? 'Positive' : 'Negative',
        detail: `${t.soilMoisture}% vs optimal ${optMinM}–${optMaxM}% for ${zone.cropType}`,
      },
      {
        factor: 'Canopy Health Score',
        impact: t.cropHealthScore >= 75 ? 'Positive' : 'Moderate/Negative',
        detail: `Current health index ${t.cropHealthScore}/100`,
      },
      {
        factor: 'NPK Nutrient Balance',
        impact: npkAvg >= 55 ? 'Positive' : 'Deficit',
        detail: `N:${t.nitrogen} P:${t.phosphorus} K:${t.potassium} ppm`,
      },
    ];
  } else if (predictionType === 'soil_moisture') {
    const avgDailyIrrigationMm =
      recentIrrigations.length > 0
        ? (recentIrrigations[0].waterVolumeLiters / (zone.area * 4046.86)) * 1000
        : 0;
    const m24 = await predictMoisture24hTF({
      moisturePct: t.soilMoisture,
      airTemp: inputData.airTemperature,
      humidity: inputData.humidity,
      rainfallMm: inputData.rainfallMm,
      irrigationMm: avgDailyIrrigationMm * 0.4,
    });
    const m48 = await predictMoisture24hTF({
      moisturePct: m24.nextMoisturePct,
      airTemp: inputData.airTemperature,
      humidity: inputData.humidity,
      rainfallMm: 0,
      irrigationMm: 0,
    });
    const m72 = await predictMoisture24hTF({
      moisturePct: m48.nextMoisturePct,
      airTemp: inputData.airTemperature,
      humidity: inputData.humidity,
      rainfallMm: 0,
      irrigationMm: 0,
    });

    // Historical trend slope if >=3 soil readings
    let trendSlope = 0;
    if (recentSoil.length >= 3) {
      trendSlope = Number(((recentSoil[0].moisture - recentSoil[recentSoil.length - 1].moisture) / recentSoil.length).toFixed(2));
    }

    predictedResult = {
      currentMoisture: t.soilMoisture,
      moisture24h: m24.nextMoisturePct,
      moisture48h: m48.nextMoisturePct,
      moisture72h: m72.nextMoisturePct,
      historicalTrendPerReading: trendSlope,
      unit: '%',
    };
    confidenceOrRange = '±4.2% volumetric moisture uncertainty';
    algorithmUsed = m24.algorithmUsed;
    modelType = m24.modelType;
    importantFactors = [
      { factor: 'Air Temperature', impact: inputData.airTemperature > 32 ? 'High ET Loss' : 'Moderate', detail: `${inputData.airTemperature}°C` },
      { factor: 'Relative Humidity', impact: inputData.humidity < 50 ? 'Increases Drying' : 'Buffers Drying', detail: `${inputData.humidity}%` },
      { factor: 'Recent Rainfall', impact: inputData.rainfallMm > 0 ? 'Moisture Gain' : 'None', detail: `${inputData.rainfallMm} mm` },
    ];
  } else if (predictionType === 'crop_health') {
    const moistureStress = t.soilMoisture < optMinM ? (optMinM - t.soilMoisture) * 1.15 : t.soilMoisture > optMaxM + 10 ? 12 : 0;
    const tempStress = inputData.airTemperature > 35 ? (inputData.airTemperature - 35) * 3.5 : 0;
    const phStress = Math.abs(t.soilPH - 6.7) > 1.0 ? 8 : 0;
    const projectedScore = Math.max(20, Math.min(98, Math.round(t.cropHealthScore - moistureStress * 0.35 - tempStress * 0.4 - phStress * 0.3 + 2)));
    const stressProbability = Math.max(5, Math.min(95, Math.round(100 - projectedScore + moistureStress * 0.4)));

    predictedResult = {
      currentHealthScore: t.cropHealthScore,
      projected7DayHealthScore: projectedScore,
      cropStressRiskPct: stressProbability,
      stressCategory: stressProbability > 55 ? 'High Stress Risk' : stressProbability > 30 ? 'Moderate Stress Risk' : 'Low Stress Risk',
    };
    confidenceOrRange = `±6 health index points`;
    algorithmUsed = 'Multi-Stress Agronomic Index + Linear Trend Model';
    modelType = 'Statistical Regression';
    importantFactors = [
      { factor: 'Moisture Deficit Penalty', impact: moistureStress > 0 ? 'Negative' : 'None', detail: `${moistureStress.toFixed(1)} penalty points` },
      { factor: 'Thermal Stress', impact: tempStress > 0 ? 'Negative' : 'Optimal', detail: `${inputData.airTemperature}°C ambient` },
    ];
  } else if (predictionType === 'irrigation_demand') {
    const deficitPct = Math.max(0, zone.irrigationConfig.targetMoisturePct - t.soilMoisture);
    const cropMmPerDay = variety?.waterRequirementMmPerDay || 5.2;
    const effectiveRainMm = inputData.rainfallMm * 0.7;
    const dailyNetMm = Math.max(1.2, cropMmPerDay * (1 + (inputData.airTemperature - 26) * 0.025) - effectiveRainMm);
    const litersPerDay = Math.round(dailyNetMm * zone.area * 4046.86 * 0.001);
    const immediateRecoveryLiters = Math.round(deficitPct * 95 * zone.area);

    predictedResult = {
      next24hDemandLiters: litersPerDay + (deficitPct > 8 ? immediateRecoveryLiters : 0),
      next7DaysDemandLiters: Math.round(litersPerDay * 7 + immediateRecoveryLiters),
      dailyEtMm: Number(dailyNetMm.toFixed(2)),
      moistureDeficitPct: Number(deficitPct.toFixed(1)),
    };
    confidenceOrRange = '±12% based on soil percolation & ET variability';
    algorithmUsed = 'FAO-56 Crop Coefficient Water Balance Calculator';
    modelType = 'Rule-Based Agronomic';
    importantFactors = [
      { factor: 'Target vs Actual Moisture', impact: deficitPct > 5 ? 'Increases Demand' : 'On Target', detail: `${t.soilMoisture}% vs target ${zone.irrigationConfig.targetMoisturePct}%` },
      { factor: 'Zone Area', impact: 'Scale Factor', detail: `${zone.area} acres (${zone.soilType})` },
    ];
  } else if (predictionType === 'disease_risk') {
    const humRisk = inputData.humidity > 72 ? (inputData.humidity - 72) * 1.8 : 8;
    const tempRisk = inputData.airTemperature >= 22 && inputData.airTemperature <= 31 ? 22 : 10;
    const healthVulnerability = (100 - t.cropHealthScore) * 0.5;
    const riskScore = Math.max(8, Math.min(94, Math.round(humRisk + tempRisk + healthVulnerability)));

    predictedResult = {
      diseaseRiskScore: riskScore,
      riskLevel: riskScore >= 65 ? 'High' : riskScore >= 38 ? 'Moderate' : 'Low',
      primaryConcern: inputData.humidity > 70 ? 'Fungal Leaf Spot / Mildew' : inputData.airTemperature > 33 ? 'Sap-Sucking Pests / Wilting' : 'Low Pathogen Pressure',
    };
    confidenceOrRange = 'Environmental risk index (0–100)';
    algorithmUsed = 'Temperature-Humidity Leaf Wetness Risk Classifier';
    modelType = 'Rule-Based Agronomic';
    importantFactors = [
      { factor: 'Relative Humidity', impact: inputData.humidity > 70 ? 'Elevated Fungal Risk' : 'Normal', detail: `${inputData.humidity}%` },
      { factor: 'Host Plant Vigor', impact: t.cropHealthScore < 70 ? 'Vulnerable' : 'Resilient', detail: `${t.cropHealthScore}/100` },
    ];
  } else if (predictionType === 'crop_growth') {
    const durationDays = variety?.growthDurationDays || 120;
    const planted = crop?.plantingDate || zone.plantingDate || new Date(Date.now() - 40 * 86400000);
    const daysElapsed = Math.max(1, Math.round((Date.now() - new Date(planted).getTime()) / 86400000));
    const gddFactor = Math.max(0.8, Math.min(1.18, 1 + (inputData.airTemperature - 25) * 0.015));
    const adjustedRemainingDays = Math.max(0, Math.round((durationDays - daysElapsed) / gddFactor));
    const progressPct = Math.min(100, Math.round((daysElapsed / durationDays) * 100));
    const estimatedHarvestDate = new Date(Date.now() + adjustedRemainingDays * 86400000);

    predictedResult = {
      currentStage: zone.growthStage,
      daysSincePlanting: daysElapsed,
      progressPct,
      estimatedDaysToHarvest: adjustedRemainingDays,
      estimatedHarvestDate,
    };
    confidenceOrRange = `±${Math.max(3, Math.round(adjustedRemainingDays * 0.08))} days thermal-time variance`;
    algorithmUsed = 'Growing Degree Days (GDD) Stage Progression Estimator';
    modelType = 'Statistical Regression';
    importantFactors = [
      { factor: 'Elapsed Cycle', impact: 'Progress', detail: `${daysElapsed} of ~${durationDays} standard days` },
      { factor: 'Thermal Pace Factor', impact: gddFactor > 1 ? 'Accelerated' : 'Standard', detail: `${gddFactor.toFixed(2)}x at ${inputData.airTemperature}°C` },
    ];
  } else {
    throw new Error(`Unsupported predictionType: ${predictionType}`);
  }

  const saved = await Prediction.create({
    farm: zone.farm._id,
    zone: zone._id,
    owner: ownerId || zone.owner,
    predictionType,
    inputData,
    predictedResult,
    confidenceOrRange,
    algorithmUsed,
    modelType,
    importantFactors,
  });

  return saved;
}

module.exports = { runPrediction };
