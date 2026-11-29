const Material = require('../../src/models/material.model');
const Centro = require('../../src/models/centro.model');

let contador = 0;

function crearMaterial(datos = {}) {
    contador += 1;

    return Material.create({ nombre: `Material ${contador}`, ...datos });
}

/**
 * Crea un centro válido. Por omisión tiene dirección y ubicación en Guadalajara;
 * con { lat, lng } se cambia la ubicación y con { sinUbicacion: true } se crea sin dirección ni ubicación.
 */
function crearCentro({ lat = 20.6767, lng = -103.3475, sinUbicacion = false, ...datos } = {}) {
    contador += 1;

    const base = {
        nombre: `Centro ${contador}`,
        descripcion: 'Centro de acopio de prueba'
    };

    if (!sinUbicacion) {
        base.direccion = `Calle ${contador}`;
        base.municipio = 'Guadalajara';
        base.ubicacion = { type: 'Point', coordinates: [lng, lat] };
    }

    return Centro.create({ ...base, ...datos });
}

module.exports = {
    crearMaterial,
    crearCentro
};
