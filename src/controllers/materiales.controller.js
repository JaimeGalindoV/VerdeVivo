const Material = require('../models/material.model');
const Centro = require('../models/centro.model');
const HttpError = require('../utils/HttpError');

const CAMPOS_EDITABLES = ['nombre', 'descripcion'];

function tomarCampos(cuerpo = {}) {
    const datos = {};

    for (const campo of CAMPOS_EDITABLES) {
        if (cuerpo[campo] !== undefined) {
            datos[campo] = cuerpo[campo];
        }
    }

    return datos;
}

async function buscarOFallar(id) {
    const material = await Material.findById(id);

    if (!material) {
        throw new HttpError(404, 'Material no encontrado');
    }

    return material;
}

async function listar(req, res) {
    const materiales = await Material.find()
        .collation(Material.COLLATION_NOMBRE)
        .sort({ nombre: 1 });

    res.json({ materiales });
}

async function obtener(req, res) {
    const material = await buscarOFallar(req.params.id);

    res.json({ material });
}

async function crear(req, res) {
    const material = await Material.create(tomarCampos(req.body));

    res.status(201).json({ material });
}

async function actualizar(req, res) {
    const material = await buscarOFallar(req.params.id);

    material.set(tomarCampos(req.body));
    await material.save();

    res.json({ material });
}

async function eliminar(req, res) {
    const material = await buscarOFallar(req.params.id);

    const centros = await Centro.find({ materiales: material._id })
        .select('nombre')
        .sort({ nombre: 1 })
        .lean();

    if (centros.length > 0) {
        throw new HttpError(
            409,
            'No se puede borrar: hay centros que reciben este material',
            centros.map(centro => ({ _id: centro._id, nombre: centro.nombre }))
        );
    }

    await material.deleteOne();

    res.status(204).end();
}

module.exports = {
    listar,
    obtener,
    crear,
    actualizar,
    eliminar
};
