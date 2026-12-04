const path = require('path');
const FarmZone = require('../models/FarmZone');
const Crop = require('../models/Crop');
const Prediction = require('../models/Prediction');
const DiseaseReport = require('../models/DiseaseReport');
const Simulation = require('../models/Simulation');
const Conversation = require('../models/Conversation');
const ConversationMessage = require('../models/ConversationMessage');
const { checkFarmOwnershipOrAccess } = require('../middleware/authMiddleware');
const { runPrediction } = require('../services/predictions/predictionEngine');
const { analyzeLeafImage } = require('../services/ai/diseaseDetectionService');
const { runWhatIfSimulation } = require('../services/simulation/simulationEngine');
const { getCurrentWeatherForFarm, getWeatherForecastForFarm } = require('../services/weather/weatherService');
const { generateAssistantResponse } = require('../services/ai/assistantService');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { logAudit } = require('../utils/auditLogger');

// --- AI PREDICTIONS ---
exports.getPredictions = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role === 'farmer') filter.owner = req.user._id;
    if (req.query.farmId) filter.farm = req.query.farmId;
    if (req.query.zoneId) filter.zone = req.query.zoneId;
    if (req.query.predictionType) filter.predictionType = req.query.predictionType;

    const predictions = await Prediction.find(filter)
      .populate('farm', 'name')
      .populate('zone', 'name cropType')
      .sort({ createdAt: -1 })
      .limit(50);

    return sendSuccess(res, predictions);
  } catch (err) {
    next(err);
  }
};

exports.createPredictionByType = (predictionType) => async (req, res, next) => {
  try {
    const zoneId = req.body.zoneId || req.body.zone;
    if (!zoneId) return sendError(res, 'zoneId is required', 400);

    const zone = await FarmZone.findOne({ _id: zoneId, isDeleted: false });
    if (!zone) return sendError(res, 'Farm zone not found', 404);

    const access = await checkFarmOwnershipOrAccess(req.user, zone.farm);
    if (!access.allowed) return sendError(res, access.message, access.status);

    const type = predictionType || req.body.predictionType;
    const prediction = await runPrediction({
      zoneId: zone._id,
      ownerId: access.farm.owner,
      predictionType: type,
    });
    const populated = await Prediction.findById(prediction._id)
      .populate('farm', 'name')
      .populate('zone', 'name cropType');

    await logAudit({ req, action: 'RUN_AI_PREDICTION', resourceType: 'Prediction', resourceId: prediction._id, details: { type } });
    return sendSuccess(res, populated, 'AI prediction generated and saved', 201);
  } catch (err) {
    next(err);
  }
};

// --- CROP DISEASE DETECTION ---
exports.getDiseaseReports = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role === 'farmer') filter.owner = req.user._id;
    if (req.query.farmId) filter.farm = req.query.farmId;
    if (req.query.zoneId) filter.zone = req.query.zoneId;

    const reports = await DiseaseReport.find(filter)
      .populate('farm', 'name')
      .populate('zone', 'name cropType')
      .populate('crop', 'name varietyName')
      .populate('reviewedBy', 'name specialization')
      .sort({ createdAt: -1 })
      .limit(40);

    return sendSuccess(res, reports);
  } catch (err) {
    next(err);
  }
};

exports.detectDisease = async (req, res, next) => {
  try {
    if (!req.file) return sendError(res, 'Please upload a crop leaf image (JPEG, PNG, or WEBP)', 400);
    const { zoneId, cropId } = req.body;
    if (!zoneId) return sendError(res, 'zoneId is required', 400);

    const zone = await FarmZone.findOne({ _id: zoneId, isDeleted: false });
    if (!zone) return sendError(res, 'Zone not found', 404);

    const access = await checkFarmOwnershipOrAccess(req.user, zone.farm);
    if (!access.allowed) return sendError(res, access.message, access.status);

    const crop = cropId ? await Crop.findById(cropId) : await Crop.findOne({ zone: zone._id, isDeleted: false });
    const filePath = path.join(__dirname, '../uploads', req.file.filename);
    const analysis = await analyzeLeafImage({ filePath, cropName: crop?.name || zone.cropType });

    const report = await DiseaseReport.create({
      farm: zone.farm,
      zone: zone._id,
      crop: crop?._id,
      owner: access.farm.owner,
      imageUrl: `/uploads/${req.file.filename}`,
      originalFilename: req.file.originalname,
      ...analysis,
    });

    const populated = await DiseaseReport.findById(report._id)
      .populate('farm', 'name')
      .populate('zone', 'name cropType')
      .populate('crop', 'name varietyName');

    await logAudit({ req, action: 'DISEASE_DETECTION', resourceType: 'DiseaseReport', resourceId: report._id });
    return sendSuccess(res, populated, 'Leaf image analysis completed', 201);
  } catch (err) {
    next(err);
  }
};

// --- WHAT-IF SIMULATION LAB ---
exports.getSimulations = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role === 'farmer') filter.owner = req.user._id;
    if (req.query.farmId) filter.farm = req.query.farmId;

    const sims = await Simulation.find(filter)
      .populate('farm', 'name')
      .populate('zone', 'name cropType soilType')
      .sort({ createdAt: -1 })
      .limit(30);

    return sendSuccess(res, sims);
  } catch (err) {
    next(err);
  }
};

exports.runSimulation = async (req, res, next) => {
  try {
    const { farmId, zoneId, name, scenarioType, parameters } = req.body;
    if (!farmId || !zoneId || !scenarioType) {
      return sendError(res, 'farmId, zoneId, and scenarioType are required', 400);
    }
    const access = await checkFarmOwnershipOrAccess(req.user, farmId);
    if (!access.allowed) return sendError(res, access.message, access.status);

    const sim = await runWhatIfSimulation({
      farmId,
      zoneId,
      ownerId: access.farm.owner,
      name,
      scenarioType,
      parameters,
    });
    const populated = await Simulation.findById(sim._id)
      .populate('farm', 'name')
      .populate('zone', 'name cropType soilType');

    await logAudit({ req, action: 'RUN_SIMULATION', resourceType: 'Simulation', resourceId: sim._id, details: { scenarioType } });
    return sendSuccess(res, populated, 'Virtual What-If simulation completed (farm records unchanged)', 201);
  } catch (err) {
    next(err);
  }
};

exports.getSimulationById = async (req, res, next) => {
  try {
    const sim = await Simulation.findById(req.params.id)
      .populate('farm', 'name')
      .populate('zone', 'name cropType soilType');
    if (!sim) return sendError(res, 'Simulation not found', 404);
    const access = await checkFarmOwnershipOrAccess(req.user, sim.farm._id);
    if (!access.allowed) return sendError(res, access.message, access.status);
    return sendSuccess(res, sim);
  } catch (err) {
    next(err);
  }
};

exports.compareSimulations = async (req, res, next) => {
  try {
    const { simulationIds } = req.body;
    if (!Array.isArray(simulationIds) || simulationIds.length < 2) {
      return sendError(res, 'Select at least 2 simulations to compare', 400);
    }

    const sims = await Simulation.find({
      _id: { $in: simulationIds },
      ...(req.user.role === 'farmer' ? { owner: req.user._id } : {}),
    })
      .populate('farm', 'name')
      .populate('zone', 'name cropType');

    return sendSuccess(res, {
      count: sims.length,
      simulations: sims,
      comparisonTable: sims.map((s) => ({
        id: s._id,
        name: s.name,
        scenarioType: s.scenarioType,
        zoneName: s.zone?.name,
        baselineYield: s.baseline.estimatedYieldTons,
        simulatedYield: s.simulated.estimatedYieldTons,
        simulatedMoisture: s.simulated.soilMoisture,
        simulatedStress: s.simulated.cropStressRiskPct,
        simulatedWaterLiters: s.simulated.waterConsumptionLiters,
        resourceEfficiencyPct: s.simulated.resourceEfficiencyPct,
      })),
    });
  } catch (err) {
    next(err);
  }
};

// --- WEATHER INTELLIGENCE ---
exports.getWeatherCurrent = async (req, res, next) => {
  try {
    const { farmId } = req.query;
    if (!farmId) return sendError(res, 'farmId query parameter is required', 400);
    const access = await checkFarmOwnershipOrAccess(req.user, farmId);
    if (!access.allowed) return sendError(res, access.message, access.status);

    const weather = await getCurrentWeatherForFarm(farmId);
    return sendSuccess(res, weather);
  } catch (err) {
    next(err);
  }
};

exports.getWeatherForecast = async (req, res, next) => {
  try {
    const { farmId } = req.query;
    if (!farmId) return sendError(res, 'farmId query parameter is required', 400);
    const access = await checkFarmOwnershipOrAccess(req.user, farmId);
    if (!access.allowed) return sendError(res, access.message, access.status);

    const forecast = await getWeatherForecastForFarm(farmId);
    return sendSuccess(res, forecast);
  } catch (err) {
    next(err);
  }
};

// --- AI FARMING ASSISTANT ---
exports.getConversations = async (req, res, next) => {
  try {
    const conversations = await Conversation.find({ user: req.user._id }).sort({ lastMessageAt: -1 }).limit(20);
    return sendSuccess(res, conversations);
  } catch (err) {
    next(err);
  }
};

exports.getConversationMessages = async (req, res, next) => {
  try {
    const conv = await Conversation.findOne({ _id: req.params.id, user: req.user._id });
    if (!conv) return sendError(res, 'Conversation not found', 404);
    const messages = await ConversationMessage.find({ conversation: conv._id }).sort({ createdAt: 1 });
    return sendSuccess(res, { conversation: conv, messages });
  } catch (err) {
    next(err);
  }
};

exports.askAssistant = async (req, res, next) => {
  try {
    const { question, farmId, zoneId, conversationId } = req.body;
    if (!question || !question.trim()) return sendError(res, 'Question cannot be empty', 400);

    let conv = conversationId
      ? await Conversation.findOne({ _id: conversationId, user: req.user._id })
      : null;

    if (!conv) {
      conv = await Conversation.create({
        user: req.user._id,
        farm: farmId || null,
        zone: zoneId || null,
        title: question.slice(0, 60),
      });
    }

    const userMsg = await ConversationMessage.create({
      conversation: conv._id,
      sender: 'user',
      content: question.trim(),
    });

    const aiRes = await generateAssistantResponse({
      userId: req.user._id,
      farmId,
      zoneId,
      question: question.trim(),
    });

    const botMsg = await ConversationMessage.create({
      conversation: conv._id,
      sender: 'assistant',
      content: aiRes.answer,
      providerUsed: aiRes.providerUsed,
      referencedRecords: aiRes.referencedRecords,
    });

    conv.lastMessageAt = new Date();
    await conv.save();

    return sendSuccess(res, { conversation: conv, userMessage: userMsg, assistantMessage: botMsg });
  } catch (err) {
    next(err);
  }
};
