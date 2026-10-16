const express = require('express');
const app = express();
const materialesRoutes = require('./routes/materiales.routes');
const ubicacionesRoutes = require('./routes/ubicaciones.routes');


app.use(express.json());

app.use('/api/materiales', materialesRoutes);
app.use('/api/ubicaciones', ubicacionesRoutes);


app.listen(3000, '127.0.0.1', () => { 
    console.log('Servidor en http://127.0.0.1:3000'); 
});

