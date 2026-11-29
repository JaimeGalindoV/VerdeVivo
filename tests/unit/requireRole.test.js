const requireRole = require('../../src/middlewares/requireRole');
const HttpError = require('../../src/utils/HttpError');

describe('requireRole', () => {
    it('llama a next cuando el usuario tiene el rol', () => {
        const req = { usuario: { rol: 'admin' } };
        const next = jest.fn();

        requireRole('admin')(req, {}, next);

        expect(next).toHaveBeenCalledWith();
    });

    it('lanza HttpError 403 cuando el usuario no tiene el rol', () => {
        const req = { usuario: { rol: 'usuario' } };
        const next = jest.fn();

        let error;

        try {
            requireRole('admin')(req, {}, next);
        } catch (err) {
            error = err;
        }

        expect(error).toBeInstanceOf(HttpError);
        expect(error.status).toBe(403);
        expect(next).not.toHaveBeenCalled();
    });

    it('lanza HttpError 403 cuando no hay usuario', () => {
        const next = jest.fn();

        expect(() => requireRole('admin')({}, {}, next)).toThrow(HttpError);
        expect(next).not.toHaveBeenCalled();
    });
});
