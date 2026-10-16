const express = require('express');
const { getMateriales } = require('../controllers/materiales.controller');
const router = express.Router();

router.get('/', getMateriales);

module.exports = router;