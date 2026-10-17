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

module.exports = {
    connectMongo
};

