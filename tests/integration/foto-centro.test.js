jest.mock("../../src/services/storage.service");

const mongoose = require("mongoose");
const request = require("supertest");
const app = require("../../src/app");
const Centro = require("../../src/models/centro.model");
const Foto = require("../../src/models/foto.model");
const Reporte = require("../../src/models/reporte.model");
const Favorito = require("../../src/models/favorito.model");
const {
  subirImagen,
  borrarImagen,
} = require("../../src/services/storage.service");
const HttpError = require("../../src/utils/HttpError");
const { crearUsuario, crearAdmin, bearer } = require("../helpers/auth");
const { crearCentro } = require("../helpers/datos");

const PNG_VALIDO = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

beforeAll(() => Foto.init());

beforeEach(() => {
  let contador = 0;
  subirImagen.mockReset().mockImplementation(async () => {
    contador += 1;
    return {
      url: `https://imagenes.prueba/${contador}.jpg`,
      publicId: `verde-vivo/centros/${contador}`,
    };
  });
  borrarImagen.mockReset().mockResolvedValue(undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

async function subirFoto(
  centro,
  usuario,
  {
    nombre = "foto.png",
    tipo = "image/png",
    buffer = PNG_VALIDO,
    descripcion,
  } = {},
) {
  let peticion = request(app)
    .post(`/api/centros/${centro._id}/fotos`)
    .set("Authorization", bearer(usuario));

  if (descripcion !== undefined) {
    peticion = peticion.field("descripcion", descripcion);
  }

  return peticion.attach("imagen", buffer, {
    filename: nombre,
    contentType: tipo,
  });
}

describe("Galería de fotos por centro", () => {
  it("sube varias fotos, lista y consulta cada una, y conserva foto principal en Centros", async () => {
    const admin = await crearAdmin();
    const centro = await crearCentro();

    const primera = await subirFoto(centro, admin, { descripcion: "Entrada" });
    const segunda = await subirFoto(centro, admin, {
      descripcion: "Contenedores",
    });

    expect(primera.status).toBe(201);
    expect(primera.body.foto).toMatchObject({
      url: "https://imagenes.prueba/1.jpg",
      descripcion: "Entrada",
      orden: 0,
      esPrincipal: true,
    });
    expect(segunda.status).toBe(201);
    expect(segunda.body.foto).toMatchObject({
      url: "https://imagenes.prueba/2.jpg",
      descripcion: "Contenedores",
      orden: 1,
      esPrincipal: false,
    });

    const lista = await request(app).get(`/api/centros/${centro._id}/fotos`);
    const detalleFoto = await request(app).get(
      `/api/fotos/${segunda.body.foto._id}`,
    );
    const detalleCentro = await request(app).get(`/api/centros/${centro._id}`);
    const busquedaCentros = await request(app).get("/api/centros");

    expect(lista.status).toBe(200);
    expect(lista.body.fotos.map((foto) => foto.url)).toEqual([
      "https://imagenes.prueba/1.jpg",
      "https://imagenes.prueba/2.jpg",
    ]);
    expect(detalleFoto.status).toBe(200);
    expect(detalleFoto.body.foto._id).toBe(segunda.body.foto._id);
    expect(detalleCentro.body.centro.foto).toBe(
      "https://imagenes.prueba/1.jpg",
    );
    expect(
      busquedaCentros.body.centros.find(
        (item) => item._id === centro._id.toString(),
      ).foto,
    ).toBe("https://imagenes.prueba/1.jpg");
    expect((await Centro.findById(centro._id)).foto.url).toBe(
      "https://imagenes.prueba/1.jpg",
    );
  });

  it("permite lectura pública y restringe subir, editar y borrar a administradores", async () => {
    const admin = await crearAdmin();
    const usuario = await crearUsuario();
    const centro = await crearCentro();
    const creada = await subirFoto(centro, admin);

    const sinSesion = await request(app)
      .post(`/api/centros/${centro._id}/fotos`)
      .attach("imagen", Buffer.from("imagen"), {
        filename: "foto.png",
        contentType: "image/png",
      });
    const sinRol = await subirFoto(centro, usuario);
    const lectura = await request(app).get(`/api/centros/${centro._id}/fotos`);
    const edicion = await request(app)
      .patch(`/api/fotos/${creada.body.foto._id}`)
      .set("Authorization", bearer(usuario))
      .send({ descripcion: "Cambio" });
    const borrado = await request(app)
      .delete(`/api/fotos/${creada.body.foto._id}`)
      .set("Authorization", bearer(usuario));

    expect(sinSesion.status).toBe(401);
    expect(sinRol.status).toBe(403);
    expect(lectura.status).toBe(200);
    expect(edicion.status).toBe(403);
    expect(borrado.status).toBe(403);
  });

  it("edita los metadatos y cambia la foto principal", async () => {
    const admin = await crearAdmin();
    const centro = await crearCentro();
    const primera = await subirFoto(centro, admin);
    const segunda = await subirFoto(centro, admin);

    const respuesta = await request(app)
      .patch(`/api/fotos/${segunda.body.foto._id}`)
      .set("Authorization", bearer(admin))
      .send({ descripcion: "Foto frontal", orden: 0, esPrincipal: true });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.foto).toMatchObject({
      descripcion: "Foto frontal",
      orden: 0,
      esPrincipal: true,
    });
    expect((await Foto.findById(primera.body.foto._id)).esPrincipal).toBe(
      false,
    );
    expect((await Centro.findById(centro._id)).foto.url).toBe(
      "https://imagenes.prueba/2.jpg",
    );
  });

  it("al borrar la principal promueve la siguiente foto por orden", async () => {
    const admin = await crearAdmin();
    const centro = await crearCentro();
    const primera = await subirFoto(centro, admin);
    const segunda = await subirFoto(centro, admin);
    const publicId = (await Foto.findById(primera.body.foto._id)).publicId;

    const respuesta = await request(app)
      .delete(`/api/fotos/${primera.body.foto._id}`)
      .set("Authorization", bearer(admin));

    expect(respuesta.status).toBe(204);
    expect(borrarImagen).toHaveBeenCalledWith(publicId);
    expect(await Foto.findById(primera.body.foto._id)).toBeNull();
    expect((await Foto.findById(segunda.body.foto._id)).esPrincipal).toBe(true);
    expect((await Centro.findById(centro._id)).foto.url).toBe(
      "https://imagenes.prueba/2.jpg",
    );
    expect(
      (await request(app).get(`/api/centros/${centro._id}/fotos`)).body.fotos,
    ).toHaveLength(1);
  });

  it("rechaza falta de archivo, tipo no permitido y archivos mayores de 5 MB", async () => {
    const admin = await crearAdmin();
    const centro = await crearCentro();

    const sinArchivo = await request(app)
      .post(`/api/centros/${centro._id}/fotos`)
      .set("Authorization", bearer(admin))
      .send({ descripcion: "Sin imagen" });
    const tipoInvalido = await subirFoto(centro, admin, {
      nombre: "notas.txt",
      buffer: Buffer.from("no es una imagen"),
    });
    const demasiadoGrande = await subirFoto(centro, admin, {
      buffer: Buffer.alloc(5 * 1024 * 1024 + 1),
    });

    expect(sinArchivo.status).toBe(400);
    expect(tipoInvalido.status).toBe(400);
    expect(tipoInvalido.body.error).toMatch(/jpg, png o webp/);
    expect(demasiadoGrande.status).toBe(400);
    expect(demasiadoGrande.body.error).toMatch(/5 MB/);
    expect(subirImagen).not.toHaveBeenCalled();
    expect(await Foto.countDocuments()).toBe(0);
  });

  it("rechaza descripciones de más de 500 caracteres antes de llamar a Cloudinary", async () => {
    const admin = await crearAdmin();
    const centro = await crearCentro();

    const respuesta = await subirFoto(centro, admin, {
      descripcion: "x".repeat(501),
    });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error).toMatch(/500 caracteres/);
    expect(subirImagen).not.toHaveBeenCalled();
    expect(await Foto.countDocuments()).toBe(0);
  });

  it("valida el contenido real sin confiar en el mimetype y limita la galería a 10 fotos", async () => {
    const admin = await crearAdmin();
    const centro = await crearCentro();

    const imagenConMimeFalso = await subirFoto(centro, admin, {
      tipo: "image/png",
      buffer: Buffer.from("no es una imagen"),
    });
    expect(imagenConMimeFalso.status).toBe(400);

    for (let indice = 0; indice < 10; indice += 1) {
      expect((await subirFoto(centro, admin)).status).toBe(201);
    }

    const excedente = await subirFoto(centro, admin);

    expect(excedente.status).toBe(409);
    expect(excedente.body.error).toMatch(/límite de 10 fotos/);
    expect(await Foto.countDocuments({ centro: centro._id })).toBe(10);
    expect(subirImagen).toHaveBeenCalledTimes(10);
  });

  it("reserva atómicamente el último cupo ante varias subidas simultáneas", async () => {
    const admin = await crearAdmin();
    const centro = await crearCentro();

    for (let indice = 0; indice < 9; indice += 1) {
      expect((await subirFoto(centro, admin)).status).toBe(201);
    }

    const respuestas = await Promise.all([
      subirFoto(centro, admin),
      subirFoto(centro, admin),
      subirFoto(centro, admin),
    ]);

    expect(respuestas.map((respuesta) => respuesta.status).sort()).toEqual([
      201,
      409,
      409,
    ]);
    expect(await Foto.countDocuments({ centro: centro._id, estado: "activa" })).toBe(10);
    expect(subirImagen).toHaveBeenCalledTimes(10);
  });

  it("compensa una subida si MongoDB no puede crear el registro", async () => {
    const admin = await crearAdmin();
    const centro = await crearCentro();
    const crearFotoEnMongo = jest
      .spyOn(Foto, "findOneAndUpdate")
      .mockRejectedValueOnce(new Error("Mongo no disponible"));

    const respuesta = await subirFoto(centro, admin);

    crearFotoEnMongo.mockRestore();
    expect(respuesta.status).toBe(500);
    expect(borrarImagen).toHaveBeenCalledWith("verde-vivo/centros/1");
    expect(await Foto.countDocuments()).toBe(0);
  });

  it("mantiene la foto si Cloudinary falla y permite reintentar un borrado de Mongo pendiente", async () => {
    const admin = await crearAdmin();
    const centro = await crearCentro();
    const creada = await subirFoto(centro, admin);

    borrarImagen.mockRejectedValueOnce(
      new HttpError(
        502,
        "No se pudo procesar la imagen en el servicio de almacenamiento",
      ),
    );
    const cloudinaryFalla = await request(app)
      .delete(`/api/fotos/${creada.body.foto._id}`)
      .set("Authorization", bearer(admin));

    expect(cloudinaryFalla.status).toBe(502);
    expect((await Foto.findById(creada.body.foto._id)).estado).toBe("activa");
    expect(
      (await request(app).get(`/api/fotos/${creada.body.foto._id}`)).status,
    ).toBe(200);

    const borrarEnMongo = jest
      .spyOn(Foto, "deleteOne")
      .mockRejectedValueOnce(new Error("Mongo no disponible"));
    const mongoFalla = await request(app)
      .delete(`/api/fotos/${creada.body.foto._id}`)
      .set("Authorization", bearer(admin));
    borrarEnMongo.mockRestore();

    expect(mongoFalla.status).toBe(500);
    expect((await Foto.findById(creada.body.foto._id)).estado).toBe(
      "eliminando",
    );
    expect(
      (await request(app).get(`/api/fotos/${creada.body.foto._id}`)).status,
    ).toBe(404);

    const reintento = await request(app)
      .delete(`/api/fotos/${creada.body.foto._id}`)
      .set("Authorization", bearer(admin));

    expect(reintento.status).toBe(204);
    expect(await Foto.findById(creada.body.foto._id)).toBeNull();
  });

  it("migra la foto embebida anterior a la galería sin perder la compatibilidad", async () => {
    const admin = await crearAdmin();
    const centro = await crearCentro({
      foto: {
        url: "https://imagenes.prueba/antigua.jpg",
        publicId: "legacy/centro",
      },
    });

    const lista = await request(app).get(`/api/centros/${centro._id}/fotos`);
    const fotosDespuesDeLeer = await Foto.countDocuments({ centro: centro._id });
    const detalle = await request(app).get(`/api/centros/${centro._id}`);

    expect(lista.status).toBe(200);
    expect(lista.body.fotos).toMatchObject([
      {
        url: "https://imagenes.prueba/antigua.jpg",
        orden: 0,
        esPrincipal: true,
      },
    ]);
    expect(lista.body.fotos[0]._id).toBeTruthy();
    expect(fotosDespuesDeLeer).toBe(1);
    expect(detalle.body.centro.foto).toBe(
      "https://imagenes.prueba/antigua.jpg",
    );

    const borrado = await request(app)
      .delete(`/api/centros/${centro._id}`)
      .set("Authorization", bearer(admin));

    expect(borrado.status).toBe(204);
    expect(borrarImagen).toHaveBeenCalledWith("legacy/centro");
  });

  it("muestra y permite reintentar una foto que quedó en estado eliminando", async () => {
    const admin = await crearAdmin();
    const centro = await crearCentro();
    const creada = await subirFoto(centro, admin);
    await Foto.updateOne(
      { _id: creada.body.foto._id },
      {
        $set: { estado: "eliminando", esPrincipal: false },
        $unset: { cupo: 1 },
      },
    );
    await Centro.updateOne(
      { _id: centro._id },
      { $unset: { foto: 1 } },
    );

    const listaAdmin = await request(app)
      .get(`/api/centros/${centro._id}/fotos`)
      .set("Authorization", bearer(admin));
    const listaPublica = await request(app).get(`/api/centros/${centro._id}/fotos`);

    expect(listaAdmin.body.fotos[0]).toMatchObject({
      _id: creada.body.foto._id,
      estado: "eliminando",
    });
    expect(listaPublica.body.fotos).toHaveLength(0);

    const nuevaFoto = await subirFoto(centro, admin);
    expect(nuevaFoto.status).toBe(201);

    const reintento = await request(app)
      .delete(`/api/fotos/${creada.body.foto._id}`)
      .set("Authorization", bearer(admin));

    expect(reintento.status).toBe(204);
    expect(await Foto.findById(creada.body.foto._id)).toBeNull();
  });

  it("al borrar un centro limpia fotos, Favoritos y Reportes, y permite reintentar si Cloudinary falla", async () => {
    const admin = await crearAdmin();
    const usuario = await crearUsuario();
    const centro = await crearCentro();
    await subirFoto(centro, admin);
    await subirFoto(centro, admin);
    await Favorito.create({ usuario: usuario._id, centro: centro._id });
    await Reporte.create({
      usuario: usuario._id,
      centro: centro._id,
      tipo: "direccion",
      descripcion: "La dirección cambió",
    });

    borrarImagen.mockRejectedValueOnce(
      new HttpError(
        502,
        "No se pudo procesar la imagen en el servicio de almacenamiento",
      ),
    );
    const primerIntento = await request(app)
      .delete(`/api/centros/${centro._id}`)
      .set("Authorization", bearer(admin));

    expect(primerIntento.status).toBe(502);
    expect(await Centro.findById(centro._id)).not.toBeNull();
    expect(await Reporte.countDocuments({ centro: centro._id })).toBe(1);
    expect(await Favorito.countDocuments({ centro: centro._id })).toBe(1);
    expect(
      await Foto.countDocuments({ centro: centro._id, estado: "eliminando" }),
    ).toBe(2);

    const reintento = await request(app)
      .delete(`/api/centros/${centro._id}`)
      .set("Authorization", bearer(admin));

    expect(reintento.status).toBe(204);
    expect(await Centro.findById(centro._id)).toBeNull();
    expect(await Foto.countDocuments({ centro: centro._id })).toBe(0);
    expect(await Reporte.countDocuments({ centro: centro._id })).toBe(0);
    expect(await Favorito.countDocuments({ centro: centro._id })).toBe(0);
  });
});
