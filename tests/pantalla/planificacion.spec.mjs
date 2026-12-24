// Planificación y carga: «Hoy», registro con tiempo por zona, duración y RPE previstos, bloques, resumen de la semana y carga semanal.
import {test, expect, abrir, toca, pestana, encaja, esperaGuardar, guardado, pasa, bloquea} from './ayuda.mjs';
import {cargarReferencia} from '../cargar.mjs';
import {datosPlan, datosGimnasio, CASO, LUNES} from '../datos.mjs';

const datos = () => datosPlan(cargarReferencia()), MANANA = '2026-12-23T07:30:00';
const abreHoy = (page, op = {}) => abrir(page, {ruta: '/', datos: datos(), hoy: MANANA, ...op});
const tarjeta = (page, id) => page.locator(`[data-ses="${id}"]`), hoja = page => page.locator('.sheet'), junto = async l => (await l.allInnerTexts()).join(' | ').replace(/\s*\n\s*/g, ' ');
const fila = (page, nombre, n = 0) => page.locator('.wr', {has: page.locator('span', {hasText: new RegExp('^' + nombre + '$')})}).nth(n);
const semana = async (page, nombre, n) => (await fila(page, nombre, n).locator('b').allInnerTexts()).join(' | ');
const zona = (page, id, q) => page.locator(`[data-zt="${id}"][data-q="${q}"]`);
const bl = (page, k) => page.locator(`[data-bl="${k}"]`), actual = page => page.locator('.tab[aria-current=page]');
/* el móvil se bloquea y se vuelve a la app */
const vuelve = page => page.evaluate(() => { for (const h of [true, false]) { Object.defineProperty(document, 'hidden', {value: h, configurable: true}); document.dispatchEvent(new Event('visibilitychange')); } });
/* entre tarjetas y botones de «Hoy» hay siempre un hueco */
const sueltas = async page => expect(Math.min(...await page.locator('.hoy').evaluate(e => [...e.children].slice(1).map((x, i) => x.getBoundingClientRect().top - e.children[i].getBoundingClientRect().bottom))), 'hueco entre tarjetas').toBeGreaterThanOrEqual(8);

test('«Hoy» es la pantalla inicial: las sesiones del día, la próxima y el resumen de la semana', async ({page}) => {
  await abreHoy(page); await expect(page.locator('.tab[aria-current=page]')).toHaveText('Hoy'); await expect(page.locator('#top')).toContainText('Miércoles, 23 de diciembre'); await expect(page.locator('.hc')).toHaveCount(2);
  await expect(tarjeta(page, 'g')).toContainText(/Mañana · Gimnasio · RPE 7\s*Torso/); expect(await junto(tarjeta(page, 'g').locator('.wsum b'))).toBe('4 | 9 | 60 | 420'); await expect(tarjeta(page, 'g').locator('.hr').first()).toContainText('3 × 80 kg × 6');
  await expect(tarjeta(page, 'c1')).toContainText('8 × 400 m'); expect(await junto(tarjeta(page, 'c1').locator('.wsum b'))).toBe('7,6 | 39:12 | 5:09 | 274'); await expect(page.locator('.hn')).toContainText(/Próxima sesión · viernes 25\s*Hyrox/);
  expect(await semana(page, 'Sesiones')).toBe('4 | –'); expect(await semana(page, 'Km de carrera')).toBe('22,6 | –'); expect(await semana(page, 'Carga')).toBe('≥ 1125 | –'); expect(await semana(page, 'Carrera')).toBe('705 | –'); expect(await semana(page, 'Gimnasio')).toBe('≥ 420 | –'); expect(await semana(page, 'Z2')).toBe('1:52:39 | –'); expect(await semana(page, 'Z4')).toBe('12:48 | –');
  await encaja(page, 'hoy'); await sueltas(page); await toca(page, '.hn'); await expect(page.locator('.tab[aria-current=page]')).toHaveText('Semana'); await expect(page.locator('.dp[aria-pressed=true]')).toHaveAttribute('data-i', '4');
  await pestana(page, 'hoy'); await expect(page.locator('.hc')).toHaveCount(2); await toca(page, '[data-ses="c1"] [data-act="runedit"]'); await expect(hoja(page).locator('h2')).toContainText('Editar carrera'); await toca(page, '.rfoot [data-sa="close"]');
  await toca(page, '[data-ses="g"] [data-act="hedit"]'); await expect(page.locator('.sesb[aria-pressed=true]')).toContainText('Torso');
});
test('la dirección decide la pestaña; sin nada, «Hoy»', async ({page}) => {
  await abreHoy(page, {ruta: '/#plan'}); await expect(page.locator('.tab[aria-current=page]')).toHaveText('Plan'); await pestana(page, 'hoy'); await pestana(page, 'progreso'); await page.goBack(); await expect(page.locator('.tab[aria-current=page]')).toHaveText('Hoy'); await page.reload(); await page.waitForSelector('.hoy');
});
test('«atrás» hasta la dirección sin pestaña lleva a «Hoy»', async ({page}) => {
  await abreHoy(page); await pestana(page, 'plan'); await expect(actual(page)).toHaveText('Plan'); await page.goBack(); await expect(page).toHaveURL(/:\d+\/$/); await expect(actual(page)).toHaveText('Hoy'); await expect(page.locator('.hc')).toHaveCount(2);
});
test('registrar la carrera desde «Hoy», con el tiempo por zona copiado del reloj', async ({page}) => {
  await abreHoy(page); await toca(page, '[data-ses="c1"] [data-act="reg"]'); await expect(hoja(page).locator('h2')).toContainText('8 × 400 m'); await encaja(page, 'registrar');
  const h = hoja(page); await h.locator('[data-real="dist"]').fill('7,55'); await h.locator('[data-real="time"][data-q="m"]').fill('40'); await h.locator('[data-real="rpe"]').fill('7,5'); await expect(page.locator('#zsum')).toHaveText('Opcional: cópialo de tu reloj');
  await toca(page, '[data-act="ztopen"]'); await expect(h.locator('.tz .ln').nth(1)).toContainText(/Z2\s*Programado 26:24/); await zona(page, 'h2', 'm').fill('25'); await zona(page, 'p2', 'm').fill('12'); await zona(page, 'p2', 's').fill('75'); await zona(page, 'h1', 's').fill('30'); await expect(page.locator('#zsum')).toHaveText('Suma 38:45 de 40:00');
  await expect(zona(page, 'p2', 'm'), 'los segundos de más pasan a minutos al salir de la casilla').toHaveValue('13'); await expect(zona(page, 'p2', 's')).toHaveValue('15'); await h.locator('#rnota').fill('Viento'); await expect(page.locator('#rcmp')).toContainText('300'); await encaja(page, 'registrar, con zonas');
  await toca(page, '.sheet .btn[data-sa="close"]'); await expect(tarjeta(page, 'c1')).toContainText('Hecha'); await expect(tarjeta(page, 'c1').locator('.cmp')).toContainText('7,55 km'); await expect(tarjeta(page, 'c1').locator('[data-act="reg"]')).toHaveText('Cambiar el registro');
  expect(await semana(page, 'Sesiones')).toBe('4 | 1'); expect(await semana(page, 'Km de carrera')).toBe('22,6 | 7,6'); expect(await semana(page, 'Carrera')).toBe('705 | 300'); expect(await semana(page, 'Tiempo de carrera')).toBe('2:05:27 | 40:00'); expect(await semana(page, 'Z1')).toBe('– | 0:30'); expect(await semana(page, 'Z2')).toBe('1:52:39 | 25:00'); expect(await semana(page, 'Z4')).toBe('12:48 | 13:15'); expect(await semana(page, 'Sin zona')).toBe('– | 1:15'); await encaja(page, 'hoy, con la carrera hecha');
  const d = await esperaGuardar(page, x => x.weeks[LUNES].days[2].ses[1].real?.nota === 'Viento'); expect(d.weeks[LUNES].days[2].ses[1].real).toEqual({dist: 7550, time: 2400, hr: '', rpe: 7.5, nota: 'Viento', zt: [{id: 'h1', n: 'Z1', t: 30}, {id: 'h2', n: 'Z2', t: 1500}, {id: 'p2', n: 'Z4', t: 795}]});
  /* al recargar sigue ahí, y en Semana se ve y se corrige lo mismo */
  await page.reload(); await page.waitForSelector('.hoy'); await expect(tarjeta(page, 'c1')).toContainText('Hecha'); await pestana(page, 'semana'); await toca(page, '.sesb', 1); await expect(zona(page, 'h2', 'm')).toHaveValue('25'); await zona(page, 'h2', 'm').fill('26'); await expect(page.locator('#zsum')).toHaveText('Suma 39:45 de 40:00'); await zona(page, 'h1', 's').fill(''); await expect(page.locator('#wks')).toContainText('26:00');
  await esperaGuardar(page, x => JSON.stringify(x.weeks[LUNES].days[2].ses[1].real.zt.map(z => z.t)) === '[1560,795]');
  /* si se borra una zona en Ajustes, lo apuntado no se pierde */
  await pestana(page, 'biblioteca'); await toca(page, '[data-act="extab"][data-v="aju"]'); await toca(page, '[data-act="zdel"][data-v="pace"]', 1); await pestana(page, 'semana'); await expect(page.locator('.tz .ln').last()).toContainText('Z4'); await expect(zona(page, 'p2', 'm')).toHaveValue('13'); expect(await semana(page, 'Z4')).toBe('– | 13:15'); await encaja(page, 'semana, con una zona borrada');
});
test('entrenar desde «Hoy»: al terminar se vuelve a «Hoy», con la carga hecha', async ({page}) => {
  await abreHoy(page, {reloj: true}); await toca(page, '[data-ses="g"] [data-act="train"]'); await expect(page.locator('#train .trh h1')).toHaveText('Press banca'); await toca(page, '#train [data-act="trok"]'); await pasa(page, 60); await toca(page, '[data-act="trmin"]');
  await expect(page.locator('.tab[aria-current=page]')).toHaveText('Hoy'); await expect(tarjeta(page, 'g').locator('.hr').first()).toContainText('1 de 3'); await expect(tarjeta(page, 'g').locator('[data-act="train"]')).toHaveText('Seguir entrenando'); await expect(page.locator('#trbar')).toContainText('Entrenando · Torso'); await encaja(page, 'hoy, entrenando');
  await toca(page, '[data-ses="g"] [data-act="train"]'); for (let i = 0; i < 8; i++) { await bloquea(page, 300); await toca(page, '#train [data-act="trok"]'); } await toca(page, '#train [data-act="trend"]'); await expect(hoja(page)).toContainText('Previsto: 60 min · RPE 7 · carga 420.'); await toca(page, '[data-sa="trrpe"][data-v="8"]'); await encaja(page, 'terminar'); await toca(page, '[data-sa="trsave"]');
  await expect(page.locator('.tab[aria-current=page]')).toHaveText('Hoy'); await expect(tarjeta(page, 'g')).toContainText('Hecha'); expect((await tarjeta(page, 'g').locator('.cmp').innerText()).replace(/\s+/g, ' ')).toMatch(/Duración 60 min 41 min RPE 7 8 Carga 420 328/i); expect(await semana(page, 'Gimnasio')).toBe('≥ 420 | 328'); await encaja(page, 'hoy, con el gimnasio hecho');
  await pasa(page, 2); const d = await esperaGuardar(page, x => x.weeks[LUNES].days[2].ses[0].real?.rpe === 8); expect(d.weeks[LUNES].days[2].ses[0]).toMatchObject({time: 3600, rpe: 7, real: {time: 41 * 60, rpe: 8}});
});
test('recargar a medio entrenamiento empezado en «Hoy»: al cerrarlo se vuelve a «Hoy»', async ({page}) => {
  await abreHoy(page, {reloj: true}); await toca(page, '[data-ses="g"] [data-act="train"]'); await toca(page, '#train [data-act="trok"]'); await pasa(page, 2); await page.reload(); await expect(page.locator('#train .trq h2')).toHaveText('Serie 2 de 3');
  await toca(page, '[data-act="trmin"]'); await expect(actual(page)).toHaveText('Hoy'); await expect(tarjeta(page, 'g').locator('[data-act="train"]')).toHaveText('Seguir entrenando');
});
test('duración y RPE previstos del gimnasio: se escriben en Semana y actualizan la carga al momento', async ({page}) => {
  await abrir(page, {datos: datosGimnasio(cargarReferencia()), hoy: MANANA}); await expect(page.locator('#glp')).toHaveText('–'); const t = page.locator('[data-gp="time"]'), r = page.locator('[data-gp="rpe"]');
  await t.fill('75'); await r.pressSequentially('6,5'); await expect(r).toBeFocused(); await expect(r).toHaveValue('6,5'); await expect(page.locator('#glp')).toHaveText('488'); expect(await semana(page, 'Carga de gimnasio')).toBe('≥ 488 | –'); await encaja(page, 'duración y RPE');
  let d = await esperaGuardar(page, x => x.weeks[LUNES].days[2].ses?.[0].rpe === 6.5); expect(d.weeks[LUNES].days[2].ses).toEqual([{id: 'g', k: 'gym', mom: '', rpe: 6.5, time: 4500}]);
  await page.locator('[data-gr="time"]').fill('70'); await page.locator('[data-gr="rpe"]').fill('7'); await expect(page.locator('#glh')).toHaveText('490'); await page.reload(); await page.waitForSelector('.days'); await expect(t).toHaveValue('75'); await expect(page.locator('#glh')).toHaveText('490');
  /* al vaciarlos no queda nada guardado de más */
  for (const f of ['[data-gp="time"]', '[data-gp="rpe"]', '[data-gr="time"]', '[data-gr="rpe"]']) await page.locator(f).fill(''); d = await esperaGuardar(page, x => !x.weeks[LUNES].days[2].ses); await expect(page.locator('#glp')).toHaveText('–');
});
test('al entrar en una casilla se selecciona lo que tiene, sin borrar lo que ya se ha tecleado', async ({page}) => {
  await abreHoy(page, {ruta: '/#semana', reloj: true}); const r = page.locator('[data-gp="rpe"]'); await expect(r).toHaveValue('7'); await r.tap(); await pasa(page, 0.1); await page.keyboard.type('8'); await expect(r).toHaveValue('8');
  await r.fill(''); await r.blur(); await pasa(page, 0.1); await r.focus(); await page.keyboard.type('6'); await pasa(page, 0.1); await page.keyboard.type(',5'); await expect(r).toHaveValue('6,5');
});
test('bloque con carrera y gimnasio: incrementos y descargas por separado, vista previa y resultado', async ({page}) => {
  await abreHoy(page, {ruta: '/#plan'}); await page.locator('[data-act="wmenu"][data-k="2026-12-21"]').tap(); await toca(page, '[data-sa="wblock"]'); await expect(page.locator('#bsgym')).toHaveText('+2,5 % de kg por semana · +1 serie cada 2 semanas · descarga en la 4'); await expect(page.locator('#bsrun')).toHaveText('Sin cambios: se copia igual'); await encaja(page, 'crear bloque');
  await toca(page, '[data-sa="bopen"][data-v="gym"]'); await bl(page, 'gym.kg').fill('5'); await expect(page.locator('#bsgym')).toContainText('+5 % de kg por semana'); await expect(bl(page, 'gym.kg')).toBeFocused(); await encaja(page, 'crear bloque, gimnasio');
  await toca(page, '[data-sa="bopen"][data-v="run"]'); await bl(page, 'run.t.larga.vol').fill('10'); await bl(page, 'run.t.intervalos.rep').fill('1'); await bl(page, 'run.t.intervalos.rit').fill('2'); await expect(page.locator('#kl-larga')).toHaveText(/^1\.ª 15 km a 140–150 ppm · 2\.ª 16,5 km .* · 3\.ª 18 km .* · 4\.ª 19,5 km/); await expect(page.locator('#kl-intervalos')).toContainText('4.ª 11 × 400 m a 3:54 /km');
  /* la descarga de carrera, en otra semana que la de gimnasio; sin tanto por ciento, lo dice */
  await toca(page, '[data-sa="bdes"][data-v="run|3"]'); await expect(page.locator('#ncrun')).toBeVisible(); await expect(page.locator('#kl-larga')).toContainText('3.ª 16,5 km'); await bl(page, 'run.dv').fill('30'); await expect(page.locator('#ncrun')).toBeHidden(); await expect(page.locator('#kl-larga')).toContainText('3.ª 11,6 km'); await expect(page.locator('#kl-larga')).toContainText('4.ª 18 km'); await encaja(page, 'crear bloque, carrera');
  const celdas = async () => { const c = await page.locator('#bpv .pv > *').allInnerTexts(), n = 5; return Array.from({length: c.length / n}, (_, i) => c.slice(i * n, i * n + n).join(' ').replace(/\s+/g, ' ')); }, previa = await celdas(); expect(previa.length).toBe(5); expect(previa[1]).toMatch(/^1 21 dic 22,6 12 /); await expect(page.locator('#bpv .d')).toHaveCount(3);
  await toca(page, '[data-sa="bgo"]'); await expect(hoja(page)).toHaveCount(0); await expect(page.locator('#toast')).toHaveText('Bloque creado');
  const d = await esperaGuardar(page, x => x.weeks['2027-01-11'] && x.cfg.blk?.run?.dv === 30), w = n => d.weeks[['2026-12-21', '2026-12-28', '2027-01-04', '2027-01-11'][n]].days;
  expect([0, 1, 2, 3].map(n => w(n)[5].ses[0].plan[0].p.val)).toEqual([15000, 16500, 11600, 18000]); expect([0, 1, 2, 3].map(n => [w(n)[2].ses[1].plan[1].n, w(n)[2].ses[1].plan[1].p.a])).toEqual([[8, 240], [9, 238], [7, 238], [10, 236]]); expect([0, 1, 2, 3].map(n => [w(n)[2].rows[0].s.length, w(n)[2].rows[0].s[0].kg])).toEqual([[3, 80], [3, 84], [4, 88], [3, 79]]);
  expect(Object.values(d.weeks).map(x => x.blk).filter(Boolean)).toEqual(['1/4', '2/4', '3/4 D', '4/4 D']); expect(d.cfg.blk).toEqual({n: 4, gym: {kg: 5, ser: 1, cada: 2, dur: true, des: [4], ds: 40, dk: 10}, run: {t: {larga: {vol: 10}, intervalos: {rep: 1, cada: 1, rit: 2}}, des: [3], dv: 30}});
  /* lo creado coincide con la vista previa, y la próxima vez salen los mismos valores */
  await page.reload(); await page.waitForSelector('.cal,.cw'); await page.locator('[data-act="wmenu"][data-k="2026-12-21"]').tap(); await toca(page, '[data-sa="wblock"]'); expect(await celdas()).toEqual(previa); await expect(page.locator('#bsrun')).toHaveText('Tirada larga +10 % · Intervalos +1 rep. por semana, −2 s/km · descarga en la 3'); await expect(hoja(page)).toContainText('3 ya tienen datos y se sustituirán');
});
test('un bloque no borra semanas entrenadas sin preguntar', async ({page}) => {
  const d0 = datos(); d0.weeks['2026-12-28'] = JSON.parse(JSON.stringify(d0.weeks[LUNES])); d0.weeks['2026-12-28'].days[5].ses[0].real = {dist: 15000, time: 5200, hr: '', rpe: 5, nota: ''}; await abreHoy(page, {ruta: '/#plan', datos: d0});
  await page.locator('[data-act="wmenu"][data-k="2026-12-21"]').tap(); await toca(page, '[data-sa="wblock"]'); await expect(hoja(page)).toContainText('1 ya tiene datos y se sustituirá, 1 con entrenamientos hechos'); await toca(page, '[data-sa="bgo"]'); await expect(hoja(page).locator('h2')).toContainText('Hay semanas ya entrenadas'); await encaja(page, 'confirmar'); await toca(page, '.sheet .opt', 1); await expect(page.locator('#bpv')).toBeVisible(); await toca(page, '.sheet .btn[data-sa="close"]'); await expect(hoja(page)).toHaveCount(0);
  await page.waitForTimeout(500); expect((await guardado(page)).weeks['2026-12-28']).toEqual(d0.weeks['2026-12-28']);
});
test('carga semanal en Progresiones', async ({page}) => {
  const d0 = datos(); d0.weeks['2026-12-14'].days[2].ses = [{id: 'g', k: 'gym', mom: '', time: 3600, rpe: 7, real: {ini: '', time: 3000, rpe: 8}}, {...CASO(), id: 'a1', real: {dist: 7600, time: 2400, hr: '', rpe: 7, nota: ''}}]; d0.weeks['2026-12-14'].days[4] = {type: 'Descanso', rows: null}; await abreHoy(page, {ruta: '/#progresiones', datos: d0});
  await toca(page, '[data-act="pgtoggle"][data-v="load"]'); const f = page.locator('.acc .row2', {hasText: 'Programada'}); await expect(f).toHaveText([/Programada ≥ 1125 · Completada –$/, /Programada 694 · Completada 680\s*98 %$/]); await encaja(page, 'carga semanal'); await toca(page, '[data-act="pglm"][data-v="run"]'); await expect(f.last()).toContainText('Programada 274 · Completada 280'); await toca(page, '[data-act="pglm"][data-v="gym"]'); await expect(f.last()).toContainText('Programada 420 · Completada 400'); await encaja(page, 'carga semanal, gimnasio');
});
test('si cambia el día con la app abierta, «Hoy» pasa al nuevo; mientras se escribe, espera', async ({page}) => {
  await abreHoy(page, {hoy: '2026-12-23T23:58:00', reloj: true}); await expect(page.locator('.hc')).toHaveCount(2); await toca(page, '[data-ses="c1"] [data-act="reg"]'); await hoja(page).locator('[data-real="dist"]').fill('7');
  await bloquea(page, 300); await vuelve(page); await hoja(page).locator('[data-real="dist"]').fill('7,6'); await toca(page, '.sheet .btn[data-sa="close"]');
  await expect(page.locator('#top')).toContainText('Jueves, 24 de diciembre'); await expect(page.locator('.hoy')).toContainText('Día libre'); await encaja(page, 'día libre'); await sueltas(page); await pasa(page, 2); const d = await esperaGuardar(page, x => x.weeks[LUNES].days[2].ses[1].real?.dist === 7600); expect(d.weeks[LUNES].days[3].ses).toBe(undefined);
});
test('si cambia el día mientras escribes en Semana, lo escrito se queda en su día', async ({page}) => {
  await abreHoy(page, {ruta: '/#semana', hoy: '2026-12-23T23:58:00', reloj: true}); const r = page.locator('[data-gp="rpe"]'); await r.fill('8'); await bloquea(page, 300); await vuelve(page); await r.fill('8,5'); await r.blur(); await pasa(page, 2);
  const d = await esperaGuardar(page, x => x.weeks[LUNES].days[2].ses[0].rpe === 8.5); expect(d.weeks[LUNES].days[3].ses).toBe(undefined); await pestana(page, 'hoy'); await expect(page.locator('#top')).toContainText('Jueves, 24 de diciembre');
});
test('desde «Hoy» se añaden, mueven y quitan sesiones', async ({page}) => {
  await page.setViewportSize({width: 375, height: 553}); await abreHoy(page); await toca(page, '.btn[data-act="addses"]'); await toca(page, '[data-sa="newrun"][data-v="libre"]'); await page.locator('#rn').fill('Trote con el club'); await toca(page, '[data-sa="runsave"]'); await expect(page.locator('.hc')).toHaveCount(3); await expect(page.locator('.hc').nth(1)).toContainText('Trote con el club'); await expect(page.locator('.tab[aria-current=page]')).toHaveText('Hoy');
  /* la tarjeta nueva queda a la vista, debajo de la cabecera */
  const y = await page.locator('.hc').nth(1).evaluate(e => [e.getBoundingClientRect().top, document.querySelector('#top').getBoundingClientRect().bottom, e.querySelector('[data-act="reg"]').getBoundingClientRect().bottom, document.querySelector('#tabs').getBoundingClientRect().top]); expect(y[0]).toBeGreaterThanOrEqual(y[1]); expect(y[2]).toBeLessThan(y[3]);
  await toca(page, '[data-ses="g"] [data-act="daymenu"]'); await encaja(page, 'menú de la sesión'); await toca(page, '[data-sa="smom"][data-v="pm"]'); await expect(tarjeta(page, 'g')).toContainText('Tarde · Gimnasio');
  await toca(page, '.sheet h2 [data-sa="close"]'); await toca(page, '[data-ses="c1"] [data-act="daymenu"]'); await toca(page, '[data-sa="sesdel"]'); await toca(page, '.sheet .opt', 0); await expect(tarjeta(page, 'c1')).toHaveCount(0); await esperaGuardar(page, x => x.weeks[LUNES].days[2].ses.map(s => s.k + (s.mom || '')).sort().join() === 'gympm,run');
});
test('abrir «Hoy» y mirar no escribe nada', async ({page}) => {
  await abreHoy(page); const a = JSON.stringify(await guardado(page)); for (const t of ['semana', 'plan', 'progreso', 'progresiones', 'biblioteca', 'hoy']) await pestana(page, t); await toca(page, '[data-ses="c1"] [data-act="reg"]'); await toca(page, '[data-act="ztopen"]'); await toca(page, '.sheet .btn[data-sa="close"]'); await pestana(page, 'plan'); await toca(page, '[data-act="newblock"]'); await toca(page, '[data-sa="bopen"][data-v="run"]'); await toca(page, '.sheet .btn[data-sa="close"]'); await page.waitForTimeout(800); expect(JSON.stringify(await guardado(page))).toBe(a);
});
