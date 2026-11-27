require('dotenv').config();

const { PORT, MONGODB_URI, CORS_ORIGIN, NODE_ENV } = process.env;

if (!MONGODB_URI && NODE_ENV !== 'test') {
    throw new Error('Falta la variable de entorno MONGODB_URI');
}

const env = Object.freeze({
    PORT: Number(PORT) || 3000,
    MONGODB_URI,
    CORS_ORIGIN: CORS_ORIGIN
        ? CORS_ORIGIN.split(',').map(origen => origen.trim()).filter(Boolean)
        : [],
    NODE_ENV
});

module.exports = env;
