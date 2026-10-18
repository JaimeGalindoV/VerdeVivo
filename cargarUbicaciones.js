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
            },
            {
                id: 2,
                nombre: 'Bred',
                direccion: 'Hacienda de La Calerilla 360-A, Santa María Tequepexpan, 45601',
                municipio: 'San Pedro Tlaquepaque',
                telefonos: ['33 3811 4189', '33 3811 5084'],
                web: 'https://www.bredgdl.org/que-donar/',
                materiales: [1]
            },
            {
                id: 3,
                nombre: 'Ejército de Salvación',
                direccion: 'Av. Revolución 2011, Col. Magaña, 44800',
                municipio: 'Guadalajara',
                telefonos: ['33 3635 4192', '33 3659 6217'],
                web: 'https://ejercitosalvaciong.wixsite.com/ejercitosalvacion',
                materiales: [1]
            },
            {
                id: 4,
                nombre: 'Estrenón',
                direccion: 'Av. Sebastián Bach #5438, Col. La Estancia',
                municipio: 'Guadalajara',
                telefonos: ['33 1602 0486', '33 1730 3423'],
                web: 'https://www.estrenon.com/',
                materiales: [1]
            },
            {
                id: 5,
                nombre: 'Mi Gran Esperanza',
                direccion: 'Juan Álvarez 237, Col. Centro Barranquitas',
                municipio: 'Guadalajara',
                telefonos: ['33 3614 5050'],
                web: 'https://www.migranesperanza.org/',
                materiales: [2]
            },
            {
                id: 6,
                nombre: 'Recicladora Comercial del Bajío',
                direccion: 'Camino Arenero 6045, El Bajío, 45019',
                municipio: 'Zapopan',
                telefonos: ['33 3110 1862', '33 3833 4671', '33 1306 5944'],
                web: 'https://www.recicladoracomercialdelbajio.com/',
                materiales: [2, 3]
            },
            {
                id: 7,
                nombre: 'Recíclate GDL',
                direccion: null,
                municipio: null,
                telefonos: ['33 3483 0029'],
                web: 'https://www.reciclategdl.net/',
                materiales: [2, 3]
            },
            {
                id: 8,
                nombre: 'Recicladora Zapopan',
                direccion: 'Calle Ejido 564, San Isidro, 45147',
                municipio: 'Zapopan',
                telefonos: ['33 3636 0266'],
                web: 'https://www.recicladorazapopan.mx/',
                materiales: [2]
            },
            {
                id: 9,
                nombre: 'Prado Recicle',
                direccion: 'Calle Aldama #100 A, Col. Pinar de las Palomas',
                municipio: 'Tonalá',
                telefonos: ['33 4523 6655'],
                web: 'https://chatarraelectronicaguadalajara.com/',
                materiales: [4]
            },
            {
                id: 10,
                nombre: 'GreenTek Solutions',
                direccion: null,
                municipio: 'San Pedro Tlaquepaque',
                telefonos: [],
                web: 'https://tlaquepaque.greenteksolutions.mx/home',
                materiales: [4]
            },
            {
                id: 11,
                nombre: 'IRE (Ingeniería en Reciclaje Especializado)',
                direccion: 'Av. Presa de Osorio #3274, Col. Agustín Yáñez (Lagos de Oriente)',
                municipio: 'Guadalajara',
                telefonos: ['33 1673 2931'],
                web: 'https://www.chatarraelectronic.com/contacto',
                materiales: [4]
            },
            {
                id: 12,
                nombre: 'Recicladora Guadalajara',
                direccion: null,
                municipio: 'Guadalajara',
                telefonos: ['33 3135 0969'],
                web: 'https://www.recicladoraguadalajara.com/',
                materiales: [5]
            },
            {
                id: 13,
                nombre: 'Recyglass',
                direccion: 'Alameda 6, Gamboa, 45300',
                municipio: 'Tala',
                telefonos: ['33 1894 0033'],
                web: 'https://www.recyglass.com.mx/2021/08/09/reciclado-de-vidrio-en-jalisco/',
                materiales: [5]
            }
        ]);

        console.log('ubicaciones');
    } catch (error) {
        console.error(error);
    }   

    await mongoClient.close();
}

cargarUbicaciones();    