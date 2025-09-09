//login signup forgot password
const db = require('../db');
const bcrypt = require('bcrypt');
const nodemailer = require('nodemailer'); 
const jwt = require('jsonwebtoken');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: 'prashanthacharya94832@gmail.com',
    //phone: '9449486844',       // your Gmail
    pass: 'lydx aihf apov udqm',          // your Gmail App Password (not your Gmail login!)
  },
});

// Signup
// Bulk Register

exports.bulkSignup = async (req, res) => {
  try {
    const users = req.body;

    if (!Array.isArray(users) || users.length === 0) {
      return res.status(400).json({ message: 'No user data provided' });
    }

    for (let user of users) {
      const { name, username, roll_number, email, phone, password, role } = user;

      if (!name || !username || !roll_number || !email || !phone || !password) {
        return res.status(400).json({ message: 'All fields are required' });
      }

      const [existing] = await db.query(
        'SELECT * FROM users WHERE username = ? OR email = ? OR phone = ?',
        [username, email, phone]
      );

      if (existing.length > 0) continue;

      const hashedPassword = await bcrypt.hash(password, 10);

      await db.query(
        'INSERT INTO users (name, username, roll_number, email, phone, password, role) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [name, username, roll_number, email, phone, hashedPassword, role || 'Student']
      );
    }

    res.status(201).json({ message: 'Bulk signup successful' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.signup = async (req, res) => {
  try {
    const { name, username, roll_number, email, phone, password, role } = req.body;

    if (!name || !username || !roll_number || !email || !phone || !password) {
      return res.status(400).json({ message: 'All fields are required' });
    }

    const [existing] = await db.query(
      'SELECT * FROM users WHERE username = ? OR email = ? OR phone = ?',
      [username, email, phone]
    );

    if (existing.length > 0) {
      return res.status(409).json({ message: 'User already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    await db.query(
      `INSERT INTO users (name, username, roll_number, email, phone, password, role)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [name, username, roll_number, email, phone, hashedPassword, role || 'Student']
    );

    res.status(201).json({ message: 'Signup successful' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};


// Login (used by both web and mobile)
exports.login = async (req, res) => {
  try {
    console.log('=== LOGIN REQUEST START ===');
    console.log('Request body:', req.body);
    console.log('Request headers:', req.headers);
    
    const { usernameOrEmail, password } = req.body;
    
    console.log('Extracted credentials:', { usernameOrEmail, password: password ? '***' : 'undefined' });

    if (!usernameOrEmail || !password) {
      console.log('Missing credentials - usernameOrEmail:', !!usernameOrEmail, 'password:', !!password);
      return res.status(400).json({ message: 'Username/email and password are required' });
    }

    console.log('Querying database for user:', usernameOrEmail);
    const [users] = await db.query(
      'SELECT id, name, email, role, subject, password FROM users WHERE username = ? OR email = ?',
      [usernameOrEmail, usernameOrEmail]
    );

    console.log('Database query result - users found:', users.length);
    if (users.length > 0) {
      console.log('User found:', { id: users[0].id, name: users[0].name, email: users[0].email, role: users[0].role });
    }

    if (!users.length) {
      console.log('No user found with credentials:', usernameOrEmail);
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const user = users[0];
    console.log('Comparing password...');
    const match = await bcrypt.compare(password, user.password);
    console.log('Password match result:', match);
    
    if (!match) {
      console.log('Password mismatch for user:', user.email);
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    console.log('Creating JWT token...');
    // --- JWT Section ---
    // You should store this secret in an environment variable in production!
    const token = jwt.sign(
      { id: user.id, role: user.role, email: user.email }, // payload
      process.env.JWT_SECRET || 'your_jwt_secret', // secret key
      { expiresIn: '1h' } // token expiry
    );

    // Remove password before sending user object
    delete user.password;

    console.log('Login successful for user:', user.email);
    console.log('=== LOGIN REQUEST END ===');

    res.json({
      message: 'Login successful',
      user: user,
      token: token
    });
  } catch (err) {
    console.error('=== LOGIN ERROR ===');
    console.error('Error details:', err);
    console.error('Error stack:', err.stack);
    console.error('=== LOGIN ERROR END ===');
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// Forgot Password (Send OTP)
exports.forgotPassword = async (req, res) => {
  const { email } = req.body;

  try {
    const [users] = await db.query('SELECT * FROM users WHERE email = ?', [email]);

    if (!users.length) return res.status(404).json({ message: 'User not found' });

    const otp = Math.floor(100000 + Math.random() * 900000); // 6-digit
    const otpExpiry = new Date(Date.now() + 10 * 60 * 1000); // 10 min expiry

    await db.query('UPDATE users SET reset_token = ?, reset_expires_at = ? WHERE email = ?', [
      otp,
      otpExpiry,
      email,
    ]);

    await transporter.sendMail({
      to: email,
      subject: 'Password Reset OTP',
      html: `<p>Your OTP for password reset is <b>${otp}</b>. It expires in 10 minutes.</p>`,
    });

    res.json({ message: 'OTP sent to your email' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to send OTP', error: err });
  }
};

// Reset Password with OTP
exports.resetPassword = async (req, res) => {
  const { email, otp, newPassword } = req.body;

  try {
    const [users] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
    if (!users.length) return res.status(404).json({ message: 'User not found' });

    const user = users[0];

    if (user.reset_token != otp) {
      return res.status(400).json({ message: 'Invalid OTP' });
    }

    if (new Date(user.reset_expires_at) < new Date()) {
      return res.status(400).json({ message: 'OTP has expired' });
    }

    const hashed = await bcrypt.hash(newPassword, 10);

    await db.query('UPDATE users SET password = ?, reset_token = NULL, reset_expires_at = NULL WHERE email = ?', [
      hashed,
      email,
    ]);

    res.json({ message: 'Password reset successful' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to reset password', error: err });
  }
};