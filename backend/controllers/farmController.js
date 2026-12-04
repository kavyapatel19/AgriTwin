const Farm = require('../models/Farm');
const FarmZone = require('../models/FarmZone');
const Crop = require('../models/Crop');
const SensorDevice = require('../models/SensorDevice');
const SensorReading = require('../models/SensorReading');
const SoilReading = require('../models/SoilReading');
const IrrigationRecord = require('../models/IrrigationRecord');
const Prediction = require('../models/Prediction');
const Recommendation = require('../models/Recommendation');
const Notification = require('../models/Notification');
const WeatherRecord = require('../models/WeatherRecord');
const CropActivity = require('../models/CropActivity');
const HistoricalSnapshot = require('../models/HistoricalSnapshot');
const { checkFarmOwnershipOrAccess } = require('../middleware/authMiddleware');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { logAudit } = require('../utils/auditLogger');

exports.getFarmerDashboardSummary = async (req, res, next) => {
  try {
    const farmFilter = req.user.role === 'admin' ? { isDeleted: false } : { owner: req.user._id, isDeleted: false };
    const farms = await Farm.find(farmFilter).sort({ createdAt: -1 });
    const farmIds = farms.map((f) => f._id);

    const [zones, sensors, unreadNotifications, recommendations, irrigations, predictions, soilHistory, weatherList, activities] =
      await Promise.all([
        FarmZone.find({ farm: { $in: farmIds }, isDeleted: false }),
        SensorDevice.find({ farm: { $in: farmIds }, isDeleted: false }),
        Notification.find({ user: req.user._id, resolved: false }).sort({ createdAt: -1 }).limit(10),
        Recommendation.find({ farm: { $in: farmIds }, status: 'active' }).sort({ createdAt: -1 }).limit(6),
        IrrigationRecord.find({ farm: { $in: farmIds } }).sort({ executedAt: -1 }).limit(20),
        Prediction.find({ farm: { $in: farmIds }, predictionType: 'crop_yield' }).sort({ createdAt: -1 }).limit(10),
        SoilReading.find({ farm: { $in: farmIds } }).sort({ recordedAt: -1 }).limit(60),
        WeatherRecord.find({ farm: { $in: farmIds } }).sort({ recordedAt: -1 }).limit(14),
        CropActivity.find({ farm: { $in: farmIds } }).sort({ activityDate: -1 }).limit(8).populate('zone', 'name'),
      ]);

    const totalArea = farms.reduce((s, f) => s + (f.totalArea || 0), 0);
    const avgSoilMoisture = zones.length
      ? Number((zones.reduce((s, z) => s + z.twinState.soilMoisture, 0) / zones.length).toFixed(1))
      : 0;
    const avgCropHealth = zones.length
      ? Math.round(zones.reduce((s, z) => s + z.twinState.cropHealthScore, 0) / zones.length)
      : 0;
    const totalWaterLiters = irrigations.reduce((s, i) => s + (i.waterVolumeLiters || 0), 0);
    const activeSensors = sensors.filter((s) => s.status === 'online' || s.status === 'warning').length;
    const predictedYieldTons = predictions.length
      ? Number(
          predictions
            .reduce((s, p) => s + (p.predictedResult?.estimatedYieldTons || 0), 0)
            .toFixed(1)
        )
      : 0;

    // Group soil & sensor chart series by date
    const chartMap = new Map();
    soilHistory
      .slice()
      .reverse()
      .forEach((r) => {
        const day = new Date(r.recordedAt).toISOString().slice(5, 10);
        if (!chartMap.has(day)) {
          chartMap.set(day, { date: day, moistSum: 0, tempSum: 0, count: 0 });
        }
        const entry = chartMap.get(day);
        entry.moistSum += r.moisture;
        entry.tempSum += r.temperature;
        entry.count += 1;
      });

    const soilMoistureChart = Array.from(chartMap.values()).map((d) => ({
      date: d.date,
      moisture: Number((d.moistSum / d.count).toFixed(1)),
      soilTemp: Number((d.tempSum / d.count).toFixed(1)),
    }));

    const tempHumidityChart = weatherList
      .slice()
      .reverse()
      .map((w) => ({
        date: new Date(w.recordedAt).toISOString().slice(5, 10),
        temperature: w.temperature,
        humidity: w.humidity,
        rainfall: w.rainfallMm,
      }));

    const waterAnalytics = irrigations
      .slice(0, 10)
      .reverse()
      .map((ir) => ({
        date: new Date(ir.executedAt).toISOString().slice(5, 10),
        liters: ir.waterVolumeLiters,
        efficiency: ir.efficiencyScore,
      }));

    return sendSuccess(res, {
      overview: {
        totalFarms: farms.length,
        totalCultivatedArea: Number(totalArea.toFixed(1)),
        totalCropZones: zones.length,
        avgSoilMoisture,
        avgCropHealth,
        waterConsumptionLiters: totalWaterLiters,
        activeSensors,
        totalSensors: sensors.length,
        pendingAlerts: unreadNotifications.length,
        predictedCropYieldTons: predictedYieldTons,
      },
      farms,
      zones,
      sensors,
      alerts: unreadNotifications,
      recommendations,
      latestWeather: weatherList[0] || null,
      recentActivities: activities,
      charts: {
        soilMoistureChart,
        tempHumidityChart,
        waterAnalytics,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.getFarms = async (req, res, next) => {
  try {
    const { search, soilType, irrigationMethod } = req.query;
    const filter = { isDeleted: false };

    if (req.user.role === 'farmer') filter.owner = req.user._id;
    else if (req.user.role === 'expert') {
      filter.$or = [{ assignedExperts: req.user._id }, { _id: { $in: req.user.assignedFarms || [] } }];
    }

    if (soilType) filter.soilType = soilType;
    if (irrigationMethod) filter.irrigationMethod = irrigationMethod;
    if (search) {
      filter.$and = [
        ...(filter.$and || []),
        {
          $or: [
            { name: new RegExp(search, 'i') },
            { location: new RegExp(search, 'i') },
          ],
        },
      ];
    }

    const farms = await Farm.find(filter).sort({ createdAt: -1 }).populate('owner', 'name email');
    const farmIds = farms.map((f) => f._id);
    const zones = await FarmZone.find({ farm: { $in: farmIds }, isDeleted: false });

    const enriched = farms.map((f) => {
      const fZones = zones.filter((z) => String(z.farm) === String(f._id));
      return {
        ...f.toObject(),
        zoneCount: fZones.length,
        avgMoisture: fZones.length
          ? Number((fZones.reduce((s, z) => s + z.twinState.soilMoisture, 0) / fZones.length).toFixed(1))
          : null,
        avgHealth: fZones.length
          ? Math.round(fZones.reduce((s, z) => s + z.twinState.cropHealthScore, 0) / fZones.length)
          : null,
      };
    });

    return sendSuccess(res, enriched);
  } catch (err) {
    next(err);
  }
};

exports.createFarm = async (req, res, next) => {
  try {
    const body = { ...req.body, owner: req.user._id };
    if (req.file) body.imageUrl = `/uploads/${req.file.filename}`;
    if (req.body.lat !== undefined || req.body.lng !== undefined) {
      body.coordinates = {
        lat: Number(req.body.lat || 22.3039),
        lng: Number(req.body.lng || 70.8022),
      };
    }

    const farm = await Farm.create(body);
    await logAudit({ req, action: 'CREATE_FARM', resourceType: 'Farm', resourceId: farm._id });
    return sendSuccess(res, farm, 'Farm created successfully', 201);
  } catch (err) {
    next(err);
  }
};

exports.getFarmById = async (req, res, next) => {
  try {
    const access = await checkFarmOwnershipOrAccess(req.user, req.params.id);
    if (!access.allowed) return sendError(res, access.message, access.status);

    const [zones, crops, sensors, latestWeather] = await Promise.all([
      FarmZone.find({ farm: access.farm._id, isDeleted: false }).sort({ code: 1 }),
      Crop.find({ farm: access.farm._id, isDeleted: false }),
      SensorDevice.find({ farm: access.farm._id, isDeleted: false }),
      WeatherRecord.findOne({ farm: access.farm._id }).sort({ recordedAt: -1 }),
    ]);

    return sendSuccess(res, { farm: access.farm, zones, crops, sensors, latestWeather });
  } catch (err) {
    next(err);
  }
};

exports.updateFarm = async (req, res, next) => {
  try {
    const access = await checkFarmOwnershipOrAccess(req.user, req.params.id);
    if (!access.allowed) return sendError(res, access.message, access.status);
    if (req.user.role === 'expert') return sendError(res, 'Experts cannot modify farm settings', 403);

    const updates = { ...req.body };
    if (req.file) updates.imageUrl = `/uploads/${req.file.filename}`;
    if (req.body.lat !== undefined || req.body.lng !== undefined) {
      updates.coordinates = {
        lat: Number(req.body.lat ?? access.farm.coordinates.lat),
        lng: Number(req.body.lng ?? access.farm.coordinates.lng),
      };
    }

    const farm = await Farm.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
    await logAudit({ req, action: 'UPDATE_FARM', resourceType: 'Farm', resourceId: farm._id });
    return sendSuccess(res, farm, 'Farm updated successfully');
  } catch (err) {
    next(err);
  }
};

exports.deleteFarm = async (req, res, next) => {
  try {
    const access = await checkFarmOwnershipOrAccess(req.user, req.params.id);
    if (!access.allowed) return sendError(res, access.message, access.status);
    if (req.user.role === 'expert') return sendError(res, 'Experts cannot delete farms', 403);

    await Farm.findByIdAndUpdate(req.params.id, { isDeleted: true });
    await FarmZone.updateMany({ farm: req.params.id }, { isDeleted: true });
    await logAudit({ req, action: 'DELETE_FARM', resourceType: 'Farm', resourceId: req.params.id });
    return sendSuccess(res, null, 'Farm deleted successfully');
  } catch (err) {
    next(err);
  }
};

exports.getFarmZones = async (req, res, next) => {
  try {
    const access = await checkFarmOwnershipOrAccess(req.user, req.params.id);
    if (!access.allowed) return sendError(res, access.message, access.status);

    const zones = await FarmZone.find({ farm: req.params.id, isDeleted: false }).sort({ createdAt: 1 });
    return sendSuccess(res, zones);
  } catch (err) {
    next(err);
  }
};

exports.createFarmZone = async (req, res, next) => {
  try {
    const access = await checkFarmOwnershipOrAccess(req.user, req.params.id);
    if (!access.allowed) return sendError(res, access.message, access.status);
    if (req.user.role === 'expert') return sendError(res, 'Experts cannot create zones', 403);

    const existingCount = await FarmZone.countDocuments({ farm: req.params.id, isDeleted: false });
    const col = existingCount % 2 === 0 ? -6 : 6;
    const row = Math.floor(existingCount / 2) * 12 - 6;

    const zone = await FarmZone.create({
      ...req.body,
      farm: access.farm._id,
      owner: access.farm.owner,
      code: req.body.code || `Z${existingCount + 1}`,
      soilType: req.body.soilType || access.farm.soilType,
      layout3D: req.body.layout3D || { positionX: col, positionZ: row, width: 10, depth: 10 },
      twinState: {
        soilMoisture: Number(req.body.soilMoisture ?? 50),
        soilTemperature: Number(req.body.soilTemperature ?? 25),
        airTemperature: Number(req.body.airTemperature ?? 29),
        humidity: Number(req.body.humidity ?? 55),
        soilPH: Number(req.body.soilPH ?? 6.7),
        nitrogen: Number(req.body.nitrogen ?? 70),
        phosphorus: Number(req.body.phosphorus ?? 45),
        potassium: Number(req.body.potassium ?? 55),
        cropHealthScore: Number(req.body.cropHealthScore ?? 85),
        riskLevel: 'low',
        dataSource: 'MANUAL',
        lastSyncedAt: new Date(),
      },
    });

    await logAudit({ req, action: 'CREATE_ZONE', resourceType: 'FarmZone', resourceId: zone._id });
    return sendSuccess(res, zone, 'Farm zone created', 201);
  } catch (err) {
    next(err);
  }
};

exports.updateFarmZone = async (req, res, next) => {
  try {
    const zone = await FarmZone.findOne({ _id: req.params.zoneId, isDeleted: false });
    if (!zone) return sendError(res, 'Zone not found', 404);
    const access = await checkFarmOwnershipOrAccess(req.user, zone.farm);
    if (!access.allowed) return sendError(res, access.message, access.status);
    if (req.user.role === 'expert') return sendError(res, 'Experts cannot edit zone configuration', 403);

    const updated = await FarmZone.findByIdAndUpdate(req.params.zoneId, req.body, { new: true, runValidators: true });
    await logAudit({ req, action: 'UPDATE_ZONE', resourceType: 'FarmZone', resourceId: updated._id });
    return sendSuccess(res, updated, 'Zone updated');
  } catch (err) {
    next(err);
  }
};

exports.deleteFarmZone = async (req, res, next) => {
  try {
    const zone = await FarmZone.findOne({ _id: req.params.zoneId, isDeleted: false });
    if (!zone) return sendError(res, 'Zone not found', 404);
    const access = await checkFarmOwnershipOrAccess(req.user, zone.farm);
    if (!access.allowed) return sendError(res, access.message, access.status);
    if (req.user.role === 'expert') return sendError(res, 'Experts cannot delete zones', 403);

    zone.isDeleted = true;
    await zone.save();
    await logAudit({ req, action: 'DELETE_ZONE', resourceType: 'FarmZone', resourceId: zone._id });
    return sendSuccess(res, null, 'Zone deleted');
  } catch (err) {
    next(err);
  }
};

exports.getHistoricalReplay = async (req, res, next) => {
  try {
    const access = await checkFarmOwnershipOrAccess(req.user, req.params.id);
    if (!access.allowed) return sendError(res, access.message, access.status);

    const { date } = req.query;
    const snapshots = await HistoricalSnapshot.find({ farm: access.farm._id }).sort({ snapshotDate: -1 }).limit(30);

    let selectedSnapshot = null;
    if (date && snapshots.length > 0) {
      const targetDay = new Date(date).toISOString().slice(0, 10);
      selectedSnapshot =
        snapshots.find((s) => new Date(s.snapshotDate).toISOString().slice(0, 10) === targetDay) || null;
    } else if (snapshots.length > 0) {
      selectedSnapshot = snapshots[0];
    }

    const dayIrrigations = selectedSnapshot
      ? await IrrigationRecord.find({
          farm: access.farm._id,
          executedAt: {
            $gte: new Date(new Date(selectedSnapshot.snapshotDate).setHours(0, 0, 0, 0)),
            $lte: new Date(new Date(selectedSnapshot.snapshotDate).setHours(23, 59, 59, 999)),
          },
        }).populate('zone', 'name')
      : [];

    const dayPredictions = selectedSnapshot
      ? await Prediction.find({
          farm: access.farm._id,
          createdAt: { $lte: new Date(new Date(selectedSnapshot.snapshotDate).setHours(23, 59, 59, 999)) },
        })
          .sort({ createdAt: -1 })
          .limit(5)
      : [];

    return sendSuccess(res, {
      availableDates: snapshots.map((s) => ({
        id: s._id,
        date: new Date(s.snapshotDate).toISOString().slice(0, 10),
        source: s.source,
      })),
      selectedSnapshot,
      dayIrrigations,
      dayPredictions,
    });
  } catch (err) {
    next(err);
  }
};
