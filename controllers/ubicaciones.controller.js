const { findAllUbicaciones } = require('../db/mongo');

async function getUbicaciones(request, response, next) {
    try {
        const ubicaciones = await findAllUbicaciones();

        return response.json({ ubicaciones });
    } catch (error) {
        return next(error);
    }
}

module.exports = {
    getUbicaciones
};