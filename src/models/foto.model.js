const { Schema, model } = require("mongoose");

const fotoSchema = new Schema(
  {
    centro: { type: Schema.Types.ObjectId, ref: "Centro", required: true },
    url: { type: String, required: true },
    publicId: { type: String, required: true, unique: true },
    descripcion: {
      type: String,
      trim: true,
      maxlength: [500, "La descripción no debe pasar de 500 caracteres"],
      default: "",
    },
    orden: {
      type: Number,
      required: true,
      default: 0,
      min: [0, "El orden no puede ser negativo"],
      validate: {
        validator: Number.isInteger,
        message: "El orden debe ser un número entero",
      },
    },
    esPrincipal: { type: Boolean, default: false },
    estado: {
      type: String,
      enum: ["subiendo", "activa", "eliminando"],
      default: "activa",
    },
    cupo: { type: Number, min: 0, max: 9 },
  },
  { timestamps: true },
);

fotoSchema.index({ centro: 1, orden: 1, createdAt: 1 });
fotoSchema.index(
  { centro: 1, esPrincipal: 1 },
  { unique: true, partialFilterExpression: { esPrincipal: true } },
);
fotoSchema.index(
  { centro: 1, cupo: 1 },
  { unique: true, partialFilterExpression: { cupo: { $type: "number" } } },
);

module.exports = model("Foto", fotoSchema);
