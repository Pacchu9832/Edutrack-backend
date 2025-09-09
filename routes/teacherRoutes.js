const express = require('express');
const router = express.Router();
const teacherController = require('../controllers/teacherController');
const upload = require('../middleware/upload');

router.get('/schedule/today/:teacherId', teacherController.getTodaySchedule);
router.get('/schedule/:date/:teacherId', teacherController.getScheduleByDate);
router.get('/schedule/:teacherId/:day', teacherController.getScheduleByDay);

// Teacher profile and teaching overview
router.get('/profile/:id', teacherController.getTeacherProfile);
router.get('/subjects-classes/:teacherId', teacherController.getSubjectsAndClasses);
router.get('/details/:teacherId', teacherController.getTeacherDetails);
router.put('/details/:teacherId', teacherController.upsertTeacherDetails);
router.post('/details/:teacherId/profile-image', upload.single('profile_image'), teacherController.uploadTeacherProfileImage);

// Simple dashboard endpoint for testing
router.get('/dashboard/:teacherId', async (req, res) => {
  console.log('Teacher dashboard endpoint called for teacher:', req.params.teacherId);
  try {
    const { teacherId } = req.params;
    
    // Basic teacher info
    const [userRows] = await require('../db').query(
      'SELECT id, name, email, role FROM users WHERE id = ? AND role = "Teacher"',
      [teacherId]
    );
    
    if (!userRows.length) {
      return res.status(404).json({ message: 'Teacher not found' });
    }
    
    const teacher = userRows[0];
    
    // Return basic dashboard data
    res.json({
      success: true,
      teacher: teacher,
      message: 'Teacher dashboard loaded successfully'
    });
  } catch (error) {
    console.error('Teacher dashboard error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;
