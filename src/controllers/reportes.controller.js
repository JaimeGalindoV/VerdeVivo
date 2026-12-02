const mongoose = require('mongoose');
const Reporte = require('../models/reporte.model');
const Centro = require('../models/centro.model');
const HttpError = require('../utils/HttpError');
const { emitirReporteCreado } = require('../services/socket.service');

const CAMPOS_AUTOR = ['tipo', 'descripcion'];
const CAMPOS_ADMIN = ['estado', 'respuestaAdmin'];
const LIMITE_POR_PAGINA = 20;
const MAXIMO_POR_PAGINA = 100;
const MAX_REPORTES_PENDIENTES = 3;
const VENTANA_REPORTES_MS = 24 * 60 * 60 * 1000;

function leerPaginacion(query) {
    const pagina = query.pagina === undefined ? 1 : Number(query.pagina);
    const limite =
        query.limite === undefined ? LIMITE_POR_PAGINA : Number(query.limite);

    if (
        !Number.isInteger(pagina) ||
        pagina < 1 ||
        !Number.isInteger(limite) ||
        limite < 1 ||
        limite > MAXIMO_POR_PAGINA
    ) {
        throw new HttpError(
            400,
            `La paginación requiere pagina >= 1 y limite entre 1 y ${MAXIMO_POR_PAGINA}`
        );
    }

    return { pagina, limite, salto: (pagina - 1) * limite };
}

async function responderListado(res, consulta, populate, paginacion) {
    const [reportes, total] = await Promise.all([
        Reporte.find(consulta)
            .sort({ createdAt: -1, _id: -1 })
            .skip(paginacion.salto)
            .limit(paginacion.limite)
            .populate(populate),
        Reporte.countDocuments(consulta)
    ]);

    res.json({
        reportes,
        paginacion: {
            pagina: paginacion.pagina,
            limite: paginacion.limite,
            total,
            paginas: Math.ceil(total / paginacion.limite)
        }
    });
}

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
    const paginacion = leerPaginacion(req.query);
    await responderListado(
        res,
        { usuario: req.usuario._id },
        { path: 'centro', select: 'nombre' },
        paginacion
    );
}

async function listarTodos(req, res) {
    const paginacion = leerPaginacion(req.query);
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

    await responderListado(
        res,
        filtro,
        [
            { path: 'centro', select: 'nombre' },
            { path: 'usuario', select: 'nombre email' },
            { path: 'atendidoPor', select: 'nombre' }
        ],
        paginacion
    );
}

async function crear(req, res) {
    const centroId = req.params.id;

    if (!(await Centro.exists({ _id: centroId }))) {
        throw new HttpError(404, 'Centro no encontrado');
    }

    const desde = new Date(Date.now() - VENTANA_REPORTES_MS);
    const reportesPendientes = await Reporte.countDocuments({
        usuario: req.usuario._id,
        centro: centroId,
        estado: 'pendiente',
        createdAt: { $gte: desde }
    });

    if (reportesPendientes >= MAX_REPORTES_PENDIENTES) {
        throw new HttpError(
            429,
            'Solo puedes crear 3 reportes pendientes por centro cada 24 horas'
        );
    }

    const cuerpo = req.body || {};
    const reporte = await Reporte.create({
        centro: centroId,
        usuario: req.usuario._id,
        tipo: cuerpo.tipo,
        descripcion: cuerpo.descripcion
    });

    emitirReporteCreado();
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

    if (
        esAdmin &&
        reporte.estado !== 'pendiente' &&
        cuerpo.estado === 'pendiente'
    ) {
        throw new HttpError(409, 'No se puede regresar un reporte atendido a pendiente');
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
