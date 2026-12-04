const FarmZone = require('../../models/FarmZone');
const CropVariety = require('../../models/CropVariety');
const WeatherRecord = require('../../models/WeatherRecord');
const Simulation = require('../../models/Simulation');

const SOIL_RETENTION_FACTOR = {
  Clay: 1.25,
  'Black Cotton': 1.18,
  Loamy: 1.0,
  Alluvial: 1.02,
  Silty: 0.96,
  'Red Loam': 0.9,
  Sandy: 0.72,
};

/**
 * Pure virtual What-If Simulation Engine.
 * NEVER modifies actual Farm, FarmZone, or SoilReading records.
 */
async function runWhatIfSimulation({ farmId, zoneId, ownerId, name, scenarioType, parameters = {} }) {
  const zone = await FarmZone.findOne({ _id: zoneId, farm: farmId, isDeleted: false }).populate('farm');
  if (!zone) {
    const err = new Error('Zone not found for simulation in the selected farm');
    err.statusCode = 404;
    throw err;
  }

  const variety = await CropVariety.findOne({
    name: new RegExp((parameters.cropVarietyName || zone.cropType).split(' ')[0], 'i'),
  });
  const latestWeather = await WeatherRecord.findOne({ farm: farmId }).sort({ recordedAt: -1 });

  const horizonDays = Math.max(5, Math.min(30, Number(parameters.horizonDays || 14)));
  const irrigationDeltaPct = Number(parameters.irrigationDeltaPct || 0);
  const temperatureDeltaC = Number(parameters.temperatureDeltaC || 0);
  const rainfallDeltaPct = Number(parameters.rainfallDeltaPct || 0);
  const fertilizerDeltaPct = Number(parameters.fertilizerDeltaPct || 0);
  const plantingDateShiftDays = Number(parameters.plantingDateShiftDays || 0);
  const scheduleFreqDays = Math.max(1, Number(parameters.irrigationScheduleFrequencyDays || 3));

  const baseMoisture =
    parameters.targetSoilMoisture !== undefined && scenarioType === 'change_soil_moisture'
      ? zone.twinState.soilMoisture
      : zone.twinState.soilMoisture;
  const startSimMoisture =
    parameters.targetSoilMoisture !== undefined && parameters.targetSoilMoisture !== null && parameters.targetSoilMoisture !== ''
      ? Math.max(5, Math.min(95, Number(parameters.targetSoilMoisture)))
      : zone.twinState.soilMoisture;

  const baseTemp = latestWeather?.temperature ?? zone.twinState.airTemperature ?? 29;
  const simTemp = Number((baseTemp + temperatureDeltaC).toFixed(1));
  const baseHumidity = latestWeather?.humidity ?? zone.twinState.humidity ?? 55;
  const baseRainDailyMm = (latestWeather?.rainfallMm ?? 1.2) * 0.4;
  const simRainDailyMm = Math.max(0, baseRainDailyMm * (1 + rainfallDeltaPct / 100));

  const retention = SOIL_RETENTION_FACTOR[zone.soilType] || 1.0;
  const cropMmDay = variety?.waterRequirementMmPerDay || 5.2;
  const optMinM = variety?.optimalMoistureMin || 42;
  const optMaxM = variety?.optimalMoistureMax || 68;
  const baseYieldPerAcre = variety?.baselineYieldTonsPerAcre || 2.2;

  const dailyBaselineWaterLiters = Math.round(cropMmDay * zone.area * 4046.86 * 0.001 * 0.65);
  const dailySimWaterLiters = Math.round(dailyBaselineWaterLiters * Math.max(0.1, 1 + irrigationDeltaPct / 100) * (3 / scheduleFreqDays) * 0.92);

  let curBaseM = baseMoisture;
  let curSimM = startSimMoisture;
  const dailyProjection = [];

  for (let d = 1; d <= horizonDays; d++) {
    const baseEtLoss = (3.4 + Math.max(0, baseTemp - 24) * 0.22) / retention;
    const simEtLoss = (3.4 + Math.max(0, simTemp - 24) * 0.24) / retention;

    const baseIrrGain = d % 3 === 0 ? 7.8 / retention : 0;
    const simIrrGain = d % scheduleFreqDays === 0 ? (7.8 * Math.max(0.1, 1 + irrigationDeltaPct / 100)) / retention : 0;

    curBaseM = Math.max(8, Math.min(92, curBaseM - baseEtLoss + baseRainDailyMm * 0.8 + baseIrrGain));
    curSimM = Math.max(8, Math.min(92, curSimM - simEtLoss + simRainDailyMm * 0.8 + simIrrGain));

    const bStress = curBaseM < optMinM ? Math.min(95, (optMinM - curBaseM) * 2.1 + Math.max(0, baseTemp - 33) * 3) : curBaseM > optMaxM + 10 ? 28 : 10;
    const sStress = curSimM < optMinM ? Math.min(95, (optMinM - curSimM) * 2.1 + Math.max(0, simTemp - 33) * 3) : curSimM > optMaxM + 10 ? 28 : 10;

    dailyProjection.push({
      day: d,
      baselineMoisture: Number(curBaseM.toFixed(1)),
      simulatedMoisture: Number(curSimM.toFixed(1)),
      baselineStress: Math.round(bStress),
      simulatedStress: Math.round(sStress),
    });
  }

  const finalBase = dailyProjection[dailyProjection.length - 1];
  const avgSimStress = dailyProjection.reduce((s, r) => s + r.simulatedStress, 0) / horizonDays;
  const avgBaseStress = dailyProjection.reduce((s, r) => s + r.baselineStress, 0) / horizonDays;

  const fertBoost = fertilizerDeltaPct > 0 ? Math.min(0.14, fertilizerDeltaPct * 0.0022) : Math.max(-0.22, fertilizerDeltaPct * 0.003);
  const plantingShiftPenalty = Math.abs(plantingDateShiftDays) > 15 ? -0.06 : 0;

  const baseHealth = Math.max(25, Math.min(96, Math.round(zone.twinState.cropHealthScore - (avgBaseStress - 20) * 0.25)));
  const simHealth = Math.max(25, Math.min(98, Math.round(zone.twinState.cropHealthScore - (avgSimStress - 20) * 0.35 + fertBoost * 35)));

  const baseYield = Number((baseYieldPerAcre * zone.area * (0.45 + (baseHealth / 100) * 0.65)).toFixed(2));
  const simYield = Number(Math.max(0.2, baseYieldPerAcre * zone.area * (0.45 + (simHealth / 100) * 0.65 + fertBoost + plantingShiftPenalty)).toFixed(2));

  const baseTotalWater = dailyBaselineWaterLiters * horizonDays;
  const simTotalWater = dailySimWaterLiters * horizonDays;

  const baseEff = Math.max(25, Math.min(95, Math.round((baseYield * 10000) / Math.max(1000, baseTotalWater) * 14)));
  const simEff = Math.max(25, Math.min(98, Math.round((simYield * 10000) / Math.max(1000, simTotalWater) * 14)));

  const assumptions = [
    `Soil water retention factor for ${zone.soilType}: ${retention}x.`,
    `Optimal moisture band for ${parameters.cropVarietyName || zone.cropType}: ${optMinM}%–${optMaxM}%.`,
    `Horizon: ${horizonDays} virtual days; live farm database records remain untouched.`,
  ];

  const recommendedActions = [];
  if (finalBase.simulatedMoisture < optMinM) {
    recommendedActions.push(`Simulated moisture (${finalBase.simulatedMoisture}%) falls below ${optMinM}%; consider higher irrigation frequency.`);
  } else if (finalBase.simulatedMoisture > optMaxM + 8) {
    recommendedActions.push(`Simulated moisture (${finalBase.simulatedMoisture}%) risks root waterlogging; reduce irrigation volume.`);
  } else {
    recommendedActions.push(`Simulated configuration keeps soil moisture in the healthy ${optMinM}–${optMaxM}% band.`);
  }

  if (simYield > baseYield) {
    recommendedActions.push(`Projected yield improves by +${(simYield - baseYield).toFixed(2)} tons over baseline.`);
  }

  const summary = `SIMULATED ${horizonDays}-day What-If (${scenarioType.replace(/_/g, ' ')}): Moisture ${finalBase.baselineMoisture}% → ${finalBase.simulatedMoisture}%, Stress Risk ${Math.round(avgBaseStress)}% → ${Math.round(avgSimStress)}%, Est. Yield ${baseYield}t → ${simYield}t.`;

  const simDoc = await Simulation.create({
    farm: farmId,
    zone: zoneId,
    owner: ownerId || zone.owner,
    name: name || `What-If: ${scenarioType.replace(/_/g, ' ')} (${zone.name})`,
    scenarioType,
    isSimulated: true,
    parameters: {
      irrigationDeltaPct,
      temperatureDeltaC,
      rainfallDeltaPct,
      targetSoilMoisture: parameters.targetSoilMoisture ?? null,
      fertilizerDeltaPct,
      cropVarietyName: parameters.cropVarietyName || zone.cropType,
      plantingDateShiftDays,
      irrigationScheduleFrequencyDays: scheduleFreqDays,
      horizonDays,
    },
    baseline: {
      soilMoisture: finalBase.baselineMoisture,
      temperature: baseTemp,
      waterConsumptionLiters: baseTotalWater,
      cropStressRiskPct: Math.round(avgBaseStress),
      estimatedYieldTons: baseYield,
      resourceEfficiencyPct: baseEff,
      cropHealthScore: baseHealth,
    },
    simulated: {
      soilMoisture: finalBase.simulatedMoisture,
      temperature: simTemp,
      waterConsumptionLiters: simTotalWater,
      cropStressRiskPct: Math.round(avgSimStress),
      estimatedYieldTons: simYield,
      resourceEfficiencyPct: simEff,
      cropHealthScore: simHealth,
      dailyProjection,
    },
    assumptions,
    recommendedActions,
    summary,
  });

  return simDoc;
}

module.exports = { runWhatIfSimulation };
