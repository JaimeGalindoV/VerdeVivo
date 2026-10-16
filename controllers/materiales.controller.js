function getMateriales(request, response) {
    response.json({
        materiales: [
            { id: 1, nombre: 'Ropa y calzado' },
            { id: 2, nombre: 'Papel y cartón' },
            { id: 3, nombre: 'Plásticos' },
            { id: 4, nombre: 'Electrónicos' },
            { id: 5, nombre: 'Vidrios' }
        ]
    });
}

module.exports = {
    getMateriales
};