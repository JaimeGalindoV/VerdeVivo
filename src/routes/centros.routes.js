const express = require("express");
const auth = require("../middlewares/auth");
const optionalAuth = require("../middlewares/optionalAuth");
const requireRole = require("../middlewares/requireRole");
const validateObjectId = require("../middlewares/validateObjectId");
const subirImagen = require("../middlewares/upload");
const { crear: crearReporte } = require("../controllers/reportes.controller");
const {
  listarDeCentro: listarFotos,
  crear: crearFoto,
} = require("../controllers/fotos.controller");
const {
  listar,
  obtener,
  crear,
  actualizar,
  eliminar,
} = require("../controllers/centros.controller");

const router = express.Router();
const soloAdmin = [auth, requireRole("admin")];

router.get("/", optionalAuth, listar);
router.post("/:id/reportes", validateObjectId("id"), auth, crearReporte);
router.get("/:id/fotos", validateObjectId("id"), optionalAuth, listarFotos);
router.post(
  "/:id/fotos",
  validateObjectId("id"),
  ...soloAdmin,
  subirImagen,
  crearFoto,
);
router.get("/:id", validateObjectId("id"), optionalAuth, obtener);
router.post("/", soloAdmin, crear);
router.patch("/:id", validateObjectId("id"), soloAdmin, actualizar);
router.delete("/:id", validateObjectId("id"), soloAdmin, eliminar);

module.exports = router;
