const cron = require('node-cron');
const Farm = require('../models/Farm');
const FarmZone = require('../models/FarmZone');
const WeatherRecord = require('../models/WeatherRecord');
const HistoricalSnapshot = require('../models/HistoricalSnapshot');

async function captureDailySnapshots() {
  const farms = await Farm.find({ isDeleted: false });
  for (const farm of farms) {
    const zones = await FarmZone.find({ farm: farm._id, isDeleted: false });
    if (zones.length === 0) continue;
    const latestWeather = await WeatherRecord.findOne({ farm: farm._id }).sort({ recordedAt: -1 });

    await HistoricalSnapshot.create({
      farm: farm._id,
      owner: farm.owner,
      snapshotDate: new Date(),
      weatherSummary: latestWeather
        ? {
            temperature: latestWeather.temperature,
            humidity: latestWeather.humidity,
            rainfallMm: latestWeather.rainfallMm,
            condition: latestWeather.condition,
          }
        : undefined,
      zoneStates: zones.map((z) => ({
        zone: z._id,
        zoneName: z.name,
        cropType: z.cropType,
        growthStage: z.growthStage,
        soilMoisture: z.twinState.soilMoisture,
        soilTemperature: z.twinState.soilTemperature,
        soilPH: z.twinState.soilPH,
        nitrogen: z.twinState.nitrogen,
        phosphorus: z.twinState.phosphorus,
        potassium: z.twinState.potassium,
        cropHealthScore: z.twinState.cropHealthScore,
        riskLevel: z.twinState.riskLevel,
      })),
      source: 'CRON_DAILY',
    });
  }
}

function startCronJobs() {
  // Capture daily historical digital twin snapshots at 23:55
  const task = cron.schedule('55 23 * * *', () => {
    captureDailySnapshots().catch((err) => console.error('[Cron] Snapshot error:', err.message));
  });
  return task;
}

module.exports = { startCronJobs, captureDailySnapshots };
