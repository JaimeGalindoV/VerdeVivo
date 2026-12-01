const { Schema, model } = require("mongoose");

const respuestasSchema = new Schema(
  {
    vehicleType: {
      type: String,
      enum: ["normal", "hybrid", "electric", "na"],
      required: true,
    },
    fuelType: {
      type: String,
      enum: ["gasoline", "diesel", "na"],
      required: true,
    },
    carKm: { type: Number, min: 0, required: true },
    planeHours: { type: Number, min: 0, required: true },
    busKm: { type: Number, min: 0, required: true },
    trainKm: { type: Number, min: 0, required: true },
    ledBulbs: { type: Number, min: 0, required: true },
    efficientBulbs: { type: Number, min: 0, required: true },
    incandescentBulbs: { type: Number, min: 0, required: true },
    acHours: { type: Number, min: 0, required: true },
    gamingDevices: { type: Number, min: 0, required: true },
    phones: { type: Number, min: 0, required: true },
    televisions: { type: Number, min: 0, required: true },
    tablets: { type: Number, min: 0, required: true },
    computerHours: { type: Number, min: 0, required: true },
    potato: { type: Number, min: 0, required: true },
    milk: { type: Number, min: 0, required: true },
    fish: { type: Number, min: 0, required: true },
    chicken: { type: Number, min: 0, required: true },
    pork: { type: Number, min: 0, required: true },
    beef: { type: Number, min: 0, required: true },
    refrigerator: { type: Boolean, required: true },
    dishwasher: { type: Boolean, required: true },
    microwave: { type: Boolean, required: true },
    washer: { type: Boolean, required: true },
    oven: { type: Boolean, required: true },
    vacuum: { type: Boolean, required: true },
  },
  { _id: false },
);

const categoriasSchema = new Schema(
  {
    avion: { type: Number, min: 0, required: true },
    autobus: { type: Number, min: 0, required: true },
    auto: { type: Number, min: 0, required: true },
    tren: { type: Number, min: 0, required: true },
    alimentacion: { type: Number, min: 0, required: true },
    electrodomesticos: { type: Number, min: 0, required: true },
    luz: { type: Number, min: 0, required: true },
  },
  { _id: false },
);

const huellaCarbonoSchema = new Schema(
  {
    usuario: {
      type: Schema.Types.ObjectId,
      ref: "Usuario",
      required: true,
    },
    anio: {
      type: Number,
      min: 1900,
      max: 9999,
      required: true,
      validate: {
        validator: Number.isInteger,
        message: "El año debe ser un número entero",
      },
    },
    mes: {
      type: Number,
      min: 1,
      max: 12,
      required: true,
      validate: {
        validator: Number.isInteger,
        message: "El mes debe ser un número entero",
      },
    },
    respuestas: { type: respuestasSchema, required: true },
    categorias: { type: categoriasSchema, required: true },
    totalGramos: { type: Number, min: 0, required: true },
    totalKg: { type: Number, min: 0, required: true },
    referenciaKg: { type: Number, min: 0, required: true },
  },
  { timestamps: true },
);

huellaCarbonoSchema.index(
  { usuario: 1, anio: 1, mes: 1 },
  { unique: true },
);

module.exports = model("HuellaCarbono", huellaCarbonoSchema);
