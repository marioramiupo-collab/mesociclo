// Monta en public/ lo que se publica: index.html (los estilos, el SDK de Firebase y la app en un solo archivo), el service
// worker (sw.js), el manifest y los iconos.
// Recalcula la huella SHA-256 de cada script y la escribe en la política de seguridad (CSP), y la de cada archivo en sw.js.
//   node tools/build.mjs              genera public/
//   node tools/build.mjs --comprobar  falla si public/ no corresponde a src/
import {readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname, join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

export const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');

/* Partes de la app, en el orden en que se unen. Comparten un único ámbito: no son módulos. */
export const PARTES = ['base', 'estado', 'validacion', 'carrera', 'gimnasio', 'entreno', 'mezcla', 'pendientes', 'nube', 'copias', 'volumen', 'carga', 'mutaciones', 'bloques', 'interfaz', 'instalar',
  'semana', 'vista-carrera', 'vista-entrenar', 'hoy', 'plan', 'vista-bloques', 'progreso', 'progresiones', 'biblioteca', 'hojas', 'eventos', 'arranque'];
/* archivos que se publican tal cual, además de index.html y sw.js */
const FIJOS = {'manifest.webmanifest': 'src/manifest.webmanifest', 'icono-192.png': 'src/iconos/icono-192.png', 'icono-512.png': 'src/iconos/icono-512.png',
  'icono-recortable-512.png': 'src/iconos/icono-recortable-512.png', 'apple-touch-icon.png': 'src/iconos/apple-touch-icon.png'};

const lee = p => readFileSync(join(RAIZ, p), 'utf8');
export const codigoApp = () => "\n(function(){\n'use strict';\n" + PARTES.map(p => lee('src/js/' + p + '.js')).join('') + 'startSw();initStore();\n})();\n';
export const huella = s => "'sha256-" + createHash('sha256').update(s, 'utf8').digest('base64') + "'";
const sha = (...l) => l.reduce((h, x) => h.update(x), createHash('sha256')).digest('hex');
const pon = (t, marca, valor) => {
  if (t.split(marca).length !== 2) throw new Error('La plantilla debe tener una vez la marca ' + marca);
  return t.replace(marca, () => valor);
};

/* Variantes solo para pruebas; nunca se publican:
   local     sin Firebase, guarda en el navegador
   emulador  Firebase simulado en este equipo, con un proyecto «demo-» que no existe en internet
   Con op.sw usan también el service worker, como la publicada */
const VARIANTES = {
  local: () => 'window.FB_CFG=null;',
  emulador: ([a, f]) => 'window.FB_CFG={"apiKey":"demo","authDomain":"demo-mesociclo.firebaseapp.com","projectId":"demo-mesociclo"};'
    + `window.FB_EMU={auth:'http://127.0.0.1:${a}',host:'127.0.0.1',port:${f}};`,
};

/* Devuelve lo que se publica: nombre del archivo → contenido. Solo para pruebas: op.marca, para tener dos versiones distintas, y
   op.puertos, los del inicio de sesión y la base de datos simulados */
export function publicacion(variante, op = {}) {
  let t = lee('src/index.html'); const P = op.puertos || [9099, 8080];
  t = pon(pon(t, '@@LETRAS@@', lee('src/letras.css')), '@@ESTILOS@@', lee('src/estilos.css'));
  for (const v of ['app', 'auth', 'firestore']) t = pon(t, '@@vendor/firebase-' + v + '-compat.js@@', lee('vendor/firebase-' + v + '-compat.js'));
  t = pon(t, '@@src/js/marco.js@@', lee('src/js/marco.js'));
  t = pon(t, '@@src/js/config-firebase.js@@', variante ? VARIANTES[variante](P) + (op.sw ? "window.APP_SW='/sw.js';" : '') : lee('src/js/config-firebase.js'));
  t = pon(t, '@@APP@@', codigoApp());
  if (variante === 'emulador') t = pon(t, 'connect-src ', `connect-src http://127.0.0.1:${P[0]} http://127.0.0.1:${P[1]} `);
  const fijos = Object.fromEntries(Object.entries(FIJOS).map(([n, p]) => [n, readFileSync(join(RAIZ, p))])), sw = lee('src/sw.js');
  /* la versión cambia si cambia cualquier archivo */
  const version = JSON.parse(lee('package.json')).version + '-' + sha(op.marca || '', t, sw, ...Object.values(fijos)).slice(0, 7);
  t = pon(t, '@@VERSION@@', version);
  t = pon(t, '@@HUELLAS@@', [...t.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => huella(m[1])).join(' '));
  const huellas = {'/': sha(t)}; for (const n in fijos) huellas['/' + n] = sha(fijos[n]);
  const letras = lee('src/letras.css').match(/https:\/\/fonts\.gstatic\.com\/[^)]+/g);
  return {'index.html': t, 'sw.js': pon(pon(pon(sw, '@@VERSION@@', version), '@@ARCHIVOS@@', JSON.stringify(huellas, null, 2)), '@@LETRAS@@', JSON.stringify(letras, null, 2)), ...fijos};
}
export const montar = (variante, op) => publicacion(variante, op)['index.html'];

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = join(RAIZ, 'public'), archivos = publicacion();
  if (process.argv.includes('--comprobar')) {
    const mal = Object.keys(archivos).filter(n => !existsSync(join(dir, n)) || !readFileSync(join(dir, n)).equals(Buffer.from(archivos[n]))), sobra = existsSync(dir) ? readdirSync(dir).filter(n => !(n in archivos)) : [];
    if (mal.length || sobra.length) { console.error('public/ no corresponde a src/' + (mal.length ? ': ' + mal.join(', ') : '') + (sobra.length ? '. Sobra: ' + sobra.join(', ') : '') + '. Ejecuta: npm run build'); process.exit(1); }
    console.log('public/ corresponde a src/ (' + Object.keys(archivos).length + ' archivos)');
  } else {
    mkdirSync(dir, {recursive: true});
    for (const n in archivos) { const b = Buffer.from(archivos[n]); writeFileSync(join(dir, n), b); console.log('public/' + n + '  ' + b.length + ' bytes  sha256 ' + sha(b)); }
  }
}
