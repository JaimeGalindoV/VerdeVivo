const cloudinary = require('../config/cloudinary');
const HttpError = require('../utils/HttpError');

const MENSAJE_ERROR = 'No se pudo procesar la imagen en el servicio de almacenamiento';

function subirImagen(buffer) {
    return new Promise((resolve, reject) => {
        try {
            const stream = cloudinary.uploader.upload_stream(
                { folder: 'verde-vivo/centros', resource_type: 'image' },
                (error, resultado) => {
                    if (error || !resultado || !resultado.secure_url || !resultado.public_id) {
                        reject(new HttpError(502, MENSAJE_ERROR));
                        return;
                    }

                    resolve({ url: resultado.secure_url, publicId: resultado.public_id });
                }
            );

            stream.end(buffer);
        } catch {
            reject(new HttpError(502, MENSAJE_ERROR));
        }
    });
}

async function borrarImagen(publicId) {
    try {
        const resultado = await cloudinary.uploader.destroy(publicId);

        if (resultado && resultado.result === 'error') {
            throw new Error(MENSAJE_ERROR);
        }
    } catch {
        throw new HttpError(502, MENSAJE_ERROR);
    }
}

module.exports = {
    subirImagen,
    borrarImagen
};