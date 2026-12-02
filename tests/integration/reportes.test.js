const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../../src/app');
const Reporte = require('../../src/models/reporte.model');
const { crearUsuario, crearAdmin, bearer } = require('../helpers/auth');
const { crearCentro } = require('../helpers/datos');

const idInexistente = () => new mongoose.Types.ObjectId().toString();

async function crearReporte({ usuario, centro, ...datos } = {}) {
    const autor = usuario || (await crearUsuario());
    const destino = centro || (await crearCentro());

    return Reporte.create({
        usuario: autor._id,
        centro: destino._id,
        tipo: 'direccion',
        descripcion: 'La dirección está incompleta',
        ...datos
    });
}

describe('POST /api/centros/:id/reportes', () => {
    it('requiere sesión y crea un reporte pendiente con el usuario del token', async () => {
        const usuario = await crearUsuario();
        const centro = await crearCentro();

        expect((await request(app).post(`/api/centros/${centro._id}/reportes`)).status).toBe(401);

        const respuesta = await request(app)
            .post(`/api/centros/${centro._id}/reportes`)
            .set('Authorization', bearer(usuario))
            .send({
                tipo: 'direccion',
                descripcion: '  La dirección cambió  ',
                usuario: idInexistente()
            });

        expect(respuesta.status).toBe(201);
        expect(respuesta.body.reporte).toMatchObject({
            tipo: 'direccion',
            descripcion: 'La dirección cambió',
            estado: 'pendiente',
            centro: { _id: centro._id.toString(), nombre: centro.nombre }
        });
        expect(String(respuesta.body.reporte.usuario)).toBe(String(usuario._id));
    });

    it('valida tipo y descripción, y responde 404 para un centro inexistente', async () => {
        const usuario = await crearUsuario();
        const centro = await crearCentro();
        const autorizacion = { Authorization: bearer(usuario) };

        const tipoInvalido = await request(app)
            .post(`/api/centros/${centro._id}/reportes`)
            .set(autorizacion)
            .send({ tipo: 'otro-tipo', descripcion: 'Descripción' });
        const sinDescripcion = await request(app)
            .post(`/api/centros/${centro._id}/reportes`)
            .set(autorizacion)
            .send({ tipo: 'otro' });
        const centroInexistente = await request(app)
            .post(`/api/centros/${idInexistente()}/reportes`)
            .set(autorizacion)
            .send({ tipo: 'otro', descripcion: 'Descripción' });

        expect(tipoInvalido.status).toBe(400);
        expect(sinDescripcion.status).toBe(400);
        expect(centroInexistente.status).toBe(404);
    });
});

describe('GET /api/reportes', () => {
    it('restringe el listado global al admin y valida los filtros', async () => {
        const usuario = await crearUsuario();
        const admin = await crearAdmin();
        const centro = await crearCentro();
        await crearReporte({ usuario, centro, estado: 'resuelto' });
        await crearReporte({ usuario, centro, estado: 'pendiente' });

        expect((await request(app).get('/api/reportes')).status).toBe(401);
        expect((await request(app).get('/api/reportes').set('Authorization', bearer(usuario))).status).toBe(403);

        const filtrados = await request(app)
            .get(`/api/reportes?estado=resuelto&centro=${centro._id}`)
            .set('Authorization', bearer(admin));
        const estadoInvalido = await request(app)
            .get('/api/reportes?estado=abierto')
            .set('Authorization', bearer(admin));
        const centroInvalido = await request(app).get('/api/reportes?centro=abc').set('Authorization', bearer(admin));

        expect(filtrados.status).toBe(200);
        expect(filtrados.body.reportes).toHaveLength(1);
        expect(filtrados.body.reportes[0]).toMatchObject({
            estado: 'resuelto',
            centro: { nombre: centro.nombre },
            usuario: { nombre: usuario.nombre, email: usuario.email }
        });
        expect(estadoInvalido.status).toBe(400);
        expect(centroInvalido.status).toBe(400);
    });

    it('pagina el listado global y valida los parámetros de paginación', async () => {
        const admin = await crearAdmin();
        const centro = await crearCentro();
        await crearReporte({ centro });
        await crearReporte({ centro });
        await crearReporte({ centro });

        const primeraPagina = await request(app)
            .get('/api/reportes?pagina=1&limite=2')
            .set('Authorization', bearer(admin));
        const segundaPagina = await request(app)
            .get('/api/reportes?pagina=2&limite=2')
            .set('Authorization', bearer(admin));
        const limiteInvalido = await request(app)
            .get('/api/reportes?limite=101')
            .set('Authorization', bearer(admin));

        expect(primeraPagina.status).toBe(200);
        expect(primeraPagina.body.reportes).toHaveLength(2);
        expect(primeraPagina.body.paginacion).toEqual({
            pagina: 1,
            limite: 2,
            total: 3,
            paginas: 2
        });
        expect(segundaPagina.body.reportes).toHaveLength(1);
        expect(limiteInvalido.status).toBe(400);
    });

    it('limita a tres reportes por usuario y centro incluso después de atenderlos', async () => {
        const usuario = await crearUsuario();
        const admin = await crearAdmin();
        const otroUsuario = await crearUsuario();
        const centro = await crearCentro();
        const crearPorApi = (autor) => request(app)
            .post(`/api/centros/${centro._id}/reportes`)
            .set('Authorization', bearer(autor))
            .send({ tipo: 'otro', descripcion: 'Información incorrecta' });

        const respuestas = await Promise.all([
            crearPorApi(usuario),
            crearPorApi(usuario),
            crearPorApi(usuario),
            crearPorApi(usuario)
        ]);
        const creados = respuestas.filter(respuesta => respuesta.status === 201);
        const excedente = respuestas.find(respuesta => respuesta.status === 429);

        for (const respuesta of creados) {
            await request(app)
                .patch(`/api/reportes/${respuesta.body.reporte._id}`)
                .set('Authorization', bearer(admin))
                .send({ estado: 'resuelto' });
        }
        const excedenteTrasResolver = await crearPorApi(usuario);
        const otroAutor = await crearPorApi(otroUsuario);

        expect(creados).toHaveLength(3);
        expect(excedente.status).toBe(429);
        expect(excedenteTrasResolver.status).toBe(429);
        expect(otroAutor.status).toBe(201);
        expect(await Reporte.countDocuments({ usuario: usuario._id, centro: centro._id })).toBe(3);
    });

    it('GET /mios solo devuelve los reportes del usuario y en orden reciente', async () => {
        const usuario = await crearUsuario();
        const otroUsuario = await crearUsuario();
        const centro = await crearCentro();
        const propio = await crearReporte({ usuario, centro });
        await crearReporte({ usuario: otroUsuario, centro });

        const respuesta = await request(app).get('/api/reportes/mios').set('Authorization', bearer(usuario));

        expect(respuesta.status).toBe(200);
        expect(respuesta.body.reportes.map(reporte => reporte._id)).toEqual([propio._id.toString()]);
        expect(respuesta.body.reportes[0].centro).toMatchObject({
            nombre: centro.nombre
        });
        expect(respuesta.body.paginacion).toEqual({
            pagina: 1,
            limite: 20,
            total: 1,
            paginas: 1
        });
    });
});

describe('GET, PATCH y DELETE /api/reportes/:id', () => {
    it('permite al autor editar campos propios e ignora estado y relaciones', async () => {
        const usuario = await crearUsuario();
        const centro = await crearCentro();
        const reporte = await crearReporte({ usuario, centro });

        const respuesta = await request(app)
            .patch(`/api/reportes/${reporte._id}`)
            .set('Authorization', bearer(usuario))
            .send({
                descripcion: 'Descripción corregida',
                estado: 'resuelto',
                centro: idInexistente()
            });

        expect(respuesta.status).toBe(200);
        expect(respuesta.body.reporte).toMatchObject({
            descripcion: 'Descripción corregida',
            estado: 'pendiente',
            centro: { _id: centro._id.toString() }
        });
        expect(String((await Reporte.findById(reporte._id)).centro)).toBe(String(centro._id));
    });

    it('permite al admin atender el reporte y guarda atendidoPor', async () => {
        const admin = await crearAdmin();
        const usuario = await crearUsuario();
        const reporte = await crearReporte({ usuario });

        const respuesta = await request(app)
            .patch(`/api/reportes/${reporte._id}`)
            .set('Authorization', bearer(admin))
            .send({
                estado: 'resuelto',
                respuestaAdmin: 'Gracias, ya se actualizó.'
            });

        expect(respuesta.status).toBe(200);
        expect(respuesta.body.reporte).toMatchObject({
            estado: 'resuelto',
            respuestaAdmin: 'Gracias, ya se actualizó.',
            usuario: { email: usuario.email },
            atendidoPor: { nombre: admin.nombre }
        });
        expect(String((await Reporte.findById(reporte._id)).atendidoPor)).toBe(String(admin._id));

        const regresion = await request(app)
            .patch(`/api/reportes/${reporte._id}`)
            .set('Authorization', bearer(admin))
            .send({ estado: 'pendiente' });

        expect(regresion.status).toBe(409);
        expect((await Reporte.findById(reporte._id)).estado).toBe('resuelto');
    });

    it('si el admin es autor, conserva permisos de admin y puede borrar un reporte atendido', async () => {
        const admin = await crearAdmin();
        const reporte = await crearReporte({ usuario: admin });

        const atendido = await request(app)
            .patch(`/api/reportes/${reporte._id}`)
            .set('Authorization', bearer(admin))
            .send({ estado: 'descartado', respuestaAdmin: 'No aplica.' });
        const eliminado = await request(app).delete(`/api/reportes/${reporte._id}`).set('Authorization', bearer(admin));

        expect(atendido.status).toBe(200);
        expect(atendido.body.reporte).toMatchObject({
            estado: 'descartado',
            usuario: { email: admin.email },
            atendidoPor: { nombre: admin.nombre }
        });
        expect(eliminado.status).toBe(204);
    });

    it('permite al admin borrar reportes de otros usuarios', async () => {
        const admin = await crearAdmin();
        const reporte = await crearReporte();

        const respuesta = await request(app).delete(`/api/reportes/${reporte._id}`).set('Authorization', bearer(admin));

        expect(respuesta.status).toBe(204);
        expect(await Reporte.findById(reporte._id)).toBeNull();
    });

    it('oculta reportes ajenos y rechaza editar o borrar uno atendido por el autor', async () => {
        const usuario = await crearUsuario();
        const otroUsuario = await crearUsuario();
        const reporteAjeno = await crearReporte({ usuario: otroUsuario });
        const reporteAtendido = await crearReporte({ usuario, estado: 'resuelto' });

        const getAjeno = await request(app)
            .get(`/api/reportes/${reporteAjeno._id}`)
            .set('Authorization', bearer(usuario));
        const patchAjeno = await request(app)
            .patch(`/api/reportes/${reporteAjeno._id}`)
            .set('Authorization', bearer(usuario))
            .send({ descripcion: 'Cambio' });
        const deleteAjeno = await request(app)
            .delete(`/api/reportes/${reporteAjeno._id}`)
            .set('Authorization', bearer(usuario));
        const patchAtendido = await request(app)
            .patch(`/api/reportes/${reporteAtendido._id}`)
            .set('Authorization', bearer(usuario))
            .send({ descripcion: 'Cambio' });
        const deleteAtendido = await request(app)
            .delete(`/api/reportes/${reporteAtendido._id}`)
            .set('Authorization', bearer(usuario));

        expect(getAjeno.status).toBe(404);
        expect(patchAjeno.status).toBe(404);
        expect(deleteAjeno.status).toBe(404);
        expect(patchAtendido.status).toBe(409);
        expect(deleteAtendido.status).toBe(409);
    });

    it('permite al autor borrar su reporte pendiente', async () => {
        const usuario = await crearUsuario();
        const reporte = await crearReporte({ usuario });

        const respuesta = await request(app)
            .delete(`/api/reportes/${reporte._id}`)
            .set('Authorization', bearer(usuario));

        expect(respuesta.status).toBe(204);
        expect(await Reporte.findById(reporte._id)).toBeNull();
    });
});

describe('DELETE /api/centros/:id', () => {
    it('elimina en cascada los reportes del centro', async () => {
        const admin = await crearAdmin();
        const centro = await crearCentro();
        await crearReporte({ centro });

        const respuesta = await request(app).delete(`/api/centros/${centro._id}`).set('Authorization', bearer(admin));

        expect(respuesta.status).toBe(204);
        expect(await Reporte.countDocuments({ centro: centro._id })).toBe(0);
    });
});
