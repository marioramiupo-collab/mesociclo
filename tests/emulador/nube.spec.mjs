// Guardado en la cuenta, con Firebase simulado en este equipo (proyecto «demo-», que no existe en internet).
// Las cuentas y los datos son inventados. Cada prueba usa una cuenta distinta.
import {test, expect, escribe, lee, semanas, cuenta, toca, dia, guardado, carrera, carreras, copias, HOY_LUNES, mas, antiguos, deFase1, deFase2, deFase3, siembra, foto, copia,
  entrena, conocidos, planeado, registra, HOY_I, sesion, zonas, ZT} from './ayuda.mjs';

for (const [formato, datos, n] of [['antiguos', antiguos, 1], ['de la fase 1', deFase1, 1], ['de la fase 2', deFase2, 1], ['de la fase 3', deFase3, 0]]) test('abrir la app con datos ' + formato + ' no escribe nada en la cuenta' + (n ? ', y hace la copia previa' : ', y no hace falta copia previa'), async ({abre, yo}) => {
  const d = await siembra(yo.uid, datos()), antes = await foto(yo.uid, d), p = await abre();
  await expect.poll(async () => (await copias(p)).length, {timeout: 8000}).toBe(n); await p.waitForTimeout(2500); for (const t of ['hoy', 'plan', 'progreso', 'progresiones', 'biblioteca', 'semana']) await toca(p, `[data-tab="${t}"]`); await p.waitForTimeout(800);
  expect(await foto(yo.uid, d)).toBe(antes);
  const [c] = await copias(p); expect(!!c).toBe(!!n); if (!n) return; expect(Object.keys(c.docs).sort()).toEqual(['cfg', ...Object.keys(d.weeks)].sort()); expect(c.docs.cfg).toBe(JSON.stringify(d.cfg)); for (const k of Object.keys(d.weeks)) expect(c.docs[k]).toBe(JSON.stringify(d.weeks[k]));
});
test('al editar solo cambia esa semana, y los datos siguen ahí al recargar', async ({abre, yo}) => {
  const d = await siembra(yo.uid), p = await abre(); const otras = {weeks: copia(d.weeks)}; delete otras.weeks[HOY_LUNES]; const antes = await foto(yo.uid, otras);
  await carrera(p, 2, 'Rodaje de prueba'); await guardado(p); const w = await lee(yo.uid, HOY_LUNES);
  expect(w.campos).toEqual(['j', 'updated']); expect(w.o.v).toBe(4); expect(carreras(w.o)).toEqual(['2 Rodaje de prueba']); expect(w.o.days.map(x => !!x.u)).toEqual([false, false, true, false, false, false, false]);
  w.o.days.forEach((x, i) => { if (i !== 2) expect(JSON.stringify({type: x.type, rows: x.rows})).toBe(JSON.stringify(d.weeks[HOY_LUNES].days[i])); });
  expect(await foto(yo.uid, otras)).toBe(antes); expect(await semanas(yo.uid)).toEqual(Object.keys(d.weeks).sort());
  await p.reload(); await p.waitForSelector('.days'); await dia(p, 2); await expect(p.locator('.card.run .nm').first()).toContainText('Rodaje de prueba'); await p.waitForTimeout(1500); expect((await copias(p)).length, 'recargar no repite la copia').toBe(1);
  /* se puede descargar en Ajustes y es una copia normal */
  await toca(p, '[data-tab="biblioteca"]'); await toca(p, '[data-act="extab"][data-v="aju"]'); const [b] = await Promise.all([p.waitForEvent('download'), toca(p, '[data-act="bkget"]')]); expect(b.suggestedFilename()).toMatch(/^mesociclo-copia-previa-\d{4}-\d\d-\d\d\.json$/);
  const {readFileSync} = await import('node:fs'), a = JSON.parse(readFileSync(await b.path(), 'utf8')); expect(a.app).toBe('mesociclo'); expect(a.cfg).toEqual(d.cfg); expect(a.weeks).toEqual(d.weeks);
});
test('editar sin conexión: se ve, sobrevive a cerrar la página y se sube al volver la red', async ({abre, yo}) => {
  await siembra(yo.uid); const p = await abre(), ctx = p.context(); await expect.poll(async () => (await copias(p)).length, {timeout: 8000}).toBe(1);
  await ctx.setOffline(true); await carrera(p, 4, 'Sin red'); await expect(p.locator('#sv')).toHaveText('Sin conexión', {timeout: 8000}); await p.locator('[data-real="dist"]').fill('9,8'); await p.waitForTimeout(700);
  expect(carreras((await lee(yo.uid, HOY_LUNES)).o)).toEqual([]);
  await p.close(); await ctx.setOffline(false); const q = await abre('/nube', {ctx}); await dia(q, 4); await toca(q, '.sesb:not(.add)', 1); await expect(q.locator('[data-real="dist"]')).toHaveValue('9,8');
  await expect.poll(async () => carreras((await lee(yo.uid, HOY_LUNES)).o), {timeout: 15000}).toEqual(['4 Sin red']); expect((await lee(yo.uid, HOY_LUNES)).o.days[4].ses.find(s => s.k === 'run').real.dist).toBe(9800); await guardado(q);
});
test('dos dispositivos: lo que cambia uno aparece en el otro', async ({abre, yo}) => {
  await siembra(yo.uid); const movil = await abre(), pc = await abre(); await carrera(movil, 2, 'Desde el móvil'); await dia(pc, 2); await expect(pc.locator('.card.run .nm').first()).toContainText('Desde el móvil', {timeout: 8000});
  await pc.locator('[data-real="time"][data-q="m"]').fill('55'); await pc.locator('#rnota').fill('Apuntado en el ordenador'); await guardado(pc); await toca(movil, '.dp[data-i="2"]'); await expect(movil.locator('#rnota')).toHaveValue('Apuntado en el ordenador', {timeout: 8000}); await expect(movil.locator('[data-real="time"][data-q="m"]')).toHaveValue('55');
});
test('una página con la versión anterior guarda la semana sin las carreras: se recuperan', async ({abre, yo}) => {
  await siembra(yo.uid); const vieja = await abre('/nube-antes'), nueva = await abre(); await carrera(nueva, 0, 'No me borres'); await toca(nueva, '[data-tab="biblioteca"]'); await toca(nueva, '[data-act="extab"][data-v="aju"]'); await toca(nueva, '[data-act="zadd"][data-v="pace"]'); await nueva.locator('[data-zn="pace"][data-f="n"]').fill('Z2'); await guardado(nueva); await toca(nueva, '[data-tab="semana"]');
  await dia(vieja, 0); await vieja.waitForTimeout(1500); await vieja.locator('.sr input[data-f="kg"]').first().fill('111'); await vieja.locator('.sr input[data-f="kg"]').first().blur(); await toca(vieja, '[data-act="mode"][data-m="done"]');
  await expect(nueva.locator('#toast')).toContainText('He recuperado', {timeout: 10000}); await expect.poll(async () => { const w = (await lee(yo.uid, HOY_LUNES)).o; return [w.v, w.days[0].rows[0].s[0].kg, ...carreras(w)]; }, {timeout: 15000}).toEqual([4, 111, '0 No me borres']);
  await expect.poll(async () => { const c = (await lee(yo.uid, 'cfg')).o; return [c.mode, c.run?.zones.pace[0]?.n]; }, {timeout: 15000}).toEqual(['done', 'Z2']);
});
test('volver a la versión anterior: el gimnasio se ve entero y al regresar siguen las carreras', async ({abre, yo}) => {
  await siembra(yo.uid); const p = await abre(), ctx = p.context(); await dia(p, 0); const n0 = await p.locator('.ex').count(); expect(n0).toBeGreaterThan(3); await carrera(p, 0, 'Sigue aquí'); await guardado(p); await p.close();
  const v = await abre('/nube-antes', {ctx}); await dia(v, 0); await expect(v.locator('.ex')).toHaveCount(n0); await v.locator('.sr input[data-f="kg"]').first().fill('77'); await expect(v.locator('#sv')).toHaveText('Guardado ✓', {timeout: 8000}); await v.waitForTimeout(500); expect((await lee(yo.uid, HOY_LUNES)).o.days[0].ses).toBe(undefined); await v.close();
  const n = await abre('/nube', {ctx}); await dia(n, 0); await expect(n.locator('.sesb:not(.add)')).toHaveCount(2); await expect.poll(async () => { const w = (await lee(yo.uid, HOY_LUNES)).o; return [w.days[0].rows[0].s[0].kg, ...carreras(w)]; }, {timeout: 15000}).toEqual([77, '0 Sigue aquí']);
});
/* ---------- gimnasio ---------- */
/* una serie con otro peso, nota, superserie, duración y RPE */
async function entrenaTodo(p) {
  await dia(p, 0); await toca(p, '[data-act="rowmenu"]', 1); await toca(p, '[data-sa="ssjoin"]'); await entrena(p, 0); await toca(p, '#train [data-act="trstep"][data-f="kg"][data-v="-2.5"]'); await toca(p, '[data-act="trnota"]'); await p.locator('#gdia').fill('Hombro cargado'); await p.locator('.sheet [data-ge="rest"][data-q="m"]').fill('2'); await toca(p, '.sheet .btn[data-sa="close"]');
  await toca(p, '#train [data-act="trok"]'); await toca(p, '#train [data-act="trend"]'); await toca(p, '[data-sa="trrpe"][data-v="8"]'); await toca(p, '[data-sa="trsave"]'); await expect(p.locator('#train .tr')).toHaveCount(0);
}
const T100 = {kg: 97.5, reps: 5, done: true, p: {kg: 100, reps: 5}};
const resumen = w => { const d = w.days[0], g = (d.ses || []).find(s => s.id === 'g')?.real; return {v: w.v, serie: (({kg, reps, done, p}) => ({kg, reps, done, p}))(d.rows[0].s[0]), nota: d.rows[0].nota, ss: d.rows.map(r => r.ss || 0), rpe: g?.rpe, min: g ? g.time / 60 >= 1 : false}; };
const TODO = {v: 4, serie: T100, nota: 'Hombro cargado', ss: [0, 1, 1], rpe: 8, min: true};
test('entrenar con la cuenta: se guarda lo programado, lo hecho y el registro, y se ve en otro dispositivo', async ({abre, yo}) => {
  const d = await siembra(yo.uid, conocidos()), p = await abre(), pc = await abre(); await dia(pc, 0); await entrenaTodo(p); await guardado(p); const w = (await lee(yo.uid, HOY_LUNES)).o; expect(resumen(w)).toEqual(TODO); expect((await lee(yo.uid, 'cfg')).o.gym.ex).toEqual({e15: {rest: 120}});
  w.days.forEach((x, i) => { if (i) expect(JSON.stringify({type: x.type, rows: x.rows})).toBe(JSON.stringify(d.weeks[HOY_LUNES].days[i])); });
  await expect(pc.locator('.ex').first()).toContainText('Nota: Hombro cargado', {timeout: 8000}); await expect(pc.locator('.ex').first()).toContainText('Programado: 2 × 100 kg × 5'); await expect(pc.locator('#main [data-gr="rpe"]')).toHaveValue('8'); await expect(pc.locator('.ssg .ex')).toHaveCount(2);
  /* lo que se corrige en el ordenador llega al móvil */
  await pc.locator('#main [data-gr="time"]').fill('63'); await guardado(pc); await expect(p.locator('#main [data-gr="time"]')).toHaveValue('63', {timeout: 8000});
});
test('entrenar sin conexión: se sigue tras cerrar la página y se sube al volver la red', async ({abre, yo}) => {
  await siembra(yo.uid, conocidos()); const p = await abre(), ctx = p.context(); await expect.poll(async () => (await copias(p)).length, {timeout: 8000}).toBe(1); await entrena(p, 0); await ctx.setOffline(true); await toca(p, '#train [data-act="trstep"][data-f="kg"][data-v="2.5"]'); await toca(p, '#train [data-act="trok"]'); await expect(p.locator('.trq h2')).toHaveText('Serie 2 de 2'); await p.waitForTimeout(900); expect((await lee(yo.uid, HOY_LUNES)).o.v).toBe(undefined);
  await p.close(); await ctx.setOffline(false); const q = await abre('/nube', {ctx, espera: '#train .tr'}); await expect(q.locator('.trq h2')).toHaveText('Serie 2 de 2'); await expect(q.locator('#trel')).toContainText('1 de 5 series'); await toca(q, '#train [data-act="trok"]');
  await expect.poll(async () => { const s = (await lee(yo.uid, HOY_LUNES)).o.days[0].rows[0].s; return s.map(t => [t.kg, t.done, t.p?.kg]); }, {timeout: 15000}).toEqual([[102.5, true, 100], [100, true, 100]]);
});
test('una página de la versión en uso guarda la semana sin lo del gimnasio: se recupera', async ({abre, yo}) => {
  await siembra(yo.uid, conocidos()); const vieja = await abre('/nube-antes'), nueva = await abre(); await entrenaTodo(nueva); await guardado(nueva); await dia(vieja, 0); await expect(vieja.locator('.sr input[data-f="kg"]').first()).toHaveValue('97.5', {timeout: 8000});
  await vieja.locator('.sr input[data-f="reps"]').nth(1).fill('4'); await vieja.locator('.sr input[data-f="reps"]').nth(1).blur(); await toca(vieja, '[data-act="mode"][data-m="done"]'); await expect(nueva.locator('#toast')).toContainText('He recuperado', {timeout: 10000});
  await expect.poll(async () => { const w = (await lee(yo.uid, HOY_LUNES)).o; return [resumen(w), w.days[0].rows[0].s[1].reps]; }, {timeout: 15000}).toEqual([TODO, 4]); await expect.poll(async () => { const c = (await lee(yo.uid, 'cfg')).o; return [c.mode, c.gym?.ex]; }, {timeout: 15000}).toEqual(['done', {e15: {rest: 120}}]);
});
test('volver a la versión en uso: se ve lo hecho y, al regresar, vuelve lo programado, las notas y el registro', async ({abre, yo}) => {
  await siembra(yo.uid, conocidos()); const p = await abre(), ctx = p.context(); await entrenaTodo(p); await guardado(p); await p.close();
  const v = await abre('/nube-antes', {ctx}); await dia(v, 0); await expect(v.locator('.sr input[data-f="kg"]').first()).toHaveValue('97.5'); await expect(v.locator('.sr').first()).toHaveClass(/done/); await v.locator('.sr input[data-f="kg"]').nth(1).fill('101'); await expect(v.locator('#sv')).toHaveText('Guardado ✓', {timeout: 8000}); await v.waitForTimeout(500); expect(resumen((await lee(yo.uid, HOY_LUNES)).o).nota).toBe(undefined); await v.close();
  const n = await abre('/nube', {ctx}); await expect.poll(async () => { const w = (await lee(yo.uid, HOY_LUNES)).o; return [resumen(w), w.days[0].rows[0].s[1].kg]; }, {timeout: 15000}).toEqual([TODO, 101]); await dia(n, 0); await expect(n.locator('.ex').first()).toContainText('Nota: Hombro cargado');
});
for (const [n, datos] of [[1, deFase1], [2, deFase2]]) test('una página de la fase ' + n + ' abierta a la vez avisa y no escribe encima', async ({abre, yo}) => {
  await siembra(yo.uid, conocidos(datos())); const f1 = await abre('/nube-fase' + n), nueva = await abre(); await dia(f1, 0); await entrena(nueva, 0); await toca(nueva, '#train [data-act="trok"]'); await expect(f1.locator('.sheet h2')).toContainText('Hay una versión más nueva', {timeout: 10000}); await guardado(nueva); const antes = (await lee(yo.uid, HOY_LUNES)).j;
  await toca(f1, '.sheet h2 [data-sa="close"]'); await f1.locator('.sr input[data-f="kg"]').first().fill('55'); await f1.waitForTimeout(1500); expect((await lee(yo.uid, HOY_LUNES)).j).toBe(antes);
});
/* ---------- planificación y carga ---------- */
test('registrar desde «Hoy»: llega a la cuenta y al otro dispositivo, y cada uno puede corregirlo', async ({abre, yo}) => {
  const d = await siembra(yo.uid, planeado()), p = await abre('/nube', {espera: '.hoy'}), pc = await abre('/nube', {espera: '.hoy'}); await registra(p); await guardado(p); const w = (await lee(yo.uid, HOY_LUNES)).o; expect(w.v).toBe(4); expect(zonas(w)).toEqual(ZT); expect(sesion(w, 'g')).toEqual({id: 'g', k: 'gym', mom: 'am', rpe: 7, time: 3600});
  w.days.forEach((x, i) => { if (i !== HOY_I) expect(JSON.stringify({type: x.type, rows: x.rows})).toBe(JSON.stringify(d.weeks[HOY_LUNES].days[i])); }); await expect(pc.locator('[data-ses="c1"] .cmp')).toContainText('280', {timeout: 8000}); await expect(pc.locator('.wsm')).toContainText('25:00');
  await toca(pc, '[data-ses="g"] [data-act="hedit"]'); await pc.locator('[data-gp="rpe"]').fill('8'); await guardado(pc); await expect(p.locator('[data-ses="g"] .wsum')).toContainText('480', {timeout: 8000}); expect(zonas((await lee(yo.uid, HOY_LUNES)).o)).toEqual(ZT);
});
test('registrar desde «Hoy» sin conexión: sobrevive a cerrar la página y se sube al volver la red', async ({abre, yo}) => {
  await siembra(yo.uid, planeado()); const p = await abre('/nube', {espera: '.hoy'}), ctx = p.context(); await p.waitForTimeout(800); await ctx.setOffline(true); await registra(p); await expect(p.locator('#sv')).toHaveText('Sin conexión', {timeout: 8000}); expect(zonas((await lee(yo.uid, HOY_LUNES)).o)).toEqual([]);
  await p.close(); await ctx.setOffline(false); const q = await abre('/nube', {ctx, espera: '.hoy'}); await expect(q.locator('[data-ses="c1"] .hok')).toBeVisible(); await expect.poll(async () => zonas((await lee(yo.uid, HOY_LUNES)).o), {timeout: 15000}).toEqual(ZT); await guardado(q);
});
/* crea desde esta semana un bloque de tres, con las series subiendo de una en una */
async function bloque(p) {
  await toca(p, '[data-tab="plan"]'); await p.locator(`[data-act="wmenu"][data-k="${HOY_LUNES}"]`).tap(); await toca(p, '[data-sa="wblock"]'); await toca(p, '[data-sa="bn"][data-v="-1"]'); await toca(p, '[data-sa="bopen"][data-v="run"]'); await p.locator('[data-bl="run.t.intervalos.rep"]').fill('1'); await toca(p, '[data-sa="bgo"]'); await expect(p.locator('.sheet')).toHaveCount(0);
}
const DOS = [mas(HOY_LUNES, 7), mas(HOY_LUNES, 14)], reps = async uid => { const l = []; for (const k of DOS) { const x = await lee(uid, k); l.push(x && sesion2(x.o)?.plan[1].n); } return l; }, sesion2 = w => w.days[HOY_I].ses?.find(s => s.k === 'run');
test('crear un bloque: cada semana se guarda en su documento, y sin conexión se sube después', async ({abre, yo}) => {
  const d = await siembra(yo.uid, planeado()), p = await abre(); await p.waitForTimeout(500); await p.context().setOffline(true); await bloque(p); await p.waitForTimeout(900); expect(await reps(yo.uid)).toEqual([null, null]); await p.context().setOffline(false);
  await expect.poll(() => reps(yo.uid), {timeout: 20000}).toEqual([9, 10]); await guardado(p); expect(await semanas(yo.uid)).toEqual([...Object.keys(d.weeks), ...DOS].sort()); expect((await lee(yo.uid, DOS[1])).o.blk).toBe('3/3 D'); await expect.poll(async () => (await lee(yo.uid, 'cfg')).o.blk?.run.t).toEqual({intervalos: {rep: 1, cada: 1}});
});
test('una página de la versión en uso guarda la semana sin lo planificado: se recupera', async ({abre, yo}) => {
  await siembra(yo.uid, planeado()); const vieja = await abre('/nube-antes'), nueva = await abre('/nube', {espera: '.hoy'}); await registra(nueva); await bloque(nueva); await guardado(nueva); await dia(vieja, HOY_I); await vieja.waitForTimeout(1500);
  await vieja.locator('.sr input[data-f="reps"]').nth(1).fill('4'); await vieja.locator('.sr input[data-f="reps"]').nth(1).blur(); await toca(vieja, '[data-act="mode"][data-m="done"]'); await expect(nueva.locator('#toast')).toContainText('He recuperado', {timeout: 10000});
  await expect.poll(async () => { const w = (await lee(yo.uid, HOY_LUNES)).o, c = (await lee(yo.uid, 'cfg')).o; return [w.v, w.days[HOY_I].rows[0].s[1].reps, zonas(w), sesion(w, 'g')?.time, c.mode, c.blk?.run.t]; }, {timeout: 15000}).toEqual([4, 4, ZT, 3600, 'done', {intervalos: {rep: 1, cada: 1}}]);
});
test('restaurar una copia antigua conservando las carreras', async ({abre, yo}) => {
  const d = await siembra(yo.uid), p = await abre(); await carrera(p, 1, 'Se queda'); await guardado(p); await toca(p, '[data-tab="biblioteca"]'); await toca(p, '[data-act="extab"][data-v="aju"]');
  await p.locator('#imp').setInputFiles({name: 'copia.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({app: 'mesociclo', v: 1, cfg: d.cfg, weeks: d.weeks}))}); await expect(p.locator('.sheet')).toContainText('tienes 1 carrera que la copia no incluye'); await toca(p, '.sheet .opt', 0); await guardado(p);
  const w = (await lee(yo.uid, HOY_LUNES)).o; expect(carreras(w)).toEqual(['1 Se queda']); expect(JSON.stringify(w.days[1].rows)).toBe(JSON.stringify(d.weeks[HOY_LUNES].days[1].rows));
});
test('cerrar sesión no deja nada de la cuenta en el dispositivo', async ({abre, yo}) => {
  await siembra(yo.uid, conocidos()); const p = await abre(); await carrera(p, 2, 'Privado'); await entrena(p, 0); await toca(p, '#train [data-act="trok"]'); await toca(p, '[data-act="trmin"]'); await toca(p, '[data-tab="plan"]'); await toca(p, '[data-act="newblock"]'); await toca(p, '[data-sa="bn"][data-v="-1"]'); await toca(p, '[data-sa="bgo"]'); await guardado(p); expect(await p.evaluate(() => [localStorage.getItem('mesociclo.entreno'), Object.keys(localStorage).find(k => k.endsWith('.blk'))].every(Boolean))).toBe(true); await toca(p, '[data-tab="biblioteca"]'); await toca(p, '[data-act="extab"][data-v="aju"]'); await toca(p, '[data-act="logout"]'); await p.waitForSelector('#fbgo', {timeout: 15000});
  expect(await copias(p)).toEqual([]); expect(await p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('mesociclo')))).toEqual([]); expect(carreras((await lee(yo.uid, HOY_LUNES)).o)).toEqual(['2 Privado']);
});
test('si los datos son de una versión más nueva, avisa y no escribe', async ({abre, yo}) => {
  const d = await siembra(yo.uid), p = await abre(); await escribe(yo.uid, 'cfg', {...d.cfg, v: 9, futuro: true}); await expect(p.locator('.sheet h2')).toContainText('Hay una versión más nueva', {timeout: 8000}); const antes = await foto(yo.uid, d);
  await toca(p, '.sheet h2 [data-sa="close"]'); await dia(p, 0); await p.locator('.sr input[data-f="kg"]').first().fill('123'); await p.waitForTimeout(1500); expect(await foto(yo.uid, d)).toBe(antes); await expect(p.locator('#sv')).toHaveText('Sin guardar');
  await p.reload(); await expect(p.locator('#main')).toContainText('versión más nueva de la app', {timeout: 10000}); expect(await foto(yo.uid, d)).toBe(antes);
});
test('si el navegador no deja hacer la copia previa, pide descargarla y hasta entonces no escribe', async ({abre, yo}) => {
  const d = await siembra(yo.uid), antes = await foto(yo.uid, d), p = await abre('/nube', {antesDe: () => { const f = IDBFactory.prototype.open; IDBFactory.prototype.open = function (n, v) { if (n === 'mesociclo-copias') throw new Error('bloqueado'); return v === undefined ? f.call(this, n) : f.call(this, n, v); }; }});
  await p.waitForTimeout(1500); await expect(p.locator('.sheet'), 'sin nada que guardar no molesta').toHaveCount(0); await carrera(p, 2, 'Espera'); await expect(p.locator('.sheet h2')).toContainText('Copia antes de guardar', {timeout: 8000}); await expect(p.locator('#sv')).toHaveText('Sin guardar'); expect(await foto(yo.uid, d)).toBe(antes);
  const [b] = await Promise.all([p.waitForEvent('download'), toca(p, '.sheet .opt', 0)]); const {readFileSync} = await import('node:fs'); expect(JSON.parse(readFileSync(await b.path(), 'utf8')).weeks).toEqual(d.weeks);
  await expect.poll(async () => carreras((await lee(yo.uid, HOY_LUNES)).o), {timeout: 8000}).toEqual(['2 Espera']); await guardado(p); await expect(p.locator('.sheet')).toHaveCount(0);
});
test('datos de antes de iniciar sesión: se suben a una cuenta nueva y se ofrecen en una que ya tiene', async ({abre, yo}) => {
  const d = antiguos(), local = JSON.stringify(d), poner = t => { if (!localStorage.getItem('ya')) { localStorage.setItem('ya', '1'); localStorage.setItem('mesociclo.v1', t); } }, p = await abre('/nube', {antesDe: poner, dato: local}); await guardado(p); expect(await semanas(yo.uid)).toEqual(Object.keys(d.weeks).sort());
  const w = (await lee(yo.uid, HOY_LUNES)).o; expect(JSON.stringify(w.days.map(x => ({type: x.type, rows: x.rows})))).toBe(JSON.stringify(d.weeks[HOY_LUNES].days)); await expect.poll(() => p.evaluate(() => localStorage.getItem('mesociclo.v1'))).toBe(null);
  /* segundo navegador con una semana más y otra repetida */
  const e = copia(d), nueva = mas(HOY_LUNES, 7); e.weeks = {[HOY_LUNES]: d.weeks[HOY_LUNES], [nueva]: d.weeks[HOY_LUNES]}; const q = await abre('/nube', {antesDe: poner, dato: JSON.stringify(e)}); await expect(q.locator('.sheet')).toContainText('guarda 2 semanas con datos de antes de iniciar sesión', {timeout: 8000}); await toca(q, '.sheet .opt', 0); await expect.poll(async () => (await semanas(yo.uid)).includes(nueva), {timeout: 8000}).toBe(true);
});
test('cuenta nueva: empieza con los valores por defecto y sin zonas', async ({abre, yo}) => {
  const p = await abre(); await guardado(p); const c = (await lee(yo.uid, 'cfg')).o; expect(c.v).toBe(6); expect(c.blk).toEqual({n: 4, gym: {kg: 2.5, ser: 1, cada: 2, dur: true, des: [4], ds: 40, dk: 10}, run: {t: {}, des: [], dv: ''}}); expect(c.run).toEqual({zones: {pace: [], hr: []}, tpl: []}); expect(c.gym).toEqual({rest: '', son: true, vib: true, luz: false, esc: 'rpe', ex: {}}); expect(await semanas(yo.uid)).toEqual([]); expect(await copias(p)).toEqual([]);
});
test('otra cuenta no ve estos datos', async ({abre, yo, browser}) => {
  await siembra(yo.uid); const otra = await cuenta('intruso-' + yo.uid); const ctx = await browser.newContext(), p = await ctx.newPage(); await p.goto('/nube#semana'); await p.waitForSelector('#fbgo'); await p.evaluate(id => firebase.auth().signInWithCredential(firebase.auth.GoogleAuthProvider.credential(id)).then(() => 1), otra.id); await p.waitForSelector('.days');
  expect(await p.evaluate(uid => firebase.firestore().doc('data/users/' + uid + '/app').get().then(() => 'leído', e => e.code), yo.uid)).toBe('permission-denied'); await ctx.close();
});
