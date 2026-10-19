const {
    findAllMateriales,
    findAllUbicaciones,
    findUbicacionesByMaterial
} = require('../db/mongo');

async function getUbicaciones(request, response, next) {
    try {
        const { material } = request.query;
        let ubicaciones;

        if (material !== undefined) {
            const materialId = Number(material);

            if (!Number.isInteger(materialId)) {
                return response.status(400).json({
                    error: 'El material debe ser un numero entero'
                });
            }

            ubicaciones = await findUbicacionesByMaterial(materialId);
        } else {
            ubicaciones = await findAllUbicaciones();
        }

        const materiales = await findAllMateriales();
        const nombres = new Map(materiales.map(m => [m.id, m.nombre]));

        const resultado = ubicaciones.map(ubicacion => ({
            ...ubicacion,
            materiales: ubicacion.materiales.map(id => ({
                id,
                nombre: nombres.get(id)
            }))
        }));

        return response.json({ ubicaciones: resultado });
    } catch (error) {
        return next(error);
    }
}

module.exports = {
    getUbicaciones
};