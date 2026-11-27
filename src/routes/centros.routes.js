const express = require('express');
const { listar } = require('../controllers/centros.controller');

const router = express.Router();

router.get('/', listar);

module.exports = router;
