# Proyecto_Integrador_Backend
# Verde Vivo - Backend
 
## Datos del proyecto

| | |
|---|---|
| **Materia** | TECNOLOGIAS DE DESARROLLO EN EL SERVIDOR |
| **Profesor** | FLORES LUIS, DARIO GERARDO |
| **Integrante 1** | [Brenda Liliana Fernandez Martinez] - Expediente: [758129] |
| **Integrante 2** | [Ana Lucia Goche Lopez] - Expediente: [757998] |
| **Integrante 3** | [Jaime Enrique Galindo Villegas] - Expediente: [745909] |

## ¿Qué es Verde Vivo?

Verde Vivo es una pagina web de educación ambiental que ayuda a las personas a **saber dónde reciclar** en la zona metropolitana de Guadalajara. El usuario elige un tipo de material (ropa y calzado, papel y cartón, plásticos, electrónicos o vidrios) y la página le muestra los lugares que lo reciben, con su dirección, teléfonos y sitio web. También permite ver qué materiales acepta cada lugar.

Más adelante también incluye una calculadora de huella de carbono con login de Google.

## ¿Qué hace este backend?

API REST para la página web de Verde Vivo. Permite consultar los **materiales reciclables** y los **centros de acopio** donde se reciben, y filtrar los centros por material.

## Tecnologías

- Node.js (CommonJS)
- Express 5
- MongoDB con Mongoose
- Jest + supertest + mongodb-memory-server
- dotenv, cors

## Arquitectura

```mermaid
flowchart LR
    A[Página web / Postman] -->|HTTP| B[src/server.js]
    B --> C[src/app.js]
    C --> D[routes]
    D --> E[controllers]
    E --> F[models]
    F --> G[(MongoDB<br/>verde_vivo)]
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
  middlewares/       validateObjectId, errorHandler
  utils/HttpError.js
scripts/seed.js
tests/setup.js, tests/unit/, tests/integration/
```

## Instalación y ejecución

1. Instalar dependencias:
   ```
   npm install
   ```

2. Crear un archivo `.env` (puedes copiar `.env.example`) y completar al menos:
   ```dotenv
   PORT=3000
   MONGODB_URI=mongodb://usuario:contrasena@localhost:27017/verde_vivo?authSource=admin
   CORS_ORIGIN=http://localhost:5173
   ```
   El resto de las variables (Google, JWT, Cloudinary) las usan otras tareas; de momento solo necesitan estar en `.env.example`.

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

Corre con Jest usando `mongodb-memory-server`, así que no necesita una instancia de Mongo local. La primera corrida puede tardar porque descarga el binario de MongoDB.

## Endpoints

Toda respuesta de error tiene la forma `{ "error": "mensaje", "detalles": [...] }` (`detalles` solo en validación o duplicado).

| Código | Cuándo |
|---|---|
| 400 | Validación o parámetro de id mal formado |
| 404 | No existe |
| 500 | Error interno |

### `GET /api/health`

Público.

```json
{ "status": "ok" }
```

### `GET /api/materiales`

Público. Regresa todos los materiales ordenados por nombre.

```json
{ "materiales": [{ "_id": "...", "nombre": "Electronicos" }] }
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
