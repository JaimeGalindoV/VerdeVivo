const Material = require('../models/material.model');

async function listar(req, res) {
    const materiales = await Material.find().sort({ nombre: 1 });

    res.json({ materiales });
}

module.exports = {
    listar
};
