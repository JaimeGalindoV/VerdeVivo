const express = require('express');
const materialesRoutes = require('./materiales.routes');
const centrosRoutes = require('./centros.routes');

const router = express.Router();

router.get('/health', (req, res) => {
    res.json({ status: 'ok' });
});

router.use('/materiales', materialesRoutes);
router.use('/centros', centrosRoutes);

module.exports = router;
