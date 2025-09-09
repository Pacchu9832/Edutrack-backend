// //teacher dashboard marking attendance


// const db = require('../db');

// // Mark attendance (POST)
// exports.markAttendance = async (req, res) => {
//   const { className, subject, periodNo, date, attendanceList, markedBy } = req.body;
//   try {
//     // Check if attendance already exists for this class, subject, period, date
//     const [check] = await db.query(
//       'SELECT 1 FROM attendance WHERE class=? AND subject=? AND period_no=? AND date=? LIMIT 1',
//       [className, subject, periodNo, date]
//     );
//     if (check.length > 0) {
//       return res.status(400).json({ message: 'Attendance already marked for this period.' });
//     }

//     console.log("Received periodNo:", periodNo);

//     // Insert attendance for each student
//     for (const record of attendanceList) {
//       await db.query(
//         'INSERT INTO attendance (student_id, class, subject, period_no, date, status, marked_by) VALUES (?, ?, ?, ?, ?, ?, ?)',
//         [record.studentId, className, subject, periodNo, date, record.status, markedBy]
//       );
//     }
//     res.json({ message: 'Attendance marked successfully.' });
//   } catch (err) {
//     if (err.code === 'ER_DUP_ENTRY') {
//       return res.status(400).json({ message: 'Attendance already marked for this period.' });
//     }
//     res.status(500).json({ message: 'Server error', error: err });
//   }
// };

// // Edit attendance (PATCH)
// exports.editAttendance = async (req, res) => {
//   const { className, subject, periodNo, date, attendanceList } = req.body;
//   try {
//     for (const record of attendanceList) {
//       await db.query(
//         'UPDATE attendance SET status=? WHERE student_id=? AND class=? AND subject=? AND period_no=? AND date=?',
//         [record.status, record.studentId, className, subject, periodNo, date]
//       );
//     }
//     res.json({ message: 'Attendance updated successfully.' });
//   } catch (err) {
//     res.status(500).json({ message: 'Server error', error: err });
//   }
// };

// // (Optional) Fetch attendance for a class/period/date
// exports.getAttendance = async (req, res) => {
//   const { className, subject, periodNo, date } = req.query;
//   try {
//     const [rows] = await db.query(
//       'SELECT * FROM attendance WHERE class=? AND subject=? AND period_no=? AND date=?',
//       [className, subject, periodNo, date]
//     );
//     res.json(rows);
//   } catch (err) {
//     res.status(500).json({ message: 'Server error', error: err });
//   }
// };



const db = require('../db');


// MARK Attendance (POST)
exports.markAttendance = async (req, res) => {
  const { className, subject, date, attendanceList, markedBy } = req.body;
  try {
    // Check if attendance already exists
    const [check] = await db.query(
      'SELECT 1 FROM attendance WHERE class=? AND subject=? AND date=? LIMIT 1',
      [className, subject, date]
    );
    if (check.length > 0) {
      return res.status(400).json({ message: 'Attendance already marked for this class, subject, and date.' });
    }

    // Insert attendance with default period_no = 1 for backward compatibility
    for (const record of attendanceList) {
      await db.query(
        'INSERT INTO attendance (student_id, class, subject, period_no, date, status, marked_by) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [record.studentId, className, subject, 1, date, record.status, markedBy]
      );
    }

    res.json({ message: 'Attendance marked successfully.' });
  } catch (err) {
    console.error('Error marking attendance:', err);
    res.status(500).json({ message: 'Server error', error: err });
  }
};

// EDIT Attendance (PATCH)
exports.editAttendance = async (req, res) => {
  const { className, subject, date, attendanceList } = req.body;
  try {
    for (const record of attendanceList) {
      await db.query(
        'UPDATE attendance SET status=? WHERE student_id=? AND class=? AND subject=? AND date=?',
        [record.status, record.studentId, className, subject, date]
      );
    }
    res.json({ message: 'Attendance updated successfully.' });
  } catch (err) {
    console.error('Error editing attendance:', err);
    res.status(500).json({ message: 'Server error', error: err });
  }
};

// GET Attendance with student name + roll_number
exports.getAttendance = async (req, res) => {
  const { className, subject, date } = req.query;
  try {
    console.log('GET attendance called', req.query);
    const [rows] = await db.query(
      `SELECT 
         a.student_id,
         u.name AS student_name,
         u.roll_number,
         s.class,
         a.status
       FROM attendance a
       JOIN students s ON a.student_id = s.id
       JOIN users u ON s.user_id = u.id
       WHERE a.class = ? AND a.subject = ? AND a.date = ?`,
      [className, subject, date]
    );
    console.log('Query finished, rows:', rows.length);
    res.json(rows);
  } catch (err) {
    console.error('Error fetching attendance:', err);
    res.status(500).json({ message: 'Server error', error: err });
  }
};

// GET Attendance Statistics
exports.getAttendanceStats = async (req, res) => {
  const { date } = req.query;
  try {
    console.log('GET attendance stats called for date:', date);
    
    // Get today's attendance statistics
    const [stats] = await db.query(
      `SELECT 
         COUNT(*) as total_records,
         SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) as present_count,
         SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END) as absent_count
       FROM attendance 
       WHERE DATE(date) = ?`,
      [date]
    );

    // Get total students count
    const [[totalStudents]] = await db.query(
      'SELECT COUNT(*) as total FROM users WHERE role = "Student"'
    );

    const result = {
      totalStudents: totalStudents.total,
      totalRecords: stats[0].total_records || 0,
      presentCount: stats[0].present_count || 0,
      absentCount: stats[0].absent_count || 0,
      attendancePercentage: totalStudents.total > 0 ? Math.round((stats[0].total_records || 0) / totalStudents.total * 100) : 0
    };

    console.log('Attendance stats result:', result);
    res.json(result);
  } catch (err) {
    console.error('Error fetching attendance stats:', err);
    res.status(500).json({ message: 'Server error', error: err });
  }
};
