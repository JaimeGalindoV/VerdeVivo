const { Schema, model } = require('mongoose');

const materialSchema = new Schema(
    {
        nombre: { type: String, required: true, trim: true, unique: true },
        descripcion: { type: String }
    },
    { timestamps: true }
);

module.exports = model('Material', materialSchema);
