const express = require('express');
const cors = require('cors');
const path = require('path');
const env = require('./config/env');
const rutas = require('./routes');
const { noEncontrado, manejadorErrores } = require('./middlewares/errorHandler');

const app = express();

// El frontend se sirve desde este mismo servidor (mismo origen) y no necesita CORS.
// Solo se habilita para los orígenes externos listados en CORS_ORIGIN; sin él, otros sitios quedan bloqueados.
if (env.CORS_ORIGIN.length) {
    app.use(cors({ origin: env.CORS_ORIGIN }));
}
app.use(express.json({ limit: '1mb' }));

const carpetaPublica = path.join(__dirname, '..', 'public');

app.use(express.static(carpetaPublica));
// Aviso de privacidad con URL limpia (también disponible como /privacidad.html).
app.get('/privacidad', (req, res) => {
    res.sendFile(path.join(carpetaPublica, 'privacidad.html'));
});
app.use('/api', rutas);

app.use(noEncontrado);
app.use(manejadorErrores);

module.exports = app;
