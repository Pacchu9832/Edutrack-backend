
// routes/student.js
const express = require('express');
const router  = express.Router();
const { getStudentProfile, createStudent } = require('../controllers/studentController');

//const { getStudentProfile } = require('../controllers/studentController');
const upload = require('../middleware/upload');

// Upload student details + image
router.post('/add', upload.single('profile_image'), createStudent);

// /api/student/profile/:userId
router.get('/profile/:userId', getStudentProfile);

// Comprehensive student home screen endpoint
router.get('/dashboard/:userId', async (req, res) => {
  console.log('Student dashboard endpoint called for user:', req.params.userId);
  try {
    const { userId } = req.params;
    const db = require('../db');
    
    console.log('Fetching comprehensive student dashboard data for userId:', userId);
    
    // Get basic student info with profile details
    const [studentRows] = await db.query(
      `SELECT 
          u.id, u.name, u.email, u.username, u.roll_number,
          s.class, s.profile_image
       FROM users u
       LEFT JOIN students s ON s.user_id = u.id
       WHERE u.id = ? AND u.role = "Student"`,
      [userId]
    );
    
    if (!studentRows.length) {
      console.log('No student found for userId:', userId);
      return res.status(404).json({ message: 'Student not found' });
    }
    
    const student = studentRows[0];
    console.log('Student found:', { id: student.id, name: student.name, class: student.class });
    
    // Get recent attendance summary
    const [attendanceRows] = await db.query(
      `SELECT 
          COUNT(*) as total_classes,
          SUM(CASE WHEN status = 'Present' THEN 1 ELSE 0 END) as attended_classes
       FROM attendance 
       WHERE student_id = ? AND date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)`,
      [userId]
    );
    
    // Get recent marks
    const [marksRows] = await db.query(
      `SELECT subject, exam, total_mark, 
              CASE
                WHEN exam LIKE '%Internal%' THEN 25
                WHEN exam LIKE '%Midterm%' THEN 100
                WHEN exam LIKE '%Annual%' THEN 100
                ELSE 100
              END AS max_mark
       FROM marks 
       WHERE student_id = ? 
       ORDER BY id DESC 
       LIMIT 5`,
      [userId]
    );
    
    // Get pending leave requests
    const [leaveRows] = await db.query(
      `SELECT id, reason, start_date, end_date, parent_status, teacher_status
       FROM leave_requests 
       WHERE student_id = ? AND (parent_status = 'pending' OR teacher_status = 'pending')
       ORDER BY created_at DESC 
       LIMIT 3`,
      [userId]
    );
    
    // Get recent notices
    const [noticeRows] = await db.query(
      `SELECT id, reason, message, notice_date
       FROM notices 
       WHERE FIND_IN_SET(?, student_user_ids) > 0 OR class_ids LIKE CONCAT('%', ?, '%')
       ORDER BY created_at DESC 
       LIMIT 5`,
      [userId, student.class || '']
    );
    
    const dashboardData = {
      success: true,
      student: {
        ...student,
        profile_image_url: student.profile_image 
          ? `http://192.168.0.113:3000/uploads/${student.profile_image}`
          : null
      },
      attendance: {
        total_classes: attendanceRows[0]?.total_classes || 0,
        attended_classes: attendanceRows[0]?.attended_classes || 0,
        attendance_percentage: attendanceRows[0]?.total_classes > 0 
          ? Math.round((attendanceRows[0].attended_classes / attendanceRows[0].total_classes) * 100)
          : 0
      },
      recent_marks: marksRows,
      pending_leaves: leaveRows,
      recent_notices: noticeRows,
      message: 'Dashboard loaded successfully'
    };
    
    console.log('Dashboard data compiled successfully:', {
      student_name: student.name,
      attendance_data: dashboardData.attendance,
      marks_count: marksRows.length,
      leaves_count: leaveRows.length,
      notices_count: noticeRows.length
    });
    
    res.json(dashboardData);
  } catch (error) {
    console.error('=== STUDENT DASHBOARD ERROR ===');
    console.error('Error details:', error);
    console.error('Error stack:', error.stack);
    console.error('=== STUDENT DASHBOARD ERROR END ===');
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;
