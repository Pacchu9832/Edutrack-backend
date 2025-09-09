const express = require('express');
const router = express.Router();
const studentClassController = require('../controllers/studentClassController');

router.get('/class/:className', studentClassController.getStudentsByClass);

module.exports = router;
