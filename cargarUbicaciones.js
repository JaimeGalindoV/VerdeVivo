require('dotenv').config();

const { MongoClient } = require('mongodb');
const mongoClient = new MongoClient(process.env.MONGODB_URL);

async function cargarUbicaciones() {
    try {
        await mongoClient.connect();
        const db = mongoClient.db(process.env.MONGODB_DATABASE);
        await db.collection('ubicaciones').deleteMany({});
        await db.collection('ubicaciones').insertMany([
            {
                id: 1,
                nombre:'Casa CEM',
                direccion:'Av. Chapultepec #376',
                municipio:'Guadalajara',
                telefonos:['33 3615 4499', '33 3615 4486'],
                web:'https://casacem.com/',
                materiales: [2, 3, 5]
            }

        ]);

        console.log('ubicaciones');
    } catch (error) {
        console.error(error);
    }   

    await mongoClient.close();
}

cargarUbicaciones();    