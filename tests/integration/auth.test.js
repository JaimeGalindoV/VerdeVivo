jest.mock('../../src/services/google.service');

const request = require('supertest');
const app = require('../../src/app');
const Usuario = require('../../src/models/usuario.model');
const { verificarIdToken } = require('../../src/services/google.service');
const { firmarToken } = require('../../src/services/token.service');

describe('POST /api/auth/google', () => {
    it('responde 400 si falta el idToken', async () => {
        const respuesta = await request(app).post('/api/auth/google').send({});

        expect(respuesta.status).toBe(400);
    });

    it('crea un usuario nuevo con rol usuario', async () => {
        verificarIdToken.mockResolvedValue({
            googleId: 'google-1',
            email: 'persona@iteso.mx',
            nombre: 'Persona',
            foto: 'https://foto.com/a.png'
        });

        const respuesta = await request(app).post('/api/auth/google').send({ idToken: 'x' });

        expect(respuesta.status).toBe(200);
        expect(respuesta.body.token).toBeDefined();
        expect(respuesta.body.usuario.rol).toBe('usuario');
        expect(respuesta.body.usuario.email).toBe('persona@iteso.mx');
    });

    it('crea un usuario con rol admin si el correo esta en ADMIN_EMAILS', async () => {
        verificarIdToken.mockResolvedValue({
            googleId: 'google-2',
            email: 'admin@iteso.mx',
            nombre: 'Admin',
            foto: null
        });

        const respuesta = await request(app).post('/api/auth/google').send({ idToken: 'x' });

        expect(respuesta.body.usuario.rol).toBe('admin');
    });

    it('no duplica al usuario en una segunda llamada', async () => {
        verificarIdToken.mockResolvedValue({
            googleId: 'google-3',
            email: 'otra@iteso.mx',
            nombre: 'Otra',
            foto: null
        });

        const primera = await request(app).post('/api/auth/google').send({ idToken: 'x' });
        const segunda = await request(app).post('/api/auth/google').send({ idToken: 'x' });

        expect(primera.body.usuario._id).toBe(segunda.body.usuario._id);
        expect(await Usuario.countDocuments({ googleId: 'google-3' })).toBe(1);
    });
});

describe('GET /api/auth/me', () => {
    it('responde 401 sin token', async () => {
        const respuesta = await request(app).get('/api/auth/me');

        expect(respuesta.status).toBe(401);
    });

    it('responde 401 con un token invalido', async () => {
        const respuesta = await request(app).get('/api/auth/me').set('Authorization', 'Bearer invalido');

        expect(respuesta.status).toBe(401);
    });

    it('responde con el usuario autenticado', async () => {
        const usuario = await Usuario.create({
            googleId: 'google-4',
            email: 'valido@iteso.mx',
            nombre: 'Valido'
        });
        const token = firmarToken(usuario);

        const respuesta = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);

        expect(respuesta.status).toBe(200);
        expect(respuesta.body.usuario.email).toBe('valido@iteso.mx');
    });

    it('responde 401 si el usuario del token ya no existe', async () => {
        const usuario = await Usuario.create({
            googleId: 'google-5',
            email: 'borrado@iteso.mx',
            nombre: 'Borrado'
        });
        const token = firmarToken(usuario);

        await Usuario.deleteOne({ _id: usuario._id });

        const respuesta = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);

        expect(respuesta.status).toBe(401);
    });
});
