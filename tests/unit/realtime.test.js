const {
    crearAviso,
    escucharReportes,
    escucharPanelAdmin
} = require('../../public/assets/realtime');

describe('Avisos en tiempo real del frontend', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('oculta el aviso al cumplirse el tiempo y permite cerrarlo manualmente', () => {
        const listeners = {};
        const aviso = { hidden: true };
        const cerrar = {
            addEventListener(evento, callback) {
                listeners[evento] = callback;
            }
        };
        const notificacion = crearAviso(aviso, cerrar, 8000);

        notificacion.mostrar();
        expect(aviso.hidden).toBe(false);
        jest.advanceTimersByTime(8000);
        expect(aviso.hidden).toBe(true);

        notificacion.mostrar();
        listeners.click();
        expect(aviso.hidden).toBe(true);
        expect(jest.getTimerCount()).toBe(0);
    });

    it('conecta los eventos de creación y actualización con los handlers de la página', () => {
        const listeners = new Map();
        const socket = {
            on(evento, callback) {
                listeners.set(evento, callback);
            }
        };
        const creado = jest.fn();
        const actualizado = jest.fn();

        escucharReportes(socket, { creado, actualizado });
        listeners.get('reporte:creado')();
        listeners.get('reporte:actualizado')({ estado: 'resuelto' });

        expect(creado).toHaveBeenCalledTimes(1);
        expect(actualizado).toHaveBeenCalledWith({ estado: 'resuelto' });
    });

    it('muestra el aviso y espera la recarga de reportes del panel administrador', async () => {
        const listeners = new Map();
        const socket = {
            on(evento, callback) {
                listeners.set(evento, callback);
            }
        };
        const mostrarAviso = jest.fn();
        const recargarReportes = jest.fn().mockResolvedValue(undefined);

        escucharPanelAdmin(socket, mostrarAviso, recargarReportes);
        await listeners.get('reporte:creado')();

        expect(mostrarAviso).toHaveBeenCalledTimes(1);
        expect(recargarReportes).toHaveBeenCalledTimes(1);
    });
});

describe('Uso del aviso en las páginas', () => {
    const fs = require('fs');
    const path = require('path');

    it.each(['site.js', 'admin.js'])('%s solo llama métodos que existen en crearAviso', archivo => {
        const aviso = crearAviso({ hidden: true }, { addEventListener() {} });
        const disponibles = Object.keys(aviso);
        const codigo = fs.readFileSync(path.join(__dirname, '../../public/assets', archivo), 'utf8');
        const usados = [...codigo.matchAll(/reportNotice\.(\w+)\(/g)].map(([, metodo]) => metodo);

        expect(usados.length).toBeGreaterThan(0);
        usados.forEach(metodo => expect(disponibles).toContain(metodo));
    });
});
