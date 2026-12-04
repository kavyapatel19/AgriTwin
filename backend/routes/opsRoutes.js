const express = require('express');
const router = express.Router();
const opsController = require('../controllers/opsController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.use(protect);

// Notifications & Recommendations
router.get('/notifications', opsController.getNotifications);
router.put('/notifications/read-all', opsController.markAllNotificationsRead);
router.put('/notifications/:id/read', opsController.markNotificationRead);

router.get('/recommendations', opsController.getRecommendations);
router.put('/recommendations/:id', opsController.updateRecommendationStatus);

// Reports
router.get('/reports', opsController.getReports);
router.get('/reports/export', opsController.exportReport);

// Expert Panel
router.get('/expert/assigned-farms', authorize('expert', 'admin'), opsController.getExpertAssignedFarms);
router.get('/expert/reviews', authorize('expert', 'admin'), opsController.getExpertReviews);
router.post('/expert/reviews', authorize('expert', 'admin'), opsController.createExpertReview);
router.post('/expert/recommendations', authorize('expert', 'admin'), opsController.createExpertRecommendation);

// Admin Panel
router.get('/admin/dashboard', authorize('admin'), opsController.getAdminDashboard);
router.get('/admin/users', authorize('admin'), opsController.adminGetUsers);
router.post('/admin/users', authorize('admin'), opsController.adminCreateUser);
router.put('/admin/users/:id', authorize('admin'), opsController.adminUpdateUser);
router.get('/admin/farms', authorize('admin'), opsController.adminGetFarms);
router.get('/admin/sensors', authorize('admin'), opsController.adminGetSensors);
router.get('/admin/models', authorize('admin'), opsController.adminManageModels);
router.put('/admin/models', authorize('admin'), opsController.adminManageModels);
router.get('/admin/settings', authorize('admin'), opsController.adminManageSettings);
router.put('/admin/settings', authorize('admin'), opsController.adminManageSettings);
router.post('/admin/varieties', authorize('admin'), opsController.adminSaveVariety);
router.put('/admin/varieties/:id', authorize('admin'), opsController.adminSaveVariety);
router.get('/admin/audit-logs', authorize('admin'), opsController.adminGetAuditLogs);

module.exports = router;
