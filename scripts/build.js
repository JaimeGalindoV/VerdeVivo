const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const directorios = ['src', 'scripts', 'public'].map((directorio) =>
    path.join(__dirname, '..', directorio)
);

function listarJavaScript(directorio) {
    return fs.readdirSync(directorio, { withFileTypes: true }).flatMap((entrada) => {
        const ruta = path.join(directorio, entrada.name);
        if (entrada.isDirectory()) return listarJavaScript(ruta);
        return entrada.isFile() && path.extname(entrada.name) === '.js' ? [ruta] : [];
    });
}

const archivos = directorios.flatMap(listarJavaScript);

for (const archivo of archivos) {
    new vm.Script(fs.readFileSync(archivo, 'utf8'), { filename: archivo });
}

console.log(`Sintaxis valida en ${archivos.length} archivos JavaScript.`);
