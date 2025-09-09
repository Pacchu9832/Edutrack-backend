//student attendance report
const db = require('../db');

// Helper to get attendance report for a student and period
exports.getAttendanceReport = async (req, res) => {
  console.log('getAttendanceReport called');
  const { studentId, date, start, end, month, year } = req.query;
  let query = '';
  let params = [];

  if (date) {
    // For a specific date
    query = `SELECT subject, COUNT(*) as classes, SUM(status='Present') as attended
             FROM attendance
             WHERE student_id=? AND date=?
             GROUP BY subject`;
    params = [studentId, date];
  } else if (start && end) {
    // For a week (date range)
    query = `SELECT subject, COUNT(*) as classes, SUM(status='Present') as attended
             FROM attendance
             WHERE student_id=? AND date BETWEEN ? AND ?
             GROUP BY subject`;
    params = [studentId, start, end];
  } else if (month && year) {
    // For a month
    query = `SELECT subject, COUNT(*) as classes, SUM(status='Present') as attended
             FROM attendance
             WHERE student_id=? AND MONTH(date)=? AND YEAR(date)=?
             GROUP BY subject`;
    params = [studentId, month, year];
  } else if (year) {
    // For a year
    query = `SELECT subject, COUNT(*) as classes, SUM(status='Present') as attended
             FROM attendance
             WHERE student_id=? AND YEAR(date)=?
             GROUP BY subject`;
    params = [studentId, year];
  } else {
    return res.status(400).json({ message: 'Invalid parameters' });
  }

  try {
    console.log('Attendance Report Query:', query);
    console.log('Params:', params);
    const [rows] = await db.query(query, params);
    res.json(rows);
  } catch (err) {
    console.error('Attendance Report Error:', err);
    res.status(500).json({ message: 'Server error', error: err });
  }
};

exports.getAttendanceDetail = async (req, res) => {
  console.log('getAttendanceDetail called', req.query);
  const { studentId, subject, date, start, end, month, year } = req.query;
  let query = '';
  let params = [];

  if (date) {
    query = `SELECT a.date, a.period_no, t.start_time, t.end_time, a.status
             FROM attendance a
             JOIN timetable t ON a.class = t.class_name AND a.subject = t.subject AND a.period_no = t.period_no
             WHERE a.student_id=? AND a.subject=? AND a.date=?`;
    params = [studentId, subject, date];
  } else if (start && end) {
    query = `SELECT a.date, a.period_no, t.start_time, t.end_time, a.status
             FROM attendance a
             JOIN timetable t ON a.class = t.class_name AND a.subject = t.subject AND a.period_no = t.period_no
             WHERE a.student_id=? AND a.subject=? AND a.date BETWEEN ? AND ?`;
    params = [studentId, subject, start, end];
  } else if (month && year) {
    query = `SELECT a.date, a.period_no, t.start_time, t.end_time, a.status
             FROM attendance a
             JOIN timetable t ON a.class = t.class_name AND a.subject = t.subject AND a.period_no = t.period_no
             WHERE a.student_id=? AND a.subject=? AND MONTH(a.date)=? AND YEAR(a.date)=?`;
    params = [studentId, subject, month, year];
  } else if (year) {
    query = `SELECT a.date, a.period_no, t.start_time, t.end_time, a.status
             FROM attendance a
             JOIN timetable t ON a.class = t.class_name AND a.subject = t.subject AND a.period_no = t.period_no
             WHERE a.student_id=? AND a.subject=? AND YEAR(a.date)=?`;
    params = [studentId, subject, year];
  } else {
    return res.status(400).json({ message: 'Invalid parameters' });
  }

  try {
    const [rows] = await db.query(query, params);
    console.log('Detail rows:', rows);
    res.json(rows);
  } catch (err) {
    console.error('Attendance Detail Error:', err);
    res.status(500).json({ message: 'Server error', error: err });
  }
};