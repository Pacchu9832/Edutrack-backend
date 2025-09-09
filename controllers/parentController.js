const db = require('../db');
const { BASE_URL } = require('../config');

/**
 * Initialize parent_profiles table if it doesn't exist
 */
const initializeParentProfilesTable = async () => {
  try {
    const createTableSQL = `
      CREATE TABLE IF NOT EXISTS parent_profiles (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        profile_image VARCHAR(255),
        address TEXT,
        occupation VARCHAR(100),
        emergency_contact VARCHAR(100),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        UNIQUE KEY unique_user_profile (user_id)
      )
    `;
    
    await db.query(createTableSQL);

    try {
      await db.query('CREATE INDEX idx_parent_profiles_user_id ON parent_profiles(user_id)');
    } catch (e) {}

    try {
      await db.query('CREATE INDEX idx_parent_profiles_created_at ON parent_profiles(created_at)');
    } catch (e) {}

    console.log('Parent profiles table initialized successfully');
  } catch (error) {
    console.error('Error initializing parent profiles table:', error);
  }
};

initializeParentProfilesTable();

/**
 * GET /api/parent/children/:parentId
 */
exports.getChildrenByParentId = async (req, res) => {
  const { parentId } = req.params;
  try {
    const [children] = await db.query(
      `SELECT
          u.id as user_id,
          u.name,
          u.username,
          u.roll_number,
          u.email,
          u.phone,
          st.id as student_id,
          st.class,
          st.gender,
          st.dob,
          st.profile_image,
          st.address,
          st.blood_group
       FROM parent_children pc
       JOIN users u ON pc.student_user_id = u.id
       JOIN students st ON u.id = st.user_id
       WHERE pc.parent_user_id = ? AND u.role = 'Student'
       ORDER BY u.name`,
      [parentId]
    );

    const processedChildren = children.map(child => ({
      ...child,
      profile_image_url: child.profile_image
        ? `${BASE_URL}/uploads/${child.profile_image}`
        : null
    }));

    res.json({ success: true, data: processedChildren });
  } catch (error) {
    console.error('Error fetching children:', error);
    res.status(500).json({ success: false, message: 'Server error while fetching children' });
  }
};

/**
 * POST /api/parent/children/:parentId
 */
exports.addChildToParent = async (req, res) => {
  const { parentId } = req.params;
  const { studentUserId } = req.body;

  if (!studentUserId) {
    return res.status(400).json({ success: false, message: 'studentUserId is required' });
  }

  try {
    const [[parentUser]] = await db.query('SELECT id FROM users WHERE id = ? AND role = "Parent"', [parentId]);
    if (!parentUser) return res.status(404).json({ success: false, message: 'Parent not found' });

    const [[studentUser]] = await db.query('SELECT id FROM users WHERE id = ? AND role = "Student"', [studentUserId]);
    if (!studentUser) return res.status(404).json({ success: false, message: 'Student not found' });

    await db.query(
      'INSERT INTO parent_children (parent_user_id, student_user_id) VALUES (?, ?)',
      [parentId, studentUserId]
    );

    return res.status(201).json({ success: true, message: 'Relationship created' });
  } catch (error) {
    if (error && error.code === 'ER_DUP_ENTRY') {
      return res.status(200).json({ success: true, message: 'Relationship already exists' });
    }
    console.error('Error creating parent-child relationship:', error);
    return res.status(500).json({ success: false, message: 'Failed to create relationship' });
  }
};

/**
 * DELETE /api/parent/children/:parentId/:studentUserId
 */
exports.removeChildFromParent = async (req, res) => {
  const { parentId, studentUserId } = req.params;
  try {
    const [result] = await db.query(
      'DELETE FROM parent_children WHERE parent_user_id = ? AND student_user_id = ?',
      [parentId, studentUserId]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Relationship not found' });
    }
    return res.json({ success: true, message: 'Relationship removed' });
  } catch (error) {
    console.error('Error removing parent-child relationship:', error);
    return res.status(500).json({ success: false, message: 'Failed to remove relationship' });
  }
};

/**
 * GET /api/parent/profile/:parentId
 */
exports.getParentProfile = async (req, res) => {
  const { parentId } = req.params;
  try {
    const [users] = await db.query(
      'SELECT id, name, email, username, phone, role FROM users WHERE id = ? AND role = "Parent"',
      [parentId]
    );

    if (users.length === 0) {
      return res.status(404).json({ success: false, message: 'Parent not found' });
    }

    const user = users[0];
    const [profiles] = await db.query(
      `SELECT id, profile_image, address, occupation, emergency_contact, created_at, updated_at
       FROM parent_profiles WHERE user_id = ?`,
      [parentId]
    );

    const profile = profiles.length > 0 ? profiles[0] : null;

    const combinedProfile = {
      id: profile ? profile.id : null,
      user_id: user.id,
      name: user.name,
      email: user.email,
      username: user.username,
      phone: user.phone || '',
      role: user.role,
      profile_image: profile ? profile.profile_image : null,
      profile_image_url: profile && profile.profile_image
        ? `${BASE_URL}/uploads/${profile.profile_image}`
        : null,
      address: profile ? profile.address : '',
      occupation: profile ? profile.occupation : '',
      emergency_contact: profile ? profile.emergency_contact : '',
      created_at: profile ? profile.created_at : null,
      updated_at: profile ? profile.updated_at : null
    };

    res.json({ success: true, data: combinedProfile });
  } catch (error) {
    console.error('Error fetching parent profile:', error);
    res.status(500).json({ success: false, message: 'Server error while fetching parent profile' });
  }
};

/**
 * POST /api/parent/profile/:parentId
 */
exports.updateParentProfile = async (req, res) => {
  const { parentId } = req.params;
  const { address, phone, occupation, emergency_contact } = req.body;

  try {
    if (phone !== undefined) {
      await db.query('UPDATE users SET phone = ? WHERE id = ?', [phone, parentId]);
    }

    const [existingProfiles] = await db.query('SELECT id FROM parent_profiles WHERE user_id = ?', [parentId]);

    if (existingProfiles.length > 0) {
      await db.query(
        `UPDATE parent_profiles
         SET address = ?, occupation = ?, emergency_contact = ?, updated_at = NOW()
         WHERE user_id = ?`,
        [address, occupation, emergency_contact, parentId]
      );
    } else {
      await db.query(
        `INSERT INTO parent_profiles (user_id, address, occupation, emergency_contact, created_at, updated_at)
         VALUES (?, ?, ?, ?, NOW(), NOW())`,
        [parentId, address, occupation, emergency_contact]
      );
    }

    res.json({ success: true, message: 'Profile updated successfully' });
  } catch (error) {
    console.error('Error updating parent profile:', error);
    res.status(500).json({ success: false, message: 'Server error while updating profile' });
  }
};

/**
 * POST /api/parent/profile/:parentId/image
 */
exports.uploadProfileImage = async (req, res) => {
  const { parentId } = req.params;

  if (!req.file) {
    return res.status(400).json({ success: false, message: 'No image file provided' });
  }

  try {
    const filename = req.file.filename;
    const [existingProfiles] = await db.query('SELECT id FROM parent_profiles WHERE user_id = ?', [parentId]);

    if (existingProfiles.length > 0) {
      await db.query('UPDATE parent_profiles SET profile_image = ?, updated_at = NOW() WHERE user_id = ?', [filename, parentId]);
    } else {
      await db.query(
        `INSERT INTO parent_profiles (user_id, profile_image, created_at, updated_at)
         VALUES (?, ?, NOW(), NOW())`,
        [parentId, filename]
      );
    }

    res.json({
      success: true,
      message: 'Profile image updated successfully',
      data: {
        profile_image: filename,
        profile_image_url: `${BASE_URL}/uploads/${filename}`   // ✅ fixed here
      }
    });
  } catch (error) {
    console.error('Error uploading profile image:', error);
    res.status(500).json({ success: false, message: 'Server error while uploading image' });
  }
};
