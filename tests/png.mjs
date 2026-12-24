// Lector mínimo de PNG (8 bits, sin entrelazar, como los que hace el navegador) para comparar capturas.
import {inflateSync} from 'node:zlib';
export function leePng(b) {
  let i = 8, w = 0, h = 0, canales = 4; const partes = [];
  while (i < b.length) {
    const n = b.readUInt32BE(i), t = b.toString('latin1', i + 4, i + 8), d = b.subarray(i + 8, i + 8 + n); i += 12 + n;
    if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); if (d[8] !== 8 || d[12]) throw new Error('PNG no admitido'); canales = {2: 3, 6: 4}[d[9]]; if (!canales) throw new Error('PNG no admitido'); }
    else if (t === 'IDAT') partes.push(d);
  }
  const r = inflateSync(Buffer.concat(partes)), fila = w * canales, px = Buffer.alloc(fila * h);
  for (let y = 0; y < h; y++) {
    const f = r[y * (fila + 1)], o = y * (fila + 1) + 1, q = y * fila;
    for (let x = 0; x < fila; x++) {
      const a = x >= canales ? px[q + x - canales] : 0, u = y ? px[q + x - fila] : 0, c = y && x >= canales ? px[q + x - fila - canales] : 0; let v = r[o + x];
      if (f === 1) v += a; else if (f === 2) v += u; else if (f === 3) v += (a + u) >> 1; else if (f === 4) { const p = a + u - c, pa = Math.abs(p - a), pb = Math.abs(p - u), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? u : c; }
      px[q + x] = v;
    }
  }
  return {w, h, canales, px};
}
/* diferencias entre dos capturas: cuántos píxeles cambian, cuánto como mucho (0–255), cuántos más de «ruido» y dónde */
export function difiere(a, b, ruido = 0) {
  if (a.equals(b)) return null;
  const A = leePng(a), B = leePng(b);
  if (A.w !== B.w || A.h !== B.h) return {tamano: `${A.w}×${A.h} frente a ${B.w}×${B.h}`, n: Infinity, max: 255, fuera: Infinity};
  let n = 0, max = 0, fuera = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let y = 0; y < A.h; y++) for (let x = 0; x < A.w; x++) {
    let d = 0; for (let c = 0; c < 3; c++) d = Math.max(d, Math.abs(A.px[(y * A.w + x) * A.canales + c] - B.px[(y * B.w + x) * B.canales + c]));
    if (d) { n++; if (d > ruido) fuera++; if (d > max) max = d; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  return n ? {n, max, fuera, zona: `x ${x0}–${x1}, y ${y0}–${y1} de ${A.w}×${A.h}`} : null;
}
