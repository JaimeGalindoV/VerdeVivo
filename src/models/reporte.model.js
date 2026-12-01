const { Schema, model } = require('mongoose');

const TIPOS = ['direccion', 'telefono', 'horario', 'materiales', 'cerrado', 'otro'];
const ESTADOS = ['pendiente', 'resuelto', 'descartado'];

const reporteSchema = new Schema(
    {
        tipo: {
            type: String,
            enum: TIPOS,
            required: [true, 'El tipo es obligatorio']
        },
        descripcion: {
            type: String,
            required: [true, 'La descripción es obligatoria'],
            trim: true,
            maxlength: [1000, 'La descripción no debe pasar de 1000 caracteres']
        },
        estado: { type: String, enum: ESTADOS, default: 'pendiente' },
        respuestaAdmin: {
            type: String,
            trim: true,
            maxlength: [1000, 'La respuesta no debe pasar de 1000 caracteres']
        },
        centro: { type: Schema.Types.ObjectId, ref: 'Centro', required: true },
        usuario: { type: Schema.Types.ObjectId, ref: 'Usuario', required: true },
        atendidoPor: { type: Schema.Types.ObjectId, ref: 'Usuario' }
    },
    { timestamps: true }
);

reporteSchema.index({ usuario: 1 });
reporteSchema.index({ estado: 1, createdAt: 1 });
reporteSchema.index({ centro: 1 });
reporteSchema.index({ usuario: 1, centro: 1, estado: 1, createdAt: 1 });

const Reporte = model('Reporte', reporteSchema);
Reporte.TIPOS = TIPOS;
Reporte.ESTADOS = ESTADOS;

module.exports = Reporte;
