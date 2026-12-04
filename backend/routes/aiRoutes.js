const express = require('express');
const router = express.Router();
const aiController = require('../controllers/aiController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { uploadImage } = require('../middleware/uploadMiddleware');

router.use(protect);

// AI Predictions
router.get('/ai/predictions', aiController.getPredictions);
router.post('/ai/predictions', aiController.createPredictionByType(null));
router.post('/ai/yield', aiController.createPredictionByType('crop_yield'));
router.post('/ai/soil-moisture', aiController.createPredictionByType('soil_moisture'));
router.post('/ai/crop-health', aiController.createPredictionByType('crop_health'));
router.post('/ai/irrigation-demand', aiController.createPredictionByType('irrigation_demand'));
router.post('/ai/disease-risk', aiController.createPredictionByType('disease_risk'));
router.post('/ai/crop-growth', aiController.createPredictionByType('crop_growth'));

// Disease Detection
router.get('/ai/disease-detection', aiController.getDiseaseReports);
router.post('/ai/disease-detection', authorize('farmer', 'admin'), uploadImage.single('image'), aiController.detectDisease);

// AI Farming Assistant
router.get('/ai/assistant/conversations', aiController.getConversations);
router.get('/ai/assistant/conversations/:id', aiController.getConversationMessages);
router.post('/ai/assistant/ask', aiController.askAssistant);

// What-If Simulation Lab
router.get('/simulations', aiController.getSimulations);
router.post('/simulations', authorize('farmer', 'admin'), aiController.runSimulation);
router.post('/simulations/compare', aiController.compareSimulations);
router.get('/simulations/:id', aiController.getSimulationById);

// Weather Intelligence
router.get('/weather/current', aiController.getWeatherCurrent);
router.get('/weather/forecast', aiController.getWeatherForecast);

module.exports = router;
