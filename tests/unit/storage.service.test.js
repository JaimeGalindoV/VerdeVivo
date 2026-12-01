jest.mock("cloudinary", () => ({
  v2: {
    config: jest.fn(),
    uploader: {
      upload_stream: jest.fn(),
      destroy: jest.fn(),
    },
  },
}));

const cloudinary = require("cloudinary").v2;
const {
  subirImagen,
  borrarImagen,
} = require("../../src/services/storage.service");

describe("storage.service", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("sube a la carpeta de centros y regresa url y publicId", async () => {
    const buffer = Buffer.from("imagen");
    const stream = { end: jest.fn() };
    cloudinary.uploader.upload_stream.mockImplementation(
      (opciones, callback) => {
        expect(opciones).toMatchObject({
          folder: "verde-vivo/centros",
          resource_type: "image",
        });
        stream.end.mockImplementation(() =>
          callback(null, {
            secure_url: "https://res.cloudinary.com/demo/image/upload/foto.jpg",
            public_id: "verde-vivo/centros/foto",
          }),
        );

        return stream;
      },
    );

    await expect(subirImagen(buffer)).resolves.toEqual({
      url: "https://res.cloudinary.com/demo/image/upload/foto.jpg",
      publicId: "verde-vivo/centros/foto",
    });
    expect(stream.end).toHaveBeenCalledWith(buffer);
  });

  it("traduce errores de subida a 502", async () => {
    cloudinary.uploader.upload_stream.mockImplementation(
      (opciones, callback) => {
        callback(new Error("Cloudinary no disponible"));
        return { end: jest.fn() };
      },
    );

    await expect(subirImagen(Buffer.from("imagen"))).rejects.toMatchObject({
      status: 502,
    });
  });

  it("borra por publicId y traduce errores de Cloudinary a 502", async () => {
    cloudinary.uploader.destroy.mockResolvedValue({ result: "ok" });

    await expect(
      borrarImagen("verde-vivo/centros/foto"),
    ).resolves.toBeUndefined();
    expect(cloudinary.uploader.destroy).toHaveBeenCalledWith(
      "verde-vivo/centros/foto",
    );

    cloudinary.uploader.destroy.mockRejectedValue(
      new Error("Cloudinary no disponible"),
    );
    await expect(borrarImagen("verde-vivo/centros/foto")).rejects.toMatchObject(
      { status: 502 },
    );
  });
});
