const express = require('express');
const { getUbicaciones } = require('../controllers/ubicaciones.controller');
const router = express.Router();

router.get('/', getUbicaciones);

module.exports = router;
