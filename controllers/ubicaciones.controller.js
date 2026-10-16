function getUbicaciones(request, response) {
    response.json({
        ubicaciones: []
    });
}

module.exports = {
    getUbicaciones
};