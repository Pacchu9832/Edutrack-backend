const express = require('express');
const router = express.Router();
const db = require('../db');
const bcrypt = require('bcrypt');
const upload = require('../middleware/upload');

// Import all needed controller functions
const { addStudent, addStudentWithImage } = require('../controllers/studentController');

const auth = require('../middleware/auth');

// Routes for adding a student with image upload
router.post('/addStudentWithImage', auth, upload.single('profile_image'), addStudentWithImage);

// Create a new Teacher (users + teacher_details) with optional profile image
router.post('/teachers', auth, upload.single('profile_image'), async (req, res) => {
  const {
    name,
    email,
    username,
    phone,
    password,
    subject,
    experience, // years
    qualification,
    address,
    gender,
    dob,
    joining_date,
    salary,
    emergency_contact,
    bio
  } = req.body;

  const profile_image = req.file ? req.file.filename : null;

  let conn;
  try {
    conn = await db.getConnection();
    await conn.beginTransaction();

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Insert into users
    const [userResult] = await conn.query(
      'INSERT INTO users (name, email, username, phone, password, role, subject) VALUES (?, ?, ?, ?, ?, "Teacher", ?)',
      [name, email, username || null, phone || null, hashedPassword, subject || null]
    );
    const userId = userResult.insertId;

    // Insert into teacher_details
    await conn.query(
      `INSERT INTO teacher_details (user_id, gender, dob, joining_date, experience_years, qualification, address, emergency_contact, salary, profile_image, bio)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        gender || null,
        dob || null,
        joining_date || null,
        experience || null,
        qualification || null,
        address || null,
        emergency_contact || null,
        salary || null,
        profile_image || null,
        bio || null
      ]
    );

    await conn.commit();
    res.status(201).json({ message: 'Teacher created', userId });
  } catch (err) {
    if (conn) await conn.rollback();
    console.error('Failed to create teacher:', err);
    res.status(500).json({ message: 'Failed to create teacher' });
  } finally {
    if (conn) conn.release();
  }
});

// Get dashboard stats (students, teachers count, etc.)
router.get('/stats', async (req, res) => {
  try {
    const [[{ studentCount }]] = await db.query('SELECT COUNT(*) as studentCount FROM users WHERE role="Student"');
    const [[{ teacherCount }]] = await db.query('SELECT COUNT(*) as teacherCount FROM users WHERE role="Teacher"');
    const [[{ parentCount }]] = await db.query('SELECT COUNT(*) as parentCount FROM users WHERE role="Parent"');
    const [[{ adminCount }]] = await db.query('SELECT COUNT(*) as adminCount FROM users WHERE role="Admin"');
    res.json({ studentCount, teacherCount, parentCount, adminCount });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch stats' });
  }
});

// Get all users (students, parents, teachers, admins)
router.get('/users', async (req, res) => {
  try {
    const [users] = await db.query('SELECT id, name, email, role FROM users');
    res.json(users);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch users' });
  }
});

// Create a new user (students, parents, teachers, admins)
router.post('/users', async (req, res) => {
  const {
    name,
    email,
    username,
    phone,
    password,
    role,
    roll_number
  } = req.body;

  try {
    // Validate required fields
    if (!name || !email || !password || !role) {
      return res.status(400).json({ 
        success: false,
        message: 'Name, email, password, and role are required' 
      });
    }

    // Check if email already exists
    const [existingUsers] = await db.query(
      'SELECT id FROM users WHERE email = ?',
      [email]
    );

    if (existingUsers.length > 0) {
      return res.status(400).json({ 
        success: false,
        message: 'Email already exists' 
      });
    }

    // Check if username already exists (if provided)
    if (username) {
      const [existingUsernames] = await db.query(
        'SELECT id FROM users WHERE username = ?',
        [username]
      );

      if (existingUsernames.length > 0) {
        return res.status(400).json({ 
          success: false,
          message: 'Username already exists' 
        });
      }
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Insert into users table
    const [userResult] = await db.query(
      'INSERT INTO users (name, email, username, phone, password, role, roll_number) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [name, email, username || null, phone || null, hashedPassword, role, roll_number || null]
    );

    const newUserId = userResult.insertId;

    res.status(201).json({ 
      success: true,
      message: `${role} created successfully`,
      data: {
        id: newUserId,
        name,
        email,
        username,
        phone,
        role
      }
    });
  } catch (err) {
    console.error('Failed to create user:', err);
    res.status(500).json({ 
      success: false,
      message: 'Failed to create user' 
    });
  }
});

// Get available classes
router.get('/classes', async (req, res) => {
  try {
    const [classes] = await db.query('SELECT DISTINCT class FROM students ORDER BY class');
    const classList = classes.map(c => c.class);
    res.json(classList);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch classes' });
  }
});

// Get students by class (INCLUDES username, roll_number, phone)
router.get('/students', async (req, res) => {
  const { class: className } = req.query;
  try {
    const [students] = await db.query(
      `SELECT s.*, u.name, u.email, u.role, u.username, u.roll_number, u.phone
       FROM students s
       JOIN users u ON s.user_id = u.id
       WHERE s.class = ?`, [className]
    );
    res.json(students);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch students' });
  }
});

// Add a student (original, non-transactional)
router.post('/students', async (req, res) => {
  const {
    name,
    email,
    password,
    class: className,
    roll_number,
    gender,
    dob,
    address,
    blood_group,
    parent_name,
    parent_contact_no,
    parent_address,
    profile_image
  } = req.body;
  try {
    // 1. Hash password
    const hashedPassword = await bcrypt.hash(password, 10);
    // 2. Create user
    const [userResult] = await db.query(
      'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, "Student")',
      [name, email, hashedPassword]
    );
    const userId = userResult.insertId;

    // 3. Create student
    await db.query(
      `INSERT INTO students (user_id, class, roll_number, gender, dob, address, blood_group, parent_name, parent_contact_no, parent_address, profile_image) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [userId, className, roll_number, gender, dob, address, blood_group, parent_name, parent_contact_no, parent_address, profile_image]
    );
    res.status(201).json({ message: 'Student added' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to add student' });
  }
});

// Add a student (transactional, new endpoint)
router.post('/addStudent', addStudent);

// Update a student (user + student tables) with file upload support
router.put('/students/:id', upload.single('profile_image'), async (req, res) => {
  const studentId = req.params.id;
  const {
    name,
    email,
    username,
    roll_number,
    phone,
    class: className,
    dob,
    gender,
    address,
    blood_group,
    parent_name,
    parent_contact_no,
    parent_address,
    password
  } = req.body;

  let profile_image = req.body.profile_image || null;
  if (req.file) {
    profile_image = req.file.filename; // Save new uploaded file name
  }

  try {
    // 1. Get user_id
    const [[student]] = await db.query('SELECT user_id FROM students WHERE id = ?', [studentId]);
    if (!student) return res.status(404).json({ message: 'Student not found' });
    const userId = student.user_id;

    // 2. Update users table (including conditionally password)
    let userUpdateSql = 'UPDATE users SET name=?, email=?, username=?, roll_number=?, phone=?';
    let userUpdateParams = [name, email, username, roll_number, phone];

    if (password) {
      const hashedPassword = await bcrypt.hash(password, 10);
      userUpdateSql += ', password=?';
      userUpdateParams.push(hashedPassword);
    }
    userUpdateSql += ' WHERE id=?';
    userUpdateParams.push(userId);

    await db.query(userUpdateSql, userUpdateParams);

    // 3. Update students table including profile_image
    await db.query(
      `UPDATE students SET class=?, dob=?, gender=?, address=?, blood_group=?, parent_name=?, parent_contact_no=?, parent_address=?, profile_image=?
       WHERE id=?`,
      [className, dob, gender, address, blood_group, parent_name, parent_contact_no, parent_address, profile_image, studentId]
    );

    res.json({ message: 'Student updated successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to update student' });
  }
});

// Delete a student (user + student tables)
router.delete('/students/:id', async (req, res) => {
  const studentId = req.params.id;

  try {
    // 1. Get user_id from students table
    const [[student]] = await db.query('SELECT user_id FROM students WHERE id = ?', [studentId]);
    if (!student) return res.status(404).json({ message: 'Student not found' });
    const userId = student.user_id;

    // 2. Delete from students table first (due to foreign key constraint)
    await db.query('DELETE FROM students WHERE id = ?', [studentId]);

    // 3. Delete from users table
    await db.query('DELETE FROM users WHERE id = ?', [userId]);

    res.json({ message: 'Student deleted successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to delete student' });
  }
});

// Bulk delete students
router.post('/students/bulk', async (req, res) => {
  const { action, studentIds } = req.body;

  if (action !== 'delete' || !Array.isArray(studentIds) || studentIds.length === 0) {
    return res.status(400).json({ message: 'Invalid request' });
  }

  try {
    // Get user_ids for all students to be deleted
    const [students] = await db.query('SELECT user_id FROM students WHERE id IN (?)', [studentIds]);
    const userIds = students.map(s => s.user_id);

    if (userIds.length === 0) {
      return res.status(404).json({ message: 'No students found' });
    }

    // Delete from students table first
    await db.query('DELETE FROM students WHERE id IN (?)', [studentIds]);

    // Delete from users table
    await db.query('DELETE FROM users WHERE id IN (?)', [userIds]);

    res.json({ message: `${studentIds.length} students deleted successfully` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to delete students' });
  }
});

module.exports = router;
