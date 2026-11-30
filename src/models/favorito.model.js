const { Schema, model } = require('mongoose');

const favoritoSchema = new Schema(
    {
        usuario: { type: Schema.Types.ObjectId, ref: 'Usuario', required: true },
        centro: {
            type: Schema.Types.ObjectId,
            ref: 'Centro',
            required: [true, 'El centro es obligatorio']
        },
        nota: {
            type: String,
            trim: true,
            maxlength: [200, 'La nota no debe pasar de 200 caracteres']
        }
    },
    { timestamps: true }
);

// Un usuario no puede guardar el mismo centro dos veces.
favoritoSchema.index({ usuario: 1, centro: 1 }, { unique: true });
// Para borrar en cascada los favoritos de un centro.
favoritoSchema.index({ centro: 1 });

module.exports = model('Favorito', favoritoSchema);
