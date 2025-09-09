const db = require('../db'); // Your MySQL connection
const cors = require('cors');

// Add this function to your controller file
exports.getParentOfStudent = async (req, res) => {
  const { studentId } = req.params;
  const [rows] = await db.execute(
    'SELECT parent_user_id FROM parent_children WHERE student_user_id = ?', [studentId]
  );
  if (rows.length) {
    res.json({ parent_id: rows[0].parent_user_id });
  } else {
    res.status(404).json({ error: 'Parent not found' });
  }
};

// Student submits a leave request
exports.createLeaveRequest = async (req, res) => {
  try {
    const { student_id, from_date, to_date, reason } = req.body;

    // 1. Find parent_id for this student
    const [parentRow] = await db.execute(
      'SELECT parent_user_id FROM parent_children WHERE student_user_id = ?', [student_id]
    );
    const parent_id = parentRow.length ? parentRow[0].parent_user_id : null;

    // 1. Get the student's class from the students table
    const [studentRow] = await db.execute(
      'SELECT class FROM students WHERE user_id = ?', [student_id]
    );
    const studentClass = studentRow.length ? studentRow[0].class : null;

    // 2. Find the class teacher for this class
    let teacher_id = null;
    if (studentClass) {
      const [teacherRow] = await db.execute(
        'SELECT teacher_id FROM timetable WHERE class_name = ? AND subject = "Class Teacher" LIMIT 1', [studentClass]
      );
      teacher_id = teacherRow.length ? teacherRow[0].teacher_id : null;
    }

    // 3. Insert leave request with correct parent_id and teacher_id, set default status to 'pending'
    const [result] = await db.execute(
      `INSERT INTO leave_requests (student_id, parent_id, teacher_id, from_date, to_date, reason, parent_status, teacher_status)
       VALUES (?, ?, ?, ?, ?, ?, 'pending', 'pending')`,
      [student_id, parent_id, teacher_id, from_date, to_date, reason]
    );
    res.status(201).json({ success: true, id: result.insertId });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// Get leave requests (filtered by role)
exports.getLeaveRequests = async (req, res) => {
  try {
    const { student_id, parent_id, teacher_id, parent_status, teacher_status } = req.query;
    let sql = `
      SELECT leave_requests.*, users.name AS student_name
      FROM leave_requests
      LEFT JOIN students ON leave_requests.student_id = students.user_id
      LEFT JOIN users ON leave_requests.student_id = users.id
      WHERE 1=1
    `;
    const params = [];
    if (student_id) { sql += ' AND leave_requests.student_id=?'; params.push(student_id); }
    if (parent_id) { sql += ' AND leave_requests.parent_id=?'; params.push(parent_id); }
    if (teacher_id) { sql += ' AND leave_requests.teacher_id=?'; params.push(teacher_id); }
    if (parent_status) { 
      if (parent_status === 'pending') {
        sql += ' AND (leave_requests.parent_status=? OR leave_requests.parent_status IS NULL)'; 
        params.push(parent_status); 
      } else {
        sql += ' AND leave_requests.parent_status=?'; 
        params.push(parent_status); 
      }
    }
    if (teacher_status) { 
      if (teacher_status === 'pending') {
        sql += ' AND (leave_requests.teacher_status=? OR leave_requests.teacher_status IS NULL)'; 
        params.push(teacher_status); 
      } else {
        sql += ' AND leave_requests.teacher_status=?'; 
        params.push(teacher_status); 
      }
    }
    const [rows] = await db.execute(sql, params);
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// Only allow parent to approve/reject their own child's leave
exports.parentDecision = async (req, res) => {
  const { id } = req.params;
  const { status, parent_id } = req.body;
  console.log('parentDecision called with:', { id, status, parent_id });

  try {
    // Check that this leave belongs to this parent
    const [[leave]] = await db.execute(
      'SELECT parent_id FROM leave_requests WHERE id = ?', [id]
    );
    console.log('Leave found:', leave);

    if (!leave || leave.parent_id !== parent_id) {
      console.log('Not authorized: parent_id mismatch');
      return res.status(403).json({ success: false, error: 'Not authorized' });
    }

    // Update the leave status
    await db.execute(
      `UPDATE leave_requests SET parent_status=?, parent_decision_at=NOW() WHERE id=?`,
      [status, id]
    );
    console.log('Leave status updated successfully');
    res.json({ success: true });
  } catch (err) {
    console.error('Error in parentDecision:', err);
    res.status(500).json({ success: false, error: err.message });
  }
};

// Teacher approves/rejects
exports.teacherDecision = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body; // 'approved' or 'rejected'
    // Only allow if parent_status is approved
    const [[leave]] = await db.execute(
      `SELECT parent_status FROM leave_requests WHERE id=?`, [id]
    );
    if (!leave || leave.parent_status !== 'approved') {
      return res.status(400).json({ success: false, error: 'Parent must approve first' });
    }
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ success: false, error: 'Invalid status' });
    }
    await db.execute(
      `UPDATE leave_requests SET teacher_status=?, teacher_decision_at=NOW() WHERE id=?`,
      [status, id]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};
