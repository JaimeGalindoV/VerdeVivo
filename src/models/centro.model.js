const { Schema, model } = require('mongoose');

const puntoSchema = new Schema(
    {
        type: { type: String, enum: ['Point'], required: true },
        coordinates: {
            type: [Number],
            default: undefined,
            required: true,
            validate: {
                validator: ([lng, lat, ...resto] = []) =>
                    resto.length === 0 &&
                    Number.isFinite(lng) && lng >= -180 && lng <= 180 &&
                    Number.isFinite(lat) && lat >= -90 && lat <= 90,
                message: 'Las coordenadas deben ser [lng, lat] dentro de rango'
            }
        }
    },
    { _id: false }
);

const fotoSchema = new Schema(
    {
        url: { type: String, required: true },
        publicId: { type: String, required: true }
    },
    { _id: false }
);

// direccion, municipio y ubicacion son opcionales: hay centros sin lugar físico (p. ej. solo recolección a domicilio).
const centroSchema = new Schema(
    {
        nombre: {
            type: String,
            required: [true, 'El nombre es obligatorio'],
            trim: true,
            maxlength: [120, 'El nombre no debe pasar de 120 caracteres']
        },
        descripcion: {
            type: String,
            required: [true, 'La descripción es obligatoria'],
            trim: true,
            maxlength: [1000, 'La descripción no debe pasar de 1000 caracteres']
        },
        direccion: {
            type: String,
            trim: true,
            maxlength: [200, 'La dirección no debe pasar de 200 caracteres']
        },
        municipio: {
            type: String,
            trim: true,
            maxlength: [60, 'El municipio no debe pasar de 60 caracteres']
        },
        telefonos: {
            type: [{ type: String, trim: true, maxlength: [30, 'Cada teléfono debe tener máximo 30 caracteres'] }],
            default: []
        },
        web: {
            type: String,
            trim: true,
            maxlength: [300, 'La web no debe pasar de 300 caracteres'],
            match: [/^https?:\/\/\S+$/i, 'La web debe empezar con http:// o https://']
        },
        horario: {
            type: String,
            trim: true,
            maxlength: [200, 'El horario no debe pasar de 200 caracteres']
        },
        materiales: [{ type: Schema.Types.ObjectId, ref: 'Material', index: true }],
        ubicacion: { type: puntoSchema, default: undefined },
        foto: { type: fotoSchema, default: undefined }
    },
    { timestamps: true }
);

centroSchema.index({ ubicacion: '2dsphere' });

module.exports = model('Centro', centroSchema);
