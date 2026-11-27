const mongoose = require('mongoose');
const validateObjectId = require('../../src/middlewares/validateObjectId');

describe('validateObjectId', () => {
    it('llama a next cuando el id es valido', () => {
        const req = { params: { id: new mongoose.Types.ObjectId().toString() } };
        const next = jest.fn();

        validateObjectId('id')(req, {}, next);

        expect(next).toHaveBeenCalledWith();
    });

    it('lanza HttpError 400 cuando el id no es valido', () => {
        const req = { params: { id: 'no-es-un-id' } };
        const next = jest.fn();

        expect(() => validateObjectId('id')(req, {}, next)).toThrow('El identificador no es válido');
        expect(next).not.toHaveBeenCalled();
    });
});
