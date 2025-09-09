const express = require('express');
const router = express.Router();
const marksController = require('../controllers/marksController');

router.post('/upsert', marksController.upsertMarks);
router.get('/', marksController.getMarks);
router.delete('/', marksController.deleteMarks);

module.exports = router;