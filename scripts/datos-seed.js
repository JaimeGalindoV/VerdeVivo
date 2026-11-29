// Datos de ejemplo que carga scripts/seed.js.
// Las coordenadas (lat, lng) se obtuvieron con scripts/geocodificar-centros.js;
// los centros sin dirección operan a domicilio y no tienen ubicación.

const MATERIALES = [
    { id: 1, nombre: 'Ropa y calzado' },
    { id: 2, nombre: 'Papel y carton' },
    { id: 3, nombre: 'Plasticos' },
    { id: 4, nombre: 'Electronicos' },
    { id: 5, nombre: 'Vidrios' }
];

const CENTROS = [
    {
        nombre: 'Casa CEM',
        descripcion: 'Centro de educación ambiental que recibe papel, cartón, plásticos y vidrio para reciclaje.',
        direccion: 'Av. Chapultepec #376',
        municipio: 'Guadalajara',
        telefonos: ['33 3615 4499', '33 3615 4486'],
        web: 'https://casacem.com/',
        lat: 20.6730196,
        lng: -103.3687739,
        materiales: [2, 3, 5]
    },
    {
        nombre: 'Bred',
        descripcion: 'Asociación civil que recibe donaciones de ropa y calzado en buen estado.',
        direccion: 'Hacienda de La Calerilla 360-A, Santa María Tequepexpan, 45601',
        municipio: 'San Pedro Tlaquepaque',
        telefonos: ['33 3811 4189', '33 3811 5084'],
        web: 'https://www.bredgdl.org/que-donar/',
        lat: 20.5822476,
        lng: -103.4023279,
        materiales: [1]
    },
    {
        nombre: 'Ejército de Salvación',
        descripcion: 'Organización de asistencia social que recibe donaciones de ropa y calzado.',
        direccion: 'Av. Revolución 2011, Col. Magaña, 44800',
        municipio: 'Guadalajara',
        telefonos: ['33 3635 4192', '33 3659 6217'],
        web: 'https://ejercitosalvaciong.wixsite.com/ejercitosalvacion',
        lat: 20.6513031,
        lng: -103.3109259,
        materiales: [1]
    },
    {
        nombre: 'Estrenón',
        descripcion: 'Tienda de ropa de segunda mano que recibe ropa y calzado para darles una nueva vida.',
        direccion: 'Av. Sebastián Bach #5438, Col. La Estancia',
        municipio: 'Guadalajara',
        telefonos: ['33 1602 0486', '33 1730 3423'],
        web: 'https://www.estrenon.com/',
        lat: 20.6147379,
        lng: -103.3503927,
        materiales: [1]
    },
    {
        nombre: 'Mi Gran Esperanza',
        descripcion: 'Asociación que recibe papel y cartón; lo recaudado apoya a niños con cáncer.',
        direccion: 'Juan Álvarez 237, Col. Centro Barranquitas',
        municipio: 'Guadalajara',
        telefonos: ['33 3614 5050'],
        web: 'https://www.migranesperanza.org/',
        lat: 20.6849619,
        lng: -103.3350051,
        materiales: [2]
    },
    {
        nombre: 'Recicladora Comercial del Bajío',
        descripcion: 'Recicladora que compra y recibe papel, cartón y plásticos.',
        direccion: 'Camino Arenero 6045, El Bajío, 45019',
        municipio: 'Zapopan',
        telefonos: ['33 3110 1862', '33 3833 4671', '33 1306 5944'],
        web: 'https://www.recicladoracomercialdelbajio.com/',
        lat: 20.701073,
        lng: -103.4711067,
        materiales: [2, 3]
    },
    {
        nombre: 'Recíclate GDL',
        descripcion: 'Servicio de recolección a domicilio de papel, cartón y plásticos; no cuenta con lugar físico.',
        telefonos: ['33 3483 0029'],
        web: 'https://www.reciclategdl.net/',
        materiales: [2, 3]
    },
    {
        nombre: 'Recicladora Zapopan',
        descripcion: 'Recicladora que recibe papel y cartón.',
        direccion: 'Calle Ejido 564, San Isidro, 45147',
        municipio: 'Zapopan',
        telefonos: ['33 3636 0266'],
        web: 'https://www.recicladorazapopan.mx/',
        lat: 20.7329031,
        lng: -103.3978982,
        materiales: [2]
    },
    {
        nombre: 'Prado Recicle',
        descripcion: 'Centro de acopio de chatarra electrónica y aparatos electrónicos en desuso.',
        direccion: 'Calle Aldama #100 A, Col. Pinar de las Palomas',
        municipio: 'Tonalá',
        telefonos: ['33 4523 6655'],
        web: 'https://chatarraelectronicaguadalajara.com/',
        lat: 20.6604834,
        lng: -103.2633567,
        materiales: [4]
    },
    {
        nombre: 'GreenTek Solutions',
        descripcion: 'Servicio de recolección a domicilio de residuos electrónicos; no cuenta con lugar físico.',
        municipio: 'San Pedro Tlaquepaque',
        telefonos: [],
        web: 'https://tlaquepaque.greenteksolutions.mx/home',
        materiales: [4]
    },
    {
        nombre: 'IRE (Ingeniería en Reciclaje Especializado)',
        descripcion: 'Empresa especializada en el reciclaje de residuos electrónicos.',
        direccion: 'Av. Presa de Osorio #3274, Col. Agustín Yáñez (Lagos de Oriente)',
        municipio: 'Guadalajara',
        telefonos: ['33 1673 2931'],
        web: 'https://www.chatarraelectronic.com/contacto',
        lat: 20.6648073,
        lng: -103.289188,
        materiales: [4]
    },
    {
        nombre: 'Recicladora Guadalajara',
        descripcion: 'Servicio de recolección a domicilio de vidrio; no cuenta con lugar físico.',
        municipio: 'Guadalajara',
        telefonos: ['33 3135 0969'],
        web: 'https://www.recicladoraguadalajara.com/',
        materiales: [5]
    },
    {
        nombre: 'Recyglass',
        descripcion: 'Empresa dedicada al reciclaje de vidrio en Jalisco.',
        direccion: 'Alameda 6, Gamboa, 45300',
        municipio: 'Tala',
        telefonos: ['33 1894 0033'],
        web: 'https://www.recyglass.com.mx/2021/08/09/reciclado-de-vidrio-en-jalisco/',
        lat: 20.6683641,
        lng: -103.7008269,
        materiales: [5]
    }
];

module.exports = {
    MATERIALES,
    CENTROS
};
