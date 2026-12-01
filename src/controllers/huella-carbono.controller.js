const { calcularHuella } = require("../services/huella-carbono.service");

function calcular(req, res) {
  res.json(calcularHuella(req.body));
}

module.exports = { calcular };
