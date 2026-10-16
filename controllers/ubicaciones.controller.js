function getUbicaciones(request, response) {
    response.json({
        ubicaciones: [
            {
                id: 1,
                nombre: 'Centro1',
                direccion: 'Direccion1',
                municipio: 'Municipio1',
                materiales: [1, 2]
            }
        ]
    });
}

module.exports = {
    getUbicaciones
};