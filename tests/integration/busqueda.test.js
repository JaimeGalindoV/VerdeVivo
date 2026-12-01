const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../../src/app');
const Centro = require('../../src/models/centro.model');
const { crearMaterial, crearCentro } = require('../helpers/datos');

// Puntos sobre la misma latitud, cada vez más al oeste del origen (≈1, 5 y 20 km).
const ORIGEN = { lat: 20.6767, lng: -103.3475 };
const PUNTOS = {
    cerca: { lat: 20.6767, lng: -103.3571 },
    medio: { lat: 20.6767, lng: -103.3955 },
    lejos: { lat: 20.6767, lng: -103.5395 }
};

const nombres = respuesta => respuesta.body.centros.map(centro => centro.nombre);

async function buscar(query = '') {
    return request(app).get(`/api/centros${query}`);
}

beforeAll(() => Centro.init());

describe('GET /api/centros (búsqueda)', () => {
    let papel;
    let plastico;
    let vidrio;
    let ropa;

    beforeEach(async () => {
        papel = await crearMaterial({ nombre: 'Papel' });
        plastico = await crearMaterial({ nombre: 'Plástico' });
        vidrio = await crearMaterial({ nombre: 'Vidrio' });
        ropa = await crearMaterial({ nombre: 'Ropa' });

        // Se crean en desorden para comprobar que el orden viene de la distancia.
        await crearCentro({ nombre: 'Lejos', ...PUNTOS.lejos, materiales: [papel._id, plastico._id, vidrio._id] });
        await crearCentro({ nombre: 'Cerca', ...PUNTOS.cerca, materiales: [papel._id] });
        await crearCentro({ nombre: 'Medio', ...PUNTOS.medio, materiales: [papel._id, plastico._id] });
        await crearCentro({ nombre: 'Sin ubicación', sinUbicacion: true, materiales: [papel._id, plastico._id, vidrio._id] });
    });

    describe('orden y distancia', () => {
        it('ordena del más cercano al más lejano y deja al final los centros sin ubicación', async () => {
            const respuesta = await buscar(`?lat=${ORIGEN.lat}&lng=${ORIGEN.lng}`);

            expect(respuesta.status).toBe(200);
            expect(respuesta.body.total).toBe(4);
            expect(nombres(respuesta)).toEqual(['Cerca', 'Medio', 'Lejos', 'Sin ubicación']);
            expect(respuesta.body.origen).toEqual({ ...ORIGEN, predeterminado: false });
        });

        it('calcula distanciaKm con un decimal y arma mapsUrl', async () => {
            const respuesta = await buscar(`?lat=${ORIGEN.lat}&lng=${ORIGEN.lng}`);
            const [cerca, medio, lejos, sinUbicacion] = respuesta.body.centros;

            expect(cerca.distanciaKm).toBe(1);
            expect(medio.distanciaKm).toBe(5);
            expect(lejos.distanciaKm).toBe(20);
            expect(cerca.mapsUrl).toBe(`https://www.google.com/maps/search/?api=1&query=${PUNTOS.cerca.lat},${PUNTOS.cerca.lng}`);
            expect(cerca.coordenadas).toEqual(PUNTOS.cerca);
            expect(cerca.materiales).toEqual([{ _id: papel._id.toString(), nombre: 'Papel' }]);
            expect(sinUbicacion).toMatchObject({ distanciaKm: null, coordenadas: null, mapsUrl: null });
        });

        it('el orden cambia según el origen', async () => {
            const respuesta = await buscar(`?lat=${PUNTOS.lejos.lat}&lng=${PUNTOS.lejos.lng}`);

            expect(nombres(respuesta)).toEqual(['Lejos', 'Medio', 'Cerca', 'Sin ubicación']);
            expect(respuesta.body.centros[0].distanciaKm).toBe(0);
        });

        it('sin coordenadas usa el centro de Guadalajara como origen predeterminado', async () => {
            const respuesta = await buscar();

            expect(respuesta.status).toBe(200);
            expect(respuesta.body.origen).toEqual({ lat: 20.6767, lng: -103.3475, predeterminado: true });
            expect(nombres(respuesta)).toEqual(['Cerca', 'Medio', 'Lejos', 'Sin ubicación']);
        });

        it('no regresa esFavorito sin sesión', async () => {
            const respuesta = await buscar();

            expect(respuesta.body.centros[0]).not.toHaveProperty('esFavorito');
        });
    });

    describe('filtro de materiales (AND, cualquier cantidad)', () => {
        it('con 1 material regresa todos los centros que lo reciben', async () => {
            const respuesta = await buscar(`?materiales=${papel._id}`);

            expect(nombres(respuesta)).toEqual(['Cerca', 'Medio', 'Lejos', 'Sin ubicación']);
        });

        it('con 2 materiales solo regresa los centros que reciben ambos', async () => {
            const respuesta = await buscar(`?materiales=${papel._id},${plastico._id}`);

            expect(nombres(respuesta)).toEqual(['Medio', 'Lejos', 'Sin ubicación']);
        });

        it('con 3 materiales solo regresa los centros que reciben los 3', async () => {
            const respuesta = await buscar(`?materiales=${papel._id},${plastico._id},${vidrio._id}`);

            expect(nombres(respuesta)).toEqual(['Lejos', 'Sin ubicación']);
            expect(respuesta.body.total).toBe(2);
        });

        it('con un material que ningún centro recibe no regresa nada', async () => {
            const respuesta = await buscar(`?materiales=${papel._id},${ropa._id}`);

            expect(respuesta.status).toBe(200);
            expect(respuesta.body).toMatchObject({ total: 0, centros: [] });
        });

        it('un id válido que no existe no da resultados', async () => {
            const respuesta = await buscar(`?materiales=${new mongoose.Types.ObjectId()}`);

            expect(respuesta.status).toBe(200);
            expect(respuesta.body.total).toBe(0);
        });

        it('acepta el parámetro repetido e ignora vacíos y repetidos', async () => {
            const respuesta = await buscar(`?materiales=${papel._id}&materiales=${plastico._id},,${papel._id}`);

            expect(nombres(respuesta)).toEqual(['Medio', 'Lejos', 'Sin ubicación']);
        });

        it('un filtro vacío no filtra', async () => {
            const respuesta = await buscar('?materiales=');

            expect(respuesta.body.total).toBe(4);
        });

        it('combina filtro y coordenadas', async () => {
            const respuesta = await buscar(`?lat=${PUNTOS.lejos.lat}&lng=${PUNTOS.lejos.lng}&materiales=${papel._id},${plastico._id}`);

            expect(nombres(respuesta)).toEqual(['Lejos', 'Medio', 'Sin ubicación']);
        });
    });

    describe('validación', () => {
        it.each([
            ['lat sin lng', '?lat=20.6'],
            ['lng sin lat', '?lng=-103.3'],
            ['lat fuera de rango', '?lat=200&lng=-103.3'],
            ['lat no numérica', '?lat=abc&lng=-103.3'],
            ['material mal formado', '?materiales=abc'],
            ['un material mal formado entre válidos', '?materiales=507f1f77bcf86cd799439011,abc']
        ])('responde 400 con %s', async (_caso, query) => {
            const respuesta = await buscar(query);

            expect(respuesta.status).toBe(400);
            expect(respuesta.body.error).toBeDefined();
        });
    });
});
