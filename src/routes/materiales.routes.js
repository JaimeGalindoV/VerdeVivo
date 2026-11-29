const express = require('express');
const auth = require('../middlewares/auth');
const requireRole = require('../middlewares/requireRole');
const validateObjectId = require('../middlewares/validateObjectId');
const {
    listar,
    obtener,
    crear,
    actualizar,
    eliminar
} = require('../controllers/materiales.controller');

const router = express.Router();
const soloAdmin = [auth, requireRole('admin')];

router.get('/', listar);
router.get('/:id', validateObjectId('id'), obtener);
router.post('/', soloAdmin, crear);
router.patch('/:id', validateObjectId('id'), soloAdmin, actualizar);
router.delete('/:id', validateObjectId('id'), soloAdmin, eliminar);

module.exports = router;
