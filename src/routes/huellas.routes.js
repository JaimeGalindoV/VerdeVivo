const express = require("express");
const auth = require("../middlewares/auth");
const validateObjectId = require("../middlewares/validateObjectId");
const {
  listar,
  crear,
  obtener,
  actualizar,
  eliminar,
} = require("../controllers/huellas.controller");

const router = express.Router();

router.use(auth);

router.get("/", listar);
router.post("/", crear);
router.get("/:id", validateObjectId("id"), obtener);
router.patch("/:id", validateObjectId("id"), actualizar);
router.delete("/:id", validateObjectId("id"), eliminar);

module.exports = router;
