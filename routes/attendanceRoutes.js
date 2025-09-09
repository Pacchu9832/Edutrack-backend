// const express = require('express');
// const router = express.Router();
// const attendanceController = require('../controllers/attendanceController');

// router.post('/mark', attendanceController.markAttendance);

// module.exports = router;


const express = require('express');
const router = express.Router();
const attendanceController = require('../controllers/attendanceController');

router.post('/mark', attendanceController.markAttendance);
router.patch('/edit', attendanceController.editAttendance);
router.get('/get', attendanceController.getAttendance);
router.get('/stats', attendanceController.getAttendanceStats);
router.get('/fetch', attendanceController.getAttendance); // Optional

module.exports = router;