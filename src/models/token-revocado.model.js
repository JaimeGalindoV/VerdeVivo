const { Schema, model } = require('mongoose');

// Tokens cerrados con POST /api/auth/logout. Se guardan solo hasta que vencerían de todos modos:
// el índice TTL borra cada documento cuando llega su `expiraEn`.
const tokenRevocadoSchema = new Schema(
    {
        jti: { type: String, required: true, unique: true },
        usuario: { type: Schema.Types.ObjectId, ref: 'Usuario', required: true },
        expiraEn: { type: Date, required: true }
    },
    { timestamps: { createdAt: 'revocadoEn', updatedAt: false }, versionKey: false }
);

tokenRevocadoSchema.index({ expiraEn: 1 }, { expireAfterSeconds: 0 });

module.exports = model('TokenRevocado', tokenRevocadoSchema, 'tokens_revocados');
