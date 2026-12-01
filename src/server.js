const http = require('http');
const app = require('./app');
const env = require('./config/env');
const { conectar } = require('./config/db');
const { inicializarSocket } = require('./services/socket.service');

async function iniciar() {
    try {
        await conectar(env.MONGODB_URI);

        const server = http.createServer(app);
        inicializarSocket(server);
        server.listen(env.PORT, '0.0.0.0', () => {
            console.log(`Servidor en http://0.0.0.0:${env.PORT}`);
        });
    } catch (error) {
        console.error('No se pudo iniciar el servidor:', error);
        process.exit(1);
    }
}

iniciar();
