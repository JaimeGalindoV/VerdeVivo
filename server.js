require('dotenv').config();

const { connectMongo } = require('./db/mongo');
const express = require('express');
const app = express();
const materialesRoutes = require('./routes/materiales.routes');
const ubicacionesRoutes = require('./routes/ubicaciones.routes');
const cors = require('cors');

app.use(cors());
app.use(express.json());

app.use('/api/materiales', materialesRoutes);
app.use('/api/ubicaciones', ubicacionesRoutes);



app.use((request, response) => {
    response.status(404).json({ error: 'Ruta no encontrada' });
});
app.use((error, request, response, next) => {
    console.error(error);
    response.status(500).json({ error: 'Error interno del servidor' });
});


/* se sustituye para que primero compruebe la conexion con MongoDB y despues inicie
app.listen(3000, '127.0.0.1', () => { 
    console.log('Servidor en http://127.0.0.1:3000'); 
});*/

async function startServer() {
    try {
        await connectMongo();

        console.log('Conectado a MongoDB');

        app.listen(process.env.PORT, '127.0.0.1', () => {
            console.log(`Servidor en http://127.0.0.1:${process.env.PORT}`);
        });
    } catch (error) {
        console.error('No se pudo iniciar el servidor:', error);
        process.exit(1);
    }
}

startServer();
