const express = require('express');
const auth = require('../middlewares/auth');
const { google, me, logout } = require('../controllers/auth.controller');

const router = express.Router();

router.post('/google', google);
router.get('/me', auth, me);
router.post('/logout', auth, logout);

module.exports = router;
