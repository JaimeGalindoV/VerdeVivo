# Verde Vivo - Backend
 
## Datos del proyecto

| | |
|---|---|
| **Materia** | TECNOLOGIAS DE DESARROLLO EN EL SERVIDOR |
| **Profesor** | CAMACHO GIL, FRANCISCO JAVIER |
| **Integrante** | Ana Lucía Goche López - Expediente: 757998 |
| **Integrante** | Brenda Liliana Fernández Martínez - Expediente: 758129 |
| **Integrante** | Jaime Enrique Galindo Villegas - Expediente: 745909 |

## Reparto del trabajo

| Integrante | Features o recursos CRUD a su cargo | Qué implementó / qué falta | Evidencia en GitHub |
|---|---|---|---|
| **Ana Lucía Goche López** | Huellas de carbono mensuales (CRUD) y calculadora. En colaboración con Brenda, base inicial de materiales y centros. | Implementó el cálculo y el CRUD mensual de huellas, con historial, comparación entre meses y consejos cuando aumentan las emisiones. Participó en la base inicial de materiales y centros; Jaime completó los CRUD y el trabajo de coordenadas/geocodificación. | [Inicio de huella](https://github.com/JaimeGalindoV/VerdeVivo/commit/f4c55e1), [avance de huella](https://github.com/JaimeGalindoV/VerdeVivo/commit/3e045cf), [pruebas unitarias](https://github.com/JaimeGalindoV/VerdeVivo/commit/9b510d2), [pruebas de huellas](tests/integration/huellas.test.js), [prueba unitaria del cálculo](tests/unit/huella-carbono.service.test.js). La evidencia de la base inicial está en el repositorio anterior y no forma parte del historial enlazado aquí. |
| **Brenda Liliana Fernández Martínez** | Reportes y fotos de centros (CRUD). En colaboración con Ana, base inicial de materiales y centros. | Implementó reportes y la galería de fotos con almacenamiento en Cloudinary. Participó en la base inicial de materiales y centros; Jaime completó los CRUD y el trabajo de coordenadas/geocodificación. | [CRUD de reportes](https://github.com/JaimeGalindoV/VerdeVivo/commit/64b5f7f), [carga con Cloudinary](https://github.com/JaimeGalindoV/VerdeVivo/commit/d11fd36), [CRUD de fotos](https://github.com/JaimeGalindoV/VerdeVivo/commit/a4a27d7), [pruebas de reportes](tests/integration/reportes.test.js), [pruebas de fotos](tests/integration/foto-centro.test.js). La evidencia de la base inicial está en el repositorio anterior y no forma parte del historial enlazado aquí. |
| **Jaime Enrique Galindo Villegas** | Finalización de los CRUD de materiales y centros; favoritos. | Completó las operaciones de materiales y centros, incorporó la geocodificación/coordenadas y desarrolló favoritos. | [CRUD de materiales](https://github.com/JaimeGalindoV/VerdeVivo/commit/b79443a), [CRUD de centros y geocodificación](https://github.com/JaimeGalindoV/VerdeVivo/commit/8587c29), [CRUD de favoritos](https://github.com/JaimeGalindoV/VerdeVivo/commit/74b2ac6), [pruebas de materiales](tests/integration/materiales.test.js), [pruebas de centros](tests/integration/centros.test.js), [pruebas de favoritos](tests/integration/favoritos.test.js). |

**Evidencia de la base inicial:** los commits donde Ana y Brenda prepararon inicialmente los datos/estructura de materiales y centros pertenecen al repositorio anterior. No aparecen en el historial de este repositorio; se deben agregar sus enlaces o SHA recuperados para que esa contribución quede verificable.

## ¿Qué es Verde Vivo?

Verde Vivo es una pagina web de educación ambiental que ayuda a las personas a **saber dónde reciclar** en la zona metropolitana de Guadalajara. El usuario elige uno o varios tipos de material (ropa y calzado, papel y cartón, plásticos, electrónicos o vidrios) y la página le muestra los centros de acopio que los reciben, ordenados del más cercano al más lejano, con su dirección, teléfonos, horario, sitio web y foto.

## ¿Qué hace este backend?

API REST para la página web de Verde Vivo. Maneja estas entidades y recursos:

| Entidad | Descripción |
|---|---|
| **Materiales** | Tipos de material reciclable. |
| **Centros** | Centros de acopio, con los materiales que reciben, su ubicación y una foto. La dirección es opcional porque hay centros sin lugar físico. |
| **Reportes** | Avisos de los usuarios cuando la información de un centro es incorrecta (dirección, teléfono, horario, materiales, cerrado u otro). |
| **Favoritos** | Centros que cada usuario guarda, con una nota opcional. |
| **Fotos** | Galería de imágenes asociada a un centro; los archivos se almacenan en Cloudinary. |
| **Huellas de carbono** | Registros mensuales privados de cada usuario, con respuestas, emisiones por categoría y comparación con su registro anterior. |

### Permisos

El login es con Google. Un usuario es administrador si su correo está en `ADMIN_EMAILS`.

| Entidad | Sin sesión | Usuario con sesión | Administrador |
|---|---|---|---|
| Materiales | Consultar | Consultar | Crear, editar y borrar |
| Centros | Consultar y buscar | Consultar y buscar | Crear, editar, borrar y subir su foto |
| Reportes | — | Crear y gestionar los suyos mientras estén pendientes | Ver todos y atenderlos |
| Favoritos | — | Gestionar los suyos | Gestionar los suyos |
| Fotos | Consultar | Consultar | Subir, editar y borrar fotos |
| Huellas de carbono | — | Registrar, consultar, corregir y borrar las propias | Solo gestionar las propias |

### Servicios externos

- **Google Identity**: inicio de sesión.
- **Nominatim (OpenStreetMap)**: obtiene automáticamente las coordenadas de cada centro a partir de su dirección.
- **Cloudinary**: almacena las imágenes de las galerías de centros.

Socket.IO notifica a los administradores cuando llega un reporte y al autor cuando un administrador cambia su estado. Las sesiones autenticadas se validan con el mismo JWT que usa la API, y al cerrar sesión se desconectan.

## Tecnologías

- Node.js 22 (CommonJS)
- Express 5
- MongoDB con Mongoose
- Jest + supertest + mongodb-memory-server
- google-auth-library, jsonwebtoken, socket.io, socket.io-client
- dotenv, cors, multer, cloudinary

## Arquitectura

```mermaid
flowchart LR
    A[Página web / Postman] -->|HTTP / Socket.IO| B[src/server.js]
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
  server.js         conecta a Mongo, HTTP y Socket.IO en 0.0.0.0:PORT
  config/           env.js, db.js
  models/           un modelo Mongoose por archivo: <recurso>.model.js, incluidas las reservas de cupo
  controllers/      <recurso>.controller.js
  routes/           index.js monta todo bajo /api; <recurso>.routes.js
  services/         lógica y clientes externos (Google, tokens, Socket.IO, Nominatim, Cloudinary, centros y huellas)
  middlewares/      auth, optionalAuth, requireRole, validateObjectId, errorHandler
  utils/HttpError.js
scripts/
  seed.js                   carga los datos de ejemplo
  datos-seed.js             materiales y centros de ejemplo (con coordenadas)
  geocodificar-centros.js   obtiene con Nominatim las coordenadas de datos-seed.js
tests/setup.js, tests/helpers/, tests/unit/, tests/integration/
```

## Instalación y ejecución

1. Instalar dependencias:
   ```
   npm install
   ```

2. Validar sintaxis y ejecutar las pruebas:
   ```
   npm run build
   npm test
   ```
   El proyecto usa JavaScript directamente en Node.js y no requiere transpilar ni generar artefactos; `build` comprueba la sintaxis de los archivos JavaScript de `src/`, `scripts/` y `public/`.

3. Crear un archivo `.env` (puedes copiar `.env.example`) y completar:
   ```dotenv
   PORT=3000
   MONGODB_URI=mongodb://admin:admin123@localhost:27017/verde_vivo?authSource=admin
   CORS_ORIGIN=
   JWT_SECRET=una-cadena-larga-y-secreta
   JWT_EXPIRES_IN=7d
   GOOGLE_CLIENT_ID=xxxxxxxx.apps.googleusercontent.com
   ADMIN_EMAILS=tu-correo@iteso.mx
   GEOCODING_USER_AGENT=VerdeVivo/1.0 (tu-correo@iteso.mx)
   CLOUDINARY_CLOUD_NAME=tu-cloud-name
   CLOUDINARY_API_KEY=tu-api-key
   CLOUDINARY_API_SECRET=tu-api-secret
   ```
   `CORS_ORIGIN` es opcional. El frontend de `public/` se sirve desde este mismo servidor (mismo origen), así que no necesita CORS y la variable puede quedar vacía. Solo si un frontend en **otro** origen debe consumir la API o Socket.IO, se listan sus orígenes completos separados por comas (por ejemplo `http://localhost:5173`). Sin la variable, los navegadores bloquean las peticiones de otros sitios.
   `GEOCODING_USER_AGENT` identifica a la aplicación ante Nominatim, que exige un `User-Agent` con un contacto. `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` y `CLOUDINARY_API_SECRET` son necesarias para iniciar el servidor fuera de pruebas y habilitar la galería.

4. Tener MongoDB corriendo. Si usas Docker:
   ```
   docker run -d --name mongo-verde-vivo -p 27017:27017 -e MONGO_INITDB_ROOT_USERNAME=admin -e MONGO_INITDB_ROOT_PASSWORD=admin123 mongo
   ```
   Si el contenedor ya existe, solo enciéndelo con `docker start mongo-verde-vivo`.

5. Cargar los datos iniciales (vacía y vuelve a llenar `materiales` y `centros`):
   ```
   npm run seed
   ```
   Las coordenadas ya vienen en `scripts/datos-seed.js`, así que no se consulta Nominatim. Si agregas o cambias centros ahí, `node scripts/geocodificar-centros.js` imprime sus coordenadas para copiarlas.

6. Iniciar el servidor:
   ```
   npm run dev
   ```
   Debe mostrar `Servidor en http://0.0.0.0:3000`.
   Para iniciarlo sin el modo de recarga automática, usa `npm start`.

## Pruebas del Entregable 2

Ejecuta la verificación desde una instalación limpia con:

```
npm install
npm run build
npm test
npm audit
```

La suite incluye pruebas de integración para autenticación y cierre de sesión, materiales, centros y búsqueda, reportes, favoritos, fotos, huella de carbono, privacidad, CORS, Socket.IO, salud y errores; también prueba servicios y middlewares unitarios. Corre con Jest y `mongodb-memory-server`, así que no necesita MongoDB local. La primera ejecución puede tardar porque descarga el binario de MongoDB. Google, Nominatim y Cloudinary se simulan; las pruebas no necesitan credenciales reales.

`package.json` fija con `overrides` versiones corregidas de `glob`, `minimatch` y `ws`, porque las versiones transitivas de Jest y Socket.IO todavía resuelven rangos vulnerables. Se validaron con la suite completa; al modificarlos, vuelve a ejecutar `npm install`, `npm test` y `npm audit`.

## Endpoints

Las rutas que requieren sesión llevan el encabezado `Authorization: Bearer <token>`, con el token que regresa `POST /api/auth/google`. El token deja de servir cuando vence (`JWT_EXPIRES_IN`) o cuando se cierra esa sesión con `POST /api/auth/logout`.

Toda respuesta de error tiene la forma `{ "error": "mensaje", "detalles": [...] }` (`detalles` solo en validación, duplicado o borrado bloqueado).

### Página de huella de carbono

El servidor también publica la calculadora educativa de huella de carbono y sus recursos estáticos:

- `GET /huella-carbono.html`
- `GET /css/huella-carbono.css`
- `GET /js/huella-carbono.js`

La calculadora estima emisiones mensuales de transporte, energía en el hogar y alimentación. Como referencia metodológica general, [Carbon Neutral+ (19 de abril de 2025)](https://www.carbonneutralplus.com/que-es-la-huella-de-carbono/) describe el cálculo como factor de emisión por dato de actividad y explica el uso de CO2 equivalente. Esta fuente no documenta los factores numéricos concretos ni la referencia mensual de 166.7 kg usada por esta calculadora; esos valores requieren fuentes propias antes de considerar validada su precisión.

| Código | Cuándo |
|---|---|
| 400 | Validación o parámetro de id mal formado |
| 401 | Falta el token, es inválido, venció o su sesión se cerró |
| 403 | La acción requiere ser administrador |
| 404 | No existe |
| 409 | Registro duplicado o borrado bloqueado |
| 422 | No se encontró la dirección de un centro |
| 500 | Error interno |
| 502 | Falló un servicio externo (Nominatim o Cloudinary) |

### `GET /api/health`

Público.

```json
{ "status": "ok" }
```

### `GET /api/config`

Público. Devuelve la configuración pública necesaria para inicializar Google Identity Services en el frontend. El identificador de cliente OAuth no es un secreto.

```json
{ "googleClientId": "xxxxxxxx.apps.googleusercontent.com" }
```

### Frontend

`GET /` sirve la página principal desde `public/index.html`. Sus estilos, scripts e imágenes también se sirven desde `public/`; el frontend consume la API y Socket.IO en el mismo origen. Las conexiones Socket.IO requieren un JWT válido; el servidor asigna las sesiones de administradores a un canal privado y comprueba su rol de nuevo antes de cada aviso de reporte nuevo. `reporte:creado` no lleva datos y `reporte:actualizado` envía el identificador, estado y respuesta del reporte solo al autor. La página principal muestra a los administradores un aviso temporal con enlace a `admin.html`; el panel también escucha el evento y vuelve a cargar la lista. En “Mis reportes”, el autor ve los cambios mientras tenga abierta su cuenta. El inicio de sesión usa el identificador público entregado por `GET /api/config`. `GET /admin.html` sirve el panel administrativo; la API vuelve a comprobar permisos en cada operación.

En `huella-carbono.html`, una persona con sesión puede guardar el cálculo para un mes seleccionado y consultar su historial. La página compara cada total con el registro cronológicamente anterior e indica la diferencia, tendencia y consejos cuando aumentan las emisiones. Solo se permite un registro por usuario y mes; el servidor responde 409 si ya existe.

`GET /privacidad` sirve el aviso de privacidad (`public/privacidad.html`, también disponible como `/privacidad.html`): qué datos se recopilan, para qué se usan, con quién se comparten, el uso de `sessionStorage` y cómo pedir la eliminación de los datos (correo de contacto, atendido manualmente). La página principal lo enlaza desde el pie de página. Es la URL que se registra como política de privacidad en la pantalla de consentimiento de OAuth de Google.

El límite de reportes es de tres por usuario y centro en cualquier ventana móvil de 24 horas, incluso si los reportes anteriores ya fueron atendidos. Las reservas únicas en MongoDB hacen atómica la comprobación ante solicitudes concurrentes.

La galería reserva de forma atómica uno de sus diez espacios antes de subir la imagen. Si una subida queda abandonada en estado `subiendo`, el espacio se libera al superar 30 minutos. Las fotos en `eliminando` se conservan para reintentar la limpieza desde el panel, pero liberan su espacio de galería. La primera consulta de la galería migra la foto heredada del centro a un registro editable.

### `POST /api/huella-carbono/calcular`

Público. Es una vista previa del cálculo: no requiere sesión ni guarda respuestas. Las cantidades omitidas se toman como cero; las negativas se toman como cero, igual que en el formulario. Si se omiten, `vehicleType` y `fuelType` usan `normal` y `gasoline`, respectivamente. Los campos numéricos deben ser números finitos, las opciones deben usar los valores indicados y los aparatos deben enviarse como booleanos.

```json
{
  "vehicleType": "hybrid",
  "fuelType": "gasoline",
  "carKm": 100,
  "planeHours": 2,
  "refrigerator": true,
  "potato": 2,
  "chicken": 1
}
```

Campos opcionales: `vehicleType` (`normal`, `hybrid`, `electric`, `na`), `fuelType` (`gasoline`, `diesel`, `na`), `carKm`, `planeHours`, `busKm`, `trainKm`, `ledBulbs`, `efficientBulbs`, `incandescentBulbs`, `refrigerator`, `dishwasher`, `microwave`, `washer`, `oven`, `vacuum`, `acHours`, `gamingDevices`, `phones`, `televisions`, `tablets`, `computerHours`, `potato`, `milk`, `fish`, `chicken`, `pork` y `beef`.

Responde 200 con las emisiones por categoría en gramos, el total en gramos y kilogramos, el indicador frente a la referencia de 166.7 kg y el exceso en kilogramos:

```json
{
  "periodo": "mensual",
  "unidad": "g CO2",
  "categorias": {
    "avion": 200000,
    "autobus": 0,
    "auto": 1518,
    "tren": 0,
    "alimentacion": 1086.3,
    "electrodomesticos": 13416.67,
    "luz": 0
  },
  "totalGramos": 216020.97,
  "totalKg": 216.02,
  "referenciaKg": 166.7,
  "sobreReferencia": true,
  "excesoKg": 49.32
}
```

400 si el cuerpo o alguno de sus valores no es válido. Los factores son educativos y sus fuentes específicas y periodo de referencia siguen pendientes; la referencia metodológica anterior no valida esos valores.

### Huellas mensuales (`/api/huellas`)

Todas estas rutas requieren sesión con `Authorization: Bearer <token>`. Cada persona, incluido un administrador, solo puede consultar y modificar sus propios registros. Las respuestas no exponen el identificador del usuario.

| Método | Ruta | Respuesta |
|---|---|---|
| GET | `/api/huellas` | 200 `{ huellas }`, historial propio de más reciente a más antiguo |
| POST | `/api/huellas` | 201 `{ huella }` · 400 · 401 · 409 si ya registró ese mes |
| GET | `/api/huellas/:id` | 200 `{ huella }` · 400 · 401 · 404 |
| PATCH | `/api/huellas/:id` | 200 `{ huella }` · 400 · 401 · 404 |
| DELETE | `/api/huellas/:id` | 204 · 400 · 401 · 404 |

`POST /api/huellas` recibe las mismas respuestas de actividades que la vista previa y, opcionalmente, `anio` y `mes`. Se deben enviar juntos; si se omiten, se registra el mes actual en UTC. Solo se permite un registro por usuario y mes. El cuerpo mínimo es:

```json
{
  "anio": 2026,
  "mes": 11,
  "vehicleType": "hybrid",
  "fuelType": "gasoline",
  "carKm": 100,
  "planeHours": 2,
  "refrigerator": true
}
```

La respuesta contiene el periodo, las respuestas normalizadas, las emisiones por categoría, el total en gramos y kilogramos, y estos campos de seguimiento:

- `comparacion`: `null` si no existe un registro anterior; en otro caso incluye el periodo del último registro previo, su total, la diferencia en kg, el porcentaje de cambio y `tendencia` (`aumento`, `disminucion` o `sin_cambio`). Si hubo meses sin registro, compara contra el registro cronológicamente anterior.
- `consejos`: lista de sugerencias educativas ligada a las categorías que aumentaron; solo se entrega cuando el total sube. Si no había emisiones previas para calcular un porcentaje, `porcentajeCambio` es `null`.

`GET /api/huellas` reconstruye las comparaciones al consultar el historial, por lo que las comparaciones siguen correctas si se corrige o elimina un registro. `PATCH` acepta respuestas parciales y vuelve a calcular el mismo periodo; no permite cambiar el mes ni el usuario. Enviar una propiedad `usuario` nunca cambia la propiedad del registro. Un intento de crear un segundo registro del mismo mes responde 409; distintos usuarios sí pueden registrar el mismo mes.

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

### `POST /api/auth/logout`

Requiere sesión. Cierra la sesión del token enviado: responde 204 sin cuerpo y, desde ese momento, ese token responde 401 en todas las rutas y no puede abrir conexiones de Socket.IO. Los sockets abiertos con ese token se desconectan.

- Solo cierra **esa** sesión: si el usuario inició sesión en otro navegador o dispositivo, esos tokens siguen activos.
- Cada token lleva un identificador único (`jti`). Al cerrar sesión, ese identificador se guarda en la colección `tokens_revocados` solo hasta el vencimiento original del token; un índice TTL de MongoDB lo borra después.
- Responde 401 si falta el token, es inválido o la sesión ya estaba cerrada.
- Los tokens emitidos antes de esta función no traen `jti` y se rechazan con 401: basta con iniciar sesión de nuevo.

Los botones "Cerrar sesión" de la página principal y del panel de administración llaman a esta ruta y después borran el token del navegador. También desactivan la selección automática de Google para que la cuenta no vuelva a entrar sola.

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

### `GET /api/centros?lat=&lng=&materiales=`

Público. Búsqueda de centros: los ordena del más cercano al más lejano y puede filtrarlos por materiales.

| Parámetro | Descripción |
|---|---|
| `lat`, `lng` | Opcionales y juntos: la ubicación del usuario. Sin ellos se usa el centro de Guadalajara (20.6767, -103.3475) y la respuesta lo indica con `origen.predeterminado: true`. |
| `materiales` | Opcional. Ids de materiales separados por comas (`?materiales=id1,id2,id3`) o con el parámetro repetido (`?materiales=id1&materiales=id2`). Se puede elegir **cualquier cantidad** de materiales y el filtro es **AND**: solo salen los centros que reciben **todos** los materiales elegidos. |

- Los centros sin ubicación (sin dirección) que cumplen el filtro van **al final**, ordenados por nombre, con `distanciaKm`, `coordenadas` y `mapsUrl` en `null`.
- Un id de material válido que no existe simplemente no da resultados.
- 400 si llega solo `lat` o solo `lng`, si están fuera de rango o si algún id de material está mal formado.

Ejemplo: `GET /api/centros?lat=20.608&lng=-103.4144&materiales=<idPapel>,<idPlasticos>`

```json
{
  "origen": { "lat": 20.608, "lng": -103.4144, "predeterminado": false },
  "total": 3,
  "centros": [
    { "_id": "...", "nombre": "Casa CEM", "distanciaKm": 8.7, "coordenadas": { "lat": 20.673, "lng": -103.3688 }, "...": "..." },
    { "_id": "...", "nombre": "Recicladora Comercial del Bajío", "distanciaKm": 11.9, "...": "..." },
    { "_id": "...", "nombre": "Recíclate GDL", "distanciaKm": null, "coordenadas": null, "mapsUrl": null, "...": "..." }
  ]
}
```

Cada centro tiene el [formato de un centro](#formato-de-un-centro), siempre con `distanciaKm`.

### Formato de un centro

`GET /api/centros/:id`, `POST` y `PATCH` responden `{ "centro": { ... } }` con este formato:

```json
{
  "_id": "...",
  "nombre": "Casa CEM",
  "descripcion": "Centro de educación ambiental que recibe papel, cartón, plásticos y vidrio.",
  "direccion": "Av. Chapultepec #376",
  "municipio": "Guadalajara",
  "telefonos": ["33 3615 4499"],
  "web": "https://casacem.com/",
  "horario": null,
  "materiales": [{ "_id": "...", "nombre": "Papel y carton" }],
  "foto": null,
  "coordenadas": { "lat": 20.673, "lng": -103.3688 },
  "mapsUrl": "https://www.google.com/maps/search/?api=1&query=20.673,-103.3688",
  "distanciaKm": 0.6
}
```

- Un centro **sin dirección** no tiene ubicación: `direccion`, `coordenadas`, `mapsUrl` y `distanciaKm` vienen en `null`.
- `distanciaKm` solo aparece cuando se envían `lat` y `lng`.
- `esFavorito` (`true`/`false`) solo aparece si la petición lleva un token válido: indica si el centro está en los favoritos de ese usuario. Aplica a la búsqueda y al detalle.
- Los campos opcionales sin valor vienen en `null`.

### `GET /api/centros/:id?lat=&lng=`

Público. Regresa un centro. Con `lat` y `lng` (opcionales, juntos) agrega `distanciaKm` desde ese punto.

404 si no existe; 400 si el id está mal formado o las coordenadas no son válidas.

### `POST /api/centros`

Solo administrador. Crea un centro.

```json
{
  "nombre": "Ecocentro Providencia",
  "descripcion": "Recibe vidrio y plásticos",
  "direccion": "Av. Pablo Neruda #1234, Col. Providencia",
  "municipio": "Guadalajara",
  "telefonos": ["33 1234 5678"],
  "web": "https://ecocentro.mx",
  "horario": "L-V 9:00-17:00",
  "materiales": ["<idMaterial>", "<idMaterial>"]
}
```

| Campo | Reglas |
|---|---|
| `nombre` | Obligatorio, máximo 120 caracteres |
| `descripcion` | Obligatoria, máximo 1000 caracteres |
| `direccion` | Opcional, máximo 200. Sin dirección el centro no tiene ubicación |
| `municipio` | Opcional, máximo 60 |
| `telefonos` | Lista de textos, opcional |
| `web` | Opcional, debe empezar con `http://` o `https://` |
| `horario` | Opcional, máximo 200 |
| `materiales` | Lista de ids de materiales existentes (los repetidos se ignoran) |
| `lat`, `lng` | Opcionales y juntos. Solo como respaldo si Nominatim no encuentra la dirección |

**Coordenadas:** si el centro tiene `direccion`, el servidor las obtiene con Nominatim (primero con la dirección completa y, si no la encuentra, solo con calle y número). Si se envían `lat` y `lng`, se usan esas y no se consulta Nominatim.

Responde 201 `{ "centro": { ... } }`. 400 si los datos no son válidos o algún material no existe; 422 si no se encontró la dirección; 502 si Nominatim no responde.

### `PATCH /api/centros/:id`

Solo administrador. Modifica solo los campos que se envían, con las mismas reglas que al crear.

- Enviar `null` o `""` en un campo opcional lo borra. Quitar la `direccion` también le quita la ubicación.
- Solo se vuelve a consultar Nominatim si cambia la `direccion` o el `municipio`.

```json
{ "horario": "L-S 8:00-14:00", "telefonos": ["33 9876 5432"] }
```

Responde 200 `{ "centro": { ... } }`. 400, 404, 422 o 502 según el caso.

### `DELETE /api/centros/:id`

Solo administrador. Responde 204 sin cuerpo; 404 si no existe. También limpia sus fotos, reportes y favoritos.

### Fotos de centros

La lectura es pública; solo administradores pueden subir, editar o borrar. Cada centro puede tener hasta 10 fotos y una principal. Los archivos aceptados son JPG, PNG y WebP, verificados por su contenido real (no por el `mimetype` declarado por el cliente), con un máximo de 5 MB. Listar la galería no modifica la base de datos; una foto heredada que aún no se haya migrado se devuelve como elemento de solo lectura.

| Método | Ruta | Respuesta |
|---|---|---|
| GET | `/api/centros/:id/fotos` | 200 `{ fotos }` |
| POST | `/api/centros/:id/fotos` | 201 `{ foto }` · 400 · 401 · 403 · 404 · 409 · 502 |
| GET | `/api/fotos/:id` | 200 `{ foto }` · 400 · 404 |
| PATCH | `/api/fotos/:id` | 200 `{ foto }` · 400 · 401 · 403 · 404 |
| DELETE | `/api/fotos/:id` | 204 · 400 · 401 · 403 · 404 · 502 |

Para subir una foto se envía `multipart/form-data` con el archivo en `imagen` y, opcionalmente, `descripcion`. `PATCH` permite cambiar `descripcion`, `orden` o elegir otra foto principal. Al borrar la principal, se promueve la siguiente de la galería.

```powershell
curl.exe -X POST "https://<api>/api/centros/<idCentro>/fotos" -H "Authorization: Bearer <token>" -F "imagen=@foto.jpg" -F "descripcion=Entrada del centro"
```

Un error de Cloudinary responde 502. La API conserva el registro para permitir reintentar la limpieza si el borrado remoto falla.

### Reportes

Todas las rutas requieren sesión. Un usuario solo puede consultar, editar o borrar sus reportes; un administrador puede consultar y gestionar los de todos. Para crear un reporte se usa `POST /api/centros/:id/reportes`.

| Método | Ruta | Acceso | Respuesta |
|---|---|---|---|
| POST | `/api/centros/:id/reportes` | Usuario o administrador | 201 `{ reporte }` · 400 · 401 · 404 · 429 |
| GET | `/api/reportes/mios` | Usuario o administrador | 200 `{ reportes, paginacion }` |
| GET | `/api/reportes` | Administrador | 200 `{ reportes, paginacion }` · 400 |
| GET | `/api/reportes/:id` | Autor o administrador | 200 `{ reporte }` · 400 · 404 |
| PATCH | `/api/reportes/:id` | Autor o administrador | 200 `{ reporte }` · 400 · 404 · 409 |
| DELETE | `/api/reportes/:id` | Autor o administrador | 204 · 400 · 404 · 409 |

El cuerpo de creación requiere `tipo` y `descripcion`. Los tipos permitidos son `direccion`, `telefono`, `horario`, `materiales`, `cerrado` y `otro`; la descripción admite hasta 1000 caracteres. El usuario y el estado inicial (`pendiente`) se asignan desde el servidor.

```json
{
  "tipo": "horario",
  "descripcion": "El horario publicado ya no está actualizado."
}
```

Cada usuario puede crear hasta 3 reportes para el mismo centro dentro de cualquier periodo móvil de 24 horas; el límite se mantiene aunque los reportes anteriores ya estén atendidos o se hayan borrado. Al superar el límite, la API responde 429. El autor puede corregir `tipo` y `descripcion` mientras el reporte siga pendiente. Un administrador puede actualizar `estado` (`pendiente`, `resuelto` o `descartado`) y `respuestaAdmin` (máximo 1000 caracteres); un reporte atendido no puede volver a `pendiente`.

Los listados aceptan `pagina` (por omisión `1`) y `limite` (por omisión `20`, máximo `100`). La respuesta incluye `reportes` y `paginacion` (`pagina`, `limite`, `total`, `paginas`). El listado administrativo también acepta `estado` y `centro` como filtros. Reportes ajenos se responden como 404; el autor no puede editar ni borrar reportes atendidos (409).

### Favoritos

Todas las rutas requieren sesión. Cada usuario solo ve y modifica **sus** favoritos: un favorito de otro usuario responde 404, igual que uno que no existe (también para administradores).

Formato de un favorito:

```json
{
  "_id": "...",
  "centro": { "_id": "...", "nombre": "Casa CEM", "direccion": "Av. Chapultepec #376", "municipio": "Guadalajara" },
  "nota": "Queda cerca del trabajo",
  "createdAt": "2026-11-30T20:31:25.712Z",
  "updatedAt": "2026-11-30T20:31:25.712Z"
}
```

`nota` es opcional (máximo 200 caracteres) y viene en `null` si no hay.

### `GET /api/favoritos`

Regresa `{ "favoritos": [ ... ] }` del usuario, los más recientes primero.

### `GET /api/favoritos/:id`

Regresa `{ "favorito": { ... } }`. 404 si no existe o es de otro usuario; 400 si el id está mal formado.

### `POST /api/favoritos`

Guarda un centro como favorito.

```json
{ "centro": "<idCentro>", "nota": "Queda cerca del trabajo" }
```

Responde 201 `{ "favorito": { ... } }`. 400 si falta `centro`, está mal formado o la nota pasa de 200 caracteres; 404 si el centro no existe; 409 si ese centro ya está en los favoritos del usuario.

### `PATCH /api/favoritos/:id`

Solo se puede cambiar la `nota`; `null` o `""` la borran. El centro no se cambia (para otro centro, se crea otro favorito).

```json
{ "nota": "Abre los sábados" }
```

Responde 200 `{ "favorito": { ... } }`. 400 o 404 según el caso.

### `DELETE /api/favoritos/:id`

Responde 204 sin cuerpo; 404 si no existe o es de otro usuario.

## CI y despliegue

### Flujo

```
push a main ──► GitHub Actions: pruebas ──► ¿pasan? ──sí──► Deploy Hook de Render ──► Render despliega
pull request ──► GitHub Actions: pruebas (no despliega)
```

El workflow [`.github/workflows/ci-cd.yml`](.github/workflows/ci-cd.yml) tiene dos jobs:

| Job | Cuándo corre | Qué hace |
|---|---|---|
| **Pruebas** (`ci`) | En cada push y pull request a `main`, y a mano desde la pestaña *Actions* (`workflow_dispatch`) | `npm ci`, `npm run build` y `npm test` (con caché del binario de `mongodb-memory-server`). Después empaqueta `src`, `public`, `scripts`, `package.json` y `package-lock.json` en el artefacto `verde-vivo-api.zip`, que se conserva 7 días en GitHub. |
| **Desplegar en Render** (`deploy`) | Solo si **Pruebas** pasó, en un push a `main` o una ejecución manual sobre `main`; nunca desde un pull request | Hace un `POST` al Deploy Hook de Render, guardado en el secret `RENDER_DEPLOY_HOOK`. Falla si el secret no existe. |

Así, Render solo despliega código de `main` que pasó las pruebas.

### Configuración en Render (una sola vez)

El servicio se crea a mano en Render como **Web Service** conectado a este repositorio:

| Opción | Valor |
|---|---|
| Runtime | Node |
| Branch | `main` |
| Build Command | `npm ci` |
| Start Command | `npm start` |
| Health Check Path | `/api/health` |
| Auto-Deploy | **Off**: el despliegue lo dispara GitHub Actions. Si queda activo, Render desplegaría cada push aunque las pruebas fallen. |

Variables de entorno del servicio: `NODE_ENV=production`, `MONGODB_URI` (con el nombre de la base, p. ej. `.../verde_vivo?...`), `JWT_SECRET` (aleatorio), `GOOGLE_CLIENT_ID`, `ADMIN_EMAILS`, `GEOCODING_USER_AGENT` y las tres `CLOUDINARY_*`. `CORS_ORIGIN` puede quedar vacía porque el frontend se sirve desde el mismo servicio.

Pasos:

1. Crea una base MongoDB Atlas y un usuario de base de datos con acceso limitado a esa base.
2. Crea el Web Service en Render con la tabla anterior y sus variables de entorno.
3. En Render, en *Settings → Deploy Hook*, copia la URL del hook. En GitHub, guárdala como secret del repositorio (*Settings → Secrets and variables → Actions*) con el nombre `RENDER_DEPLOY_HOOK`. La URL del hook permite desplegar a quien la tenga: no la publiques ni la guardes en el repositorio.
4. En Google Identity, autoriza el origen del servicio (`https://<servicio>.onrender.com`) para el cliente usado por la aplicación.
5. Haz push a `main` (o ejecuta el workflow a mano) y, cuando Render termine, comprueba `https://<servicio>.onrender.com/api/health`.

`npm run seed` borra y vuelve a cargar materiales y centros; úsalo solo al inicializar o si realmente quieres reemplazar esos datos. No lo ejecutes sobre una base de producción con cambios que deban conservarse. La URL pública y las credenciales de producción se agregan después de crear los servicios; no se guardan en este repositorio.
