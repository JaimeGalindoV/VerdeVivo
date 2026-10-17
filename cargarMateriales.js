require('dotenv').config();

const { MongoClient } = require('mongodb');
const mongoClient = new MongoClient(process.env.MONGODB_URL);

async function cargarMateriales() {
    try {
        await mongoClient.connect();
        const db = mongoClient.db(process.env.MONGODB_DATABASE);

        await db.collection('materiales').insertMany([
            {id: 1, nombre: 'Ropa y calzado'},
            {id: 2, nombre: 'Papel y carton'},
            {id: 3, nombre: 'Plasticos'},
            {id: 4, nombre: 'Electronicos'},
            {id: 5, nombre: 'Vidrios'}
        ]);

        console.log('materiales');
    } catch (error) {
        console.error(error);
    }
    await mongoClient.close();
}

cargarMateriales();