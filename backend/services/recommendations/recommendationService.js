const Notification = require('../../models/Notification');
const Recommendation = require('../../models/Recommendation');
const SystemSetting = require('../../models/SystemSetting');
const CropVariety = require('../../models/CropVariety');

/**
 * Evaluates incoming zone telemetry against configured thresholds.
 * Prevents duplicate unresolved alerts using conditionKey.
 */
async function evaluateZoneAlertsAndRecommendations({ zone, farm, io }) {
  const settings = (await SystemSetting.findOne({ key: 'global_config' })) || {
    thresholds: {
      lowSoilMoisturePct: 32,
      criticalSoilMoisturePct: 22,
      highTemperatureC: 37,
      lowCropHealthScore: 65,
      waterTankLowPct: 20,
    },
    notificationsEnabled: true,
  };

  if (!settings.notificationsEnabled) return [];

  const t = zone.twinState;
  const th = settings.thresholds;
  const createdAlerts = [];

  const checkCondition = async ({ active, conditionKey, type, severity, title, message }) => {
    const existing = await Notification.findOne({ user: zone.owner, conditionKey, resolved: false });
    if (active) {
      if (!existing) {
        const alert = await Notification.create({
          user: zone.owner,
          farm: farm._id || zone.farm,
          zone: zone._id,
          type,
          severity,
          title,
          message,
          conditionKey,
          isRead: false,
          resolved: false,
        });
        createdAlerts.push(alert);
        if (io) {
          io.to(`user:${zone.owner}`).emit('notification:new', alert);
        }
      }
    } else if (existing) {
      existing.resolved = true;
      existing.resolvedAt = new Date();
      await existing.save();
    }
  };

  await checkCondition({
    active: t.soilMoisture <= th.lowSoilMoisturePct,
    conditionKey: `low_moisture_${zone._id}`,
    type: 'low_moisture',
    severity: t.soilMoisture <= th.criticalSoilMoisturePct ? 'critical' : 'warning',
    title: `${t.soilMoisture <= th.criticalSoilMoisturePct ? 'Critical' : 'Low'} Soil Moisture in ${zone.name}`,
    message: `Moisture reading is ${t.soilMoisture}% (threshold ${th.lowSoilMoisturePct}%).`,
  });

  await checkCondition({
    active: t.airTemperature >= th.highTemperatureC,
    conditionKey: `high_temp_${zone._id}`,
    type: 'high_temperature',
    severity: 'warning',
    title: `High Temperature Alert in ${zone.name}`,
    message: `Ambient temperature reached ${t.airTemperature}°C (threshold ${th.highTemperatureC}°C).`,
  });

  await checkCondition({
    active: t.cropHealthScore <= th.lowCropHealthScore,
    conditionKey: `crop_stress_${zone._id}`,
    type: 'crop_stress',
    severity: t.cropHealthScore < 50 ? 'critical' : 'warning',
    title: `Crop Stress Detected in ${zone.name}`,
    message: `Crop health score dropped to ${t.cropHealthScore}/100.`,
  });

  return createdAlerts;
}

async function analyzeSoilNutrients(zone) {
  const variety = await CropVariety.findOne({ name: new RegExp(zone.cropType.split(' ')[0], 'i') });
  const req = variety?.npkRequirement || { nitrogen: 85, phosphorus: 45, potassium: 55 };
  const t = zone.twinState;

  const gaps = {
    nitrogen: Number((req.nitrogen - t.nitrogen).toFixed(1)),
    phosphorus: Number((req.phosphorus - t.phosphorus).toFixed(1)),
    potassium: Number((req.potassium - t.potassium).toFixed(1)),
  };

  const alerts = [];
  const suggestions = [];

  if (gaps.nitrogen > 15) {
    alerts.push(`Nitrogen deficit (${t.nitrogen} vs ${req.nitrogen} ppm target)`);
    suggestions.push('Apply split nitrogen top-dressing (Urea or Ammonium Sulfate) during active vegetative/flowering uptake.');
  }
  if (gaps.phosphorus > 12) {
    alerts.push(`Phosphorus deficit (${t.phosphorus} vs ${req.phosphorus} ppm target)`);
    suggestions.push('Supplement with DAP or Single Super Phosphate near root zone.');
  }
  if (gaps.potassium > 12) {
    alerts.push(`Potassium deficit (${t.potassium} vs ${req.potassium} ppm target)`);
    suggestions.push('Apply Muriate of Potash (MOP) or Potassium Sulfate to boost drought and disease resilience.');
  }
  if (t.soilPH < 5.8) {
    alerts.push(`Acidic soil pH (${t.soilPH})`);
    suggestions.push('Consider agricultural lime application to bring soil pH toward 6.2–7.0.');
  } else if (t.soilPH > 7.9) {
    alerts.push(`Alkaline soil pH (${t.soilPH})`);
    suggestions.push('Apply agricultural gypsum or organic compost to improve micronutrient availability.');
  }

  if (suggestions.length === 0) {
    suggestions.push('NPK and pH levels align well with crop requirements. Continue balanced maintenance schedule.');
  }

  return {
    zoneId: zone._id,
    zoneName: zone.name,
    cropType: zone.cropType,
    growthStage: zone.growthStage,
    currentNPK: { nitrogen: t.nitrogen, phosphorus: t.phosphorus, potassium: t.potassium, ph: t.soilPH },
    targetNPK: req,
    deficits: gaps,
    alerts,
    suggestions,
  };
}

module.exports = { evaluateZoneAlertsAndRecommendations, analyzeSoilNutrients };
