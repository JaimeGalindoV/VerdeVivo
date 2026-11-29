const env = require('../config/env');
const HttpError = require('../utils/HttpError');

const URL_NOMINATIM = 'https://nominatim.openstreetmap.org/search';
const TIEMPO_LIMITE_MS = 10000;

// Nominatim permite 1 consulta por segundo; se espera esto antes del segundo intento.
const config = { pausaEntreIntentosMs: 1100 };

const esperar = ms => new Promise(resolver => setTimeout(resolver, ms));

function armarConsulta(direccion, municipio) {
    return [direccion, municipio, 'Jalisco', 'México']
        .map(parte => (parte || '').trim())
        .filter(Boolean)
        .join(', ');
}

/**
 * Nominatim no entiende bien el formato mexicano ("Col. ...", código postal, "#", "360-A").
 * Deja solo la calle y el número: "Av. Juárez #360-A, Col. Centro, 44100" -> "Av. Juárez 360".
 */
function simplificarDireccion(direccion) {
    return (direccion || '')
        .split(',')[0]
        .replace(/#/g, ' ')
        .replace(/(\d+)\s*-?\s*[A-Za-z]\b/g, '$1')
        .replace(/\s+/g, ' ')
        .trim();
}

async function consultar(consulta) {
    const parametros = new URLSearchParams({
        q: consulta,
        format: 'json',
        limit: '1',
        countrycodes: 'mx'
    });

    let respuesta;

    try {
        respuesta = await fetch(`${URL_NOMINATIM}?${parametros}`, {
            headers: { 'User-Agent': env.GEOCODING_USER_AGENT, 'Accept-Language': 'es' },
            signal: AbortSignal.timeout(TIEMPO_LIMITE_MS)
        });
    } catch {
        throw new HttpError(502, 'No se pudo consultar el servicio de geocodificación');
    }

    if (!respuesta.ok) {
        throw new HttpError(502, 'No se pudo consultar el servicio de geocodificación');
    }

    const resultados = await respuesta.json();

    if (!Array.isArray(resultados) || resultados.length === 0) {
        return null;
    }

    return {
        lat: Number(resultados[0].lat),
        lng: Number(resultados[0].lon)
    };
}

/**
 * Busca las coordenadas de una dirección con Nominatim (OpenStreetMap).
 * Primero con la dirección completa; si no hay resultado, con la dirección simplificada.
 * Regresa { lat, lng } o null si no hay resultados.
 * Lanza HttpError 502 si el servicio no responde o falla.
 */
async function geocodificar(direccion, municipio) {
    const completa = await consultar(armarConsulta(direccion, municipio));

    if (completa) {
        return completa;
    }

    const simplificada = simplificarDireccion(direccion);

    if (!simplificada || simplificada === (direccion || '').trim()) {
        return null;
    }

    await esperar(config.pausaEntreIntentosMs);

    return consultar(armarConsulta(simplificada, municipio));
}

module.exports = {
    geocodificar,
    armarConsulta,
    simplificarDireccion,
    config
};
