const multer = require('multer');
const HttpError = require('../utils/HttpError');

const TIPOS_PERMITIDOS = new Set(['image/jpeg', 'image/png', 'image/webp']);
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter(req, file, callback) {
        if (!TIPOS_PERMITIDOS.has(file.mimetype)) {
            callback(new HttpError(400, 'Solo se aceptan imágenes jpg, png o webp'));
            return;
        }

        callback(null, true);
    }
}).single('imagen');

function subirImagen(req, res, next) {
    upload(req, res, error => {
        if (!error) {
            next();
            return;
        }

        if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
            next(new HttpError(400, 'La imagen no debe pasar de 5 MB'));
            return;
        }

        if (error instanceof multer.MulterError && error.code === 'LIMIT_UNEXPECTED_FILE') {
            next(new HttpError(400, 'Solo se acepta un archivo en el campo imagen'));
            return;
        }

        next(error);
    });
}

module.exports = subirImagen;