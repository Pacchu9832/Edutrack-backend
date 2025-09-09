// displaying respected class students in teacher dashboard

const db = require('../db');

// GET /api/students/class/:className
exports.getStudentsByClass = async (req, res) => {
  const { className } = req.params;

  try {
    const [rows] = await db.query(
      `SELECT 
         s.id AS studentId,
         u.name,
         u.roll_number,
         s.class
       FROM students s
       JOIN users u ON s.user_id = u.id
       WHERE u.role = 'Student' AND s.class = ?`,
      [className]
    );

    res.status(200).json(rows);
  } catch (error) {
    console.error('Error fetching students:', error);
    res.status(500).json({ error: 'Failed to fetch students' });
  }
};