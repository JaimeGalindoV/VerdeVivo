const { Schema, model } = require('mongoose');

const reporteCuotaSchema = new Schema(
    {
        usuario: { type: Schema.Types.ObjectId, ref: 'Usuario', required: true },
        centro: { type: Schema.Types.ObjectId, ref: 'Centro', required: true },
        espacio: { type: Number, required: true, min: 0, max: 2 },
        reservadoEn: { type: Date, required: true },
        reporte: { type: Schema.Types.ObjectId, ref: 'Reporte' }
    },
    { versionKey: false }
);

reporteCuotaSchema.index(
    { usuario: 1, centro: 1, espacio: 1 },
    { unique: true }
);

module.exports = model('ReporteCuota', reporteCuotaSchema);
