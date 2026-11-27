const mongoose = require('mongoose');

mongoose.set('strictQuery', true);

async function conectar(uri) {
    await mongoose.connect(uri);
}

async function desconectar() {
    await mongoose.disconnect();
}

module.exports = {
    conectar,
    desconectar
};
