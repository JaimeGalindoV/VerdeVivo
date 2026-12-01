const {
  calcularHuella,
  normalizarRespuestas,
} = require("../../src/services/huella-carbono.service");

describe("huella-carbono.service", () => {
  it("calcula emisiones por categoría y compara el total con la referencia", () => {
    const resultado = calcularHuella({
      vehicleType: "hybrid",
      fuelType: "gasoline",
      carKm: 100,
      planeHours: 2,
      refrigerator: true,
      potato: 2,
      chicken: 1,
    });

    expect(resultado.categorias).toEqual({
      avion: 200000,
      autobus: 0,
      auto: 1518,
      tren: 0,
      alimentacion: 1086.3,
      electrodomesticos: 13416.67,
      luz: 0,
    });
    expect(resultado).toMatchObject({
      totalGramos: 216020.97,
      totalKg: 216.02,
      referenciaKg: 166.7,
      sobreReferencia: true,
      excesoKg: 49.32,
    });
  });

  it("usa valores predeterminados y normaliza cantidades negativas a cero", () => {
    const respuestas = normalizarRespuestas({ carKm: -10 });
    const resultado = calcularHuella({ carKm: -10 });

    expect(respuestas).toMatchObject({
      vehicleType: "normal",
      fuelType: "gasoline",
      carKm: 0,
      planeHours: 0,
      refrigerator: false,
    });
    expect(resultado).toMatchObject({
      totalGramos: 0,
      totalKg: 0,
      sobreReferencia: false,
      excesoKg: 0,
    });
  });

  it("rechaza opciones y tipos de datos inválidos", () => {
    expect(() =>
      normalizarRespuestas({
        vehicleType: "rocket",
        carKm: Number.NaN,
        refrigerator: "true",
      }),
    ).toThrow(
      expect.objectContaining({
        status: 400,
      }),
    );
  });

  it("no marca como excedida una huella exactamente igual a la referencia", () => {
    const resultado = calcularHuella({ planeHours: 1.667 });

    expect(resultado).toMatchObject({
      totalGramos: 166700,
      totalKg: 166.7,
      sobreReferencia: false,
      excesoKg: 0,
    });
  });
});
