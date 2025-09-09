const express = require('express');
const router = express.Router();
const { 
  getChildrenByParentId, 
  addChildToParent, 
  removeChildFromParent,
  getParentProfile,
  updateParentProfile,
  uploadProfileImage
} = require('../controllers/parentController');
const auth = require('../middleware/auth');
const upload = require('../middleware/upload');

// GET /api/parent/children/:parentId
router.get('/children/:parentId', getChildrenByParentId);

// Create relationship (auth protected)
router.post('/children/:parentId', auth, addChildToParent);

// Remove relationship (auth protected)
router.delete('/children/:parentId/:studentUserId', auth, removeChildFromParent);

// Parent profile routes
router.get('/profile/:parentId', getParentProfile);
router.post('/profile/:parentId', auth, updateParentProfile);
router.post('/profile/:parentId/image', auth, upload.single('profile_image'), uploadProfileImage);

// Simple dashboard endpoint for testing
router.get('/dashboard/:parentId', async (req, res) => {
  console.log('Parent dashboard endpoint called for parent:', req.params.parentId);
  try {
    const { parentId } = req.params;
    
    // Basic parent info
    const [userRows] = await require('../db').query(
      'SELECT id, name, email, role FROM users WHERE id = ? AND role = "Parent"',
      [parentId]
    );
    
    if (!userRows.length) {
      return res.status(404).json({ message: 'Parent not found' });
    }
    
    const parent = userRows[0];
    
    // Return basic dashboard data
    res.json({
      success: true,
      parent: parent,
      message: 'Parent dashboard loaded successfully'
    });
  } catch (error) {
    console.error('Parent dashboard error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;