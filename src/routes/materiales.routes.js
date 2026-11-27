const express = require('express');
const { listar } = require('../controllers/materiales.controller');

const router = express.Router();

router.get('/', listar);

module.exports = router;
