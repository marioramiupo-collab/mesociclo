// Servidor solo para pruebas, en este equipo. Usa las cabeceras de firebase.json y monta la app al arrancar.
//   /          versión nueva, sin cuenta: guarda en el navegador
//   /antes     versión de referencia (2-12-2026), sin cuenta
//   /fase1, /fase2  versiones de las fases 1 y 2 (24-12-2026), sin cuenta
//   /nube      versión nueva con el Firebase simulado
//   /nube-antes, /nube-fase1, /nube-fase2  versiones anteriores con el Firebase simulado
//   /publicada  exactamente lo que se publicaría (public/index.html)
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {RAIZ, montar, huella} from '../tools/build.mjs';
import {REFERENCIAS} from './cargar.mjs';

const EMU = JSON.parse(readFileSync(join(RAIZ, 'tests/emulador/firebase.json'), 'utf8')).emulators;
/* una versión de referencia, cambiando solo su configuración de Firebase (y la huella de ese script) */
function referencia(cual, variante) {
  let t = readFileSync(join(RAIZ, REFERENCIAS[cual]), 'utf8');
  const antes = [...t.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => /^\s*window\.FB_CFG=/.test(s));
  if (!antes) throw new Error('No encuentro la configuración en la versión de referencia');
  const nueva = montar(variante), despues = [...nueva.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => /^\s*window\.FB_CFG=/.test(s));
  t = t.replace('<script>' + antes + '</script>', () => '<script>' + despues + '</script>').replace(huella(antes), () => huella(despues));
  if (variante === 'emulador') t = t.replace('connect-src ', `connect-src http://127.0.0.1:${EMU.auth.port} http://127.0.0.1:${EMU.firestore.port} `);
  return t;
}
const PAGINAS = {
  '/': () => montar('local'), '/antes': () => referencia('antes', 'local'), '/fase1': () => referencia('fase1', 'local'), '/fase2': () => referencia('fase2', 'local'),
  '/nube': () => montar('emulador'), '/nube-antes': () => referencia('antes', 'emulador'), '/nube-fase1': () => referencia('fase1', 'emulador'), '/nube-fase2': () => referencia('fase2', 'emulador'),
  '/publicada': () => readFileSync(join(RAIZ, 'public/index.html'), 'utf8'),
};
const listas = Object.fromEntries(Object.entries(PAGINAS).map(([k, f]) => [k, f()]));
const cabeceras = Object.fromEntries(JSON.parse(readFileSync(join(RAIZ, 'firebase.json'), 'utf8')).hosting.headers[0].headers.map(h => [h.key, h.value]));
const puerto = +(process.env.PUERTO || 5066);
createServer((q, r) => {
  const h = listas[new URL(q.url, 'http://x').pathname];
  r.writeHead(h ? 200 : 404, {...cabeceras, 'Content-Type': 'text/html; charset=utf-8'}); r.end(h || 'No existe');
}).listen(puerto, '127.0.0.1', () => console.log('Pruebas en http://127.0.0.1:' + puerto));
