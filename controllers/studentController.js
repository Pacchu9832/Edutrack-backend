const db = require('../db'); 
const { BASE_URL } = require('../config');
  // ✅ Import BASE_URL from config

/**
 * GET /api/student/profile/:userId
 * Fetch full student profile (joins users + students)
 */
exports.getStudentProfile = async (req, res) => {
  console.log('getStudentProfile called for userId:', req.params.userId);
  const { userId } = req.params;

  try {
    const [rows] = await db.query(
      `SELECT 
          u.id AS userId,
          u.username,
          u.name,
          u.email,
          u.phone,
          u.roll_number,
          s.class,
          DATE_FORMAT(s.dob, '%Y-%m-%d') AS dob,
          s.gender,
          s.address,
          s.blood_group,
          s.parent_name,
          s.parent_contact_no,
          s.parent_address,
          s.profile_image
       FROM users u
       JOIN students s ON s.user_id = u.id
       WHERE u.id = ? AND u.role = 'Student'`,
      [userId]
    );

    if (!rows.length) {
      console.log('No student found for userId:', userId);
      return res.status(404).json({ message: 'Student not found' });
    }

    const profile = rows[0];

    // ✅ Use BASE_URL instead of hardcoded IP
    profile.profile_image_url = profile.profile_image
      ? `${BASE_URL}/uploads/${profile.profile_image}`
      : null;

    res.json(profile);
  } catch (err) {
    console.error('=== STUDENT PROFILE ERROR ===');
    console.error(err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

/**
 * POST /api/student/add
 * Create student details + optional profile image
 */
exports.createStudent = async (req, res) => {
  const {
    user_id,
    class: studentClass,
    dob,
    gender,
    address,
    blood_group,
    parent_name,
    parent_contact_no,
    parent_address
  } = req.body;

  const profileImage = req.file ? req.file.filename : null;

  try {
    await db.query(
      `INSERT INTO students 
        (user_id, class, dob, gender, address, blood_group, 
         parent_name, parent_contact_no, parent_address, profile_image)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        user_id,
        studentClass,
        dob,
        gender,
        address,
        blood_group,
        parent_name,
        parent_contact_no,
        parent_address,
        profileImage
      ]
    );

    res.status(201).json({ message: 'Student created successfully' });
  } catch (error) {
    console.error('createStudent:', error);
    res.status(500).json({ message: 'Failed to create student' });
  }
};

/**
 * POST /api/admin/addStudent
 * Create a new user (role: Student) and student record in a transaction
 */
exports.addStudent = async (req, res) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // 1. Insert into users
    const [userResult] = await conn.query(
      `INSERT INTO users (name, username, roll_number, email, phone, password, role)
       VALUES (?, ?, ?, ?, ?, ?, 'Student')`,
      [
        req.body.name,
        req.body.username,
        req.body.roll_number,
        req.body.email,
        req.body.phone,
        req.body.password, // ⚠️ hash in production
      ]
    );
    const userId = userResult.insertId;

    // 2. Insert into students
    await conn.query(
      `INSERT INTO students
        (user_id, class, dob, gender, address, blood_group, parent_name, parent_contact_no, parent_address, profile_image)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        req.body.class,
        req.body.dob,
        req.body.gender,
        req.body.address,
        req.body.blood_group,
        req.body.parent_name,
        req.body.parent_contact_no,
        req.body.parent_address,
        req.body.profile_image || null,
      ]
    );

    await conn.commit();
    res.status(201).json({ message: "Student added successfully" });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
};

/**
 * POST /api/admin/addStudentWithImage
 * Create a new user (role: Student) + student record with image
 */
exports.addStudentWithImage = async (req, res) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [userResult] = await conn.query(
      `INSERT INTO users (name, username, roll_number, email, phone, password, role)
       VALUES (?, ?, ?, ?, ?, ?, 'Student')`,
      [
        req.body.name,
        req.body.username,
        req.body.roll_number,
        req.body.email,
        req.body.phone,
        req.body.password, // ⚠️ hash in production
      ]
    );
    const userId = userResult.insertId;

    await conn.query(
      `INSERT INTO students
        (user_id, class, dob, gender, address, blood_group, parent_name, parent_contact_no, parent_address, profile_image)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        req.body.class,
        req.body.dob,
        req.body.gender,
        req.body.address,
        req.body.blood_group,
        req.body.parent_name,
        req.body.parent_contact_no,
        req.body.parent_address,
        req.file ? req.file.filename : null,
      ]
    );

    await conn.commit();
    res.status(201).json({ message: "Student added successfully" });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
};
