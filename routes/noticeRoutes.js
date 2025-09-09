// routes/noticeRoutes.js
const express = require('express');
const router = express.Router();
const noticeController = require('../controllers/noticeController');

// Create a new notice
router.post('/', noticeController.createNotice);

// Get all notices for a recipient (student or parent)
router.get('/by-recipient/:user_id', noticeController.getNoticesByRecipient);

module.exports = router;
