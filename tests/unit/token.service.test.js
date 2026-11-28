const { firmarToken, verificarToken } = require('../../src/services/token.service');

describe('token.service', () => {
    const usuario = { _id: '507f1f77bcf86cd799439011', rol: 'usuario' };

    it('firma un token que se puede verificar y trae sub y rol', () => {
        const token = firmarToken(usuario);
        const payload = verificarToken(token);

        expect(payload.sub).toBe(usuario._id);
        expect(payload.rol).toBe(usuario.rol);
    });

    it('lanza un error al verificar un token invalido', () => {
        expect(() => verificarToken('token-invalido')).toThrow();
    });

    it('lanza un error al verificar un token vencido', () => {
        const jwt = require('jsonwebtoken');
        const env = require('../../src/config/env');
        const tokenVencido = jwt.sign({ sub: usuario._id, rol: usuario.rol }, env.JWT_SECRET, {
            expiresIn: -10
        });

        expect(() => verificarToken(tokenVencido)).toThrow();
    });
});
