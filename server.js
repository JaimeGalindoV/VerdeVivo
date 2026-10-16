const express = require('express');
const app = express();

app.use(express.json());

app.get('/', (request, response) => { 
    response.json({ 
        message: 'Bienvenido a Verde Vivo' 
    }); 
}); 

app.get('/api/materiales', (request, response) => {
    response.json({
        materiales: [
            { id: 1, nombre: 'Ropa y calzado' },
            { id: 2, nombre: 'Papel y cartón' },
            { id: 3, nombre: 'Plásticos' },
            { id: 4, nombre: 'Electrónicos' },
            { id: 5, nombre: 'Vidrios' }
        ]
    });
});

app.listen(3000, '127.0.0.1', () => { 
    console.log('Servidor en http://127.0.0.1:3000'); 
});