const db = require('../db');

// GET /api/allstudents
exports.getAllStudents = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT s.user_id, u.name, s.class
       FROM students s
       JOIN users u ON s.user_id = u.id
       WHERE u.role = 'Student'`
    );
    res.status(200).json(rows);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch students' });
  }
};