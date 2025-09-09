const express = require('express');
const router = express.Router();
const studentMarksController = require('../controllers/studentMarksController');

// GET /api/student/:studentId/marks
router.get('/student/:studentId/marks', studentMarksController.getStudentMarks);

// GET /api/student-marks/:studentId - Alternative route for parent dashboard
router.get('/student-marks/:studentId', studentMarksController.getStudentMarks);

module.exports = router;
