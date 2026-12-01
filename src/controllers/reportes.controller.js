const mongoose = require('mongoose');
const Reporte = require('../models/reporte.model');
const Centro = require('../models/centro.model');
const HttpError = require('../utils/HttpError');

const CAMPOS_AUTOR = ['tipo', 'descripcion'];
const CAMPOS_ADMIN = ['estado', 'respuestaAdmin'];

function buscarReporteVisible(id, usuario) {
    const filtro = usuario.rol === 'admin' ? { _id: id } : { _id: id, usuario: usuario._id };

    return Reporte.findOne(filtro).then(reporte => {
        if (!reporte) {
            throw new HttpError(404, 'Reporte no encontrado');
        }

        return reporte;
    });
}

async function poblarReporte(reporte, esAdmin) {
    await reporte.populate('centro', 'nombre');

    if (esAdmin) {
        await reporte.populate([
            { path: 'usuario', select: 'nombre email' },
            { path: 'atendidoPor', select: 'nombre' }
        ]);
    }

    return reporte;
}

async function listarMios(req, res) {
    const reportes = await Reporte.find({ usuario: req.usuario._id })
        .sort({ createdAt: -1, _id: -1 })
        .populate('centro', 'nombre');

    res.json({ reportes });
}

async function listarTodos(req, res) {
    const filtro = {};
    const { estado, centro } = req.query;

    if (estado !== undefined) {
        if (!Reporte.ESTADOS.includes(estado)) {
            throw new HttpError(400, 'El estado del reporte no es válido');
        }

        filtro.estado = estado;
    }

    if (centro !== undefined) {
        if (!mongoose.Types.ObjectId.isValid(centro)) {
            throw new HttpError(400, 'El identificador del centro no es válido');
        }

        filtro.centro = centro;
    }

    const reportes = await Reporte.find(filtro)
        .sort({ createdAt: -1, _id: -1 })
        .populate('centro', 'nombre')
        .populate('usuario', 'nombre email')
        .populate('atendidoPor', 'nombre');

    res.json({ reportes });
}

async function crear(req, res) {
    const centroId = req.params.id;

    if (!(await Centro.exists({ _id: centroId }))) {
        throw new HttpError(404, 'Centro no encontrado');
    }

    const cuerpo = req.body || {};
    const reporte = await Reporte.create({
        centro: centroId,
        usuario: req.usuario._id,
        tipo: cuerpo.tipo,
        descripcion: cuerpo.descripcion
    });

    await poblarReporte(reporte, false);

    res.status(201).json({ reporte });
}

async function obtener(req, res) {
    const esAdmin = req.usuario.rol === 'admin';
    const reporte = await buscarReporteVisible(req.params.id, req.usuario);

    await poblarReporte(reporte, esAdmin);

    res.json({ reporte });
}

async function actualizar(req, res) {
    const esAdmin = req.usuario.rol === 'admin';
    const reporte = await buscarReporteVisible(req.params.id, req.usuario);
    const cuerpo = req.body || {};
    const campos = esAdmin ? CAMPOS_ADMIN : CAMPOS_AUTOR;

    if (!esAdmin && reporte.estado !== 'pendiente') {
        throw new HttpError(409, 'El reporte ya fue atendido');
    }

    for (const campo of campos) {
        if (cuerpo[campo] !== undefined) {
            reporte.set(campo, cuerpo[campo]);
        }
    }

    if (esAdmin && CAMPOS_ADMIN.some(campo => cuerpo[campo] !== undefined)) {
        reporte.atendidoPor = req.usuario._id;
    }

    await reporte.save();
    await poblarReporte(reporte, esAdmin);

    res.json({ reporte });
}

async function eliminar(req, res) {
    const reporte = await buscarReporteVisible(req.params.id, req.usuario);

    if (req.usuario.rol !== 'admin' && reporte.estado !== 'pendiente') {
        throw new HttpError(409, 'El reporte ya fue atendido');
    }

    await reporte.deleteOne();

    res.status(204).end();
}

module.exports = {
    listarMios,
    listarTodos,
    crear,
    obtener,
    actualizar,
    eliminar
};
