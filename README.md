# Proyecto_Integrador_Backend
# Verde Vivo - Backend
 
## Datos del proyecto
 
| | |
|---|---|
| **Materia** | TECNOLOGIAS DE DESARROLLO EN EL SERVIDOR |
| **Profesor** | FLORES LUIS, DARIO GERARDO |
| **Integrante 1** | [Brenda Liliana Fernandez Martinez] - Expediente: [758129] |
| **Integrante 2** | [Ana Lucia Goche Lopez] - Expediente: [757998] |
| **Entrega** | Arquitectura conceptual y definicion inicial del sistema (API inicial) |
 
## ¿Qué es Verde Vivo?
 
Verde Vivo es una pagina web de educación ambiental que ayuda a las personas a **saber dónde reciclar** en la zona metropolitana de Guadalajara. El usuario elige un tipo de material (ropa y calzado, papel y cartón, plásticos, electrónicos o vidrios) y la página le muestra los lugares que lo reciben, con su dirección, teléfonos y sitio web. También permite ver qué materiales acepta cada lugar.
 
## ¿Qué hace este backend?
 
API REST para la página web de Verde Vivo. Permite consultar los **materiales reciclables** y las **ubicaciones** (centros de acopio, recicladoras y organizaciones) donde se reciben, y filtrar los lugares por material.
 
## Tecnologías
 
- Node.js
- Express
- MongoDB (driver oficial `mongodb`)
- dotenv
- cors
## Arquitectura
 
```mermaid
flowchart LR
    A[Página web / Postman] -->|HTTP GET| B[server.js]
    B --> C[routes]
    C --> D[controllers]
    D --> E[db/mongo.js]
    E --> F[(MongoDB<br/>verde_vivo)]
    F --- G[materiales]
    F --- H[ubicaciones]
```
 
| Capa           | Carpeta / archivo | Responsabilidad                                                  |
|----------------|-------------------|------------------------------------------------------------------|
| Servidor       | `server.js`       |       Configura Express, CORS, rutas, 404 y errores;             |
|                |                   |    conecta con MongoDB antes de iniciar                          |
| Rutas          | `routes/`         | Define las URL de la API y las enlaza con su controller          |
| Controllers    | `controllers/`    | Recibe la petición, valida y arma la respuesta JSON              |
| Base de datos  | `db/mongo.js`     | Conexión a MongoDB y funciones de consulta                       |
| Carga de datos | `cargarMateriales.js`, `cargarUbicaciones.js` | Scripts que llenan las colecciones   |
 
## Estructura del proyecto
 
```
Proyecto_Integrador_Backend/
├── controllers/
│   ├── materiales.controller.js
│   └── ubicaciones.controller.js
├── db/
│   └── mongo.js
├── routes/
│   ├── materiales.routes.js
│   └── ubicaciones.routes.js
├── cargarMateriales.js
├── cargarUbicaciones.js
├── server.js
├── .env.example
└── package.json
```
 
## Instalación y ejecución
 
1. Instalar dependencias:
```
   npm install
```
 
2. Crear un archivo `.env` (puedes copiar `.env.example`) y completar las variables:
```dotenv
   PORT=3000
   MONGODB_URL=mongodb://usuario:contrasena@localhost:27017/?authSource=admin
   MONGODB_DATABASE=verde_vivo
```
 
3. Tener MongoDB corriendo. Si usas Docker:
```
   docker run -d --name mongo-verde-vivo -p 27017:27017 -e MONGO_INITDB_ROOT_USERNAME=admin -e MONGO_INITDB_ROOT_PASSWORD=admin123 mongo
```
 
   Si el contenedor ya existe, solo enciéndelo con `docker start mongo-verde-vivo`.
 
4. Cargar los datos iniciales (una sola vez):
```
   node cargarMateriales.js
   node cargarUbicaciones.js
```
 
   > `cargarMateriales.js` no borra datos previos: si lo corres dos veces, los materiales se duplican. `cargarUbicaciones.js` sí limpia la colección antes de insertar.
 
5. Iniciar el servidor:
```
   npm start
```
 
   Debe mostrar `Conectado a MongoDB` y `Servidor en http://127.0.0.1:3000`.
 
## Modelo de datos
 
Base de datos: `verde_vivo`. Las ubicaciones se relacionan con los materiales mediante el campo `materiales`, que guarda los `id` de los materiales que recibe cada lugar (relación muchos a muchos).
 
### Colección `materiales`
 
| Campo | Tipo | Descripción |
|---|---|---|
| `id` | Number | Identificador del material |
| `nombre` | String | Nombre del material |
 
Materiales: 1 Ropa y calzado, 2 Papel y carton, 3 Plasticos, 4 Electronicos, 5 Vidrios.
 
### Colección `ubicaciones`
 
| Campo | Tipo | Descripción |
|---|---|---|
| `id` | Number | Identificador de la ubicación |
| `nombre` | String | Nombre del lugar |
| `direccion` | String \| null | Dirección (puede faltar) |
| `municipio` | String \| null | Municipio (puede faltar) |
| `telefonos` | Array de String | Teléfonos de contacto |
| `web` | String | Sitio web |
| `materiales` | Array de Number | Ids de los materiales que recibe |
 
## Endpoints
 
Base URL: `http://127.0.0.1:3000`
 
### `GET /api/materiales`
 
Regresa todos los materiales ordenados por nombre.
 
```json
{
  "materiales": [
    { "id": 4, "nombre": "Electronicos" },
    { "id": 2, "nombre": "Papel y carton" }
  ]
}
```
 
### `GET /api/ubicaciones`
 
Regresa todas las ubicaciones ordenadas por nombre. En cada una, `materiales` viene como lista de objetos con `id` y `nombre`.
 
```json
{
  "ubicaciones": [
    {
      "id": 1,
      "nombre": "Casa CEM",
      "direccion": "Av. Chapultepec #376",
      "municipio": "Guadalajara",
      "telefonos": ["33 3615 4499", "33 3615 4486"],
      "web": "https://casacem.com/",
      "materiales": [
        { "id": 2, "nombre": "Papel y carton" },
        { "id": 3, "nombre": "Plasticos" },
        { "id": 5, "nombre": "Vidrios" }
      ]
    }
  ]
}
```
 
### `GET /api/ubicaciones?material=ID`
 
Regresa solo las ubicaciones que reciben el material indicado.
 
| Petición | Resultado |
|---|---|
| `/api/ubicaciones?material=1` | Bred, Ejército de Salvación, Estrenón |
| `/api/ubicaciones?material=hola` | `400` con `{ "error": "El material debe ser un numero entero" }` |
| `/api/ubicaciones?material=9` | `200` con `{ "ubicaciones": [] }` |
 
### Errores
 
| Código | Cuándo | Respuesta |
|---|---|---|
| 400 | El parámetro `material` no es un entero | `{ "error": "El material debe ser un numero entero" }` |
| 404 | La ruta no existe | `{ "error": "Ruta no encontrada" }` |
| 500 | Error interno (por ejemplo, falla de la base de datos) | `{ "error": "Error interno del servidor" }` |
 