// controllers/noticeController.js
const pool = require('../db');

// Helper to get student user_ids for class names
async function getStudentIdsByClasses(classList, conn) {
  if (!classList || classList.length === 0) return [];
  const [rows] = await conn.query(
    "SELECT user_id FROM students WHERE class IN (?)",
    [classList]
  );
  return rows.map(r => r.user_id);
}

// Helper to get parent user_ids for a list of student user ids
async function getParentIdsByStudentIds(studentIds, conn) {
  if (!studentIds || studentIds.length === 0) return [];
  const [rows] = await conn.query(
    "SELECT DISTINCT parent_user_id FROM parent_children WHERE student_user_id IN (?)",
    [studentIds]
  );
  return rows.map(r => r.parent_user_id);
}

exports.createNotice = async (req, res) => {
  const {
    sender_user_id,
    reason,
    message,
    notice_date,
    class_ids = [],
    student_user_ids = [],
    send_to_parents = false
  } = req.body;

  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    // Save notice
    const [noticeResult] = await conn.query(
      "INSERT INTO notices (sender_user_id, reason, message, notice_date, send_to_parents) VALUES (?, ?, ?, ?, ?)",
      [sender_user_id, reason, message, notice_date, !!send_to_parents]
    );
    const notice_id = noticeResult.insertId;

    // Collect all student user_ids (from classes + individuals) - deduped
    let studentSet = new Set();

    if (class_ids && class_ids.length > 0) {
      const ids = await getStudentIdsByClasses(class_ids, conn);
      ids.forEach(id => studentSet.add(id));
    }
    if (student_user_ids && student_user_ids.length > 0) {
      student_user_ids.forEach(id => studentSet.add(id));
    }
    const studentIdsArr = Array.from(studentSet);

    // Find parent user_ids if send_to_parents is true
    let parentIds = [];
    if (send_to_parents && studentIdsArr.length > 0) {
      parentIds = await getParentIdsByStudentIds(studentIdsArr, conn);
    }

    // Insert recipients
    for (let sid of studentIdsArr) {
      await conn.query(
        "INSERT INTO notice_recipients (notice_id, recipient_user_id, recipient_role) VALUES (?, ?, 'Student')",
        [notice_id, sid]
      );
    }
    for (let pid of parentIds) {
      await conn.query(
        "INSERT INTO notice_recipients (notice_id, recipient_user_id, recipient_role) VALUES (?, ?, 'Parent')",
        [notice_id, pid]
      );
    }

    await conn.commit();
    res.status(201).json({ success: true, notice_id, students: studentIdsArr, parents: parentIds });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ success: false, error: err.message });
  } finally {
    conn.release();
  }
};

exports.getNoticesByRecipient = async (req, res) => {
  const { user_id } = req.params;
  if (!user_id) return res.status(400).json({ error: "user_id required" });

  try {
    const [rows] = await pool.query(
      `SELECT n.*, nr.recipient_role
        FROM notice_recipients nr
        JOIN notices n ON nr.notice_id = n.id
        WHERE nr.recipient_user_id = ?
        ORDER BY n.created_at DESC`,
      [user_id]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
