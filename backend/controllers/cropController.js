const Crop = require('../models/Crop');
const CropVariety = require('../models/CropVariety');
const CropHealthRecord = require('../models/CropHealthRecord');
const CropActivity = require('../models/CropActivity');
const FarmZone = require('../models/FarmZone');
const Farm = require('../models/Farm');
const SoilReading = require('../models/SoilReading');
const SensorDevice = require('../models/SensorDevice');
const SensorReading = require('../models/SensorReading');
const FertilizerRecord = require('../models/FertilizerRecord');
const IrrigationRecord = require('../models/IrrigationRecord');
const { checkFarmOwnershipOrAccess } = require('../middleware/authMiddleware');
const { evaluateZoneAlertsAndRecommendations, analyzeSoilNutrients } = require('../services/recommendations/recommendationService');
const { generateIrrigationRecommendations } = require('../services/irrigation/irrigationService');
const { ingestSensorTelemetry } = require('../services/telemetryService');
const sensorSimulator = require('../services/sensorSimulator');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { logAudit } = require('../utils/auditLogger');

// --- CROPS & VARIETIES ---
exports.getCropVarieties = async (req, res, next) => {
  try {
    const varieties = await CropVariety.find({ isActive: true }).sort({ name: 1 });
    return sendSuccess(res, varieties);
  } catch (err) {
    next(err);
  }
};

exports.getCrops = async (req, res, next) => {
  try {
    const filter = { isDeleted: false };
    if (req.user.role === 'farmer') filter.owner = req.user._id;
    if (req.query.farmId) filter.farm = req.query.farmId;
    if (req.query.zoneId) filter.zone = req.query.zoneId;

    const crops = await Crop.find(filter)
      .populate('farm', 'name')
      .populate('zone', 'name cropType twinState')
      .populate('variety')
      .sort({ createdAt: -1 });
    return sendSuccess(res, crops);
  } catch (err) {
    next(err);
  }
};

exports.createCrop = async (req, res, next) => {
  try {
    const zoneId = req.params.id || req.body.zone;
    const zone = await FarmZone.findOne({ _id: zoneId, isDeleted: false });
    if (!zone) return sendError(res, 'Farm zone not found', 404);

    const access = await checkFarmOwnershipOrAccess(req.user, zone.farm);
    if (!access.allowed) return sendError(res, access.message, access.status);

    const variety = req.body.variety ? await CropVariety.findById(req.body.variety) : null;
    const plantingDate = req.body.plantingDate ? new Date(req.body.plantingDate) : new Date();
    const duration = variety?.growthDurationDays || 120;
    const expectedHarvestDate =
      req.body.expectedHarvestDate || new Date(plantingDate.getTime() + duration * 86400000);

    const crop = await Crop.create({
      farm: zone.farm,
      zone: zone._id,
      owner: access.farm.owner,
      variety: variety?._id,
      name: req.body.name || variety?.name || zone.cropType,
      varietyName: req.body.varietyName || variety?.varietyCode || 'Standard',
      category: req.body.category || variety?.category || 'Field Crop',
      plantingDate,
      expectedHarvestDate,
      growthStage: req.body.growthStage || 'Germination',
      notes: req.body.notes || '',
    });

    zone.cropType = crop.name;
    zone.plantingDate = plantingDate;
    zone.growthStage = crop.growthStage;
    await zone.save();

    await logAudit({ req, action: 'CREATE_CROP', resourceType: 'Crop', resourceId: crop._id });
    return sendSuccess(res, crop, 'Crop registered and assigned to zone', 201);
  } catch (err) {
    next(err);
  }
};

exports.getCropById = async (req, res, next) => {
  try {
    const crop = await Crop.findOne({ _id: req.params.id, isDeleted: false })
      .populate('farm', 'name location')
      .populate('zone', 'name twinState area soilType')
      .populate('variety');
    if (!crop) return sendError(res, 'Crop not found', 404);

    const access = await checkFarmOwnershipOrAccess(req.user, crop.farm._id);
    if (!access.allowed) return sendError(res, access.message, access.status);

    const [healthHistory, activities] = await Promise.all([
      CropHealthRecord.find({ crop: crop._id }).sort({ recordedAt: -1 }).limit(20),
      CropActivity.find({ crop: crop._id }).sort({ activityDate: -1 }).limit(20),
    ]);

    return sendSuccess(res, { crop, healthHistory, activities });
  } catch (err) {
    next(err);
  }
};

exports.updateCrop = async (req, res, next) => {
  try {
    const crop = await Crop.findOne({ _id: req.params.id, isDeleted: false });
    if (!crop) return sendError(res, 'Crop not found', 404);
    const access = await checkFarmOwnershipOrAccess(req.user, crop.farm);
    if (!access.allowed) return sendError(res, access.message, access.status);

    const updated = await Crop.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (req.body.growthStage || req.body.name) {
      await FarmZone.findByIdAndUpdate(crop.zone, {
        ...(req.body.growthStage ? { growthStage: req.body.growthStage } : {}),
        ...(req.body.name ? { cropType: req.body.name } : {}),
      });
    }
    return sendSuccess(res, updated, 'Crop updated');
  } catch (err) {
    next(err);
  }
};

exports.addCropActivity = async (req, res, next) => {
  try {
    const crop = await Crop.findOne({ _id: req.params.id, isDeleted: false });
    if (!crop) return sendError(res, 'Crop not found', 404);
    const access = await checkFarmOwnershipOrAccess(req.user, crop.farm);
    if (!access.allowed) return sendError(res, access.message, access.status);

    const activity = await CropActivity.create({
      farm: crop.farm,
      zone: crop.zone,
      crop: crop._id,
      performedBy: req.user._id,
      ...req.body,
    });
    return sendSuccess(res, activity, 'Activity logged', 201);
  } catch (err) {
    next(err);
  }
};

// --- SOIL & NUTRIENTS ---
exports.getSoilReadings = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role === 'farmer') filter.owner = req.user._id;
    if (req.query.farmId) filter.farm = req.query.farmId;
    if (req.query.zoneId) filter.zone = req.query.zoneId;

    const readings = await SoilReading.find(filter)
      .populate('zone', 'name cropType soilType')
      .populate('farm', 'name')
      .sort({ recordedAt: -1 })
      .limit(Number(req.query.limit || 60));

    return sendSuccess(res, readings);
  } catch (err) {
    next(err);
  }
};

exports.createSoilReading = async (req, res, next) => {
  try {
    const { zoneId, moisture, temperature, ph, nitrogen, phosphorus, potassium, notes } = req.body;
    const zone = await FarmZone.findOne({ _id: zoneId, isDeleted: false });
    if (!zone) return sendError(res, 'Zone not found', 404);

    const access = await checkFarmOwnershipOrAccess(req.user, zone.farm);
    if (!access.allowed) return sendError(res, access.message, access.status);

    const io = req.app.get('io');
    const result = await ingestSensorTelemetry({
      zoneId: zone._id,
      soilMoisture: moisture,
      soilTemperature: temperature,
      soilPH: ph,
      nitrogen,
      phosphorus,
      potassium,
      source: 'MANUAL',
      rawPayload: { notes },
      io,
    });

    return sendSuccess(res, result.zone, 'Manual soil reading recorded and Digital Twin synchronized', 201);
  } catch (err) {
    next(err);
  }
};

exports.getNutrientAnalysis = async (req, res, next) => {
  try {
    const filter = { isDeleted: false };
    if (req.user.role === 'farmer') filter.owner = req.user._id;
    if (req.query.farmId) filter.farm = req.query.farmId;

    const zones = await FarmZone.find(filter);
    const analyses = await Promise.all(zones.map((z) => analyzeSoilNutrients(z)));
    const fertHistory = await FertilizerRecord.find({
      ...(req.user.role === 'farmer' ? { owner: req.user._id } : {}),
      ...(req.query.farmId ? { farm: req.query.farmId } : {}),
    })
      .populate('zone', 'name')
      .sort({ appliedAt: -1 })
      .limit(30);

    return sendSuccess(res, { analyses, fertilizerRecords: fertHistory });
  } catch (err) {
    next(err);
  }
};

exports.createFertilizerRecord = async (req, res, next) => {
  try {
    const zone = await FarmZone.findOne({ _id: req.body.zone, isDeleted: false });
    if (!zone) return sendError(res, 'Zone not found', 404);
    const access = await checkFarmOwnershipOrAccess(req.user, zone.farm);
    if (!access.allowed) return sendError(res, access.message, access.status);

    const record = await FertilizerRecord.create({
      ...req.body,
      farm: zone.farm,
      owner: access.farm.owner,
    });
    return sendSuccess(res, record, 'Fertilizer application logged', 201);
  } catch (err) {
    next(err);
  }
};

// --- CROP HEALTH ---
exports.getCropHealthRecords = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role === 'farmer') filter.owner = req.user._id;
    if (req.query.farmId) filter.farm = req.query.farmId;
    if (req.query.zoneId) filter.zone = req.query.zoneId;

    const records = await CropHealthRecord.find(filter)
      .populate('zone', 'name cropType')
      .sort({ recordedAt: -1 })
      .limit(50);
    return sendSuccess(res, records);
  } catch (err) {
    next(err);
  }
};

exports.createCropHealthRecord = async (req, res, next) => {
  try {
    const zone = await FarmZone.findOne({ _id: req.body.zone, isDeleted: false });
    if (!zone) return sendError(res, 'Zone not found', 404);
    const access = await checkFarmOwnershipOrAccess(req.user, zone.farm);
    if (!access.allowed) return sendError(res, access.message, access.status);

    const record = await CropHealthRecord.create({
      ...req.body,
      farm: zone.farm,
      owner: access.farm.owner,
    });
    zone.twinState.cropHealthScore = record.healthScore;
    zone.twinState.lastSyncedAt = new Date();
    await zone.save();
    await evaluateZoneAlertsAndRecommendations({ zone, farm: access.farm, io: req.app.get('io') });

    return sendSuccess(res, record, 'Crop health record added', 201);
  } catch (err) {
    next(err);
  }
};

// --- IRRIGATION ---
exports.getIrrigationRecords = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role === 'farmer') filter.owner = req.user._id;
    if (req.query.farmId) filter.farm = req.query.farmId;
    if (req.query.zoneId) filter.zone = req.query.zoneId;

    const records = await IrrigationRecord.find(filter)
      .populate('farm', 'name')
      .populate('zone', 'name cropType')
      .sort({ executedAt: -1 })
      .limit(50);

    return sendSuccess(res, records);
  } catch (err) {
    next(err);
  }
};

exports.createIrrigationRecord = async (req, res, next) => {
  try {
    const { zoneId, waterVolumeLiters, durationMinutes, method, status = 'Completed', scheduledFor, approvedByFarmer = true, notes } = req.body;
    if (!approvedByFarmer) {
      return sendError(res, 'Hardware safety policy: Farmer approval is required to schedule or execute irrigation.', 400);
    }

    const zone = await FarmZone.findOne({ _id: zoneId, isDeleted: false });
    if (!zone) return sendError(res, 'Zone not found', 404);
    const access = await checkFarmOwnershipOrAccess(req.user, zone.farm);
    if (!access.allowed) return sendError(res, access.message, access.status);

    const beforeM = zone.twinState.soilMoisture;
    const moistureBoost = status === 'Completed' ? Math.min(24, Number(waterVolumeLiters) / (zone.area * 120)) : 0;
    const afterM = Number(Math.min(88, beforeM + moistureBoost).toFixed(1));

    const record = await IrrigationRecord.create({
      farm: zone.farm,
      zone: zone._id,
      owner: access.farm.owner,
      method: method || zone.irrigationConfig.method,
      waterVolumeLiters: Number(waterVolumeLiters),
      durationMinutes: Number(durationMinutes),
      status,
      scheduledFor: scheduledFor || new Date(),
      executedAt: new Date(),
      moistureBefore: beforeM,
      moistureAfter: afterM,
      approvedByFarmer: true,
      triggerSource: req.body.triggerSource || 'MANUAL',
      notes: notes || '',
    });

    if (status === 'Completed') {
      await ingestSensorTelemetry({
        zoneId: zone._id,
        soilMoisture: afterM,
        waterFlowLiters: Number(waterVolumeLiters),
        source: 'MANUAL',
        io: req.app.get('io'),
      });
    }

    await logAudit({ req, action: 'LOG_IRRIGATION', resourceType: 'IrrigationRecord', resourceId: record._id });
    return sendSuccess(res, record, 'Irrigation record saved and Digital Twin updated', 201);
  } catch (err) {
    next(err);
  }
};

exports.getIrrigationRecommendations = async (req, res, next) => {
  try {
    let farmId = req.query.farmId;
    if (!farmId) {
      const firstFarm = await Farm.findOne({ owner: req.user._id, isDeleted: false });
      if (!firstFarm) return sendSuccess(res, { recommendations: [] });
      farmId = firstFarm._id;
    } else {
      const access = await checkFarmOwnershipOrAccess(req.user, farmId);
      if (!access.allowed) return sendError(res, access.message, access.status);
    }

    const result = await generateIrrigationRecommendations(farmId, req.user._id);
    return sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
};

// --- SENSORS & SIMULATOR ---
exports.getSensors = async (req, res, next) => {
  try {
    const filter = { isDeleted: false };
    if (req.user.role === 'farmer') filter.owner = req.user._id;
    if (req.query.farmId) filter.farm = req.query.farmId;

    const sensors = await SensorDevice.find(filter)
      .populate('farm', 'name')
      .populate('zone', 'name cropType twinState')
      .sort({ createdAt: -1 });

    return sendSuccess(res, {
      sensors,
      simulatorStatus: sensorSimulator.getStatus(),
    });
  } catch (err) {
    next(err);
  }
};

exports.createSensor = async (req, res, next) => {
  try {
    const zone = await FarmZone.findOne({ _id: req.body.zone, isDeleted: false });
    if (!zone) return sendError(res, 'Zone not found', 404);
    const access = await checkFarmOwnershipOrAccess(req.user, zone.farm);
    if (!access.allowed) return sendError(res, access.message, access.status);

    const sensor = await SensorDevice.create({
      ...req.body,
      farm: zone.farm,
      owner: access.farm.owner,
      mqttTopic: req.body.mqttTopic || `agritwin/sensors/${zone.farm}/${zone._id}`,
    });
    return sendSuccess(res, sensor, 'Sensor registered', 201);
  } catch (err) {
    next(err);
  }
};

exports.getSensorReadings = async (req, res, next) => {
  try {
    const sensor = await SensorDevice.findById(req.params.id);
    if (!sensor) return sendError(res, 'Sensor not found', 404);
    const access = await checkFarmOwnershipOrAccess(req.user, sensor.farm);
    if (!access.allowed) return sendError(res, access.message, access.status);

    const readings = await SensorReading.find({ sensor: sensor._id }).sort({ recordedAt: -1 }).limit(40);
    return sendSuccess(res, readings);
  } catch (err) {
    next(err);
  }
};

exports.ingestHttpTelemetry = async (req, res, next) => {
  try {
    const result = await ingestSensorTelemetry({
      ...req.body,
      sensorId: req.params.id,
      source: req.body.source || 'IOT',
      io: req.app.get('io'),
    });
    return sendSuccess(res, result.zone.twinState, 'Telemetry ingested and Digital Twin synced');
  } catch (err) {
    next(err);
  }
};

exports.controlSensorSimulator = async (req, res, next) => {
  try {
    const { action, intervalSec, farmId, sensorId } = req.body;
    sensorSimulator.attachIO(req.app.get('io'));

    if (action === 'start') {
      const status = sensorSimulator.start({ intervalSec, farmId });
      return sendSuccess(res, status, 'Sensor simulator started (SIMULATED)');
    }
    if (action === 'pause') {
      return sendSuccess(res, sensorSimulator.pause(), 'Sensor simulator paused');
    }
    if (action === 'reset') {
      return sendSuccess(res, await sensorSimulator.reset(), 'Sensor simulator reset');
    }
    if (action === 'tick') {
      const tick = await sensorSimulator.runTick({ farmId });
      return sendSuccess(res, { ...sensorSimulator.getStatus(), lastTick: tick }, 'Simulated tick executed');
    }
    if (action === 'toggle_disconnect') {
      const sensor = await sensorSimulator.simulateDisconnect({ sensorId });
      return sendSuccess(res, sensor, `Sensor ${sensor.deviceId} is now ${sensor.status}`);
    }
    return sendError(res, 'Unsupported simulator action', 400);
  } catch (err) {
    next(err);
  }
};
