const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../../src/app');
const Material = require('../../src/models/material.model');
const Centro = require('../../src/models/centro.model');
const { crearUsuario, crearAdmin, bearer } = require('../helpers/auth');

// El indice unico se crea en segundo plano; hay que esperarlo para probar duplicados.
beforeAll(() => Material.init());

const idInexistente = () => new mongoose.Types.ObjectId().toString();

describe('GET /api/materiales', () => {
    it('regresa los materiales ordenados por nombre, respetando acentos', async () => {
        await Material.insertMany([{ nombre: 'Vidrios' }, { nombre: 'Électricos' }, { nombre: 'Cartón' }]);

        const respuesta = await request(app).get('/api/materiales');

        expect(respuesta.status).toBe(200);
        expect(respuesta.body.materiales.map(material => material.nombre)).toEqual([
            'Cartón',
            'Électricos',
            'Vidrios'
        ]);
    });
});

describe('GET /api/materiales/:id', () => {
    it('regresa el material', async () => {
        const material = await Material.create({ nombre: 'Vidrios', descripcion: 'Botellas' });

        const respuesta = await request(app).get(`/api/materiales/${material._id}`);

        expect(respuesta.status).toBe(200);
        expect(respuesta.body.material).toMatchObject({ nombre: 'Vidrios', descripcion: 'Botellas' });
    });

    it('responde 404 si no existe', async () => {
        const respuesta = await request(app).get(`/api/materiales/${idInexistente()}`);

        expect(respuesta.status).toBe(404);
        expect(respuesta.body.error).toBe('Material no encontrado');
    });

    it('responde 400 con un id mal formado', async () => {
        const respuesta = await request(app).get('/api/materiales/abc');

        expect(respuesta.status).toBe(400);
    });
});

describe('POST /api/materiales', () => {
    it('responde 401 sin token', async () => {
        const respuesta = await request(app).post('/api/materiales').send({ nombre: 'Vidrios' });

        expect(respuesta.status).toBe(401);
    });

    it('responde 403 con un usuario que no es admin', async () => {
        const usuario = await crearUsuario();

        const respuesta = await request(app)
            .post('/api/materiales')
            .set('Authorization', bearer(usuario))
            .send({ nombre: 'Vidrios' });

        expect(respuesta.status).toBe(403);
        expect(await Material.countDocuments()).toBe(0);
    });

    it('crea el material con un admin e ignora campos extra', async () => {
        const admin = await crearAdmin();

        const respuesta = await request(app)
            .post('/api/materiales')
            .set('Authorization', bearer(admin))
            .send({ nombre: '  Vidrios  ', descripcion: 'Botellas y frascos', _id: idInexistente(), extra: 'x' });

        expect(respuesta.status).toBe(201);
        expect(respuesta.body.material).toMatchObject({ nombre: 'Vidrios', descripcion: 'Botellas y frascos' });
        expect(respuesta.body.material.extra).toBeUndefined();
        expect(await Material.countDocuments()).toBe(1);
    });

    it('responde 400 sin nombre', async () => {
        const admin = await crearAdmin();

        const respuesta = await request(app)
            .post('/api/materiales')
            .set('Authorization', bearer(admin))
            .send({ descripcion: 'Sin nombre' });

        expect(respuesta.status).toBe(400);
        expect(respuesta.body.detalles).toEqual([
            expect.objectContaining({ campo: 'nombre' })
        ]);
    });

    it('responde 400 con un nombre de mas de 60 caracteres', async () => {
        const admin = await crearAdmin();

        const respuesta = await request(app)
            .post('/api/materiales')
            .set('Authorization', bearer(admin))
            .send({ nombre: 'x'.repeat(61) });

        expect(respuesta.status).toBe(400);
    });

    it.each(['Vidrios', 'VIDRIOS', 'vídrios'])('responde 409 con el nombre repetido "%s"', async nombre => {
        const admin = await crearAdmin();
        await Material.create({ nombre: 'Vidrios' });

        const respuesta = await request(app)
            .post('/api/materiales')
            .set('Authorization', bearer(admin))
            .send({ nombre });

        expect(respuesta.status).toBe(409);
        expect(await Material.countDocuments()).toBe(1);
    });
});

describe('PATCH /api/materiales/:id', () => {
    it('cambia solo los campos que llegan', async () => {
        const admin = await crearAdmin();
        const material = await Material.create({ nombre: 'Vidrios', descripcion: 'Botellas' });

        const respuesta = await request(app)
            .patch(`/api/materiales/${material._id}`)
            .set('Authorization', bearer(admin))
            .send({ descripcion: 'Botellas y frascos' });

        expect(respuesta.status).toBe(200);
        expect(respuesta.body.material).toMatchObject({ nombre: 'Vidrios', descripcion: 'Botellas y frascos' });
    });

    it('responde 400 si el nombre queda vacio', async () => {
        const admin = await crearAdmin();
        const material = await Material.create({ nombre: 'Vidrios' });

        const respuesta = await request(app)
            .patch(`/api/materiales/${material._id}`)
            .set('Authorization', bearer(admin))
            .send({ nombre: '' });

        expect(respuesta.status).toBe(400);
    });

    it('responde 409 al renombrar a un nombre existente', async () => {
        const admin = await crearAdmin();
        await Material.create({ nombre: 'Vidrios' });
        const material = await Material.create({ nombre: 'Plasticos' });

        const respuesta = await request(app)
            .patch(`/api/materiales/${material._id}`)
            .set('Authorization', bearer(admin))
            .send({ nombre: 'vidrios' });

        expect(respuesta.status).toBe(409);
    });

    it('responde 404 si no existe', async () => {
        const admin = await crearAdmin();

        const respuesta = await request(app)
            .patch(`/api/materiales/${idInexistente()}`)
            .set('Authorization', bearer(admin))
            .send({ descripcion: 'x' });

        expect(respuesta.status).toBe(404);
    });

    it('responde 403 con un usuario que no es admin', async () => {
        const usuario = await crearUsuario();
        const material = await Material.create({ nombre: 'Vidrios' });

        const respuesta = await request(app)
            .patch(`/api/materiales/${material._id}`)
            .set('Authorization', bearer(usuario))
            .send({ nombre: 'Otro' });

        expect(respuesta.status).toBe(403);
    });
});

describe('DELETE /api/materiales/:id', () => {
    it('borra el material y responde 204', async () => {
        const admin = await crearAdmin();
        const material = await Material.create({ nombre: 'Vidrios' });

        const respuesta = await request(app)
            .delete(`/api/materiales/${material._id}`)
            .set('Authorization', bearer(admin));

        expect(respuesta.status).toBe(204);
        expect(respuesta.text).toBe('');
        expect(await Material.findById(material._id)).toBeNull();
    });

    it('responde 409 con los centros que lo reciben', async () => {
        const admin = await crearAdmin();
        const material = await Material.create({ nombre: 'Vidrios' });
        const centro = await Centro.create({ nombre: 'Recyglass', materiales: [material._id] });

        const respuesta = await request(app)
            .delete(`/api/materiales/${material._id}`)
            .set('Authorization', bearer(admin));

        expect(respuesta.status).toBe(409);
        expect(respuesta.body.detalles).toEqual([{ _id: centro._id.toString(), nombre: 'Recyglass' }]);
        expect(await Material.findById(material._id)).not.toBeNull();
    });

    it('responde 404 si no existe', async () => {
        const admin = await crearAdmin();

        const respuesta = await request(app)
            .delete(`/api/materiales/${idInexistente()}`)
            .set('Authorization', bearer(admin));

        expect(respuesta.status).toBe(404);
    });

    it('responde 401 sin token', async () => {
        const material = await Material.create({ nombre: 'Vidrios' });

        const respuesta = await request(app).delete(`/api/materiales/${material._id}`);

        expect(respuesta.status).toBe(401);
    });
});
