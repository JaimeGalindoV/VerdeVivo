const express = require("express");
const materialesRoutes = require("./materiales.routes");
const centrosRoutes = require("./centros.routes");
const authRoutes = require("./auth.routes");
const favoritosRoutes = require("./favoritos.routes");
const reportesRoutes = require("./reportes.routes");
const fotosRoutes = require("./fotos.routes");

const router = express.Router();

router.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

router.use("/materiales", materialesRoutes);
router.use("/centros", centrosRoutes);
router.use("/auth", authRoutes);
router.use("/favoritos", favoritosRoutes);
router.use("/reportes", reportesRoutes);
router.use("/fotos", fotosRoutes);

module.exports = router;
