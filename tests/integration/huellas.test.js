const mongoose = require("mongoose");
const request = require("supertest");
const app = require("../../src/app");
const HuellaCarbono = require("../../src/models/huella-carbono.model");
const { crearUsuario, bearer } = require("../helpers/auth");

beforeAll(() => HuellaCarbono.init());

const idInexistente = () => new mongoose.Types.ObjectId().toString();

function enviar(usuario, metodo, ruta, cuerpo) {
  const peticion = request(app)[metodo](ruta).set(
    "Authorization",
    bearer(usuario),
  );

  return cuerpo === undefined ? peticion : peticion.send(cuerpo);
}

function registrar(usuario, datos) {
  return enviar(usuario, "post", "/api/huellas", datos);
}

describe("rutas de huellas sin sesión", () => {
  it.each([
    ["get", "/api/huellas"],
    ["post", "/api/huellas"],
    ["get", `/api/huellas/${idInexistente()}`],
    ["patch", `/api/huellas/${idInexistente()}`],
    ["delete", `/api/huellas/${idInexistente()}`],
  ])("%s %s responde 401", async (metodo, ruta) => {
    const respuesta = await request(app)[metodo](ruta).send({});

    expect(respuesta.status).toBe(401);
  });
});

describe("POST /api/huellas", () => {
  it("guarda respuestas y cálculo con el usuario del token y sin comparación inicial", async () => {
    const usuario = await crearUsuario();
    const otro = await crearUsuario();

    const respuesta = await registrar(usuario, {
      anio: 2026,
      mes: 10,
      carKm: 100,
      usuario: otro._id,
    });

    expect(respuesta.status).toBe(201);
    expect(respuesta.body.huella).toMatchObject({
      periodo: { anio: 2026, mes: 10 },
      respuestas: { vehicleType: "normal", fuelType: "gasoline", carKm: 100 },
      categorias: { auto: 2300 },
      totalGramos: 2300,
      totalKg: 2.3,
      comparacion: null,
      consejos: [],
    });
    expect(respuesta.body.huella).not.toHaveProperty("usuario");

    const guardada = await HuellaCarbono.findById(respuesta.body.huella._id);
    expect(String(guardada.usuario)).toBe(String(usuario._id));
  });

  it("rechaza dos registros del mismo mes para el mismo usuario", async () => {
    const usuario = await crearUsuario();
    await registrar(usuario, { anio: 2026, mes: 11, carKm: 100 });

    const duplicada = await registrar(usuario, {
      anio: 2026,
      mes: 11,
      carKm: 200,
    });

    expect(duplicada.status).toBe(409);
    expect(duplicada.body.error).toBe("Ya registraste tu huella para ese mes");
    expect(await HuellaCarbono.countDocuments({ usuario: usuario._id })).toBe(1);
  });

  it("permite el mismo mes a otro usuario", async () => {
    const primero = await crearUsuario();
    const segundo = await crearUsuario();

    await registrar(primero, { anio: 2026, mes: 11 });
    const respuesta = await registrar(segundo, { anio: 2026, mes: 11 });

    expect(respuesta.status).toBe(201);
  });

  it("valida periodo y datos antes de guardar", async () => {
    const usuario = await crearUsuario();
    const mesInvalido = await registrar(usuario, { anio: 2026, mes: 13 });
    const periodoIncompleto = await registrar(usuario, { anio: 2026 });
    const datoInvalido = await registrar(usuario, {
      anio: 2026,
      mes: 11,
      vehicleType: "rocket",
    });

    expect(mesInvalido.status).toBe(400);
    expect(periodoIncompleto.status).toBe(400);
    expect(datoInvalido.status).toBe(400);
    expect(await HuellaCarbono.countDocuments({ usuario: usuario._id })).toBe(0);
  });
});

describe("historial y comparación de huellas", () => {
  it("compara con el último registro anterior y da consejos si aumentó", async () => {
    const usuario = await crearUsuario();
    await registrar(usuario, { anio: 2026, mes: 10, carKm: 100 });

    const respuesta = await registrar(usuario, {
      anio: 2026,
      mes: 11,
      carKm: 200,
    });

    expect(respuesta.status).toBe(201);
    expect(respuesta.body.huella.comparacion).toEqual({
      periodoAnterior: { anio: 2026, mes: 10 },
      totalAnteriorKg: 2.3,
      diferenciaKg: 2.3,
      porcentajeCambio: 100,
      tendencia: "aumento",
    });
    expect(respuesta.body.huella.consejos).toEqual([
      expect.objectContaining({ categoria: "auto", mensaje: expect.any(String) }),
    ]);
  });

  it("no da consejos cuando disminuye y reporta porcentaje nulo si el anterior era cero", async () => {
    const usuario = await crearUsuario();
    await registrar(usuario, { anio: 2026, mes: 9 });
    const octubre = await registrar(usuario, {
      anio: 2026,
      mes: 10,
      carKm: 100,
    });

    expect(octubre.body.huella.comparacion).toMatchObject({
      diferenciaKg: 2.3,
      porcentajeCambio: null,
      tendencia: "aumento",
    });
    expect(octubre.body.huella.consejos).toHaveLength(1);

    const noviembre = await registrar(usuario, {
      anio: 2026,
      mes: 11,
      carKm: 50,
    });

    expect(noviembre.body.huella.comparacion.tendencia).toBe("disminucion");
    expect(noviembre.body.huella.consejos).toEqual([]);
  });

  it("regresa solo el historial propio, reciente primero y con comparación por registro", async () => {
    const usuario = await crearUsuario();
    const otro = await crearUsuario();
    await registrar(usuario, { anio: 2026, mes: 9, carKm: 100 });
    const noviembre = await registrar(usuario, {
      anio: 2026,
      mes: 11,
      carKm: 80,
    });
    await registrar(otro, { anio: 2026, mes: 10, carKm: 500 });

    const respuesta = await enviar(usuario, "get", "/api/huellas");

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.huellas.map((huella) => huella.periodo.mes)).toEqual([
      11, 9,
    ]);
    expect(respuesta.body.huellas[0].comparacion).toMatchObject({
      periodoAnterior: { anio: 2026, mes: 9 },
      tendencia: "disminucion",
    });
    expect(respuesta.body.huellas[0]._id).toBe(noviembre.body.huella._id);
  });

  it("permite corregir respuestas sin cambiar el periodo y recalcula tendencia y consejos", async () => {
    const usuario = await crearUsuario();
    await registrar(usuario, { anio: 2026, mes: 10, carKm: 100 });
    const noviembre = await registrar(usuario, {
      anio: 2026,
      mes: 11,
      carKm: 100,
    });

    const respuesta = await enviar(
      usuario,
      "patch",
      `/api/huellas/${noviembre.body.huella._id}`,
      { carKm: 200, anio: 2027, mes: 1 },
    );

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.huella.periodo).toEqual({ anio: 2026, mes: 11 });
    expect(respuesta.body.huella.totalKg).toBe(4.6);
    expect(respuesta.body.huella.comparacion.tendencia).toBe("aumento");
    expect(respuesta.body.huella.consejos[0].categoria).toBe("auto");
  });

  it("oculta registros ajenos y responde 400 para ids mal formados", async () => {
    const usuario = await crearUsuario();
    const otro = await crearUsuario();
    const registro = await registrar(otro, {
      anio: 2026,
      mes: 10,
      carKm: 50,
    });
    const id = registro.body.huella._id;

    const obtenerAjeno = await enviar(usuario, "get", `/api/huellas/${id}`);
    const editarAjeno = await enviar(usuario, "patch", `/api/huellas/${id}`, {
      carKm: 500,
    });
    const borrarAjeno = await enviar(usuario, "delete", `/api/huellas/${id}`);
    const idInvalido = await enviar(usuario, "get", "/api/huellas/no-es-id");

    expect(obtenerAjeno.status).toBe(404);
    expect(editarAjeno.status).toBe(404);
    expect(borrarAjeno.status).toBe(404);
    expect(idInvalido.status).toBe(400);
    expect((await HuellaCarbono.findById(id)).respuestas.carKm).toBe(50);
  });

  it("permite consultar y borrar un registro propio", async () => {
    const usuario = await crearUsuario();
    const creada = await registrar(usuario, {
      anio: 2026,
      mes: 10,
      carKm: 100,
    });
    const id = creada.body.huella._id;

    const detalle = await enviar(usuario, "get", `/api/huellas/${id}`);
    const borrada = await enviar(usuario, "delete", `/api/huellas/${id}`);

    expect(detalle.status).toBe(200);
    expect(detalle.body.huella._id).toBe(id);
    expect(borrada.status).toBe(204);
    expect(await HuellaCarbono.findById(id)).toBeNull();
  });
});
