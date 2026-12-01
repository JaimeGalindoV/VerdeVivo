const request = require('supertest');
const app = require('../../src/app');

describe('Página de huella de carbono', () => {
    it('sirve la página y sus recursos estáticos desde la carpeta VerdeVivo', async () => {
        const pagina = await request(app).get('/huella-carbono.html');
        const estilos = await request(app).get('/css/huella-carbono.css');
        const calculadora = await request(app).get('/js/huella-carbono.js');

        expect(pagina.status).toBe(200);
        expect(pagina.text).toContain('Calcula tu huella de carbono');
        expect(pagina.text).toContain('166.7 kg de CO₂');
        expect(estilos.status).toBe(200);
        expect(calculadora.status).toBe(200);
        expect(calculadora.text).toContain('/api/huella-carbono/calcular');
    });
});

describe('POST /api/huella-carbono/calcular', () => {
    it('calcula el desglose mensual usando los factores de la página', async () => {
        const respuesta = await request(app)
            .post('/api/huella-carbono/calcular')
            .send({
                vehicleType: 'hybrid',
                fuelType: 'gasoline',
                carKm: 100,
                planeHours: 2,
                potato: 2,
                chicken: 1,
                ledBulbs: 2,
                efficientBulbs: 1,
                incandescentBulbs: 1
            });

        expect(respuesta.status).toBe(200);
        expect(respuesta.body).toMatchObject({
            periodo: 'mensual',
            unidad: 'g CO2',
            categorias: {
                avion: 200000,
                auto: 1518,
                alimentacion: 1086.3,
                luz: 7449.2
            },
            totalGramos: 210053.5,
            totalKg: 210.05,
            referenciaKg: 166.7,
            sobreReferencia: true,
            excesoKg: 43.35
        });
    });

    it('trata cantidades negativas como cero y calcula cero sin guardar datos', async () => {
        const respuesta = await request(app)
            .post('/api/huella-carbono/calcular')
            .send({ carKm: -10, planeHours: -3 });

        expect(respuesta.status).toBe(200);
        expect(respuesta.body.totalGramos).toBe(0);
        expect(respuesta.body.sobreReferencia).toBe(false);
    });

    it('considera dentro de la referencia el total exacto de 166.7 kg', async () => {
        const respuesta = await request(app)
            .post('/api/huella-carbono/calcular')
            .send({ planeHours: 1.667 });

        expect(respuesta.status).toBe(200);
        expect(respuesta.body.totalKg).toBe(166.7);
        expect(respuesta.body.sobreReferencia).toBe(false);
        expect(respuesta.body.excesoKg).toBe(0);
    });

    it('responde 400 con valores inválidos', async () => {
        const respuesta = await request(app)
            .post('/api/huella-carbono/calcular')
            .send({ vehicleType: 'rocket', phones: 'muchos' });

        expect(respuesta.status).toBe(400);
        expect(respuesta.body.detalles).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ campo: 'vehicleType' }),
                expect.objectContaining({ campo: 'phones' })
            ])
        );
    });
});
