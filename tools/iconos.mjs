// Dibuja los iconos de la app instalada en src/iconos/, con el mismo dibujo que ya tenía la web: una barra con discos.
// Solo hay que volver a ejecutarlo si se cambia el dibujo:  node tools/iconos.mjs
import {mkdirSync, writeFileSync} from 'node:fs';
import {deflateSync, crc32} from 'node:zlib';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {RAIZ} from './build.mjs';

/* medidas sobre un cuadro de 180: líneas de 10 de grosor con las puntas redondas, y esquinas de radio 40 */
const FONDO = [19, 32, 44], BARRA = [60, 185, 171], LINEAS = [[40, 90, 140, 90], [70, 52, 70, 128], [110, 52, 110, 128], [52, 62, 52, 118], [128, 62, 128, 118]];
/* entero: sin esquinas redondas, para los sistemas que recortan el icono a su manera */
export const ICONOS = {
  'icono-192.png': {lado: 192}, 'icono-512.png': {lado: 512},
  'icono-recortable-512.png': {lado: 512, entero: true}, 'apple-touch-icon.png': {lado: 180, entero: true},
};
/* parte del píxel que cubre una forma, según su distancia al borde */
const cubre = d => Math.min(1, Math.max(0, 0.5 - d));
export function pixeles({lado, entero}) {
  const k = lado / 180, px = Buffer.alloc(lado * lado * 4);
  for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) {
    const X = (x + 0.5) / k, Y = (y + 0.5) / k;
    const linea = Math.min(...LINEAS.map(([a, b, c, d]) => { const w = c - a, h = d - b, t = Math.min(1, Math.max(0, ((X - a) * w + (Y - b) * h) / (w * w + h * h))); return Math.hypot(X - a - t * w, Y - b - t * h) - 5; }));
    const qx = Math.abs(X - 90) - 50, qy = Math.abs(Y - 90) - 50, esquina = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - 40;
    const c = cubre(linea * k), o = (y * lado + x) * 4;
    for (let i = 0; i < 3; i++) px[o + i] = Math.round(FONDO[i] + (BARRA[i] - FONDO[i]) * c);
    px[o + 3] = entero ? 255 : Math.round(255 * cubre(esquina * k));
  }
  return px;
}
function png({lado, entero}) {
  const px = pixeles({lado, entero}), n = entero ? 3 : 4, filas = Buffer.alloc(lado * (lado * n + 1));
  for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) px.copy(filas, y * (lado * n + 1) + 1 + x * n, (y * lado + x) * 4, (y * lado + x) * 4 + n);
  const trozo = (tipo, d) => { const b = Buffer.alloc(d.length + 12); b.writeUInt32BE(d.length); b.write(tipo, 4, 'latin1'); d.copy(b, 8); b.writeUInt32BE(crc32(b.subarray(4, d.length + 8)), d.length + 8); return b; };
  const cab = Buffer.alloc(13); cab.writeUInt32BE(lado, 0); cab.writeUInt32BE(lado, 4); cab[8] = 8; cab[9] = entero ? 2 : 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo('IHDR', cab), trozo('IDAT', deflateSync(filas, {level: 9})), trozo('IEND', Buffer.alloc(0))]);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = join(RAIZ, 'src', 'iconos'); mkdirSync(dir, {recursive: true});
  for (const [n, o] of Object.entries(ICONOS)) { const b = png(o); writeFileSync(join(dir, n), b); console.log(n, b.length + ' bytes'); }
}
