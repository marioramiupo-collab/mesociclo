// Servidor solo para pruebas, en este equipo. Usa las cabeceras de firebase.json y monta la app al arrancar.
//   /          versión nueva, sin cuenta: guarda en el navegador
//   /antes     versión de referencia (2-12-2026), sin cuenta
//   /fase1, /fase2, /fase3  versiones de las fases 1 a 3 (24 y 25-12-2026), sin cuenta
//   /nube      versión nueva con el Firebase simulado
//   /nube-antes, /nube-fase1, /nube-fase2, /nube-fase3  versiones anteriores con el Firebase simulado
//   y el manifest y los iconos. El service worker y lo que se publica se prueban con tests/web.mjs
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {RAIZ, montar, publicacion} from '../tools/build.mjs';
import {REFERENCIAS} from './cargar.mjs';
import {referencia} from './web.mjs';

const PAGINAS = {
  '/': () => montar('local'), '/nube': () => montar('emulador'),
  ...Object.fromEntries(Object.keys(REFERENCIAS).flatMap(n => [['/' + n, () => referencia(n, 'local')], ['/nube-' + n, () => referencia(n, 'emulador')]])),
};
const listas = Object.fromEntries(Object.entries(PAGINAS).map(([k, f]) => [k, [f(), 'text/html; charset=utf-8']]));
for (const [n, b] of Object.entries(publicacion('local'))) if (/png|webmanifest/.test(n)) listas['/' + n] = [b, /png/.test(n) ? 'image/png' : 'application/manifest+json'];
const cabeceras = Object.fromEntries(JSON.parse(readFileSync(join(RAIZ, 'firebase.json'), 'utf8')).hosting.headers[0].headers.map(h => [h.key, h.value]));
const puerto = +(process.env.PUERTO || 5066);
createServer((q, r) => {
  const [h, tipo] = listas[new URL(q.url, 'http://x').pathname] || [];
  r.writeHead(h ? 200 : 404, {...cabeceras, 'Content-Type': tipo || 'text/plain'}); r.end(h || 'No existe');
}).listen(puerto, '127.0.0.1', () => console.log('Pruebas en http://127.0.0.1:' + puerto));
