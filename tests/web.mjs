// La web publicada, de mentira y en este equipo: una para cada prueba, en su propio puerto. Sirve los mismos archivos y con las
// mismas cabeceras que Firebase Hosting, y puede cambiar de versión, apagarse o quedarse colgada como con mala cobertura.
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {join, extname} from 'node:path';
import {RAIZ, publicacion} from '../tools/build.mjs';

const TIPOS = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.webmanifest': 'application/manifest+json', '.png': 'image/png'};
export const CABECERAS = Object.fromEntries(JSON.parse(readFileSync(join(RAIZ, 'firebase.json'), 'utf8')).hosting.headers[0].headers.map(h => [h.key, h.value]));
const hechas = new Map();
/* archivos de una versión. Dos marcas distintas dan dos versiones distintas de la misma app */
export function version(marca = '', variante = 'local') {
  const k = variante + marca; if (!hechas.has(k)) hechas.set(k, publicacion(variante, {sw: true, marca}));
  return hechas.get(k);
}
export const nombre = archivos => archivos['sw.js'].match(/VERSION = '([^']+)'/)[1];
export async function web(archivos = version()) {
  const w = {archivos, estado: 'bien', pedidos: [], cuelgan: new Set()};
  const s = createServer((q, r) => {
    const p = new URL(q.url, 'http://x').pathname, n = p === '/' ? 'index.html' : p.slice(1);
    w.pedidos.push(p);
    if (w.estado === 'apagada') return q.socket.destroy();
    if (w.estado === 'colgada') { w.cuelgan.add(q.socket); return; }
    const b = w.archivos[n];
    r.writeHead(b === undefined ? 404 : 200, {...CABECERAS, 'Content-Type': b === undefined ? TIPOS['.html'] : TIPOS[extname(n)]}); r.end(b === undefined ? 'No existe' : b);
  });
  await new Promise(ok => s.listen(0, '127.0.0.1', ok));
  w.url = 'http://127.0.0.1:' + s.address().port + '/';
  w.pon = e => { w.estado = e; if (e !== 'colgada') { w.cuelgan.forEach(x => x.destroy()); w.cuelgan.clear(); } if (e === 'apagada') s.closeAllConnections(); };
  w.cierra = () => { w.pon('apagada'); s.close(); };
  return w;
}
