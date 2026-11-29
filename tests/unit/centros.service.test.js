const mongoose = require('mongoose');
const { leerCoordenadas, validarMateriales, formatearCentro, distanciaKm } = require('../../src/services/centros.service');
const { crearMaterial } = require('../helpers/datos');

describe('leerCoordenadas', () => {
    it('regresa null si no llega ninguna', () => {
        expect(leerCoordenadas({})).toBeNull();
        expect(leerCoordenadas({ lat: '', lng: '' })).toBeNull();
    });

    it('convierte texto a número', () => {
        expect(leerCoordenadas({ lat: '20.5', lng: '-103.2' })).toEqual({ lat: 20.5, lng: -103.2 });
    });

    it.each([
        [{ lat: 20 }],
        [{ lng: -103 }],
        [{ lat: 91, lng: 0 }],
        [{ lat: 0, lng: 181 }],
        [{ lat: 'abc', lng: 0 }]
    ])('lanza 400 con %j', entrada => {
        expect(() => leerCoordenadas(entrada)).toThrow(expect.objectContaining({ status: 400 }));
    });
});

describe('validarMateriales', () => {
    it('quita repetidos y regresa los ids', async () => {
        const material = await crearMaterial();

        await expect(validarMateriales([material._id, String(material._id)])).resolves.toEqual([String(material._id)]);
    });

    it('lanza 400 si alguno no existe o está mal formado', async () => {
        await expect(validarMateriales([new mongoose.Types.ObjectId()])).rejects.toMatchObject({ status: 400 });
        await expect(validarMateriales(['abc'])).rejects.toMatchObject({ status: 400 });
        await expect(validarMateriales('abc')).rejects.toMatchObject({ status: 400 });
    });
});

describe('formatearCentro', () => {
    const base = {
        _id: 'id1',
        nombre: 'Casa CEM',
        descripcion: 'Recibe papel',
        direccion: 'Av. Chapultepec 376',
        municipio: 'Guadalajara',
        telefonos: ['33 3615 4499'],
        materiales: [{ _id: 'm1', nombre: 'Papel', createdAt: 'x' }],
        ubicacion: { type: 'Point', coordinates: [-103.37, 20.67] }
    };

    it('invierte las coordenadas GeoJSON a { lat, lng } y arma mapsUrl', () => {
        const centro = formatearCentro(base);

        expect(centro.coordenadas).toEqual({ lat: 20.67, lng: -103.37 });
        expect(centro.mapsUrl).toBe('https://www.google.com/maps/search/?api=1&query=20.67,-103.37');
        expect(centro.materiales).toEqual([{ _id: 'm1', nombre: 'Papel' }]);
        expect(centro.foto).toBeNull();
        expect(centro.aDomicilio).toBe(false);
        expect(centro).not.toHaveProperty('distanciaKm');
        expect(centro).not.toHaveProperty('esFavorito');
    });

    it('calcula distanciaKm con un decimal desde un origen', () => {
        const centro = formatearCentro(base, { origen: { lat: 20.6767, lng: -103.3475 } });

        expect(centro.distanciaKm).toBe(Math.round(distanciaKm({ lat: 20.6767, lng: -103.3475 }, { lat: 20.67, lng: -103.37 }) * 10) / 10);
        expect(centro.distanciaKm).toBeCloseTo(2.5, 0);
    });

    it('usa distanciaM cuando ya viene calculada', () => {
        expect(formatearCentro(base, { distanciaM: 1549 }).distanciaKm).toBe(1.5);
    });

    it('un centro a domicilio tiene coordenadas, mapsUrl y distanciaKm en null', () => {
        const { ubicacion, direccion, ...aDomicilio } = base;
        const centro = formatearCentro(aDomicilio, { origen: { lat: 20, lng: -103 } });

        expect(centro).toMatchObject({ coordenadas: null, mapsUrl: null, distanciaKm: null, direccion: null, aDomicilio: true });
    });

    it('agrega esFavorito cuando se pasan favoritos', () => {
        expect(formatearCentro(base, { favoritos: new Set(['id1']) }).esFavorito).toBe(true);
        expect(formatearCentro(base, { favoritos: new Set() }).esFavorito).toBe(false);
    });

    it('expone la url de la foto', () => {
        expect(formatearCentro({ ...base, foto: { url: 'https://img/1.jpg', publicId: 'p1' } }).foto).toBe('https://img/1.jpg');
    });
});
