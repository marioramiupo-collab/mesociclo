import {test as base, expect} from '@playwright/test';
import {cargarReferencia} from '../cargar.mjs';
import {datosAntiguos, HOY} from '../datos.mjs';
export {expect};

export const antiguos = op => datosAntiguos(cargarReferencia(), op);
/* Nada sale de este equipo salvo las fuentes. Cualquier error o aviso de consola hace fallar la prueba. */
export const test = base.extend({
  page: async ({page, context}, use) => {
    const fallos = [];
    page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') fallos.push(m.type() + ': ' + m.text()); });
    page.on('pageerror', e => fallos.push('error: ' + e.message));
    await context.route(u => !['127.0.0.1', 'localhost'].includes(u.hostname) && !/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname), r => { fallos.push('salida a internet: ' + r.request().url()); return r.abort(); });
    page.fallos = fallos;
    await use(page);
    expect(page.fallos, 'errores de consola').toEqual([]);
  },
});
/* reloj: false = siempre la misma hora; true = la hora solo avanza cuando la prueba lo pide, con pasa() o bloquea().
   Se abre por Semana, que está en todas las versiones; las pruebas de «Hoy» piden ruta: '/' */
export async function abrir(page, {ruta = '/#semana', datos = antiguos(), hoy = HOY, reloj = false} = {}) {
  if (reloj) { await page.clock.install({time: new Date(new Date(hoy) - 6e4)}); await page.clock.pauseAt(new Date(hoy)); } else await page.clock.setFixedTime(new Date(hoy));
  await page.addInitScript(d => { if (d && !localStorage.getItem('mesociclo.v1')) localStorage.setItem('mesociclo.v1', d); }, datos && JSON.stringify(datos));
  await page.goto(ruta); await page.waitForSelector('#main > *');
  /* cada grosor de letra se descarga al usarse por primera vez: se piden todos para que ninguna medida ni foto salga con otra letra */
  const n = await page.evaluate(async () => { const l = [...document.fonts]; await Promise.all(l.map(f => f.load().catch(() => {}))); await document.fonts.ready; return [l.length, l.filter(f => f.status !== 'loaded').length]; });
  expect(n[0], 'fuentes de la app').toBeGreaterThan(0); expect(n[1], 'fuentes sin descargar (¿hay conexión?)').toBe(0);
}
export const pasa = (page, s) => page.clock.runFor(s * 1000);           // pasa el tiempo con la app a la vista
export const bloquea = (page, s) => page.clock.fastForward(s * 1000);   // el móvil bloqueado: el navegador para los relojes de la página
export const guardado = page => page.evaluate(() => JSON.parse(localStorage.getItem('mesociclo.v1')));
export const esperaGuardar = async (page, f) => { await expect.poll(async () => f(await guardado(page)), {timeout: 4000}).toBeTruthy(); return guardado(page); };
export const toca = (page, s, n = 0) => page.locator(s).nth(n).tap();
export const pestana = (page, t) => toca(page, `[data-tab="${t}"]`);

/* nada se sale de la pantalla ni queda recortado */
export async function encaja(page, donde) {
  const malos = await page.evaluate(() => {
    const W = document.documentElement.clientWidth, r = [], n = e => e.tagName.toLowerCase() + '.' + String(e.className.baseVal ?? e.className).trim().replace(/\s+/g, '.');
    if (document.documentElement.scrollWidth > innerWidth) r.push('la página mide ' + document.documentElement.scrollWidth);
    document.querySelectorAll('.sheet').forEach(s => { if (s.scrollWidth > s.clientWidth) r.push('la hoja mide ' + s.scrollWidth + ' de ' + s.clientWidth); });
    document.querySelectorAll('#top *,#main *,#tabs *,.sheet *,#train *,#trbar *').forEach(e => {
      const b = e.getBoundingClientRect(); if (!b.width || !b.height || e.closest('.sesr,.trs') || e.closest('svg') && e.tagName !== 'svg') return;
      if (b.right > W + 0.5 || b.left < -0.5) r.push(n(e) + ' de ' + Math.round(b.left) + ' a ' + Math.round(b.right));
    });
    document.querySelectorAll('.btn,.sm,.chip,.typebtn,.seg button,.mix em,.dp i,.cc i,.cc span,.wsum b,.wsum span,.cmp b,.sesb,.tab,.tab span,.bkh b,label.l8,.trc label,.trsc,.trpm button,.trops button,.rpes button,.trs button span,.trz,.trq h2,.hch h2,.hr span,.hr b,.hok,.hn b,.wr span,.wr b,.ge span,.ge b,.pv span,.pv b,.ln.bl span,.bn').forEach(e => {
      if (e.clientWidth && e.scrollWidth > e.clientWidth + 1) r.push('texto recortado en ' + n(e) + ': «' + e.textContent.trim().slice(0, 30) + '» ' + e.scrollWidth + ' de ' + e.clientWidth);
    });
    document.querySelectorAll('textarea').forEach(e => { const s = getComputedStyle(e), n = 2 * parseFloat(s.lineHeight) + parseFloat(s.paddingTop) + parseFloat(s.paddingBottom); if (e.clientHeight < n - 1) r.push('las notas miden ' + e.clientHeight + ' y dos líneas ocupan ' + n); });
    return [...new Set(r)].slice(0, 6);
  });
  expect.soft(malos, donde).toEqual([]); // sigue con las demás pantallas y las señala todas
}

/* editor de carrera */
export const casilla = (page, b, k, f, q) => page.locator(`[data-b="${b}"]${k ? `[data-k="${k}"]` : ''}[data-rs="${f}"]${q ? `[data-q="${q}"]` : ''}`);
export async function tramo(page, b, k, {val, unidad, ritmo}) {
  if (unidad) await toca(page, `[data-sa="runit"][data-b="${b}"][data-k="${k}"][data-v="${unidad}"]`);
  await casilla(page, b, k, 'val').fill(String(val));
  if (ritmo) { await casilla(page, b, k, 'a', 'm').fill(String(ritmo[0])); await casilla(page, b, k, 'a', 's').fill(String(ritmo[1])); }
}
/* el caso de prueba, tecleado como en el móvil */
export async function programaCaso(page) {
  await toca(page, '[data-sa="newrun"][data-v="intervalos"]');
  await tramo(page, 0, 'p', {val: 2, ritmo: [6, 0]});
  await toca(page, '[data-sa="rbopen"][data-b="1"]'); await casilla(page, 1, '', 'n').fill('8');
  await tramo(page, 1, 'p', {val: 400, ritmo: [4, 0]}); await tramo(page, 1, 'r', {val: 200, ritmo: [6, 0]});
  await toca(page, '[data-sa="rbopen"][data-b="2"]'); await tramo(page, 2, 'p', {val: 1, ritmo: [6, 0]});
  await page.locator('#rr').fill('7');
}
export const totales = async (page, s) => (await page.locator(s + ' b').allInnerTexts()).join(' | ');
