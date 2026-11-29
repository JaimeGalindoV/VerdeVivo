const optionalAuth = require('../../src/middlewares/optionalAuth');
const Usuario = require('../../src/models/usuario.model');
const { crearUsuario, bearer } = require('../helpers/auth');

function peticion(authorization) {
    return { headers: authorization ? { authorization } : {} };
}

describe('optionalAuth', () => {
    it('deja pasar sin req.usuario cuando no hay token', async () => {
        const req = peticion();
        const next = jest.fn();

        await optionalAuth(req, {}, next);

        expect(next).toHaveBeenCalledWith();
        expect(req.usuario).toBeUndefined();
    });

    it('llena req.usuario con un token valido', async () => {
        const usuario = await crearUsuario();
        const req = peticion(bearer(usuario));
        const next = jest.fn();

        await optionalAuth(req, {}, next);

        expect(next).toHaveBeenCalledWith();
        expect(req.usuario._id.toString()).toBe(usuario._id.toString());
    });

    it('deja pasar sin req.usuario con un token invalido', async () => {
        const req = peticion('Bearer token-invalido');
        const next = jest.fn();

        await optionalAuth(req, {}, next);

        expect(next).toHaveBeenCalledWith();
        expect(req.usuario).toBeUndefined();
    });

    it('deja pasar sin req.usuario si el usuario del token ya no existe', async () => {
        const usuario = await crearUsuario();
        const req = peticion(bearer(usuario));
        const next = jest.fn();

        await Usuario.deleteOne({ _id: usuario._id });
        await optionalAuth(req, {}, next);

        expect(next).toHaveBeenCalledWith();
        expect(req.usuario).toBeUndefined();
    });
});
