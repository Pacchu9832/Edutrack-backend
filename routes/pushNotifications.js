const express = require('express');
const router = express.Router();
const PushNotificationController = require('../controllers/pushNotificationController');

// Register FCM token
router.post('/register-token', PushNotificationController.registerToken);

// Mark notification as read
router.post('/mark-read', PushNotificationController.markAsRead);

// Get user notifications
router.get('/user/:user_id', PushNotificationController.getUserNotifications);

// Update notification preferences
router.put('/preferences/:user_id', PushNotificationController.updatePreferences);

module.exports = router;
