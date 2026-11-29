// Obtiene con Nominatim las coordenadas de los centros de scripts/datos-seed.js que tienen dirección
// e imprime las que hay que copiar a ese archivo. No escribe en la base de datos.
//
// Uso: node scripts/geocodificar-centros.js
// Requiere GEOCODING_USER_AGENT en .env. Nominatim permite 1 consulta por segundo.

require('dotenv').config();

const { geocodificar } = require('../src/services/geocoding.service');
const { CENTROS } = require('./datos-seed');

const PAUSA_MS = 1100;

const esperar = ms => new Promise(resolver => setTimeout(resolver, ms));

async function main() {
    const sinEncontrar = [];

    for (const centro of CENTROS) {
        if (!centro.direccion) {
            console.log(`- ${centro.nombre}: sin dirección, se omite`);
            continue;
        }

        const coordenadas = await geocodificar(centro.direccion, centro.municipio);

        if (coordenadas) {
            console.log(`✔ ${centro.nombre}: lat: ${coordenadas.lat}, lng: ${coordenadas.lng}`);
        } else {
            console.log(`✘ ${centro.nombre}: no se encontró "${centro.direccion}, ${centro.municipio}"`);
            sinEncontrar.push(centro.nombre);
        }

        await esperar(PAUSA_MS);
    }

    if (sinEncontrar.length > 0) {
        console.log(`\nSin coordenadas (${sinEncontrar.length}): ajusta su dirección o pon lat/lng a mano.`);
    }
}

main().catch(error => {
    console.error(error.message);
    process.exit(1);
});
