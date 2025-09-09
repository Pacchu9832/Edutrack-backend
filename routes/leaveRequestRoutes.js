const express = require('express');
const router = express.Router();
const leaveRequestController = require('../controllers/leaveRequestController');

// Add this line to define the route
router.get('/parent-of-student/:studentId', leaveRequestController.getParentOfStudent);

// Student submits leave
router.post('/', leaveRequestController.createLeaveRequest);

// Get leave requests (for student, parent, or teacher)
router.get('/', leaveRequestController.getLeaveRequests);

// Parent approves/rejects
router.patch('/:id/parent', leaveRequestController.parentDecision);

// Teacher approves/rejects
router.patch('/:id/teacher', leaveRequestController.teacherDecision);

module.exports = router;
