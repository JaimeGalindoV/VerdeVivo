const express = require('express');
const auth = require('../middlewares/auth');
const { google, me } = require('../controllers/auth.controller');

const router = express.Router();

router.post('/google', google);
router.get('/me', auth, me);

module.exports = router;
