require("dotenv").config();

const {
  PORT,
  MONGODB_URI,
  CORS_ORIGIN,
  NODE_ENV,
  JWT_SECRET,
  JWT_EXPIRES_IN,
  GOOGLE_CLIENT_ID,
  ADMIN_EMAILS,
  GEOCODING_USER_AGENT,
  CLOUDINARY_CLOUD_NAME,
  CLOUDINARY_API_KEY,
  CLOUDINARY_API_SECRET,
} = process.env;

function separarPorComas(valor) {
  return valor
    ? valor
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean)
    : [];
}

const origenesCors = separarPorComas(CORS_ORIGIN);

if (!MONGODB_URI && NODE_ENV !== "test") {
  throw new Error("Falta la variable de entorno MONGODB_URI");
}

if (!JWT_SECRET && NODE_ENV !== "test") {
  throw new Error("Falta la variable de entorno JWT_SECRET");
}

if (!GOOGLE_CLIENT_ID && NODE_ENV !== "test") {
  throw new Error("Falta la variable de entorno GOOGLE_CLIENT_ID");
}

if (NODE_ENV === "production" && !origenesCors.length) {
  throw new Error("Falta configurar CORS_ORIGIN en producción");
}

if (!GEOCODING_USER_AGENT && NODE_ENV !== "test") {
  throw new Error("Falta la variable de entorno GEOCODING_USER_AGENT");
}

if (
  (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) &&
  NODE_ENV !== "test"
) {
  throw new Error("Faltan las variables de entorno de Cloudinary");
}

const env = Object.freeze({
  PORT: Number(PORT) || 3000,
  MONGODB_URI,
  CORS_ORIGIN: origenesCors,
  NODE_ENV,
  JWT_SECRET,
  JWT_EXPIRES_IN: JWT_EXPIRES_IN || "7d",
  GOOGLE_CLIENT_ID,
  ADMIN_EMAILS: separarPorComas(ADMIN_EMAILS),
  GEOCODING_USER_AGENT: GEOCODING_USER_AGENT || "VerdeVivo/1.0 (pruebas)",
  CLOUDINARY_CLOUD_NAME,
  CLOUDINARY_API_KEY,
  CLOUDINARY_API_SECRET,
});

module.exports = env;
