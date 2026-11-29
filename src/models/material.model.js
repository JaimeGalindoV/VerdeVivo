const { Schema, model } = require('mongoose');

// Compara sin distinguir mayusculas ni acentos: "Vidrios" = "vidrios" = "Vídrios".
const COLLATION_NOMBRE = { locale: 'es', strength: 1 };

const materialSchema = new Schema(
    {
        nombre: {
            type: String,
            required: [true, 'El nombre es obligatorio'],
            trim: true,
            maxlength: [60, 'El nombre no debe pasar de 60 caracteres']
        },
        descripcion: {
            type: String,
            trim: true,
            maxlength: [500, 'La descripción no debe pasar de 500 caracteres']
        }
    },
    { timestamps: true }
);

materialSchema.index({ nombre: 1 }, { unique: true, collation: COLLATION_NOMBRE });

const Material = model('Material', materialSchema);

Material.COLLATION_NOMBRE = COLLATION_NOMBRE;

module.exports = Material;
