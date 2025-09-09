const db = require('../db');

exports.getAllClasses = async (req, res) => {
  try {
    const [rows] = await db.query('SELECT DISTINCT class FROM students');
    res.status(200).json(rows.map(r => r.class));
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch classes' });
  }
};