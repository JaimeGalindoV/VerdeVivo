const { firmarToken, verificarToken, revocarToken, estaRevocado } = require('../../src/services/token.service');

describe('token.service', () => {
    const usuario = { _id: '507f1f77bcf86cd799439011', rol: 'usuario' };

    it('firma un token que se puede verificar y trae sub y rol', () => {
        const token = firmarToken(usuario);
        const payload = verificarToken(token);

        expect(payload.sub).toBe(usuario._id);
        expect(payload.rol).toBe(usuario.rol);
    });

    it('cada token lleva un jti distinto', () => {
        const primero = verificarToken(firmarToken(usuario));
        const segundo = verificarToken(firmarToken(usuario));

        expect(primero.jti).toEqual(expect.any(String));
        expect(primero.jti).not.toBe(segundo.jti);
    });

    it('revocarToken marca el jti como revocado y es idempotente', async () => {
        const payload = verificarToken(firmarToken(usuario));

        expect(await estaRevocado(payload.jti)).toBe(false);

        await revocarToken(payload);
        await revocarToken(payload);

        expect(await estaRevocado(payload.jti)).toBe(true);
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
