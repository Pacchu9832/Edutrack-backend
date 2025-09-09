const express = require('express');
const router = express.Router();
const allStudentsController = require('../controllers/allStudentsController');

router.get('/', allStudentsController.getAllStudents);

module.exports = router;