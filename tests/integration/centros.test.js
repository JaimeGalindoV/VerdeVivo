jest.mock('../../src/services/geocoding.service');

const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../../src/app');
const Centro = require('../../src/models/centro.model');
const { geocodificar } = require('../../src/services/geocoding.service');
const HttpError = require('../../src/utils/HttpError');
const { crearUsuario, crearAdmin, bearer } = require('../helpers/auth');
const { crearMaterial, crearCentro } = require('../helpers/datos');

const idInexistente = () => new mongoose.Types.ObjectId().toString();

beforeEach(() => {
    geocodificar.mockReset();
    geocodificar.mockResolvedValue({ lat: 20.7, lng: -103.4 });
});

describe('GET /api/centros', () => {
    it('filtra por material y regresa los materiales poblados', async () => {
        const ropa = await crearMaterial({ nombre: 'Ropa y calzado' });
        const papel = await crearMaterial({ nombre: 'Papel y carton' });

        await crearCentro({ nombre: 'Bred', materiales: [ropa._id] });
        await crearCentro({ nombre: 'Casa CEM', materiales: [papel._id] });

        const respuesta = await request(app).get(`/api/centros?material=${ropa._id}`);

        expect(respuesta.status).toBe(200);
        expect(respuesta.body.centros).toHaveLength(1);
        expect(respuesta.body.centros[0].nombre).toBe('Bred');
        expect(respuesta.body.centros[0].materiales).toEqual([
            { _id: ropa._id.toString(), nombre: 'Ropa y calzado' }
        ]);
    });
});

describe('GET /api/centros/:id', () => {
    it('regresa el centro formateado con materiales poblados', async () => {
        const vidrio = await crearMaterial({ nombre: 'Vidrios' });
        const centro = await crearCentro({ nombre: 'Recyglass', materiales: [vidrio._id], lat: 20.6, lng: -103.5 });

        const respuesta = await request(app).get(`/api/centros/${centro._id}`);

        expect(respuesta.status).toBe(200);
        expect(respuesta.body.centro).toMatchObject({
            nombre: 'Recyglass',
            materiales: [{ _id: vidrio._id.toString(), nombre: 'Vidrios' }],
            coordenadas: { lat: 20.6, lng: -103.5 },
            mapsUrl: 'https://www.google.com/maps/search/?api=1&query=20.6,-103.5',
            foto: null
        });
        expect(respuesta.body.centro.distanciaKm).toBeUndefined();
    });

    it('agrega distanciaKm cuando llegan lat y lng', async () => {
        const centro = await crearCentro({ lat: 20.6767, lng: -103.3475 });

        const respuesta = await request(app).get(`/api/centros/${centro._id}?lat=20.6767&lng=-103.3475`);

        expect(respuesta.status).toBe(200);
        expect(respuesta.body.centro.distanciaKm).toBe(0);
    });

    it('un centro sin ubicación trae coordenadas, mapsUrl y distanciaKm en null', async () => {
        const centro = await crearCentro({ sinUbicacion: true });

        const respuesta = await request(app).get(`/api/centros/${centro._id}?lat=20.6&lng=-103.3`);

        expect(respuesta.status).toBe(200);
        expect(respuesta.body.centro).toMatchObject({
            direccion: null,
            coordenadas: null,
            mapsUrl: null,
            distanciaKm: null
        });
        expect(respuesta.body.centro).not.toHaveProperty('aDomicilio');
    });

    it('responde 400 con lat sin lng', async () => {
        const centro = await crearCentro();

        const respuesta = await request(app).get(`/api/centros/${centro._id}?lat=20.6`);

        expect(respuesta.status).toBe(400);
    });

    it('responde 404 si no existe y 400 con id mal formado', async () => {
        expect((await request(app).get(`/api/centros/${idInexistente()}`)).status).toBe(404);
        expect((await request(app).get('/api/centros/abc')).status).toBe(400);
    });
});

describe('POST /api/centros', () => {
    const cuerpoValido = () => ({
        nombre: 'Ecocentro',
        descripcion: 'Recibe vidrio',
        direccion: 'Av. Siempre Viva 742',
        municipio: 'Zapopan',
        telefonos: ['33 1234 5678'],
        web: 'https://ecocentro.mx',
        horario: 'L-V 9-17'
    });

    it('responde 401 sin token y 403 con un usuario normal', async () => {
        const usuario = await crearUsuario();

        expect((await request(app).post('/api/centros').send(cuerpoValido())).status).toBe(401);

        const respuesta = await request(app)
            .post('/api/centros')
            .set('Authorization', bearer(usuario))
            .send(cuerpoValido());

        expect(respuesta.status).toBe(403);
        expect(await Centro.countDocuments()).toBe(0);
    });

    it('crea el centro con las coordenadas de Nominatim', async () => {
        const admin = await crearAdmin();
        const vidrio = await crearMaterial();

        const respuesta = await request(app)
            .post('/api/centros')
            .set('Authorization', bearer(admin))
            .send({ ...cuerpoValido(), materiales: [vidrio._id, vidrio._id], extra: 'x' });

        expect(respuesta.status).toBe(201);
        expect(geocodificar).toHaveBeenCalledWith('Av. Siempre Viva 742', 'Zapopan');
        expect(respuesta.body.centro).toMatchObject({
            nombre: 'Ecocentro',
            coordenadas: { lat: 20.7, lng: -103.4 },
            materiales: [{ _id: vidrio._id.toString() }]
        });
        expect(respuesta.body.centro.extra).toBeUndefined();

        const guardado = await Centro.findById(respuesta.body.centro._id);
        expect(guardado.ubicacion.coordinates).toEqual([-103.4, 20.7]);
    });

    it('usa lat y lng explícitos sin llamar a Nominatim', async () => {
        const admin = await crearAdmin();

        const respuesta = await request(app)
            .post('/api/centros')
            .set('Authorization', bearer(admin))
            .send({ ...cuerpoValido(), lat: 20.5, lng: -103.2 });

        expect(respuesta.status).toBe(201);
        expect(geocodificar).not.toHaveBeenCalled();
        expect(respuesta.body.centro.coordenadas).toEqual({ lat: 20.5, lng: -103.2 });
    });

    it('crea un centro sin dirección ni ubicación', async () => {
        const admin = await crearAdmin();

        const respuesta = await request(app)
            .post('/api/centros')
            .set('Authorization', bearer(admin))
            .send({ nombre: 'Recolección a domicilio', descripcion: 'Pasan por tu casa' });

        expect(respuesta.status).toBe(201);
        expect(geocodificar).not.toHaveBeenCalled();
        expect(respuesta.body.centro).toMatchObject({ coordenadas: null, mapsUrl: null, direccion: null });

        const guardado = await Centro.findById(respuesta.body.centro._id).lean();
        expect(guardado.ubicacion).toBeUndefined();
    });

    it('responde 422 si Nominatim no encuentra la dirección', async () => {
        const admin = await crearAdmin();
        geocodificar.mockResolvedValue(null);

        const respuesta = await request(app)
            .post('/api/centros')
            .set('Authorization', bearer(admin))
            .send(cuerpoValido());

        expect(respuesta.status).toBe(422);
        expect(await Centro.countDocuments()).toBe(0);
    });

    it('responde 502 si Nominatim falla', async () => {
        const admin = await crearAdmin();
        geocodificar.mockRejectedValue(new HttpError(502, 'No se pudo consultar el servicio de geocodificación'));

        const respuesta = await request(app)
            .post('/api/centros')
            .set('Authorization', bearer(admin))
            .send(cuerpoValido());

        expect(respuesta.status).toBe(502);
        expect(await Centro.countDocuments()).toBe(0);
    });

    it('responde 400 sin descripción y no llama a Nominatim', async () => {
        const admin = await crearAdmin();
        const { descripcion, ...sinDescripcion } = cuerpoValido();

        const respuesta = await request(app)
            .post('/api/centros')
            .set('Authorization', bearer(admin))
            .send(sinDescripcion);

        expect(respuesta.status).toBe(400);
        expect(respuesta.body.detalles).toEqual([expect.objectContaining({ campo: 'descripcion' })]);
        expect(geocodificar).not.toHaveBeenCalled();
    });

    it('responde 400 con una web inválida', async () => {
        const admin = await crearAdmin();

        const respuesta = await request(app)
            .post('/api/centros')
            .set('Authorization', bearer(admin))
            .send({ ...cuerpoValido(), web: 'ecocentro.mx' });

        expect(respuesta.status).toBe(400);
    });

    it('responde 400 con un material inexistente o mal formado', async () => {
        const admin = await crearAdmin();

        const inexistente = await request(app)
            .post('/api/centros')
            .set('Authorization', bearer(admin))
            .send({ ...cuerpoValido(), materiales: [idInexistente()] });

        const malFormado = await request(app)
            .post('/api/centros')
            .set('Authorization', bearer(admin))
            .send({ ...cuerpoValido(), materiales: ['abc'] });

        expect(inexistente.status).toBe(400);
        expect(inexistente.body.error).toBe('Algún material no existe');
        expect(malFormado.status).toBe(400);
    });

    it('responde 400 con lat sin lng o fuera de rango', async () => {
        const admin = await crearAdmin();

        const sinLng = await request(app)
            .post('/api/centros')
            .set('Authorization', bearer(admin))
            .send({ ...cuerpoValido(), lat: 20.5 });

        const fueraDeRango = await request(app)
            .post('/api/centros')
            .set('Authorization', bearer(admin))
            .send({ ...cuerpoValido(), lat: 120, lng: -103 });

        expect(sinLng.status).toBe(400);
        expect(fueraDeRango.status).toBe(400);
    });
});

describe('PATCH /api/centros/:id', () => {
    it('cambiar solo el nombre no llama a Nominatim ni toca la ubicación', async () => {
        const admin = await crearAdmin();
        const centro = await crearCentro({ lat: 20.6, lng: -103.5 });

        const respuesta = await request(app)
            .patch(`/api/centros/${centro._id}`)
            .set('Authorization', bearer(admin))
            .send({ nombre: 'Nuevo nombre' });

        expect(respuesta.status).toBe(200);
        expect(respuesta.body.centro).toMatchObject({
            nombre: 'Nuevo nombre',
            descripcion: centro.descripcion,
            coordenadas: { lat: 20.6, lng: -103.5 }
        });
        expect(geocodificar).not.toHaveBeenCalled();
    });

    it('cambiar la dirección vuelve a geocodificar', async () => {
        const admin = await crearAdmin();
        const centro = await crearCentro({ lat: 20.6, lng: -103.5 });

        const respuesta = await request(app)
            .patch(`/api/centros/${centro._id}`)
            .set('Authorization', bearer(admin))
            .send({ direccion: 'Otra calle 123' });

        expect(respuesta.status).toBe(200);
        expect(geocodificar).toHaveBeenCalledWith('Otra calle 123', 'Guadalajara');
        expect(respuesta.body.centro.coordenadas).toEqual({ lat: 20.7, lng: -103.4 });
    });

    it('quitar la dirección también quita la ubicación', async () => {
        const admin = await crearAdmin();
        const centro = await crearCentro();

        const respuesta = await request(app)
            .patch(`/api/centros/${centro._id}`)
            .set('Authorization', bearer(admin))
            .send({ direccion: null, municipio: '' });

        expect(respuesta.status).toBe(200);
        expect(respuesta.body.centro).toMatchObject({ direccion: null, municipio: null, coordenadas: null });
        expect(geocodificar).not.toHaveBeenCalled();

        const guardado = await Centro.findById(centro._id).lean();
        expect(guardado.ubicacion).toBeUndefined();
        expect(guardado.direccion).toBeUndefined();
    });

    it('agregar dirección a un centro sin ubicación lo geocodifica', async () => {
        const admin = await crearAdmin();
        const centro = await crearCentro({ sinUbicacion: true });

        const respuesta = await request(app)
            .patch(`/api/centros/${centro._id}`)
            .set('Authorization', bearer(admin))
            .send({ direccion: 'Calle Nueva 1', municipio: 'Tonalá' });

        expect(respuesta.status).toBe(200);
        expect(respuesta.body.centro.coordenadas).toEqual({ lat: 20.7, lng: -103.4 });
        expect(geocodificar).toHaveBeenCalledWith('Calle Nueva 1', 'Tonalá');
    });

    it('reemplaza los materiales', async () => {
        const admin = await crearAdmin();
        const [a, b] = [await crearMaterial(), await crearMaterial()];
        const centro = await crearCentro({ materiales: [a._id] });

        const respuesta = await request(app)
            .patch(`/api/centros/${centro._id}`)
            .set('Authorization', bearer(admin))
            .send({ materiales: [b._id] });

        expect(respuesta.status).toBe(200);
        expect(respuesta.body.centro.materiales.map(m => m._id)).toEqual([b._id.toString()]);
    });

    it('responde 400 si se intenta vaciar la descripción', async () => {
        const admin = await crearAdmin();
        const centro = await crearCentro();

        const respuesta = await request(app)
            .patch(`/api/centros/${centro._id}`)
            .set('Authorization', bearer(admin))
            .send({ descripcion: '' });

        expect(respuesta.status).toBe(400);
    });

    it('responde 404 si no existe y 403 con un usuario normal', async () => {
        const admin = await crearAdmin();
        const usuario = await crearUsuario();
        const centro = await crearCentro();

        const noExiste = await request(app)
            .patch(`/api/centros/${idInexistente()}`)
            .set('Authorization', bearer(admin))
            .send({ nombre: 'x' });

        const sinPermiso = await request(app)
            .patch(`/api/centros/${centro._id}`)
            .set('Authorization', bearer(usuario))
            .send({ nombre: 'x' });

        expect(noExiste.status).toBe(404);
        expect(sinPermiso.status).toBe(403);
    });
});

describe('DELETE /api/centros/:id', () => {
    it('borra el centro y responde 204', async () => {
        const admin = await crearAdmin();
        const centro = await crearCentro();

        const respuesta = await request(app)
            .delete(`/api/centros/${centro._id}`)
            .set('Authorization', bearer(admin));

        expect(respuesta.status).toBe(204);
        expect(await Centro.findById(centro._id)).toBeNull();
    });

    it('responde 404 si no existe, 403 con usuario normal y 401 sin token', async () => {
        const admin = await crearAdmin();
        const usuario = await crearUsuario();
        const centro = await crearCentro();

        expect((await request(app).delete(`/api/centros/${idInexistente()}`).set('Authorization', bearer(admin))).status).toBe(404);
        expect((await request(app).delete(`/api/centros/${centro._id}`).set('Authorization', bearer(usuario))).status).toBe(403);
        expect((await request(app).delete(`/api/centros/${centro._id}`)).status).toBe(401);
        expect(await Centro.findById(centro._id)).not.toBeNull();
    });
});
