const mongoose = require('mongoose');
const { noEncontrado, manejadorErrores } = require('../../src/middlewares/errorHandler');
const HttpError = require('../../src/utils/HttpError');

function crearResponseFalso() {
    const res = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis()
    };

    return res;
}

describe('noEncontrado', () => {
    it('responde 404 con error', () => {
        const res = crearResponseFalso();

        noEncontrado({}, res);

        expect(res.status).toHaveBeenCalledWith(404);
        expect(res.json).toHaveBeenCalledWith({ error: 'Ruta no encontrada' });
    });
});

describe('manejadorErrores', () => {
    it('traduce HttpError a su status y mensaje', () => {
        const res = crearResponseFalso();

        manejadorErrores(new HttpError(409, 'conflicto', [{ campo: 'nombre' }]), {}, res, jest.fn());

        expect(res.status).toHaveBeenCalledWith(409);
        expect(res.json).toHaveBeenCalledWith({ error: 'conflicto', detalles: [{ campo: 'nombre' }] });
    });

    it('traduce mongoose.Error.CastError a 400', () => {
        const res = crearResponseFalso();

        manejadorErrores(new mongoose.Error.CastError('ObjectId', 'x', 'id'), {}, res, jest.fn());

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith({ error: 'El identificador no es válido' });
    });

    it('traduce error de duplicado (11000) a 409', () => {
        const res = crearResponseFalso();
        const error = Object.assign(new Error('duplicado'), {
            code: 11000,
            keyValue: { nombre: 'Vidrios' }
        });

        manejadorErrores(error, {}, res, jest.fn());

        expect(res.status).toHaveBeenCalledWith(409);
        expect(res.json).toHaveBeenCalledWith({
            error: 'Ya existe un registro con ese valor',
            detalles: [{ campo: 'nombre' }]
        });
    });

    it('traduce JSON mal formado a 400', () => {
        const res = crearResponseFalso();

        manejadorErrores({ type: 'entity.parse.failed' }, {}, res, jest.fn());

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith({ error: 'El cuerpo no es JSON válido' });
    });

    it('cualquier otro error responde 500', () => {
        const res = crearResponseFalso();

        manejadorErrores(new Error('inesperado'), {}, res, jest.fn());

        expect(res.status).toHaveBeenCalledWith(500);
        expect(res.json).toHaveBeenCalledWith({ error: 'Error interno del servidor' });
    });
});
