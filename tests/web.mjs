// La web publicada, de mentira y en este equipo: una para cada prueba, en su propio puerto. Sirve los mismos archivos y con las
// mismas cabeceras que Firebase Hosting, y puede cambiar de versión, apagarse o quedarse colgada como con mala cobertura.
// Y el «cable» que une cada dispositivo de las pruebas con la cuenta simulada, que se puede cortar o dejar colgado igual.
import {createServer} from 'node:http';
import {createServer as enchufe, connect} from 'node:net';
import {readFileSync} from 'node:fs';
import {join, extname} from 'node:path';
import {RAIZ, publicacion, montar, huella} from '../tools/build.mjs';
import {REFERENCIAS} from './cargar.mjs';

const TIPOS = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.webmanifest': 'application/manifest+json', '.png': 'image/png'};
export const CABECERAS = Object.fromEntries(JSON.parse(readFileSync(join(RAIZ, 'firebase.json'), 'utf8')).hosting.headers[0].headers.map(h => [h.key, h.value]));
const hechas = new Map();
/* archivos de una versión. Dos marcas distintas dan dos versiones distintas de la misma app */
export function version(marca = '', variante = 'local', puertos) {
  const k = [variante, marca, puertos].join(' '); if (!hechas.has(k)) hechas.set(k, publicacion(variante, {sw: true, marca, puertos}));
  return hechas.get(k);
}
export const nombre = archivos => archivos['sw.js'].match(/VERSION = '([^']+)'/)[1];
const EMU = JSON.parse(readFileSync(join(RAIZ, 'tests/emulador/firebase.json'), 'utf8')).emulators;
/* una versión de referencia, cambiando solo su configuración de Firebase (y la huella de ese script) */
export function referencia(cual, variante) {
  let t = readFileSync(join(RAIZ, REFERENCIAS[cual]), 'utf8');
  const antes = [...t.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => /^\s*window\.FB_CFG=/.test(s));
  if (!antes) throw new Error('No encuentro la configuración en la versión de referencia');
  const nueva = montar(variante), despues = [...nueva.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => /^\s*window\.FB_CFG=/.test(s));
  t = t.replace('<script>' + antes + '</script>', () => '<script>' + despues + '</script>').replace(huella(antes), () => huella(despues));
  if (variante === 'emulador') t = t.replace('connect-src ', `connect-src http://127.0.0.1:${EMU.auth.port} http://127.0.0.1:${EMU.firestore.port} `);
  return t;
}
/* todo lo que entra por c.puerto va a «puerto», y al revés. Estados: bien; apagada, no deja conectar; colgada, conecta pero no contesta */
export async function cable(puerto) {
  const c = {estado: 'bien'}, hay = new Set(), nada = () => {};
  const s = enchufe(a => {
    a.on('error', nada); if (c.estado === 'apagada') return a.destroy();
    const b = connect(puerto, '127.0.0.1'), pasa = (x, y) => { x.on('data', d => { if (c.estado === 'bien') y.write(d); }); x.on('close', () => y.destroy()); };
    hay.add(a); a.on('close', () => hay.delete(a)); b.on('error', nada); pasa(a, b); pasa(b, a);
  });
  await new Promise(ok => s.listen(0, '127.0.0.1', ok)); c.puerto = s.address().port;
  /* lo que se quedó a medias mientras estaba colgada no llega: el navegador tiene que volver a pedirlo */
  c.pon = e => { if (e !== c.estado && e !== 'colgada') hay.forEach(a => a.destroy()); c.estado = e; };
  c.cierra = () => { c.pon('apagada'); s.close(); };
  return c;
}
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
