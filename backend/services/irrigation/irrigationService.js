const Farm = require('../../models/Farm');
const FarmZone = require('../../models/FarmZone');
const CropVariety = require('../../models/CropVariety');
const WeatherRecord = require('../../models/WeatherRecord');
const IrrigationRecord = require('../../models/IrrigationRecord');

async function generateIrrigationRecommendations(farmId, ownerId) {
  const farm = await Farm.findById(farmId);
  if (!farm) throw new Error('Farm not found');

  const zones = await FarmZone.find({ farm: farmId, isDeleted: false });
  const latestWeather = await WeatherRecord.findOne({ farm: farmId }).sort({ recordedAt: -1 });
  const tankAvailableLiters = Math.round((farm.waterTankCapacityLiters * farm.waterTankLevelPct) / 100);

  const recommendations = [];

  for (const zone of zones) {
    const variety = await CropVariety.findOne({ name: new RegExp(zone.cropType.split(' ')[0], 'i') });
    const target = zone.irrigationConfig?.targetMoisturePct || variety?.optimalMoistureMin + 10 || 55;
    const currentMoisture = zone.twinState.soilMoisture;
    const rainMm = latestWeather?.rainfallMm || 0;
    const temp = latestWeather?.temperature || zone.twinState.airTemperature;

    const deficit = target - currentMoisture;
    const rainExpectedRelief = rainMm >= 8;
    const required = deficit > 6 && !rainExpectedRelief;

    const baseLitersPerPctPerAcre = zone.soilType === 'Sandy' ? 115 : zone.soilType === 'Clay' || zone.soilType === 'Black Cotton' ? 85 : 95;
    const estimatedWaterLiters = required ? Math.max(450, Math.round(deficit * baseLitersPerPctPerAcre * zone.area)) : 0;
    const flowRateLpm = zone.irrigationConfig?.flowRateLpm || 45;
    const suggestedDurationMin = required ? Math.max(15, Math.min(180, Math.round(estimatedWaterLiters / flowRateLpm))) : 0;

    let urgency = 'low';
    if (currentMoisture < 26) urgency = 'critical';
    else if (deficit > 12) urgency = 'high';
    else if (required) urgency = 'medium';

    const waterShortageWarning = required && estimatedWaterLiters > tankAvailableLiters;

    const explanationParts = [
      `Current moisture ${currentMoisture}% vs target ${target}% for ${zone.cropType} (${zone.growthStage}).`,
      rainExpectedRelief ? `Recent rainfall (${rainMm} mm) reduces immediate irrigation need.` : `Ambient temperature ${temp}°C with ${rainMm} mm recent rain.`,
    ];
    if (waterShortageWarning) {
      explanationParts.push(`Warning: Farm tank reserve (${tankAvailableLiters.toLocaleString()} L) is below estimated cycle demand.`);
    }

    const recentLogs = await IrrigationRecord.find({ zone: zone._id }).sort({ executedAt: -1 }).limit(3);

    recommendations.push({
      zoneId: zone._id,
      zoneName: zone.name,
      cropType: zone.cropType,
      soilType: zone.soilType,
      currentMoisture,
      targetMoisture: target,
      irrigationRequired: required,
      urgency,
      estimatedWaterLiters,
      suggestedDurationMinutes: suggestedDurationMin,
      recommendedSchedule: required
        ? urgency === 'critical'
          ? 'Immediate cycle (early morning / dusk preferred) — requires farmer approval'
          : 'Next morning 06:00 AM window'
        : 'Hold irrigation; monitor next 24h sensor cycle',
      waterShortageWarning,
      tankAvailableLiters,
      safetyNote: 'Hardware valve activation requires explicit farmer approval & safety interlock check.',
      explanation: explanationParts.join(' '),
      recentCyclesCount: recentLogs.length,
    });
  }

  return {
    farmId: farm._id,
    farmName: farm.name,
    tankAvailableLiters,
    waterTankLevelPct: farm.waterTankLevelPct,
    recommendations,
  };
}

module.exports = { generateIrrigationRecommendations };
