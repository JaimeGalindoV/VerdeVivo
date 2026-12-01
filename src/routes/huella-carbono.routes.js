const express = require("express");
const { calcular } = require("../controllers/huella-carbono.controller");

const router = express.Router();

router.post("/calcular", calcular);

module.exports = router;
