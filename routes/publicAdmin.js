const express = require('express');
const router = express.Router();
const db = require('../db');
const bcrypt = require('bcryptjs');

// Create a new user (students, parents, teachers, admins) - no strict auth required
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

  console.log('Creating user with data:', { name, email, username, phone, role, roll_number });

  try {
    // Test database connection first
    console.log('Testing database connection...');
    await db.query('SELECT 1');
    console.log('Database connection successful');

    // Validate required fields
    if (!name || !email || !password || !role) {
      console.log('Validation failed - missing required fields');
      return res.status(400).json({ 
        success: false,
        message: 'Name, email, password, and role are required' 
      });
    }

    // Check if email already exists
    console.log('Checking for existing email:', email);
    const [existingUsers] = await db.query(
      'SELECT id FROM users WHERE email = ?',
      [email]
    );

    if (existingUsers.length > 0) {
      console.log('Email already exists:', email);
      return res.status(400).json({ 
        success: false,
        message: 'Email already exists' 
      });
    }

    // Check if username already exists (if provided)
    if (username) {
      console.log('Checking for existing username:', username);
      const [existingUsernames] = await db.query(
        'SELECT id FROM users WHERE username = ?',
        [username]
      );

      if (existingUsernames.length > 0) {
        console.log('Username already exists:', username);
        return res.status(400).json({ 
          success: false,
          message: 'Username already exists' 
        });
      }
    }

    // Hash password
    console.log('Hashing password...');
    let hashedPassword;
    try {
      hashedPassword = await bcrypt.hash(password, 10);
      console.log('Password hashed successfully');
    } catch (hashError) {
      console.error('Password hashing failed:', hashError);
      return res.status(500).json({ 
        success: false,
        message: 'Password processing failed' 
      });
    }

    // Insert into users table
    console.log('Inserting user into database...');
    
    // For parents, omit roll_number field entirely
    let insertQuery, insertParams;
    if (role === 'Parent') {
      insertQuery = 'INSERT INTO users (name, email, username, phone, password, role) VALUES (?, ?, ?, ?, ?, ?)';
      insertParams = [name, email, username || null, phone || null, hashedPassword, role];
    } else {
      // For students and other roles, include roll_number if provided
      insertQuery = 'INSERT INTO users (name, email, username, phone, password, role, roll_number) VALUES (?, ?, ?, ?, ?, ?, ?)';
      insertParams = [name, email, username || null, phone || null, hashedPassword, role, roll_number || null];
    }

    console.log('Using query:', insertQuery);
    console.log('With params:', insertParams);

    const [userResult] = await db.query(insertQuery, insertParams);

    const newUserId = userResult.insertId;
    console.log('User created successfully with ID:', newUserId);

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
    console.error('Failed to create user - Full error:', err);
    console.error('Error stack:', err.stack);
    res.status(500).json({ 
      success: false,
      message: 'Failed to create user',
      error: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error'
    });
  }
});

// Get available classes (no authentication required)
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

// Get students by class (no authentication required)
router.get('/students/:classId', async (req, res) => {
  const { classId } = req.params;
  try {
    const [students] = await db.query(
      `SELECT s.id, u.id AS user_id, u.name, u.username, u.roll_number, u.email, u.phone, s.class, s.dob, s.gender, s.address, s.blood_group, s.parent_name, s.parent_contact_no, s.parent_address, s.profile_image
       FROM students s
       JOIN users u ON s.user_id = u.id
       WHERE u.role = 'Student' AND s.class = ?`,
      [classId]
    );
    res.json(students);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch students' });
  }
});

// Get dashboard stats (no authentication required)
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

// Get individual student profile (no authentication required)
router.get('/student/:studentId', async (req, res) => {
  const { studentId } = req.params;
  console.log('Fetching student with ID:', studentId);
  
  try {
    // First try to find by user ID (since parent_children stores student_user_id)
    let [rows] = await db.query(
      `SELECT 
          u.id AS userId,
          u.username,
          u.name,
          u.email,
          u.phone,
          u.roll_number,
          s.id AS studentId,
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
      [studentId]
    );

    console.log('Query 1 (by user_id) result:', rows.length, 'rows');

    // If not found by user ID, try by student ID
    if (!rows.length) {
      [rows] = await db.query(
        `SELECT 
            u.id AS userId,
            u.username,
            u.name,
            u.email,
            u.phone,
            u.roll_number,
            s.id AS studentId,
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
         WHERE s.id = ? AND u.role = 'Student'`,
        [studentId]
      );
      console.log('Query 2 (by student_id) result:', rows.length, 'rows');
    }

    if (!rows.length) {
      console.log('No student found with ID:', studentId);
      return res.status(404).json({ message: 'Student not found' });
    }

    const profile = rows[0];
    console.log('Found student:', profile.name, 'with user_id:', profile.userId, 'student_id:', profile.studentId);
    
    // Construct profile_image_url
    profile.profile_image_url = profile.profile_image
      ? `http://localhost:3000/uploads/${profile.profile_image}`
      : null;

    res.json(profile);
  } catch (err) {
    console.error('Error in /student/:studentId:', err);
    res.status(500).json({ message: 'Failed to fetch student profile' });
  }
});

module.exports = router;
