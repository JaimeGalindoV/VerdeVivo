const Usuario = require('../../src/models/usuario.model');
const { firmarToken } = require('../../src/services/token.service');

let contador = 0;

function crearUsuario(datos = {}) {
    contador += 1;

    return Usuario.create({
        googleId: `google-prueba-${contador}`,
        email: `usuario${contador}@prueba.mx`,
        nombre: `Usuario ${contador}`,
        ...datos
    });
}

function crearAdmin(datos = {}) {
    return crearUsuario({ rol: 'admin', ...datos });
}

function tokenDe(usuario) {
    return firmarToken(usuario);
}

function bearer(usuario) {
    return `Bearer ${tokenDe(usuario)}`;
}

module.exports = {
    crearUsuario,
    crearAdmin,
    tokenDe,
    bearer
};
