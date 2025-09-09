

const db = require('../db');

// Upsert marks (insert or update)
exports.upsertMarks = async (req, res) => {
  try {
    const { className, subject, exam, marksList, teacherId } = req.body;
    for (const mark of marksList) {
      const { studentId, theoryMark, internalMark, totalMark, status } = mark;
      await db.query(
        `INSERT INTO marks (student_id, class_name, subject, exam, theory_mark, internal_mark, total_mark, status, teacher_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           theory_mark = VALUES(theory_mark),
           internal_mark = VALUES(internal_mark),
           total_mark = VALUES(total_mark),
           status = VALUES(status),
           teacher_id = VALUES(teacher_id),
           updated_at = CURRENT_TIMESTAMP`,
        [studentId, className, subject, exam, theoryMark, internalMark, totalMark, status, teacherId || 1]
      );
    }
    res.json({ message: 'Marks saved successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error saving marks' });
  }
};

// Get marks for a class, subject, and exam
exports.getMarks = async (req, res) => {
  try {
    const { className, subject, exam } = req.query;
    console.log('Fetching marks for:', { className, subject, exam });
    
    // Check if request is from admin panel (has specific headers or user agent)
    const isAdminPanel = req.headers['user-agent']?.includes('Mozilla') || req.headers['x-admin-panel'];
    
    if (isAdminPanel) {
      // Admin panel version with JOIN for student names
      const [marksRows] = await db.query(
        `SELECT m.*, u.name as student_name, u.roll_number
         FROM marks m 
         JOIN users u ON m.student_id = u.id 
         WHERE m.class_name = ? AND m.subject = ? AND m.exam = ? AND u.role = 'Student'
         ORDER BY u.roll_number`,
        [className, subject, exam]
      );
      
      const processedRows = marksRows.map(row => ({
        ...row,
        student_name: row.student_name || `Student ${row.student_id}`,
        roll_number: row.roll_number || `S${row.student_id}`
      }));
      
      console.log('Found marks (Admin Panel):', processedRows.length);
      res.json(processedRows);
    } else {
      // Flutter version - original structure without JOIN
      const [marksRows] = await db.query(
        `SELECT * FROM marks 
         WHERE class_name = ? AND subject = ? AND exam = ?
         ORDER BY student_id`,
        [className, subject, exam]
      );
      
      console.log('Found marks (Flutter):', marksRows.length);
      res.json(marksRows);
    }
  } catch (err) {
    console.error('Error fetching marks:', err.message);
    console.error('Stack trace:', err.stack);
    res.status(500).json({ message: 'Error fetching marks', error: err.message });
  }
};

// Delete marks
exports.deleteMarks = async (req, res) => {
  try {
    const { className, subject, exam, studentId } = req.query;
    
    if (studentId) {
      // Delete marks for a specific student
      await db.query(
        `DELETE FROM marks WHERE class_name = ? AND subject = ? AND exam = ? AND student_id = ?`,
        [className, subject, exam, studentId]
      );
    } else {
      // Delete all marks for the class, subject, and exam
      await db.query(
        `DELETE FROM marks WHERE class_name = ? AND subject = ? AND exam = ?`,
        [className, subject, exam]
      );
    }
    
    res.json({ message: 'Marks deleted successfully' });
  } catch (err) {
    console.error('Error deleting marks:', err);
    res.status(500).json({ message: 'Error deleting marks' });
  }
};
