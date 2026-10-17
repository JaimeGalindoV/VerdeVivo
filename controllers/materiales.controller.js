const { findAllMateriales } = require('../db/mongo');

async function getMateriales(request, response, next) {
    try {
        const materiales = await findAllMateriales();

        return response.json({ materiales });
    } catch (error) {
        return next(error);
    }
}

module.exports = {
    getMateriales
};