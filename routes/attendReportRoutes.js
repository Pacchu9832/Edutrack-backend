const express = require('express');
const router = express.Router();
const attendReportController = require('../controllers/attendReportController');

router.get('/report', attendReportController.getAttendanceReport);
router.get('/detail', attendReportController.getAttendanceDetail);

module.exports = router;