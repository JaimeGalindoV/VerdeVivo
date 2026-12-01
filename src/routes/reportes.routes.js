const express = require('express');
const auth = require('../middlewares/auth');
const requireRole = require('../middlewares/requireRole');
const validateObjectId = require('../middlewares/validateObjectId');
const { listarMios, listarTodos, obtener, actualizar, eliminar } = require('../controllers/reportes.controller');

const router = express.Router();

router.use(auth);

router.get('/mios', listarMios);
router.get('/', requireRole('admin'), listarTodos);
router.get('/:id', validateObjectId('id'), obtener);
router.patch('/:id', validateObjectId('id'), actualizar);
router.delete('/:id', validateObjectId('id'), eliminar);

module.exports = router;
