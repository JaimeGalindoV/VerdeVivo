const { OAuth2Client } = require('google-auth-library');
const env = require('../config/env');
const HttpError = require('../utils/HttpError');

const cliente = new OAuth2Client(env.GOOGLE_CLIENT_ID);

async function verificarIdToken(idToken) {
    let ticket;

    try {
        ticket = await cliente.verifyIdToken({ idToken, audience: env.GOOGLE_CLIENT_ID });
    } catch {
        throw new HttpError(401, 'El token de Google no es válido');
    }

    const payload = ticket.getPayload();

    if (!payload || !payload.email_verified) {
        throw new HttpError(401, 'El token de Google no es válido');
    }

    return {
        googleId: payload.sub,
        email: payload.email,
        nombre: payload.name,
        foto: payload.picture
    };
}

module.exports = {
    verificarIdToken
};
