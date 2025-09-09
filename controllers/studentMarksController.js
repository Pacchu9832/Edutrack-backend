// controllers/studentMarksController.js
const db = require('../db'); // adjust path as needed

exports.getStudentMarks = async (req, res) => {
  console.log('getStudentMarks called for studentId:', req.params.studentId);
  const { studentId } = req.params;
  
  try {
    console.log('Student Marks Query:', `SELECT subject, exam, theory_mark, internal_mark, total_mark, status, CASE WHEN exam LIKE '%Internal%' THEN 25 WHEN exam LIKE '%Midterm%' THEN 100 WHEN exam LIKE '%Annual%' THEN 100 ELSE 100 END AS max_mark FROM marks WHERE student_id = ? ORDER BY exam, subject`);
    console.log('Params:', [studentId]);
    
    const [rows] = await db.query(
      `SELECT 
          subject, 
          exam, 
          theory_mark, 
          internal_mark, 
          total_mark, 
          status,
          CASE
            WHEN exam LIKE '%Internal%' THEN 25
            WHEN exam LIKE '%Midterm%' THEN 100
            WHEN exam LIKE '%Annual%' THEN 100
            ELSE 100
          END AS max_mark
        FROM marks
        WHERE student_id = ?
        ORDER BY exam, subject`,
      [studentId]
    );
    
    console.log('Student marks query result - rows found:', rows.length);
    if (rows.length > 0) {
      console.log('Sample marks found:', rows.slice(0, 2));
    }
    
    console.log('Student marks response sent successfully');
    res.json(rows);
  } catch (err) {
    console.error('=== STUDENT MARKS ERROR ===');
    console.error('Error details:', err);
    console.error('Error stack:', err.stack);
    console.error('=== STUDENT MARKS ERROR END ===');
    res.status(500).json({ error: 'Failed to fetch marks', details: err.message });
  }
};