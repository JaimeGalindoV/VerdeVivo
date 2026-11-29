const mongoose = require('mongoose');
const Centro = require('../models/centro.model');
const HttpError = require('../utils/HttpError');
const { geocodificar } = require('../services/geocoding.service');
const {
    leerCoordenadas,
    validarMateriales,
    aPunto,
    formatearCentro
} = require('../services/centros.service');

const CAMPOS_TEXTO = ['nombre', 'descripcion', 'direccion', 'municipio', 'web', 'horario'];
const CAMPOS_OBLIGATORIOS = ['nombre', 'descripcion'];

const vacio = valor => valor === null || (typeof valor === 'string' && valor.trim() === '');

/**
 * Copia al centro los campos editables que llegan en el cuerpo.
 * En los campos opcionales, null o "" borran el valor.
 */
function aplicarCampos(centro, cuerpo) {
    for (const campo of CAMPOS_TEXTO) {
        if (cuerpo[campo] === undefined) {
            continue;
        }

        if (vacio(cuerpo[campo]) && !CAMPOS_OBLIGATORIOS.includes(campo)) {
            centro.set(campo, undefined);
        } else {
            centro.set(campo, cuerpo[campo]);
        }
    }

    if (cuerpo.telefonos !== undefined) {
        centro.set('telefonos', cuerpo.telefonos === null ? [] : cuerpo.telefonos);
    }
}

/**
 * Asigna la ubicacion del centro:
 * - lat/lng explícitos: se usan tal cual.
 * - sin dirección: centro a domicilio, sin ubicación.
 * - con dirección: se geocodifica (422 si Nominatim no la encuentra).
 */
async function asignarUbicacion(centro, coordenadas) {
    if (coordenadas) {
        centro.ubicacion = aPunto(coordenadas);
        return;
    }

    if (!centro.direccion) {
        centro.ubicacion = undefined;
        return;
    }

    const encontradas = await geocodificar(centro.direccion, centro.municipio);

    if (!encontradas) {
        throw new HttpError(422, 'No se encontró la dirección; revísala o envía lat y lng');
    }

    centro.ubicacion = aPunto(encontradas);
}

async function responderCentro(res, status, centro) {
    await centro.populate('materiales', 'nombre');

    res.status(status).json({ centro: formatearCentro(centro) });
}

async function buscarOFallar(id) {
    const centro = await Centro.findById(id);

    if (!centro) {
        throw new HttpError(404, 'Centro no encontrado');
    }

    return centro;
}

// TODO(tarea 05): reemplazar por la búsqueda por cercanía y filtro AND de materiales.
async function listar(req, res) {
    const { material } = req.query;
    const filtro = {};

    if (material !== undefined) {
        if (!mongoose.Types.ObjectId.isValid(material)) {
            throw new HttpError(400, 'El identificador no es válido');
        }

        filtro.materiales = material;
    }

    const centros = await Centro.find(filtro)
        .sort({ nombre: 1 })
        .populate('materiales', 'nombre');

    res.json({ centros });
}

async function obtener(req, res) {
    const origen = leerCoordenadas(req.query);
    const centro = await Centro.findById(req.params.id).populate('materiales', 'nombre');

    if (!centro) {
        throw new HttpError(404, 'Centro no encontrado');
    }

    // TODO(tarea 06): pasar los favoritos de req.usuario para agregar esFavorito.
    res.json({ centro: formatearCentro(centro, { origen: origen || undefined }) });
}

async function crear(req, res) {
    const cuerpo = req.body || {};
    const coordenadas = leerCoordenadas(cuerpo);
    const centro = new Centro();

    aplicarCampos(centro, cuerpo);

    if (cuerpo.materiales !== undefined) {
        centro.materiales = await validarMateriales(cuerpo.materiales);
    }

    // Se valida antes de llamar a Nominatim para no gastar llamadas con datos inválidos.
    await centro.validate();
    await asignarUbicacion(centro, coordenadas);
    await centro.save();

    await responderCentro(res, 201, centro);
}

async function actualizar(req, res) {
    const cuerpo = req.body || {};
    const coordenadas = leerCoordenadas(cuerpo);
    const centro = await buscarOFallar(req.params.id);

    const direccionAntes = centro.direccion;
    const municipioAntes = centro.municipio;

    aplicarCampos(centro, cuerpo);

    if (cuerpo.materiales !== undefined) {
        centro.materiales = cuerpo.materiales === null ? [] : await validarMateriales(cuerpo.materiales);
    }

    await centro.validate();

    const cambioLugar = centro.direccion !== direccionAntes || centro.municipio !== municipioAntes;

    if (coordenadas || cambioLugar) {
        await asignarUbicacion(centro, coordenadas);
    }

    await centro.save();

    await responderCentro(res, 200, centro);
}

async function eliminar(req, res) {
    const centro = await buscarOFallar(req.params.id);

    await centro.deleteOne();
    // TODO(tarea 06): borrar en cascada los favoritos del centro.
    // TODO(tarea 07): borrar en cascada los reportes del centro.
    // TODO(tarea 08): borrar la foto del centro en Cloudinary.

    res.status(204).end();
}

module.exports = {
    listar,
    obtener,
    crear,
    actualizar,
    eliminar
};
