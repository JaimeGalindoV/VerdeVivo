const express = require('express');
const auth = require('../middlewares/auth');
const validateObjectId = require('../middlewares/validateObjectId');
const {
    listar,
    obtener,
    crear,
    actualizar,
    eliminar
} = require('../controllers/favoritos.controller');

const router = express.Router();

// Todas las rutas de favoritos requieren sesión.
router.use(auth);

router.get('/', listar);
router.get('/:id', validateObjectId('id'), obtener);
router.post('/', crear);
router.patch('/:id', validateObjectId('id'), actualizar);
router.delete('/:id', validateObjectId('id'), eliminar);

module.exports = router;
