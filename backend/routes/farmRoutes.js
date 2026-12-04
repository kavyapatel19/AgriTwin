const express = require('express');
const router = express.Router();
const farmController = require('../controllers/farmController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { uploadImage } = require('../middleware/uploadMiddleware');
const { farmValidator, zoneValidator, validateRequest } = require('../validators/commonValidators');

router.use(protect);

router.get('/dashboard/summary', farmController.getFarmerDashboardSummary);
router.get('/', farmController.getFarms);
router.post('/', authorize('farmer', 'admin'), uploadImage.single('image'), farmValidator, validateRequest, farmController.createFarm);
router.get('/:id', farmController.getFarmById);
router.put('/:id', authorize('farmer', 'admin'), uploadImage.single('image'), farmController.updateFarm);
router.delete('/:id', authorize('farmer', 'admin'), farmController.deleteFarm);

router.get('/:id/zones', farmController.getFarmZones);
router.post('/:id/zones', authorize('farmer', 'admin'), zoneValidator, validateRequest, farmController.createFarmZone);
router.put('/zones/:zoneId', authorize('farmer', 'admin'), farmController.updateFarmZone);
router.delete('/zones/:zoneId', authorize('farmer', 'admin'), farmController.deleteFarmZone);

router.get('/:id/replay', farmController.getHistoricalReplay);

module.exports = router;
