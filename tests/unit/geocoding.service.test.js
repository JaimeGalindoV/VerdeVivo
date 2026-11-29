const { geocodificar, armarConsulta, simplificarDireccion, config } = require('../../src/services/geocoding.service');
const env = require('../../src/config/env');

function respuestaFalsa({ ok = true, status = 200, cuerpo = [] } = {}) {
    return { ok, status, json: async () => cuerpo };
}

describe('geocoding.service', () => {
    let fetchFalso;

    beforeAll(() => {
        config.pausaEntreIntentosMs = 0;
    });

    beforeEach(() => {
        fetchFalso = jest.spyOn(global, 'fetch');
    });

    afterEach(() => {
        fetchFalso.mockRestore();
    });

    it('arma la consulta con dirección, municipio, estado y país', () => {
        expect(armarConsulta('Av. Juárez 100', 'Guadalajara')).toBe('Av. Juárez 100, Guadalajara, Jalisco, México');
        expect(armarConsulta('Av. Juárez 100', null)).toBe('Av. Juárez 100, Jalisco, México');
    });

    it('consulta Nominatim con los parámetros y el User-Agent correctos', async () => {
        fetchFalso.mockResolvedValue(respuestaFalsa({ cuerpo: [{ lat: '20.67', lon: '-103.35' }] }));

        await geocodificar('Av. Juárez 100', 'Guadalajara');

        const [url, opciones] = fetchFalso.mock.calls[0];
        const parametros = new URL(url).searchParams;

        expect(url).toMatch(/^https:\/\/nominatim\.openstreetmap\.org\/search\?/);
        expect(parametros.get('q')).toBe('Av. Juárez 100, Guadalajara, Jalisco, México');
        expect(parametros.get('format')).toBe('json');
        expect(parametros.get('limit')).toBe('1');
        expect(parametros.get('countrycodes')).toBe('mx');
        expect(opciones.headers['User-Agent']).toBe(env.GEOCODING_USER_AGENT);
    });

    it('regresa las coordenadas como números', async () => {
        fetchFalso.mockResolvedValue(respuestaFalsa({ cuerpo: [{ lat: '20.67', lon: '-103.35' }] }));

        await expect(geocodificar('Av. Juárez 100', 'Guadalajara')).resolves.toEqual({ lat: 20.67, lng: -103.35 });
    });

    it.each([
        ['Av. Revolución 2011, Col. Magaña, 44800', 'Av. Revolución 2011'],
        ['Hacienda de La Calerilla 360-A, Santa María Tequepexpan', 'Hacienda de La Calerilla 360'],
        ['Calle Aldama #100 A, Col. Pinar de las Palomas', 'Calle Aldama 100'],
        ['Av. Chapultepec #376', 'Av. Chapultepec 376']
    ])('simplifica "%s" a "%s"', (direccion, esperada) => {
        expect(simplificarDireccion(direccion)).toBe(esperada);
    });

    it('si la dirección completa no aparece, reintenta con la simplificada', async () => {
        fetchFalso
            .mockResolvedValueOnce(respuestaFalsa({ cuerpo: [] }))
            .mockResolvedValueOnce(respuestaFalsa({ cuerpo: [{ lat: '20.66', lon: '-103.33' }] }));

        const resultado = await geocodificar('Av. Revolución 2011, Col. Magaña, 44800', 'Guadalajara');

        expect(resultado).toEqual({ lat: 20.66, lng: -103.33 });
        expect(fetchFalso).toHaveBeenCalledTimes(2);
        expect(new URL(fetchFalso.mock.calls[1][0]).searchParams.get('q')).toBe('Av. Revolución 2011, Guadalajara, Jalisco, México');
    });

    it('regresa null si ningún intento tiene resultados', async () => {
        fetchFalso.mockResolvedValue(respuestaFalsa({ cuerpo: [] }));

        await expect(geocodificar('Calle Falsa #1, Col. Nada', 'Guadalajara')).resolves.toBeNull();
        expect(fetchFalso).toHaveBeenCalledTimes(2);
    });

    it('no reintenta si la dirección ya es simple', async () => {
        fetchFalso.mockResolvedValue(respuestaFalsa({ cuerpo: [] }));

        await expect(geocodificar('Calle Falsa 1', 'Guadalajara')).resolves.toBeNull();
        expect(fetchFalso).toHaveBeenCalledTimes(1);
    });

    it('lanza 502 si Nominatim responde con error', async () => {
        fetchFalso.mockResolvedValue(respuestaFalsa({ ok: false, status: 500 }));

        await expect(geocodificar('Av. Juárez 100', 'Guadalajara')).rejects.toMatchObject({ status: 502 });
    });

    it('lanza 502 si falla la red', async () => {
        fetchFalso.mockRejectedValue(new TypeError('fetch failed'));

        await expect(geocodificar('Av. Juárez 100', 'Guadalajara')).rejects.toMatchObject({ status: 502 });
    });
});
