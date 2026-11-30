const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../../src/app');
const Favorito = require('../../src/models/favorito.model');
const { crearUsuario, crearAdmin, bearer } = require('../helpers/auth');
const { crearCentro } = require('../helpers/datos');

// El índice único (usuario, centro) se crea en segundo plano; hay que esperarlo para probar duplicados.
beforeAll(() => Favorito.init());

const idInexistente = () => new mongoose.Types.ObjectId().toString();

function guardar(usuario, cuerpo) {
    return request(app).post('/api/favoritos').set('Authorization', bearer(usuario)).send(cuerpo);
}

describe('rutas de favoritos sin sesión', () => {
    it.each([
        ['get', '/api/favoritos'],
        ['get', `/api/favoritos/${idInexistente()}`],
        ['post', '/api/favoritos'],
        ['patch', `/api/favoritos/${idInexistente()}`],
        ['delete', `/api/favoritos/${idInexistente()}`]
    ])('%s %s responde 401', async (metodo, ruta) => {
        const respuesta = await request(app)[metodo](ruta).send({});

        expect(respuesta.status).toBe(401);
    });
});

describe('POST /api/favoritos', () => {
    it('guarda el centro con su nota y regresa el centro poblado', async () => {
        const usuario = await crearUsuario();
        const centro = await crearCentro({ nombre: 'Casa CEM', direccion: 'Av. Chapultepec 376', municipio: 'Guadalajara' });

        const respuesta = await guardar(usuario, { centro: centro._id, nota: '  Queda cerca del trabajo  ' });

        expect(respuesta.status).toBe(201);
        expect(respuesta.body.favorito).toMatchObject({
            nota: 'Queda cerca del trabajo',
            centro: { _id: centro._id.toString(), nombre: 'Casa CEM', direccion: 'Av. Chapultepec 376', municipio: 'Guadalajara' }
        });
        expect(respuesta.body.favorito).not.toHaveProperty('usuario');

        const guardado = await Favorito.findById(respuesta.body.favorito._id);
        expect(guardado.usuario.toString()).toBe(usuario._id.toString());
    });

    it('la nota es opcional', async () => {
        const usuario = await crearUsuario();
        const centro = await crearCentro();

        const respuesta = await guardar(usuario, { centro: centro._id });

        expect(respuesta.status).toBe(201);
        expect(respuesta.body.favorito.nota).toBeNull();
    });

    it('ignora un usuario enviado en el cuerpo', async () => {
        const usuario = await crearUsuario();
        const otro = await crearUsuario();
        const centro = await crearCentro();

        const respuesta = await guardar(usuario, { centro: centro._id, usuario: otro._id });

        expect(respuesta.status).toBe(201);
        const guardado = await Favorito.findById(respuesta.body.favorito._id);
        expect(guardado.usuario.toString()).toBe(usuario._id.toString());
    });

    it('responde 409 si el centro ya es favorito del usuario', async () => {
        const usuario = await crearUsuario();
        const centro = await crearCentro();

        await guardar(usuario, { centro: centro._id });
        const respuesta = await guardar(usuario, { centro: centro._id });

        expect(respuesta.status).toBe(409);
        expect(respuesta.body.error).toBe('Este centro ya está en tus favoritos');
        expect(await Favorito.countDocuments()).toBe(1);
    });

    it('otro usuario sí puede guardar el mismo centro', async () => {
        const centro = await crearCentro();

        await guardar(await crearUsuario(), { centro: centro._id });
        const respuesta = await guardar(await crearUsuario(), { centro: centro._id });

        expect(respuesta.status).toBe(201);
    });

    it('responde 404 si el centro no existe', async () => {
        const respuesta = await guardar(await crearUsuario(), { centro: idInexistente() });

        expect(respuesta.status).toBe(404);
        expect(respuesta.body.error).toBe('Centro no encontrado');
    });

    it.each([
        ['sin centro', {}],
        ['con centro mal formado', { centro: 'abc' }]
    ])('responde 400 %s', async (_caso, cuerpo) => {
        const respuesta = await guardar(await crearUsuario(), cuerpo);

        expect(respuesta.status).toBe(400);
    });

    it('responde 400 con una nota de más de 200 caracteres', async () => {
        const centro = await crearCentro();

        const respuesta = await guardar(await crearUsuario(), { centro: centro._id, nota: 'x'.repeat(201) });

        expect(respuesta.status).toBe(400);
        expect(await Favorito.countDocuments()).toBe(0);
    });
});

describe('GET /api/favoritos', () => {
    it('regresa solo los favoritos del usuario, más recientes primero', async () => {
        const usuario = await crearUsuario();
        const otro = await crearUsuario();
        const [primero, segundo, ajeno] = [
            await crearCentro({ nombre: 'Primero' }),
            await crearCentro({ nombre: 'Segundo' }),
            await crearCentro({ nombre: 'Ajeno' })
        ];

        await guardar(usuario, { centro: primero._id });
        await guardar(usuario, { centro: segundo._id });
        await guardar(otro, { centro: ajeno._id });

        const respuesta = await request(app).get('/api/favoritos').set('Authorization', bearer(usuario));

        expect(respuesta.status).toBe(200);
        expect(respuesta.body.favoritos.map(favorito => favorito.centro.nombre)).toEqual(['Segundo', 'Primero']);
    });

    it('regresa una lista vacía si no tiene favoritos', async () => {
        const respuesta = await request(app).get('/api/favoritos').set('Authorization', bearer(await crearUsuario()));

        expect(respuesta.status).toBe(200);
        expect(respuesta.body).toEqual({ favoritos: [] });
    });
});

describe('GET, PATCH y DELETE /api/favoritos/:id', () => {
    let usuario;
    let favoritoId;

    beforeEach(async () => {
        usuario = await crearUsuario();
        const centro = await crearCentro({ nombre: 'Casa CEM' });
        const respuesta = await guardar(usuario, { centro: centro._id, nota: 'Original' });
        favoritoId = respuesta.body.favorito._id;
    });

    it('GET regresa el favorito', async () => {
        const respuesta = await request(app).get(`/api/favoritos/${favoritoId}`).set('Authorization', bearer(usuario));

        expect(respuesta.status).toBe(200);
        expect(respuesta.body.favorito).toMatchObject({ _id: favoritoId, nota: 'Original', centro: { nombre: 'Casa CEM' } });
    });

    it('PATCH cambia la nota y no deja cambiar el centro', async () => {
        const otroCentro = await crearCentro({ nombre: 'Otro' });

        const respuesta = await request(app)
            .patch(`/api/favoritos/${favoritoId}`)
            .set('Authorization', bearer(usuario))
            .send({ nota: 'Nueva nota', centro: otroCentro._id });

        expect(respuesta.status).toBe(200);
        expect(respuesta.body.favorito).toMatchObject({ nota: 'Nueva nota', centro: { nombre: 'Casa CEM' } });
    });

    it('PATCH con nota vacía la borra', async () => {
        const respuesta = await request(app)
            .patch(`/api/favoritos/${favoritoId}`)
            .set('Authorization', bearer(usuario))
            .send({ nota: '' });

        expect(respuesta.status).toBe(200);
        expect(respuesta.body.favorito.nota).toBeNull();
    });

    it('PATCH responde 400 con una nota de más de 200 caracteres', async () => {
        const respuesta = await request(app)
            .patch(`/api/favoritos/${favoritoId}`)
            .set('Authorization', bearer(usuario))
            .send({ nota: 'x'.repeat(201) });

        expect(respuesta.status).toBe(400);
    });

    it('DELETE borra el favorito y responde 204', async () => {
        const respuesta = await request(app).delete(`/api/favoritos/${favoritoId}`).set('Authorization', bearer(usuario));

        expect(respuesta.status).toBe(204);
        expect(await Favorito.findById(favoritoId)).toBeNull();
    });

    it.each(['get', 'patch', 'delete'])('%s de un favorito de otro usuario responde 404 y no lo toca', async metodo => {
        const otro = await crearUsuario();

        const respuesta = await request(app)[metodo](`/api/favoritos/${favoritoId}`)
            .set('Authorization', bearer(otro))
            .send({ nota: 'Intruso' });

        expect(respuesta.status).toBe(404);
        const guardado = await Favorito.findById(favoritoId);
        expect(guardado.nota).toBe('Original');
    });

    it('un admin tampoco ve favoritos ajenos', async () => {
        const respuesta = await request(app).get(`/api/favoritos/${favoritoId}`).set('Authorization', bearer(await crearAdmin()));

        expect(respuesta.status).toBe(404);
    });

    it.each(['get', 'patch', 'delete'])('%s responde 404 si no existe y 400 con id mal formado', async metodo => {
        const noExiste = await request(app)[metodo](`/api/favoritos/${idInexistente()}`).set('Authorization', bearer(usuario)).send({});
        const malFormado = await request(app)[metodo]('/api/favoritos/abc').set('Authorization', bearer(usuario)).send({});

        expect(noExiste.status).toBe(404);
        expect(malFormado.status).toBe(400);
    });
});

describe('integración con centros', () => {
    it('borrar un centro borra sus favoritos', async () => {
        const usuario = await crearUsuario();
        const centro = await crearCentro();
        const otroCentro = await crearCentro();
        await guardar(usuario, { centro: centro._id });
        await guardar(usuario, { centro: otroCentro._id });

        const respuesta = await request(app).delete(`/api/centros/${centro._id}`).set('Authorization', bearer(await crearAdmin()));

        expect(respuesta.status).toBe(204);
        expect(await Favorito.countDocuments({ centro: centro._id })).toBe(0);
        expect(await Favorito.countDocuments({ centro: otroCentro._id })).toBe(1);
    });

    it('la búsqueda marca esFavorito con sesión y no trae el campo sin sesión', async () => {
        const usuario = await crearUsuario();
        const guardado = await crearCentro({ nombre: 'Guardado' });
        await crearCentro({ nombre: 'No guardado', lat: 20.7, lng: -103.4 });
        await crearCentro({ nombre: 'Sin ubicación', sinUbicacion: true });
        await guardar(usuario, { centro: guardado._id });

        const conSesion = await request(app).get('/api/centros').set('Authorization', bearer(usuario));
        const sinSesion = await request(app).get('/api/centros');

        const marcas = Object.fromEntries(conSesion.body.centros.map(centro => [centro.nombre, centro.esFavorito]));
        expect(marcas).toEqual({ Guardado: true, 'No guardado': false, 'Sin ubicación': false });
        sinSesion.body.centros.forEach(centro => expect(centro).not.toHaveProperty('esFavorito'));
    });

    it('esFavorito depende del usuario', async () => {
        const centro = await crearCentro();
        const conFavorito = await crearUsuario();
        await guardar(conFavorito, { centro: centro._id });

        const propio = await request(app).get(`/api/centros/${centro._id}`).set('Authorization', bearer(conFavorito));
        const ajeno = await request(app).get(`/api/centros/${centro._id}`).set('Authorization', bearer(await crearUsuario()));
        const anonimo = await request(app).get(`/api/centros/${centro._id}`);

        expect(propio.body.centro.esFavorito).toBe(true);
        expect(ajeno.body.centro.esFavorito).toBe(false);
        expect(anonimo.body.centro).not.toHaveProperty('esFavorito');
    });

    it('con un token inválido la búsqueda sigue funcionando sin esFavorito', async () => {
        await crearCentro();

        const respuesta = await request(app).get('/api/centros').set('Authorization', 'Bearer invalido');

        expect(respuesta.status).toBe(200);
        expect(respuesta.body.centros[0]).not.toHaveProperty('esFavorito');
    });
});
