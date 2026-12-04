const express = require('express');
const router = express.Router();
const cropController = require('../controllers/cropController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.use(protect);

// Crops & Varieties
router.get('/crop-varieties', cropController.getCropVarieties);
router.get('/crops', cropController.getCrops);
router.post('/crops', authorize('farmer', 'admin'), cropController.createCrop);
router.post('/zones/:id/crops', authorize('farmer', 'admin'), cropController.createCrop);
router.get('/crops/:id', cropController.getCropById);
router.put('/crops/:id', authorize('farmer', 'admin'), cropController.updateCrop);
router.post('/crops/:id/activities', authorize('farmer', 'admin'), cropController.addCropActivity);

// Soil & Nutrients
router.get('/soil/readings', cropController.getSoilReadings);
router.post('/soil/readings', authorize('farmer', 'admin'), cropController.createSoilReading);
router.get('/nutrients/analysis', cropController.getNutrientAnalysis);
router.post('/fertilizers', authorize('farmer', 'admin'), cropController.createFertilizerRecord);

// Crop Health
router.get('/crop-health', cropController.getCropHealthRecords);
router.post('/crop-health', authorize('farmer', 'admin'), cropController.createCropHealthRecord);

// Irrigation
router.get('/irrigation', cropController.getIrrigationRecords);
router.post('/irrigation', authorize('farmer', 'admin'), cropController.createIrrigationRecord);
router.get('/irrigation/recommendations', cropController.getIrrigationRecommendations);

// Sensors & Simulator
router.get('/sensors', cropController.getSensors);
router.post('/sensors', authorize('farmer', 'admin'), cropController.createSensor);
router.post('/sensors/simulator', authorize('farmer', 'admin'), cropController.controlSensorSimulator);
router.get('/sensors/:id/readings', cropController.getSensorReadings);
router.post('/sensors/:id/telemetry', cropController.ingestHttpTelemetry);

module.exports = router;
