const mongoose = require('mongoose');
const HttpError = require('../utils/HttpError');

function validateObjectId(nombreParam = 'id') {
    return function (req, res, next) {
        if (!mongoose.Types.ObjectId.isValid(req.params[nombreParam])) {
            throw new HttpError(400, 'El identificador no es válido');
        }

        next();
    };
}

module.exports = validateObjectId;
