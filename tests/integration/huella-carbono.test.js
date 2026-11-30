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
        expect(calculadora.text).toContain('vehicleEmissions');
    });
});
