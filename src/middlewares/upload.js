const multer = require("multer");
const HttpError = require("../utils/HttpError");

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
}).single("imagen");

function esImagenPermitida(buffer) {
  const esJpeg =
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff;
  const esPng =
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    );
  const esWebp =
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP";

  return esJpeg || esPng || esWebp;
}

function subirImagen(req, res, next) {
  upload(req, res, (error) => {
    if (error) {
      if (
        error instanceof multer.MulterError &&
        error.code === "LIMIT_FILE_SIZE"
      ) {
        next(new HttpError(400, "La imagen no debe pasar de 5 MB"));
        return;
      }

      if (
        error instanceof multer.MulterError &&
        error.code === "LIMIT_UNEXPECTED_FILE"
      ) {
        next(new HttpError(400, "Solo se acepta un archivo en el campo imagen"));
        return;
      }

      next(error);
      return;
    }

    if (req.file && !esImagenPermitida(req.file.buffer)) {
      next(new HttpError(400, "Solo se aceptan imágenes jpg, png o webp"));
      return;
    }

    next();
  });
}

module.exports = subirImagen;
