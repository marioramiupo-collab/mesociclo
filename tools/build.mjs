// Monta public/index.html: un solo archivo con los estilos, el SDK de Firebase y la app incrustados.
// Recalcula la huella SHA-256 de cada script y la escribe en la política de seguridad (CSP).
//   node tools/build.mjs              genera public/index.html
//   node tools/build.mjs --comprobar  falla si public/index.html no corresponde a src/
import {readFileSync, writeFileSync, mkdirSync, existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname, join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

export const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');

/* Partes de la app, en el orden en que se unen. Comparten un único ámbito: no son módulos. */
export const PARTES = ['base', 'estado', 'validacion', 'carrera', 'gimnasio', 'entreno', 'nube', 'copias', 'volumen', 'carga', 'mutaciones', 'bloques', 'interfaz',
  'semana', 'vista-carrera', 'vista-entrenar', 'hoy', 'plan', 'vista-bloques', 'progreso', 'progresiones', 'biblioteca', 'hojas', 'eventos', 'arranque'];

const lee = p => readFileSync(join(RAIZ, p), 'utf8');
export const codigoApp = () => "\n(function(){\n'use strict';\n" + PARTES.map(p => lee('src/js/' + p + '.js')).join('') + 'initStore();\n})();\n';
export const huella = s => "'sha256-" + createHash('sha256').update(s, 'utf8').digest('base64') + "'";
const pon = (t, marca, valor) => {
  if (t.split(marca).length !== 2) throw new Error('La plantilla debe tener una vez la marca ' + marca);
  return t.replace(marca, () => valor);
};

/* Variantes solo para pruebas; nunca se publican:
   local     sin Firebase, guarda en el navegador
   emulador  Firebase simulado en este equipo, con un proyecto «demo-» que no existe en internet */
const VARIANTES = {
  local: () => 'window.FB_CFG=null;',
  emulador: () => 'window.FB_CFG={"apiKey":"demo","authDomain":"demo-mesociclo.firebaseapp.com","projectId":"demo-mesociclo"};'
    + "window.FB_EMU={auth:'http://127.0.0.1:9099',host:'127.0.0.1',port:8080};",
};

export function montar(variante) {
  let t = lee('src/index.html');
  t = pon(t, '@@ESTILOS@@', lee('src/estilos.css'));
  for (const v of ['app', 'auth', 'firestore']) t = pon(t, '@@vendor/firebase-' + v + '-compat.js@@', lee('vendor/firebase-' + v + '-compat.js'));
  t = pon(t, '@@src/js/marco.js@@', lee('src/js/marco.js'));
  t = pon(t, '@@src/js/config-firebase.js@@', variante ? VARIANTES[variante]() : lee('src/js/config-firebase.js'));
  t = pon(t, '@@APP@@', codigoApp());
  const scripts = [...t.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  t = pon(t, '@@HUELLAS@@', scripts.map(huella).join(' '));
  if (variante === 'emulador') t = pon(t, 'connect-src ', 'connect-src http://127.0.0.1:9099 http://127.0.0.1:8080 ');
  return t;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const destino = join(RAIZ, 'public', 'index.html');
  const html = montar();
  if (process.argv.includes('--comprobar')) {
    if (!existsSync(destino) || readFileSync(destino, 'utf8') !== html) { console.error('public/index.html no corresponde a src/. Ejecuta: npm run build'); process.exit(1); }
    console.log('public/index.html corresponde a src/');
  } else {
    mkdirSync(dirname(destino), {recursive: true});
    writeFileSync(destino, html);
    console.log('public/index.html  ' + Buffer.byteLength(html) + ' bytes  sha256 ' + createHash('sha256').update(html).digest('hex'));
  }
}
