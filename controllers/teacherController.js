//teacher timetable dashboard

const db = require('../db');
const moment = require('moment-timezone');

// Ensure teacher_details table exists
(async function ensureTeacherDetailsTable() {
  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS teacher_details (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        gender VARCHAR(20),
        dob DATE,
        joining_date DATE,
        experience_years INT,
        qualification VARCHAR(255),
        address TEXT,
        emergency_contact VARCHAR(50),
        salary DECIMAL(10,2),
        profile_image VARCHAR(255),
        bio TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT fk_teacher_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // Ensure missing columns/indexes are present (for already existing tables)
    const [cols] = await db.query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS 
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'teacher_details'`
    );
    const columnNames = new Set(cols.map(c => c.COLUMN_NAME));

    if (!columnNames.has('profile_image')) {
      await db.query(`ALTER TABLE teacher_details ADD COLUMN profile_image VARCHAR(255) NULL AFTER salary`);
    }

    // Deduplicate existing rows by user_id before enforcing unique index
    const [dupes] = await db.query(
      `SELECT user_id, MAX(id) as keep_id
       FROM teacher_details
       GROUP BY user_id
       HAVING COUNT(*) > 1`
    );
    for (const row of dupes) {
      await db.query('DELETE FROM teacher_details WHERE user_id = ? AND id <> ?', [row.user_id, row.keep_id]);
    }

    // Ensure a unique index on user_id so upsert works
    const [idx] = await db.query(`SHOW INDEX FROM teacher_details WHERE Key_name = 'uq_teacher_user'`);
    if (!idx || idx.length === 0) {
      await db.query(`ALTER TABLE teacher_details ADD UNIQUE KEY uq_teacher_user (user_id)`);
    }
  } catch (err) {
    console.error('Failed to ensure teacher_details table:', err.message);
  }
})();

exports.getTodaySchedule = async (req, res) => {
  const teacherId = req.params.teacherId;
  const today = moment().tz("Asia/Kolkata").format('dddd').toLowerCase();

  console.log("📅 Requesting timetable for:", teacherId, today);

  try {
    const [rows] = await db.query(
      `SELECT class_name, day_of_week, period_no AS period_number, start_time, end_time, subject
       FROM timetable
       WHERE teacher_id = ? AND LOWER(day_of_week) = ?
       ORDER BY class_name, period_no`,
      [teacherId, today]
    );

    res.status(200).json(rows);
  } catch (err) {
    console.error("❌ DB ERROR:", err.message);
    res.status(500).json({ message: "Server error" });
  }
};

// Get schedule for a specific date (e.g., '2024-12-15')
exports.getScheduleByDate = async (req, res) => {
  const date = req.params.date;
  const teacherId = req.params.teacherId;

  console.log("📅 Requesting timetable for date:", date, "teacher:", teacherId);

  try {
    // Convert date to day of week
    const targetDate = moment(date);
    const dayOfWeek = targetDate.format('dddd').toLowerCase();

    console.log("📅 Day of week for date", date, ":", dayOfWeek);

    const [rows] = await db.query(
      `SELECT class_name, day_of_week, period_no AS period_number, start_time, end_time, subject
       FROM timetable
       WHERE teacher_id = ? AND LOWER(day_of_week) = ?
       ORDER BY class_name, period_no`,
      [teacherId, dayOfWeek]
    );

    console.log("📅 Found", rows.length, "classes for", dayOfWeek);
    res.status(200).json(rows);
  } catch (err) {
    console.error("❌ DB ERROR:", err.message);
    res.status(500).json({ message: "Server error" });
  }
};

// Get schedule for a specific day (e.g., 'monday', 'tuesday', etc.)
exports.getScheduleByDay = async (req, res) => {
  const teacherId = req.params.teacherId;
  const day = req.params.day.toLowerCase();

  try {
    const [rows] = await db.query(
      `SELECT class_name, day_of_week, period_no AS period_number, start_time, end_time, subject
       FROM timetable
       WHERE teacher_id = ? AND LOWER(day_of_week) = ?
       ORDER BY class_name, period_no`,
      [teacherId, day]
    );

    res.status(200).json(rows);
  } catch (err) {
    console.error("❌ DB ERROR:", err.message);
    res.status(500).json({ message: "Server error" });
  }
};

exports.getTeacherProfile = async (req, res) => {
  const teacherId = req.params.id;
  const [rows] = await db.query(
    'SELECT id, name, email, role, subject FROM users WHERE id = ? AND role = "Teacher"',
    [teacherId]
  );
  if (rows.length > 0) {
    res.json(rows[0]);
  } else {
    res.status(404).json({ message: "Teacher not found" });
  }
};

// Returns what subjects and which classes the teacher teaches from timetable
exports.getSubjectsAndClasses = async (req, res) => {
  const teacherId = req.params.teacherId;
  try {
    const [rows] = await db.query(
      `SELECT DISTINCT subject, class_name
       FROM timetable
       WHERE teacher_id = ?
       ORDER BY subject, class_name`,
      [teacherId]
    );
    res.json(rows);
  } catch (err) {
    console.error('getSubjectsAndClasses error:', err);
    res.status(500).json({ message: 'Failed to fetch teacher teaching info' });
  }
};

// Get full teacher details by joining users + teacher_details
exports.getTeacherDetails = async (req, res) => {
  const teacherId = req.params.teacherId;
  try {
    const [[user]] = await db.query(
      'SELECT id, name, email, phone, role, subject FROM users WHERE id=? AND role="Teacher"',
      [teacherId]
    );
    if (!user) {
      return res.status(404).json({ message: 'Teacher not found' });
    }

    const [[details]] = await db.query(
      'SELECT gender, dob, joining_date, experience_years, qualification, address, emergency_contact, salary, profile_image, bio FROM teacher_details WHERE user_id=?',
      [teacherId]
    );

    const result = {
      ...user,
      details: details || null
    };

    if (result.details && result.details.profile_image) {
      result.details.profile_image_url = `http://localhost:3000/uploads/${result.details.profile_image}`;
    } else if (result.details) {
      result.details.profile_image_url = null;
    }

    res.json(result);
  } catch (err) {
    console.error('getTeacherDetails error:', err);
    res.status(500).json({ message: 'Failed to fetch teacher details' });
  }
};

// Upsert teacher details (create or update)
exports.upsertTeacherDetails = async (req, res) => {
  const teacherId = req.params.teacherId;
  const {
    gender,
    dob,
    joining_date,
    experience_years,
    qualification,
    address,
    emergency_contact,
    salary,
    profile_image,
    bio,
  } = req.body;

  try {
    // Ensure teacher exists
    const [[user]] = await db.query('SELECT id FROM users WHERE id=? AND role="Teacher"', [teacherId]);
    if (!user) return res.status(404).json({ message: 'Teacher not found' });

    // 1) Find existing detail rows for this user
    const [existingRows] = await db.query('SELECT id FROM teacher_details WHERE user_id=? ORDER BY id DESC', [teacherId]);

    if (existingRows.length > 0) {
      // 1a) Keep the latest row and delete any older duplicates to prevent multiple rows per user
      const keepId = existingRows[0].id;
      if (existingRows.length > 1) {
        await db.query('DELETE FROM teacher_details WHERE user_id=? AND id <> ?', [teacherId, keepId]);
      }

      // 1b) Update the kept row
      await db.query(
        `UPDATE teacher_details
         SET gender=?, dob=?, joining_date=?, experience_years=?, qualification=?, address=?, emergency_contact=?, salary=?, profile_image=COALESCE(?, profile_image), bio=?
         WHERE id=?`,
        [gender || null, dob || null, joining_date || null, experience_years || null, qualification || null, address || null, emergency_contact || null, salary || null, profile_image || null, bio || null, keepId]
      );
    } else {
      // 2) No row yet → insert
      await db.query(
        `INSERT INTO teacher_details (user_id, gender, dob, joining_date, experience_years, qualification, address, emergency_contact, salary, profile_image, bio)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [teacherId, gender || null, dob || null, joining_date || null, experience_years || null, qualification || null, address || null, emergency_contact || null, salary || null, profile_image || null, bio || null]
      );
    }

    res.json({ message: 'Teacher details saved' });
  } catch (err) {
    console.error('upsertTeacherDetails error:', err);
    res.status(500).json({ message: 'Failed to save teacher details' });
  }
};

// Upload profile image file and save filename in teacher_details
exports.uploadTeacherProfileImage = async (req, res) => {
  const teacherId = req.params.teacherId;
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    // Prefer UPDATE if a row exists; fall back to INSERT otherwise
    const [rows] = await db.query('SELECT id FROM teacher_details WHERE user_id = ? ORDER BY id DESC', [teacherId]);
    if (rows.length > 0) {
      const keepId = rows[0].id;
      // Remove any duplicates beyond the most recent
      if (rows.length > 1) {
        await db.query('DELETE FROM teacher_details WHERE user_id=? AND id <> ?', [teacherId, keepId]);
      }
      await db.query('UPDATE teacher_details SET profile_image = ? WHERE id = ?', [req.file.filename, keepId]);
    } else {
      await db.query('INSERT INTO teacher_details (user_id, profile_image) VALUES (?, ?)', [teacherId, req.file.filename]);
    }

    res.json({
      message: 'Profile image uploaded',
      filename: req.file.filename,
      url: `http://localhost:3000/uploads/${req.file.filename}`,
    });
  } catch (err) {
    console.error('uploadTeacherProfileImage error:', err);
    res.status(500).json({ message: 'Failed to upload profile image' });
  }
};