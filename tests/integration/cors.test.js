const request = require('supertest');

// env.js se lee una sola vez al cargarse; para probar distintos valores de CORS_ORIGIN
// se carga una app nueva en un registro de módulos aislado.
function cargarApp(corsOrigin) {
    const anterior = process.env.CORS_ORIGIN;
    // Definida (aunque vacía) para que dotenv no la sobrescriba con el valor del .env local.
    process.env.CORS_ORIGIN = corsOrigin;

    let app;
    jest.isolateModules(() => {
        app = require('../../src/app');
    });

    if (anterior === undefined) {
        delete process.env.CORS_ORIGIN;
    } else {
        process.env.CORS_ORIGIN = anterior;
    }

    return app;
}

const PERMITIDO = 'https://frontend.permitido.mx';
const AJENO = 'https://sitio-ajeno.com';

describe('CORS sin CORS_ORIGIN (frontend en el mismo origen)', () => {
    const app = cargarApp('');

    it('atiende las peticiones del mismo origen', async () => {
        const respuesta = await request(app).get('/api/health');

        expect(respuesta.status).toBe(200);
    });

    it('no autoriza a otros orígenes', async () => {
        const respuesta = await request(app).get('/api/health').set('Origin', AJENO);

        expect(respuesta.headers['access-control-allow-origin']).toBeUndefined();
    });

    it('no responde el preflight de otros orígenes', async () => {
        const respuesta = await request(app)
            .options('/api/favoritos')
            .set('Origin', AJENO)
            .set('Access-Control-Request-Method', 'POST')
            .set('Access-Control-Request-Headers', 'authorization,content-type');

        expect(respuesta.headers['access-control-allow-origin']).toBeUndefined();
    });
});

describe('CORS con CORS_ORIGIN (frontend en otro origen)', () => {
    const app = cargarApp(`${PERMITIDO}, http://localhost:5173`);

    it('autoriza a los orígenes listados', async () => {
        const respuesta = await request(app).get('/api/health').set('Origin', PERMITIDO);

        expect(respuesta.status).toBe(200);
        expect(respuesta.headers['access-control-allow-origin']).toBe(PERMITIDO);
    });

    it('responde el preflight de un origen listado', async () => {
        const respuesta = await request(app)
            .options('/api/favoritos')
            .set('Origin', 'http://localhost:5173')
            .set('Access-Control-Request-Method', 'POST')
            .set('Access-Control-Request-Headers', 'authorization,content-type');

        expect(respuesta.status).toBe(204);
        expect(respuesta.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    });

    it('no autoriza a orígenes que no están en la lista', async () => {
        const respuesta = await request(app).get('/api/health').set('Origin', AJENO);

        expect(respuesta.headers['access-control-allow-origin']).toBeUndefined();
    });
});
