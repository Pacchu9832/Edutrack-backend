// const express = require('express');
// const cors = require('cors');
// const bodyParser = require('body-parser');
// const authRoutes = require('./routes/auth');
// const studentRoutes = require('./routes/student');
// const teacherRoutes = require('./routes/teacherRoutes');
// const studentClassRoutes = require('./routes/studentRoutes');
// const attendanceRoutes = require('./routes/attendanceRoutes');
// const attendReportRoutes = require('./routes/attendReportRoutes');
// const marksRoutes = require('./routes/marks');
// const parentRoutes = require('./routes/parentRoutes');
// const studentMarksRoutes = require('./routes/studentMarks');
// const leaveRequestRoutes = require('./routes/leaveRequestRoutes');
// const adminAuth = require('./middleware/auth');
// const adminRoutes = require('./routes/admin');
// const noticeRoutes = require('./routes/noticeRoutes');
// const pushNotificationRoutes = require('./routes/pushNotifications');
// const path = require('path');
// const classRoutes = require('./routes/classRoutes');
// const allStudentsRoutes = require('./routes/allStudentsRoutes');
// const publicAdminRoutes = require('./routes/publicAdmin');

// const app = express();
// app.use(cors());
// app.use(bodyParser.json());

// // Add request logging middleware
// app.use((req, res, next) => {
//   console.log(`\n=== INCOMING REQUEST ===`);
//   console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
//   console.log('Headers:', req.headers);
//   console.log('Body:', req.body);
//   console.log('========================\n');
//   next();
// });

// app.use('/api/student', require('./routes/student'));
// app.use('/api/auth', authRoutes);

// app.use('/api/student', studentRoutes);
// app.use('/uploads', express.static('uploads'));// to serve image files
// app.use('/api/teacher', teacherRoutes);
// app.use('/api/students', studentClassRoutes);
// app.use('/api/attendance', attendanceRoutes);
// app.use('/api/attendancereport', attendReportRoutes);
// app.use('/api/attendance', attendReportRoutes);
// app.use('/api/marks', marksRoutes);
// app.use('/api/parent', parentRoutes);
// app.use('/api', studentMarksRoutes);
// app.use('/api/leave-requests', leaveRequestRoutes);
// app.use('/api/admin', adminAuth, adminRoutes);
// app.use('/api/admin/public', require('./routes/admin')); // Public admin routes without auth
// app.use('/api/notices', noticeRoutes);
// app.use('/api/push-notifications', pushNotificationRoutes);
// app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
// app.use('/api/classes', classRoutes);
// app.use('/api/allstudents', allStudentsRoutes);
// app.use('/api/public-admin', publicAdminRoutes);

// // Simple test endpoint
// app.get('/test', (req, res) => {
//   console.log('TEST ENDPOINT HIT - Server is reachable!');
//   res.json({ message: 'Server is working!', timestamp: new Date().toISOString() });
// });

// const PORT = 3000;
// app.listen(PORT, '0.0.0.0', () => {
//   console.log(`Server running on port ${PORT}`);
// });



const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');

// Routes
const authRoutes = require('./routes/auth');
const studentRoutes = require('./routes/student');
const teacherRoutes = require('./routes/teacherRoutes');
const studentClassRoutes = require('./routes/studentRoutes');
const attendanceRoutes = require('./routes/attendanceRoutes');
const attendReportRoutes = require('./routes/attendReportRoutes');
const marksRoutes = require('./routes/marks');
const parentRoutes = require('./routes/parentRoutes');
const studentMarksRoutes = require('./routes/studentMarks');
const leaveRequestRoutes = require('./routes/leaveRequestRoutes');
const adminAuth = require('./middleware/auth');
const adminRoutes = require('./routes/admin');
const noticeRoutes = require('./routes/noticeRoutes');
const pushNotificationRoutes = require('./routes/pushNotifications');
const classRoutes = require('./routes/classRoutes');
const allStudentsRoutes = require('./routes/allStudentsRoutes');
const publicAdminRoutes = require('./routes/publicAdmin');

const app = express();
app.use(cors());
app.use(bodyParser.json());

// === Request logging middleware ===
app.use((req, res, next) => {
  console.log(`\n=== INCOMING REQUEST ===`);
  console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
  console.log('Headers:', req.headers);
  console.log('Body:', req.body);
  console.log('========================\n');
  next();
});

// === Routes ===
app.use('/api/student', studentRoutes);
app.use('/api/auth', authRoutes);
app.use('/uploads', express.static('uploads')); // Serve uploaded files
app.use('/api/teacher', teacherRoutes);
app.use('/api/students', studentClassRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/attendancereport', attendReportRoutes);
app.use('/api/marks', marksRoutes);
app.use('/api/parent', parentRoutes);
app.use('/api', studentMarksRoutes);
app.use('/api/leave-requests', leaveRequestRoutes);
app.use('/api/admin', adminAuth, adminRoutes);
app.use('/api/admin/public', require('./routes/admin')); // Public admin routes without auth
app.use('/api/notices', noticeRoutes);
app.use('/api/push-notifications', pushNotificationRoutes);
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/api/classes', classRoutes);
app.use('/api/allstudents', allStudentsRoutes);
app.use('/api/public-admin', publicAdminRoutes);

// === Test endpoint ===
app.get('/test', (req, res) => {
  console.log('TEST ENDPOINT HIT - Server is reachable!');
  res.json({ message: 'Server is working!', timestamp: new Date().toISOString() });
});

// 🚀 IMPORTANT: Do NOT call app.listen()
// Vercel will handle listening automatically
module.exports = app;
