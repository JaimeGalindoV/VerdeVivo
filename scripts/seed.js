require('dotenv').config();

const env = require('../src/config/env');
const { conectar, desconectar } = require('../src/config/db');
const Material = require('../src/models/material.model');
const Centro = require('../src/models/centro.model');
const { MATERIALES, CENTROS } = require('./datos-seed');

async function seed() {
    await conectar(env.MONGODB_URI);

    await Material.deleteMany({});
    await Centro.deleteMany({});

    // Alinea los indices de la base con los de los modelos (p. ej. la collation de Material.nombre).
    await Material.syncIndexes();
    await Centro.syncIndexes();

    const materialesInsertados = await Material.insertMany(
        MATERIALES.map(({ nombre }) => ({ nombre }))
    );

    const idPorNumero = new Map(
        MATERIALES.map((material, indice) => [material.id, materialesInsertados[indice]._id])
    );

    const centrosInsertados = await Centro.insertMany(
        CENTROS.map(({ lat, lng, ...centro }) => ({
            ...centro,
            materiales: centro.materiales.map(numero => idPorNumero.get(numero)),
            ...(lat !== undefined ? { ubicacion: { type: 'Point', coordinates: [lng, lat] } } : {})
        }))
    );

    const sinUbicacion = centrosInsertados.filter(centro => !centro.ubicacion).length;

    console.log(
        `${materialesInsertados.length} materiales y ${centrosInsertados.length} centros insertados ` +
        `(${sinUbicacion} sin ubicación)`
    );

    await desconectar();
}

seed().catch(error => {
    console.error(error);
    process.exit(1);
});
