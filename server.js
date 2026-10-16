const express = require('express');
const app = express();

app.use(express.json());

app.get('/', (request, response) => { 
    response.json({ 
        message: 'Bienvenido a Verde Vivo' 
    }); 
}); 

app.listen(3000, '127.0.0.1', () => { 
    console.log('Servidor en http://127.0.0.1:3000'); 
});