const PDFDocument = require('pdfkit');
const ExcelJS = require('exceljs');
const User = require('../models/User');
const Farm = require('../models/Farm');
const FarmZone = require('../models/FarmZone');
const Crop = require('../models/Crop');
const CropVariety = require('../models/CropVariety');
const SoilReading = require('../models/SoilReading');
const SensorDevice = require('../models/SensorDevice');
const IrrigationRecord = require('../models/IrrigationRecord');
const DiseaseReport = require('../models/DiseaseReport');
const Prediction = require('../models/Prediction');
const Simulation = require('../models/Simulation');
const Recommendation = require('../models/Recommendation');
const Notification = require('../models/Notification');
const ExpertReview = require('../models/ExpertReview');
const AuditLog = require('../models/AuditLog');
const SystemSetting = require('../models/SystemSetting');
const { checkFarmOwnershipOrAccess } = require('../middleware/authMiddleware');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { logAudit } = require('../utils/auditLogger');

// --- NOTIFICATIONS ---
exports.getNotifications = async (req, res, next) => {
  try {
    const notifications = await Notification.find({ user: req.user._id })
      .populate('farm', 'name')
      .populate('zone', 'name')
      .sort({ createdAt: -1 })
      .limit(60);

    const unreadCount = notifications.filter((n) => !n.isRead).length;
    return sendSuccess(res, { notifications, unreadCount });
  } catch (err) {
    next(err);
  }
};

exports.markNotificationRead = async (req, res, next) => {
  try {
    const notif = await Notification.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { isRead: true },
      { new: true }
    );
    if (!notif) return sendError(res, 'Notification not found', 404);
    return sendSuccess(res, notif);
  } catch (err) {
    next(err);
  }
};

exports.markAllNotificationsRead = async (req, res, next) => {
  try {
    await Notification.updateMany({ user: req.user._id, isRead: false }, { isRead: true });
    return sendSuccess(res, null, 'All notifications marked as read');
  } catch (err) {
    next(err);
  }
};

// --- REPORTS & EXPORTS (PDF / EXCEL) ---
async function buildReportPayload({ user, reportType = 'farm_performance', farmId, zoneId, startDate, endDate }) {
  const farmFilter = { isDeleted: false };
  if (user.role === 'farmer') farmFilter.owner = user._id;
  if (farmId) farmFilter._id = farmId;

  const farms = await Farm.find(farmFilter);
  const farmIds = farms.map((f) => f._id);

  const dateQuery = {};
  if (startDate) dateQuery.$gte = new Date(startDate);
  if (endDate) dateQuery.$lte = new Date(new Date(endDate).setHours(23, 59, 59, 999));
  const hasDate = Object.keys(dateQuery).length > 0;

  const zoneFilter = { farm: { $in: farmIds }, isDeleted: false };
  if (zoneId) zoneFilter._id = zoneId;
  const zones = await FarmZone.find(zoneFilter).populate('farm', 'name');

  let records = [];
  let columns = [];
  let summary = {};

  if (reportType === 'soil_health') {
    const q = { farm: { $in: farmIds }, ...(zoneId ? { zone: zoneId } : {}), ...(hasDate ? { recordedAt: dateQuery } : {}) };
    const rows = await SoilReading.find(q).populate('zone', 'name').sort({ recordedAt: -1 }).limit(100);
    columns = ['Date', 'Zone', 'Moisture (%)', 'Temp (°C)', 'pH', 'N-P-K (ppm)', 'Source'];
    records = rows.map((r) => ({
      Date: new Date(r.recordedAt).toLocaleDateString(),
      Zone: r.zone?.name || 'N/A',
      'Moisture (%)': r.moisture,
      'Temp (°C)': r.temperature,
      pH: r.ph,
      'N-P-K (ppm)': `${r.nitrogen}-${r.phosphorus}-${r.potassium}`,
      Source: r.source,
    }));
    summary = {
      readingsCount: rows.length,
      avgMoisture: rows.length ? Number((rows.reduce((s, r) => s + r.moisture, 0) / rows.length).toFixed(1)) : 0,
    };
  } else if (reportType === 'water_consumption' || reportType === 'irrigation_history') {
    const q = { farm: { $in: farmIds }, ...(zoneId ? { zone: zoneId } : {}), ...(hasDate ? { executedAt: dateQuery } : {}) };
    const rows = await IrrigationRecord.find(q).populate('zone', 'name').sort({ executedAt: -1 }).limit(100);
    columns = ['Date', 'Zone', 'Method', 'Volume (L)', 'Duration (min)', 'Efficiency (%)', 'Status'];
    records = rows.map((r) => ({
      Date: new Date(r.executedAt).toLocaleDateString(),
      Zone: r.zone?.name || 'N/A',
      Method: r.method,
      'Volume (L)': r.waterVolumeLiters,
      'Duration (min)': r.durationMinutes,
      'Efficiency (%)': r.efficiencyScore,
      Status: r.status,
    }));
    summary = {
      cyclesCount: rows.length,
      totalWaterLiters: rows.reduce((s, r) => s + r.waterVolumeLiters, 0),
    };
  } else if (reportType === 'ai_predictions') {
    const q = { farm: { $in: farmIds }, ...(zoneId ? { zone: zoneId } : {}), ...(hasDate ? { createdAt: dateQuery } : {}) };
    const rows = await Prediction.find(q).populate('zone', 'name').sort({ createdAt: -1 }).limit(60);
    columns = ['Date', 'Zone', 'Type', 'Model', 'Confidence/Range', 'Result'];
    records = rows.map((r) => ({
      Date: new Date(r.createdAt).toLocaleDateString(),
      Zone: r.zone?.name || 'N/A',
      Type: r.predictionType,
      Model: r.modelType,
      'Confidence/Range': r.confidenceOrRange,
      Result: JSON.stringify(r.predictedResult),
    }));
    summary = { predictionsCount: rows.length };
  } else if (reportType === 'disease_detection') {
    const q = { farm: { $in: farmIds }, ...(zoneId ? { zone: zoneId } : {}), ...(hasDate ? { createdAt: dateQuery } : {}) };
    const rows = await DiseaseReport.find(q).populate('zone', 'name').sort({ createdAt: -1 }).limit(50);
    columns = ['Date', 'Zone', 'Condition', 'Disease', 'Confidence', 'Expert Review'];
    records = rows.map((r) => ({
      Date: new Date(r.createdAt).toLocaleDateString(),
      Zone: r.zone?.name || 'N/A',
      Condition: r.predictedCondition,
      Disease: r.diseaseName,
      Confidence: r.confidence !== null ? `${Math.round(r.confidence * 100)}%` : 'N/A',
      'Expert Review': r.expertReviewStatus,
    }));
    summary = { reportsCount: rows.length };
  } else if (reportType === 'simulation_comparisons') {
    const q = { farm: { $in: farmIds }, ...(zoneId ? { zone: zoneId } : {}) };
    const rows = await Simulation.find(q).populate('zone', 'name').sort({ createdAt: -1 }).limit(40);
    columns = ['Date', 'Scenario', 'Zone', 'Base Yield (t)', 'Sim Yield (t)', 'Sim Moisture (%)', 'Stress Risk (%)'];
    records = rows.map((r) => ({
      Date: new Date(r.createdAt).toLocaleDateString(),
      Scenario: r.name,
      Zone: r.zone?.name || 'N/A',
      'Base Yield (t)': r.baseline?.estimatedYieldTons,
      'Sim Yield (t)': r.simulated?.estimatedYieldTons,
      'Sim Moisture (%)': r.simulated?.soilMoisture,
      'Stress Risk (%)': r.simulated?.cropStressRiskPct,
    }));
    summary = { simulationsCount: rows.length };
  } else {
    // Default: farm_performance / crop_growth / sensor_history
    columns = ['Farm', 'Zone', 'Crop', 'Stage', 'Area (ac)', 'Moisture (%)', 'Health (/100)', 'Risk'];
    records = zones.map((z) => ({
      Farm: z.farm?.name || 'N/A',
      Zone: z.name,
      Crop: z.cropType,
      Stage: z.growthStage,
      'Area (ac)': z.area,
      'Moisture (%)': z.twinState.soilMoisture,
      'Health (/100)': z.twinState.cropHealthScore,
      Risk: z.twinState.riskLevel,
    }));
    summary = {
      farmsCount: farms.length,
      zonesCount: zones.length,
      avgHealth: zones.length ? Math.round(zones.reduce((s, z) => s + z.twinState.cropHealthScore, 0) / zones.length) : 0,
      avgMoisture: zones.length ? Number((zones.reduce((s, z) => s + z.twinState.soilMoisture, 0) / zones.length).toFixed(1)) : 0,
    };
  }

  return { reportType, generatedAt: new Date(), summary, columns, records };
}

exports.getReports = async (req, res, next) => {
  try {
    const payload = await buildReportPayload({ user: req.user, ...req.query });
    return sendSuccess(res, payload);
  } catch (err) {
    next(err);
  }
};

exports.exportReport = async (req, res, next) => {
  try {
    const { format = 'pdf', reportType = 'farm_performance', farmId, zoneId, startDate, endDate } = req.query;
    const payload = await buildReportPayload({ user: req.user, reportType, farmId, zoneId, startDate, endDate });

    if (format === 'excel' || format === 'xlsx') {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet('AgriTwin Report');
      sheet.addRow([`AgriTwin AI Report - ${reportType.replace(/_/g, ' ').toUpperCase()}`]);
      sheet.addRow([`Generated: ${new Date().toLocaleString()}`]);
      sheet.addRow([]);
      sheet.addRow(payload.columns);
      payload.records.forEach((rec) => {
        sheet.addRow(payload.columns.map((c) => rec[c] ?? ''));
      });
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="agritwin-${reportType}.xlsx"`);
      await workbook.xlsx.write(res);
      return res.end();
    }

    // PDF export via PDFKit
    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="agritwin-${reportType}.pdf"`);
    doc.pipe(res);

    doc.fontSize(18).fillColor('#166534').text('AgriTwin AI – Farm Intelligence Report');
    doc.fontSize(11).fillColor('#64748B').text(`Type: ${reportType.replace(/_/g, ' ').toUpperCase()} | Generated: ${new Date().toLocaleString()}`);
    doc.moveDown(0.6);
    doc.fontSize(10).fillColor('#1E293B').text(`Summary: ${JSON.stringify(payload.summary)}`);
    doc.moveDown(1);

    if (payload.records.length === 0) {
      doc.text('No records matched the selected filters.');
    } else {
      payload.records.slice(0, 45).forEach((rec, idx) => {
        const line = payload.columns.map((c) => `${c}: ${rec[c] ?? '-'}`).join(' | ');
        doc.fontSize(9).fillColor('#1E293B').text(`${idx + 1}. ${line}`);
        doc.moveDown(0.25);
      });
    }

    doc.end();
  } catch (err) {
    next(err);
  }
};

// --- RECOMMENDATIONS ---
exports.getRecommendations = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role === 'farmer') filter.owner = req.user._id;
    if (req.query.farmId) filter.farm = req.query.farmId;

    const recs = await Recommendation.find(filter)
      .populate('farm', 'name')
      .populate('zone', 'name cropType')
      .populate('authoredBy', 'name role')
      .sort({ createdAt: -1 })
      .limit(50);
    return sendSuccess(res, recs);
  } catch (err) {
    next(err);
  }
};

exports.updateRecommendationStatus = async (req, res, next) => {
  try {
    const rec = await Recommendation.findById(req.params.id);
    if (!rec) return sendError(res, 'Recommendation not found', 404);
    if (req.user.role === 'farmer' && String(rec.owner) !== String(req.user._id)) {
      return sendError(res, 'Unauthorized', 403);
    }
    rec.status = req.body.status || 'implemented';
    if (rec.status === 'implemented') rec.implementedAt = new Date();
    await rec.save();
    return sendSuccess(res, rec, 'Recommendation status updated');
  } catch (err) {
    next(err);
  }
};

// --- EXPERT PANEL ---
exports.getExpertAssignedFarms = async (req, res, next) => {
  try {
    const filter =
      req.user.role === 'admin'
        ? { isDeleted: false }
        : {
            isDeleted: false,
            $or: [{ assignedExperts: req.user._id }, { _id: { $in: req.user.assignedFarms || [] } }],
          };
    const farms = await Farm.find(filter).populate('owner', 'name email phone location');
    const farmIds = farms.map((f) => f._id);

    const [zones, diseaseReports, predictions] = await Promise.all([
      FarmZone.find({ farm: { $in: farmIds }, isDeleted: false }),
      DiseaseReport.find({ farm: { $in: farmIds } })
        .populate('farm', 'name')
        .populate('zone', 'name cropType')
        .sort({ createdAt: -1 }),
      Prediction.find({ farm: { $in: farmIds } })
        .populate('farm', 'name')
        .populate('zone', 'name cropType')
        .sort({ createdAt: -1 })
        .limit(40),
    ]);

    return sendSuccess(res, { farms, zones, diseaseReports, predictions });
  } catch (err) {
    next(err);
  }
};

exports.getExpertReviews = async (req, res, next) => {
  try {
    const filter = req.user.role === 'expert' ? { expert: req.user._id } : {};
    const reviews = await ExpertReview.find(filter)
      .populate('farm', 'name')
      .populate('zone', 'name')
      .populate('farmer', 'name email')
      .populate('expert', 'name specialization')
      .sort({ createdAt: -1 })
      .limit(50);
    return sendSuccess(res, reviews);
  } catch (err) {
    next(err);
  }
};

exports.createExpertReview = async (req, res, next) => {
  try {
    const { farmId, zoneId, targetType, targetId, decision, correctedDiagnosis, notes, recommendationText } = req.body;
    const access = await checkFarmOwnershipOrAccess(req.user, farmId);
    if (!access.allowed) return sendError(res, access.message, access.status);

    const review = await ExpertReview.create({
      expert: req.user._id,
      farmer: access.farm.owner,
      farm: access.farm._id,
      zone: zoneId || null,
      targetType,
      targetId: targetId || null,
      decision,
      correctedDiagnosis: correctedDiagnosis || '',
      notes,
      recommendationText: recommendationText || '',
    });

    if (targetType === 'disease_report' && targetId) {
      await DiseaseReport.findByIdAndUpdate(targetId, {
        expertReviewStatus: decision === 'corrected' ? 'corrected' : decision === 'rejected' ? 'rejected' : 'verified',
        expertCorrectedDisease: correctedDiagnosis || '',
        expertNotes: notes,
        reviewedBy: req.user._id,
        reviewedAt: new Date(),
      });
    } else if (targetType === 'prediction' && targetId) {
      await Prediction.findByIdAndUpdate(targetId, {
        expertReviewStatus: decision === 'rejected' ? 'rejected' : 'approved',
        expertNotes: notes,
        reviewedBy: req.user._id,
        reviewedAt: new Date(),
      });
    }

    if (recommendationText) {
      await Recommendation.create({
        farm: access.farm._id,
        zone: zoneId || null,
        owner: access.farm.owner,
        authoredBy: req.user._id,
        source: 'EXPERT',
        category: 'General',
        priority: 'high',
        title: `Agronomist Advice from ${req.user.name}`,
        description: recommendationText,
        reasoning: notes,
      });
    }

    await Notification.create({
      user: access.farm.owner,
      farm: access.farm._id,
      zone: zoneId || null,
      type: 'expert_review',
      severity: 'info',
      title: `New Expert Review from ${req.user.name}`,
      message: notes.slice(0, 140),
    });

    const io = req.app.get('io');
    if (io) io.to(`user:${access.farm.owner}`).emit('notification:new', { title: `Expert Review from ${req.user.name}` });

    await logAudit({ req, action: 'EXPERT_REVIEW', resourceType: targetType, resourceId: targetId || farmId });
    return sendSuccess(res, review, 'Expert review recorded and shared with farmer', 201);
  } catch (err) {
    next(err);
  }
};

exports.createExpertRecommendation = async (req, res, next) => {
  try {
    const { farmId, zoneId, title, description, reasoning, category = 'General', priority = 'medium' } = req.body;
    const access = await checkFarmOwnershipOrAccess(req.user, farmId);
    if (!access.allowed) return sendError(res, access.message, access.status);

    const rec = await Recommendation.create({
      farm: access.farm._id,
      zone: zoneId || null,
      owner: access.farm.owner,
      authoredBy: req.user._id,
      source: 'EXPERT',
      category,
      priority,
      title,
      description,
      reasoning,
    });
    await logAudit({ req, action: 'EXPERT_RECOMMENDATION', resourceType: 'Recommendation', resourceId: rec._id });
    return sendSuccess(res, rec, 'Expert recommendation published', 201);
  } catch (err) {
    next(err);
  }
};

// --- ADMIN PANEL ---
exports.getAdminDashboard = async (req, res, next) => {
  try {
    const [totalUsers, totalFarmers, totalExperts, totalFarms, totalZones, activeSensors, totalSensors, totalPredictions, totalDiseaseReports, recentAuditLogs] =
      await Promise.all([
        User.countDocuments({ isDeleted: false }),
        User.countDocuments({ role: 'farmer', isDeleted: false }),
        User.countDocuments({ role: 'expert', isDeleted: false }),
        Farm.countDocuments({ isDeleted: false }),
        FarmZone.countDocuments({ isDeleted: false }),
        SensorDevice.countDocuments({ status: { $in: ['online', 'warning'] }, isDeleted: false }),
        SensorDevice.countDocuments({ isDeleted: false }),
        Prediction.countDocuments(),
        DiseaseReport.countDocuments(),
        AuditLog.find().sort({ createdAt: -1 }).limit(15),
      ]);

    return sendSuccess(res, {
      metrics: {
        totalUsers,
        totalFarmers,
        totalExperts,
        totalFarms,
        totalZones,
        activeSensors,
        totalSensors,
        totalPredictions,
        totalDiseaseReports,
      },
      recentAuditLogs,
    });
  } catch (err) {
    next(err);
  }
};

exports.adminGetUsers = async (req, res, next) => {
  try {
    const { role, search, isActive } = req.query;
    const filter = { isDeleted: false };
    if (role) filter.role = role;
    if (isActive !== undefined && isActive !== '') filter.isActive = isActive === 'true';
    if (search) {
      filter.$or = [{ name: new RegExp(search, 'i') }, { email: new RegExp(search, 'i') }];
    }
    const users = await User.find(filter).select('-password').populate('assignedFarms', 'name').sort({ createdAt: -1 });
    return sendSuccess(res, users);
  } catch (err) {
    next(err);
  }
};

exports.adminCreateUser = async (req, res, next) => {
  try {
    const { name, email, password, role = 'farmer', phone, location, specialization } = req.body;
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) return sendError(res, 'Email already registered', 409);

    const user = await User.create({ name, email, password, role, phone, location, specialization });
    await logAudit({ req, action: 'ADMIN_CREATE_USER', resourceType: 'User', resourceId: user._id });
    const clean = await User.findById(user._id).select('-password');
    return sendSuccess(res, clean, 'User created', 201);
  } catch (err) {
    next(err);
  }
};

exports.adminUpdateUser = async (req, res, next) => {
  try {
    const updates = { ...req.body };
    delete updates.password;
    const user = await User.findByIdAndUpdate(req.params.id, updates, { new: true }).select('-password');
    if (!user) return sendError(res, 'User not found', 404);

    if (Array.isArray(req.body.assignedFarms) && user.role === 'expert') {
      await Farm.updateMany({ assignedExperts: user._id }, { $pull: { assignedExperts: user._id } });
      await Farm.updateMany({ _id: { $in: req.body.assignedFarms } }, { $addToSet: { assignedExperts: user._id } });
    }

    await logAudit({ req, action: 'ADMIN_UPDATE_USER', resourceType: 'User', resourceId: user._id, details: updates });
    return sendSuccess(res, user, 'User updated');
  } catch (err) {
    next(err);
  }
};

exports.adminGetFarms = async (req, res, next) => {
  try {
    const farms = await Farm.find({ isDeleted: false }).populate('owner', 'name email').populate('assignedExperts', 'name email').sort({ createdAt: -1 });
    const zones = await FarmZone.find({ isDeleted: false });
    return sendSuccess(res, { farms, zones });
  } catch (err) {
    next(err);
  }
};

exports.adminGetSensors = async (req, res, next) => {
  try {
    const sensors = await SensorDevice.find({ isDeleted: false })
      .populate('farm', 'name')
      .populate('zone', 'name cropType twinState')
      .populate('owner', 'name email')
      .sort({ createdAt: -1 });
    return sendSuccess(res, sensors);
  } catch (err) {
    next(err);
  }
};

exports.adminManageModels = async (req, res, next) => {
  try {
    let settings = await SystemSetting.findOne({ key: 'global_config' });
    if (!settings) settings = await SystemSetting.create({ key: 'global_config' });

    if (req.method === 'PUT') {
      settings.aiModels = req.body.aiModels || settings.aiModels;
      await settings.save();
      await logAudit({ req, action: 'ADMIN_UPDATE_AI_MODELS', resourceType: 'SystemSetting', resourceId: settings._id });
    }

    const recentPredictions = await Prediction.find()
      .populate('farm', 'name')
      .populate('zone', 'name')
      .sort({ createdAt: -1 })
      .limit(20);

    return sendSuccess(res, { models: settings.aiModels, recentPredictions });
  } catch (err) {
    next(err);
  }
};

exports.adminManageSettings = async (req, res, next) => {
  try {
    let settings = await SystemSetting.findOne({ key: 'global_config' });
    if (!settings) settings = await SystemSetting.create({ key: 'global_config' });

    if (req.method === 'PUT') {
      const allowed = ['soilTypes', 'cropCategories', 'cropStages', 'thresholds', 'notificationsEnabled', 'simulatorDefaultIntervalSec'];
      allowed.forEach((k) => {
        if (req.body[k] !== undefined) settings[k] = req.body[k];
      });
      await settings.save();
      await logAudit({ req, action: 'ADMIN_UPDATE_SETTINGS', resourceType: 'SystemSetting', resourceId: settings._id });
    }

    const varieties = await CropVariety.find().sort({ name: 1 });
    return sendSuccess(res, { settings, varieties });
  } catch (err) {
    next(err);
  }
};

exports.adminSaveVariety = async (req, res, next) => {
  try {
    if (req.params.id) {
      const updated = await CropVariety.findByIdAndUpdate(req.params.id, req.body, { new: true });
      return sendSuccess(res, updated, 'Crop variety updated');
    }
    const created = await CropVariety.create(req.body);
    return sendSuccess(res, created, 'Crop variety created', 201);
  } catch (err) {
    next(err);
  }
};

exports.adminGetAuditLogs = async (req, res, next) => {
  try {
    const logs = await AuditLog.find().sort({ createdAt: -1 }).limit(100);
    return sendSuccess(res, logs);
  } catch (err) {
    next(err);
  }
};
