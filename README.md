# Proyecto_Integrador_Backend
# Verde Vivo - Backend
 
## Datos del proyecto

| | |
|---|---|
| **Materia** | TECNOLOGIAS DE DESARROLLO EN EL SERVIDOR |
| **Profesor** | CAMACHO GIL, FRANCISCO JAVIER |
| **Integrante** | [Jaime Enrique Galindo Villegas] - Expediente: [745909] |

## ¿Qué es Verde Vivo?

Verde Vivo es una pagina web de educación ambiental que ayuda a las personas a **saber dónde reciclar** en la zona metropolitana de Guadalajara. El usuario elige uno o varios tipos de material (ropa y calzado, papel y cartón, plásticos, electrónicos o vidrios) y la página le muestra los centros de acopio que los reciben, ordenados del más cercano al más lejano, con su dirección, teléfonos, horario, sitio web y foto.

## ¿Qué hace este backend?

API REST para la página web de Verde Vivo. Maneja cuatro entidades:

| Entidad | Descripción |
|---|---|
| **Materiales** | Tipos de material reciclable. |
| **Centros** | Centros de acopio, con los materiales que reciben, su ubicación y una foto. |
| **Reportes** | Avisos de los usuarios cuando la información de un centro es incorrecta (dirección, teléfono, horario, materiales, cerrado u otro). |
| **Favoritos** | Centros que cada usuario guarda, con una nota opcional. |

### Permisos

El login es con Google. Un usuario es administrador si su correo está en `ADMIN_EMAILS`.

| Entidad | Sin sesión | Usuario con sesión | Administrador |
|---|---|---|---|
| Materiales | Consultar | Consultar | Crear, editar y borrar |
| Centros | Consultar y buscar | Consultar y buscar | Crear, editar, borrar y subir su foto |
| Reportes | — | Crear y gestionar los suyos mientras estén pendientes | Ver todos y atenderlos |
| Favoritos | — | Gestionar los suyos | Gestionar los suyos |

### Servicios externos

- **Google Identity**: inicio de sesión.
- **Nominatim (OpenStreetMap)**: obtiene las coordenadas de cada centro a partir de su dirección.
- **Cloudinary**: almacena la foto de cada centro.

## Tecnologías

- Node.js (CommonJS)
- Express 5
- MongoDB con Mongoose
- Jest + supertest + mongodb-memory-server
- google-auth-library, jsonwebtoken
- dotenv, cors

## Arquitectura

```mermaid
flowchart LR
    A[Página web / Postman] -->|HTTP| B[src/server.js]
    B --> C[src/app.js]
    C --> D[routes]
    D --> M[middlewares]
    M --> E[controllers]
    E --> S[services]
    E --> F[models]
    F --> G[(MongoDB<br/>verde_vivo)]
    S --> X[Google / Nominatim / Cloudinary]
```

## Estructura del proyecto

```
src/
  app.js            Express configurado, sin listen (lo importa supertest)
  server.js         conecta a Mongo y hace listen en 0.0.0.0:PORT
  config/           env.js, db.js
  models/           un modelo Mongoose por archivo: <recurso>.model.js
  controllers/      <recurso>.controller.js
  routes/           index.js monta todo bajo /api; <recurso>.routes.js
  services/         lógica y clientes externos (Google, tokens)
  middlewares/      auth, optionalAuth, requireRole, validateObjectId, errorHandler
  utils/HttpError.js
scripts/seed.js
tests/setup.js, tests/unit/, tests/integration/
```

## Instalación y ejecución

1. Instalar dependencias:
   ```
   npm install
   ```

2. Crear un archivo `.env` (puedes copiar `.env.example`) y completar:
   ```dotenv
   PORT=3000
   MONGODB_URI=mongodb://admin:admin123@localhost:27017/verde_vivo?authSource=admin
   CORS_ORIGIN=http://localhost:5173
   JWT_SECRET=una-cadena-larga-y-secreta
   JWT_EXPIRES_IN=7d
   GOOGLE_CLIENT_ID=xxxxxxxx.apps.googleusercontent.com
   ADMIN_EMAILS=tu-correo@iteso.mx
   ```
   `GEOCODING_USER_AGENT` (Nominatim) y las variables `CLOUDINARY_*` se usarán cuando se agreguen la geocodificación y la foto de los centros.

3. Tener MongoDB corriendo. Si usas Docker:
   ```
   docker run -d --name mongo-verde-vivo -p 27017:27017 -e MONGO_INITDB_ROOT_USERNAME=admin -e MONGO_INITDB_ROOT_PASSWORD=admin123 mongo
   ```
   Si el contenedor ya existe, solo enciéndelo con `docker start mongo-verde-vivo`.

4. Cargar los datos iniciales (vacía y vuelve a llenar `materiales` y `centros`):
   ```
   npm run seed
   ```

5. Iniciar el servidor:
   ```
   npm run dev
   ```
   Debe mostrar `Servidor en http://0.0.0.0:3000`.

## Pruebas

```
npm test
```

Corre con Jest usando `mongodb-memory-server`, así que no necesita una instancia de Mongo local. La primera corrida puede tardar porque descarga el binario de MongoDB. Google se simula en las pruebas.

## Endpoints

Las rutas que requieren sesión llevan el encabezado `Authorization: Bearer <token>`, con el token que regresa `POST /api/auth/google`.

Toda respuesta de error tiene la forma `{ "error": "mensaje", "detalles": [...] }` (`detalles` solo en validación, duplicado o borrado bloqueado).

| Código | Cuándo |
|---|---|
| 400 | Validación o parámetro de id mal formado |
| 401 | Falta el token, es inválido o venció |
| 403 | La acción requiere ser administrador |
| 404 | No existe |
| 409 | Registro duplicado o borrado bloqueado |
| 500 | Error interno |

### `GET /api/health`

Público.

```json
{ "status": "ok" }
```

### `POST /api/auth/google`

Público. Recibe el `idToken` que entrega Google Identity Services en el frontend, lo verifica y regresa un token propio de la API. Si el usuario no existe, lo crea (como administrador si su correo está en `ADMIN_EMAILS`).

```json
{ "idToken": "<token de Google>" }
```

Respuesta 200:

```json
{
  "token": "<jwt>",
  "usuario": { "_id": "...", "email": "...", "nombre": "...", "foto": "...", "rol": "usuario" }
}
```

400 si falta `idToken`; 401 si Google no lo acepta.

### `GET /api/auth/me`

Requiere sesión. Regresa el usuario del token.

```json
{ "usuario": { "_id": "...", "email": "...", "nombre": "...", "rol": "usuario" } }
```

### `GET /api/materiales`

Público. Regresa todos los materiales ordenados por nombre.

```json
{ "materiales": [{ "_id": "...", "nombre": "Electronicos", "descripcion": "..." }] }
```

### `GET /api/materiales/:id`

Público. Regresa un material.

```json
{ "material": { "_id": "...", "nombre": "Vidrios", "descripcion": "Botellas y frascos" } }
```

404 si no existe; 400 si el id está mal formado.

### `POST /api/materiales`

Solo administrador. Crea un material.

```json
{ "nombre": "Vidrios", "descripcion": "Botellas y frascos" }
```

- `nombre`: obligatorio, máximo 60 caracteres. No se puede repetir; la comparación no distingue mayúsculas ni acentos ("Vidrios", "VIDRIOS" y "Vídrios" son el mismo).
- `descripcion`: opcional, máximo 500 caracteres.
- Cualquier otro campo del cuerpo se ignora.

Responde 201 `{ "material": { ... } }`. 400 si los datos no son válidos; 409 si el nombre ya existe.

### `PATCH /api/materiales/:id`

Solo administrador. Modifica solo los campos que se envían (`nombre` y/o `descripcion`), con las mismas reglas que al crear.

```json
{ "descripcion": "Botellas, frascos y vasos" }
```

Responde 200 `{ "material": { ... } }`. 400, 404 o 409 según el caso.

### `DELETE /api/materiales/:id`

Solo administrador. Responde 204 sin cuerpo.

Si algún centro recibe el material, no se borra y responde 409 con esos centros:

```json
{
  "error": "No se puede borrar: hay centros que reciben este material",
  "detalles": [{ "_id": "...", "nombre": "Recyglass" }]
}
```

### `GET /api/centros`

Público. Regresa todos los centros ordenados por nombre, con `materiales` poblado (`{ _id, nombre }`).

- `?material=<id>` filtra los centros que reciben ese material. Un id inválido responde 400.

```json
{
  "centros": [
    {
      "_id": "...",
      "nombre": "Bred",
      "direccion": "...",
      "municipio": "...",
      "telefonos": ["..."],
      "web": "...",
      "materiales": [{ "_id": "...", "nombre": "Ropa y calzado" }]
    }
  ]
}
```
