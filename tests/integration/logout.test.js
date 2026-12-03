const jwt = require('jsonwebtoken');
const request = require('supertest');
const app = require('../../src/app');
const env = require('../../src/config/env');
const TokenRevocado = require('../../src/models/token-revocado.model');
const { crearUsuario, tokenDe } = require('../helpers/auth');
const { crearCentro } = require('../helpers/datos');

const conToken = token => ({ Authorization: `Bearer ${token}` });

function logout(token) {
    const peticion = request(app).post('/api/auth/logout');

    return token ? peticion.set(conToken(token)) : peticion;
}

describe('POST /api/auth/logout', () => {
    it('responde 204 y el token deja de servir', async () => {
        const usuario = await crearUsuario();
        const token = tokenDe(usuario);

        expect((await request(app).get('/api/auth/me').set(conToken(token))).status).toBe(200);

        const respuesta = await logout(token);

        expect(respuesta.status).toBe(204);
        expect(respuesta.text).toBe('');

        const despues = await request(app).get('/api/auth/me').set(conToken(token));
        expect(despues.status).toBe(401);
        expect(despues.body.error).toBe('El token ya no es válido porque se cerró la sesión');
    });

    it('el token revocado tampoco sirve en otras rutas protegidas', async () => {
        const token = tokenDe(await crearUsuario());

        await logout(token);

        expect((await request(app).get('/api/favoritos').set(conToken(token))).status).toBe(401);
    });

    it('solo cierra esa sesión: otro token del mismo usuario sigue activo', async () => {
        const usuario = await crearUsuario();
        const tokenLaptop = tokenDe(usuario);
        const tokenCelular = tokenDe(usuario);

        expect(tokenLaptop).not.toBe(tokenCelular);

        await logout(tokenLaptop);

        expect((await request(app).get('/api/auth/me').set(conToken(tokenLaptop))).status).toBe(401);
        expect((await request(app).get('/api/auth/me').set(conToken(tokenCelular))).status).toBe(200);
    });

    it('guarda la revocación hasta el vencimiento original del token', async () => {
        const usuario = await crearUsuario();
        const token = tokenDe(usuario);
        const { jti, exp } = jwt.decode(token);

        await logout(token);

        const revocado = await TokenRevocado.findOne({ jti }).lean();
        expect(revocado.usuario.toString()).toBe(usuario._id.toString());
        expect(revocado.expiraEn.getTime()).toBe(exp * 1000);
    });

    it('responde 401 sin token, con un token inválido o si la sesión ya se cerró', async () => {
        const token = tokenDe(await crearUsuario());
        await logout(token);

        expect((await logout()).status).toBe(401);
        expect((await logout('invalido')).status).toBe(401);
        expect((await logout(token)).status).toBe(401);
    });

    it('con un token revocado, las rutas públicas responden como sin sesión', async () => {
        await crearCentro();
        const token = tokenDe(await crearUsuario());
        await logout(token);

        const respuesta = await request(app).get('/api/centros').set(conToken(token));

        expect(respuesta.status).toBe(200);
        expect(respuesta.body.centros[0]).not.toHaveProperty('esFavorito');
    });
});

describe('tokens sin identificador de sesión (jti)', () => {
    it('se rechazan porque no se podrían revocar', async () => {
        const usuario = await crearUsuario();
        const tokenViejo = jwt.sign({ sub: usuario._id.toString(), rol: usuario.rol }, env.JWT_SECRET, { expiresIn: '1h' });

        const respuesta = await request(app).get('/api/auth/me').set(conToken(tokenViejo));

        expect(respuesta.status).toBe(401);
        expect(respuesta.body.error).toBe('El token no es válido o venció');
    });
});
