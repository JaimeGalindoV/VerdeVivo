const { Schema, model } = require('mongoose');

const usuarioSchema = new Schema(
    {
        googleId: { type: String, required: true, unique: true },
        email: { type: String, required: true, unique: true, lowercase: true, trim: true },
        nombre: { type: String, required: true, trim: true },
        foto: { type: String },
        rol: { type: String, enum: ['usuario', 'admin'], default: 'usuario' }
    },
    { timestamps: true }
);

module.exports = model('Usuario', usuarioSchema);
