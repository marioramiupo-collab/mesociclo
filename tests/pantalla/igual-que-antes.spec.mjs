// Los datos antiguos se ven igual: compara la versión que estaba en uso (2-12-2026) con la nueva, de dos formas:
//  - elemento a elemento: mismo texto, misma posición y mismo estilo, sin ningún margen;
//  - por imagen: el navegador no dibuja dos veces exactamente igual. La versión antigua comparada consigo misma da
//    diferencias de hasta 20 niveles sobre 255 en los bordes, así que se admiten hasta 24.
import {writeFileSync} from 'node:fs';
import {test, expect, abrir, antiguos} from './ayuda.mjs';
import {difiere} from '../png.mjs';

test.use({deviceScaleFactor: 1});
/* pulsación directa: la página que queda detrás va muy lenta si se espera a que el dedo la toque */
const toca = (page, s, n = 0) => page.evaluate(([s, n]) => { const e = document.querySelectorAll(s)[n]; if (!e) throw new Error('No está ' + s); e.click(); }, [s, n]);
const pestana = (page, t) => toca(page, `[data-tab="${t}"]`);

/* lo que la versión nueva añade o cambia a propósito se quita antes de comparar; todo lo demás debe coincidir */
const quitaNovedades = page => page.evaluate(() => {
  const fuera = s => document.querySelectorAll(s).forEach(e => e.remove());
  fuera('[data-act="addses"],#rsum,[data-act="extab"][data-v="car"],[data-act="exportruns"],#bkc');
  document.querySelectorAll('.sr input,.set input').forEach(i => { i.value = i.value.replace(',', '.'); });      // coma decimal en las casillas
  const z = [...document.querySelectorAll('.sec')].find(e => e.textContent === 'Zonas de carrera');
  if (z) { let e = z; while (e && !(e !== z && e.classList.contains('sec'))) { const s = e.nextElementSibling; e.remove(); e = s; } }
  document.querySelectorAll('.accb > .note').forEach(e => e.remove());                                          // la nota nombra ahora las sesiones de carrera
  document.querySelectorAll('.note').forEach(e => { e.textContent = e.textContent.replace('asignarles ese tipo de gimnasio. Las carreras del día no cambian.', 'asignarles ese tipo.'); });
});
const RUIDO = 24;
const PROPS = ['color', 'backgroundColor', 'backgroundImage', 'fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'textTransform', 'textAlign', 'opacity', 'display', 'boxShadow', 'borderRadius', 'borderTop', 'borderRight', 'borderBottom', 'borderLeft', 'padding', 'overflowX', 'fill', 'stroke', 'strokeWidth'];
const retrato = page => page.evaluate(props => [...document.querySelectorAll('body *')].filter(e => !['SCRIPT', 'STYLE', 'LINK'].includes(e.tagName)).map(e => {
  const b = e.getBoundingClientRect(), s = getComputedStyle(e), r = v => Math.round(v * 10) / 10;
  if (!b.width && !b.height) return '';
  return [e.tagName, [r(b.x), r(b.y), r(b.width), r(b.height)].join(' '), e.children.length ? '' : e.textContent, e.value ?? '', e.placeholder ?? '', e.getAttribute('aria-label') ?? '', e.getAttribute('d') ?? e.getAttribute('points') ?? '', e.disabled ?? '', ...props.map(p => s[p])].join('¦');
}).filter(Boolean), PROPS);
async function compara(antes, ahora, nombre, info, imagen = true) {
  const fotos = [], retratos = [];
  for (const p of [antes, ahora]) {
    await quitaNovedades(p); await p.evaluate(async () => { scrollTo(0, 0); document.activeElement?.blur?.(); await Promise.all(document.getAnimations().map(a => a.finished.catch(() => {}))); });
    retratos.push(await retrato(p)); if (imagen) fotos.push(await p.screenshot({fullPage: true, animations: 'disabled', caret: 'hide'}));
  }
  const i = retratos[0].findIndex((x, j) => x !== retratos[1][j]);
  expect.soft(i < 0 ? '' : retratos[1][i], nombre + ', elemento ' + i).toBe(i < 0 ? '' : retratos[0][i]); expect.soft(retratos[1].length, nombre + ', número de elementos').toBe(retratos[0].length); expect(retratos[0].length).toBeGreaterThan(20);
  if (!imagen) return;
  let d = difiere(...fotos); if (d && d.max <= RUIDO) d = null;
  if (d) ['antes', 'ahora'].forEach((x, i) => writeFileSync(info.outputPath(nombre.replace(/[^\wáéíóúñ]+/g, '-') + '-' + x + '.png'), fotos[i]));
  expect.soft(d, nombre).toBe(null);
}
const datos = antiguos();
async function pareja(page) {
  const otra = await page.context().newPage(); otra.on('pageerror', e => page.fallos.push('versión anterior: ' + e.message));
  /* cada versión en su propia dirección: así no comparten lo guardado en el navegador */
  await abrir(page, {datos}); await abrir(otra, {ruta: 'http://localhost:5067/antes', datos});
  return [otra, page];
}
const enLasDos = async (pp, f) => { for (const p of pp) await f(p); };

test('Semana', async ({page}, info) => {
  const pp = await pareja(page);
  for (const semana of ['actual', 'anterior', 'hace tres']) {
    if (semana !== 'actual') await enLasDos(pp, async p => { for (let i = 0; i < (semana === 'anterior' ? 1 : 2); i++) await toca(p, '[data-act="wprev"]'); });
    for (let i = 0; i < 7; i++) { await enLasDos(pp, p => toca(p, `.dp[data-i="${i}"]`)); await compara(...pp, `semana ${semana}, día ${i + 1}`, info, semana === 'actual'); }
  }
});
test('Plan', async ({page}, info) => {
  const pp = await pareja(page); await enLasDos(pp, p => pestana(p, 'plan'));
  for (const m of ['open', 'paint', 'copy']) { await enLasDos(pp, p => toca(p, `[data-act="pmode"][data-v="${m}"]`)); await compara(...pp, 'plan ' + m, info); }
  await enLasDos(pp, p => toca(p, '[data-act="mprev"]')); await compara(...pp, 'plan, mes anterior', info);
});
test('Progreso y Progresiones', async ({page}, info) => {
  const pp = await pareja(page); await enLasDos(pp, p => pestana(p, 'progreso'));
  for (const v of ['sem', 'mes']) for (const m of ['ton', 'reps', 'sets', 'st']) { await enLasDos(pp, async p => { await toca(p, `[data-act="pview"][data-v="${v}"]`); await toca(p, `[data-act="pmetric"][data-v="${m}"]`); }); await compara(...pp, `progreso ${v} ${m}`, info, m === 'ton'); }
  await enLasDos(pp, async p => { await pestana(p, 'progresiones'); await toca(p, '[data-act="pgtoggle"][data-v="vol"]'); });
  for (const m of ['dist', 'time', 'pace']) { await enLasDos(pp, p => toca(p, `[data-act="pgrm"][data-v="${m}"]`)); await compara(...pp, 'progresiones ' + m, info, m === 'pace'); }
});
test('Biblioteca y menús', async ({page}, info) => {
  const pp = await pareja(page);
  const hoja = async (nombre, abre) => { await enLasDos(pp, abre); await compara(...pp, nombre, info, false); await enLasDos(pp, p => toca(p, '.sheet h2 [data-sa="close"]')); };
  await enLasDos(pp, p => toca(p, '.dp[data-i="1"]'));
  await hoja('menú de ejercicio', p => toca(p, '[data-act="rowmenu"]')); await hoja('menú de serie', p => toca(p, '[data-act="setmenu"]')); await hoja('tipo de día', p => toca(p, '[data-act="typeSheet"]')); await hoja('añadir ejercicio', p => toca(p, '[data-act="addEx"]'));
  await hoja('historial', async p => { await toca(p, '[data-act="rowmenu"]'); await toca(p, '[data-sa="hist"]'); });
  await enLasDos(pp, p => pestana(p, 'plan')); await hoja('menú de semana', p => toca(p, '[data-act="wmenu"]', 2)); await hoja('crear bloque', p => toca(p, '[data-act="newblock"]')); await hoja('copiar semana', async p => { await toca(p, '[data-act="wmenu"]', 2); await toca(p, '[data-sa="wcopy"]'); });
  await enLasDos(pp, p => pestana(p, 'biblioteca')); for (const t of ['cat', 'rut', 'aju']) { await enLasDos(pp, p => toca(p, `[data-act="extab"][data-v="${t}"]`)); await compara(...pp, 'biblioteca ' + t, info); }
  await enLasDos(pp, p => toca(p, '[data-act="extab"][data-v="cat"]')); await hoja('editar ejercicio', p => toca(p, '[data-act="editex"]', 1)); await hoja('nuevo ejercicio', p => toca(p, '[data-act="newex"]'));
});
