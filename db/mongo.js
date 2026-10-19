const { MongoClient } = require('mongodb');

const mongoClient = new MongoClient(process.env.MONGODB_URL);

let database;

async function connectMongo() {
    if (!database) {
        await mongoClient.connect();

        database = mongoClient.db(process.env.MONGODB_DATABASE);

        await database.command({ ping: 1 });
    }

    return database;
}

async function findAllMateriales() {
    const db = await connectMongo();

    return db
        .collection('materiales')
        .find({})
        .sort({ nombre: 1 })
        .toArray();
}

async function findAllUbicaciones() {
    const db = await connectMongo();

    return db
        .collection('ubicaciones')
        .find({})
        .sort({ nombre: 1 })
        .toArray();
}

async function findUbicacionesByMaterial(materialId) {
    const db = await connectMongo();

    return db
        .collection('ubicaciones')
        .find({ materiales: materialId })
        .sort({ nombre: 1 })
        .toArray();
}

module.exports = {
    connectMongo,
    findAllMateriales,
    findAllUbicaciones,
    findUbicacionesByMaterial
};


