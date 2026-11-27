const { Schema, model } = require('mongoose');

const centroSchema = new Schema(
    {
        nombre: { type: String, required: true, trim: true },
        descripcion: { type: String },
        direccion: { type: String },
        municipio: { type: String },
        telefonos: { type: [String], default: [] },
        web: { type: String },
        horario: { type: String },
        materiales: [{ type: Schema.Types.ObjectId, ref: 'Material', index: true }],
        ubicacion: {
            type: {
                type: String,
                enum: ['Point']
            },
            coordinates: { type: [Number] }
        }
    },
    { timestamps: true }
);

centroSchema.index({ ubicacion: '2dsphere' });

module.exports = model('Centro', centroSchema);
