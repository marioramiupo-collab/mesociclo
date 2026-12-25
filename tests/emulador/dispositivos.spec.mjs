// La app instalada sin cobertura, y varios dispositivos y ventanas que cambian lo mismo. Con Firebase simulado en este equipo.
// Cada «aparato» tiene su propia conexión, que se corta o se deja colgada sin que el navegador lo sepa, como pasa en la calle.
import {test, expect, lee, semanas, copias, suspende, toca, dia, guardado, carrera, carreras, siembra, foto, conocidos, planeado, registra, entrena, HOY_LUNES, HOY_I, mas, zonas, sesion, ZT} from './ayuda.mjs';

const semana = async yo => (await lee(yo.uid, HOY_LUNES)).o, OTRO = (HOY_I + 2) % 7, OTRO2 = (HOY_I + 4) % 7;
const pendientes = p => p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('mesociclo.pend.')).length);
/* en la calle, al volver la cobertura el móvil lo dice o se vuelve a mirar la app: aquí se le da el mismo aviso */
const vuelve = async (m, ...pp) => { m.red('bien'); for (const p of pp) await p.evaluate(() => window.dispatchEvent(new Event('online'))); };
const ajustes = async p => { await toca(p, '[data-tab="biblioteca"]'); await toca(p, '[data-act="extab"][data-v="aju"]'); };
const T = {timeout: 25000};
/* la carrera de ese día, aunque también haya gimnasio */
const ve = (p, i, nombre) => expect(async () => { await dia(p, i); const b = p.locator('.sesb:not(.add)'); if (await b.count() > 1) await b.last().tap(); await expect(p.locator('.card.run .nm').first()).toContainText(nombre, {timeout: 800}); }).toPass(T);

for (const red of ['apagada', 'colgada']) test('instalada, con la red ' + red + ': abre, deja registrar, sobrevive a cerrarla y se sube sola al volver', async ({aparato, yo}) => {
  const d = await siembra(yo.uid, planeado()), antes = await foto(yo.uid, d), m = await aparato(); let p = await m.estrena('.hoy'); m.red(red);
  let t = Date.now(); await p.reload(); await p.waitForSelector('.hoy'); expect(Date.now() - t, 'tarda en abrir').toBeLessThan(5000); await registra(p); await expect(p.locator('#sv')).toHaveText('Sin conexión', {timeout: 8000}); await p.close();
  t = Date.now(); p = await m.abre('.hoy'); expect(Date.now() - t, 'tarda en volver a abrir').toBeLessThan(5000); await expect(p.locator('[data-ses="c1"] .hok')).toBeVisible(); for (const x of ['semana', 'plan', 'progreso', 'progresiones', 'biblioteca', 'hoy']) await toca(p, `[data-tab="${x}"]`);
  await ajustes(p); await expect(p.locator('#acctsync')).toContainText('guardados en este dispositivo y se subirán solos'); await expect(p.locator('#appc')).toContainText('Se abre sin conexión'); expect(await foto(yo.uid, d), 'aún no ha llegado nada').toBe(antes);
  await vuelve(m, p); await expect.poll(async () => zonas(await semana(yo)), T).toEqual(ZT); await guardado(p); await expect.poll(() => pendientes(p)).toBe(0);
});
/* la clave de acceso dura una hora: así queda la app si se abre al día siguiente */
const claveVieja = p => p.evaluate(() => new Promise((ok, ko) => { const o = indexedDB.open('firebaseLocalStorageDb'); o.onerror = () => ko(o.error); o.onsuccess = () => { const t = o.result.transaction('firebaseLocalStorage', 'readwrite'), s = t.objectStore('firebaseLocalStorage'), q = s.getAll(); let n = 0;
  q.onsuccess = () => q.result.forEach(x => { if (x.value?.stsTokenManager) { x.value.stsTokenManager.expirationTime = Date.now() - 1000; s.put(x); n++; } }); t.oncomplete = () => { o.result.close(); ok(n); }; }; }));
test('al día siguiente, con la clave de acceso caducada y sin cobertura, abre igual y después sube', async ({aparato, yo}) => {
  await siembra(yo.uid, conocidos()); const m = await aparato(); let p = await m.estrena(); m.red('colgada'); expect(await claveVieja(p)).toBe(1); await p.close(); const t = Date.now(); p = await m.abre(); expect(Date.now() - t).toBeLessThan(5000);
  await carrera(p, OTRO, 'Al día siguiente'); await p.waitForTimeout(500); await vuelve(m, p); await expect.poll(async () => carreras(await semana(yo)), T).toEqual([OTRO + ' Al día siguiente']); await guardado(p);
});
test('la cuenta cierra la sesión con cambios sin subir: al volver a entrar siguen ahí y se suben', async ({aparato, yo}) => {
  await siembra(yo.uid, conocidos()); const m = await aparato(); let p = await m.estrena(); m.red('apagada'); await carrera(p, OTRO, 'No me pierdas'); await p.waitForTimeout(500); await claveVieja(p); await p.close(); await suspende(yo.uid, true); m.red('bien');
  p = await m.abre(null); await expect(p.locator('#fbleft')).toContainText('hay cambios sin subir', {timeout: 20000}); expect(carreras(await semana(yo))).toEqual([]); expect(await pendientes(p)).toBe(1); await suspende(yo.uid, false); await p.close();
  p = await m.abre(); await expect.poll(async () => carreras(await semana(yo)), T).toEqual([OTRO + ' No me pierdas']); await ve(p, OTRO, 'No me pierdas'); await guardado(p);
});
test('la cuenta cierra la sesión sin nada pendiente: lo dice al volver a la app y también al abrirla', async ({aparato, yo}) => {
  await siembra(yo.uid, conocidos()); const m = await aparato(); let p = await m.estrena(); await suspende(yo.uid, true);
  await p.evaluate(() => { firebase.auth().currentUser._delegate.stsTokenManager.expirationTime = 0; document.dispatchEvent(new Event('visibilitychange')); }); /* más de una hora después */
  await expect(p.locator('#fbgo')).toBeVisible({timeout: 20000}); await expect(p.locator('#fbleft')).toHaveCount(0); await p.close();
  await suspende(yo.uid, false); await (await m.abre()).close(); await suspende(yo.uid, true); p = await m.abre(null); await expect(p.locator('#fbgo')).toBeVisible({timeout: 20000});
});
test('si Google no reconoce la clave pero la sesión sigue valiendo, no se cierra', async ({aparato, yo}) => {
  await siembra(yo.uid, conocidos()); const m = await aparato(); await (await m.estrena()).close();
  await m.ctx.addInitScript(() => { const f = window.fetch; window.vistas = 0; window.fetch = function (q) { if (!/accounts:lookup/.test(String(q?.url || q))) return f.apply(window, arguments); window.vistas++; return Promise.resolve(new Response('{"error":{"code":400,"message":"TOKEN_EXPIRED"}}', {status: 400, headers: {'Content-Type': 'application/json'}})); }; });
  const p = await m.abre(); await expect.poll(() => p.evaluate(() => window.vistas)).toBe(1); await carrera(p, OTRO, 'Sigo dentro'); await expect.poll(async () => carreras(await semana(yo)), T).toEqual([OTRO + ' Sigo dentro']); await guardado(p); await expect(p.locator('#fbgo')).toHaveCount(0);
});
test('entrenar una sesión entera sin cobertura, con el móvil cerrándose a medias', async ({aparato, yo}) => {
  await siembra(yo.uid, conocidos()); const m = await aparato(); let p = await m.estrena(); m.red('colgada'); await entrena(p, 0); await toca(p, '#train [data-act="trok"]'); await expect(p.locator('.trq h2')).toHaveText('Serie 2 de 2'); await p.close();
  p = await m.abre('#train .tr'); await expect(p.locator('.trq h2')).toHaveText('Serie 2 de 2'); for (let i = 0; i < 4; i++) await toca(p, '#train [data-act="trok"]'); await expect(p.locator('#trel')).toContainText('5 de 5 series'); await toca(p, '#train [data-act="trend"]'); await toca(p, '[data-sa="trrpe"][data-v="8"]'); await toca(p, '[data-sa="trsave"]'); await p.waitForTimeout(300); await expect(p.locator('.dp[data-i="0"]'), 'vuelve a su día').toHaveAttribute('aria-pressed', 'true');
  await vuelve(m, p); await expect.poll(async () => { const x = (await semana(yo)).days[0]; return [x.rows.flatMap(r => r.s).filter(s => s.done).length, x.ses?.find(s => s.id === 'g')?.real?.rpe]; }, T).toEqual([5, 8]); await guardado(p);
});
test('dos dispositivos sin conexión en días distintos y en los ajustes: al volver están los cambios de los dos', async ({aparato, yo}) => {
  await siembra(yo.uid, conocidos()); const a = await aparato(), b = await aparato(), p = await a.estrena(), q = await b.estrena(); a.red('apagada'); b.red('colgada');
  await carrera(p, OTRO, 'Del móvil'); await ajustes(p); await toca(p, '[data-act="zadd"][data-v="hr"]'); await p.locator('[data-zn="hr"][data-f="n"]').fill('Z2'); await p.locator('[data-zn="hr"][data-f="n"]').blur();
  await carrera(q, OTRO2, 'Del ordenador'); await toca(q, '[data-act="mode"][data-m="done"]'); await p.waitForTimeout(600); await vuelve(a, p); await guardado(p); expect(carreras(await semana(yo))).toEqual([OTRO + ' Del móvil']);
  await vuelve(b, q); const todas = [OTRO + ' Del móvil', OTRO2 + ' Del ordenador'].sort(); await expect.poll(async () => carreras(await semana(yo)).sort(), T).toEqual(todas); await expect.poll(async () => { const c = (await lee(yo.uid, 'cfg')).o; return [c.mode, c.run?.zones.hr[0]?.n]; }, T).toEqual(['done', 'Z2']);
  await expect(q.locator('#toast')).toContainText('He juntado los cambios'); await toca(p, '[data-tab="semana"]'); await ve(p, OTRO2, 'Del ordenador'); await ve(q, OTRO, 'Del móvil'); await guardado(p); await guardado(q);
});
test('el mismo día en los dos: series de uno, series y carrera del otro, y las dos notas', async ({aparato, yo}) => {
  await siembra(yo.uid, conocidos()); const a = await aparato(), b = await aparato(), p = await a.estrena(), q = await b.estrena(); a.red('colgada'); b.red('colgada');
  await entrena(p, 0); await toca(p, '#train [data-act="trstep"][data-f="kg"][data-v="-2.5"]'); await toca(p, '[data-act="trnota"]'); await p.locator('#gdia').fill('Hombro cargado'); await toca(p, '.sheet .btn[data-sa="close"]'); await toca(p, '#train [data-act="trok"]'); await toca(p, '[data-act="trmin"]');
  await dia(q, 0); await q.locator('.sr input[data-f="reps"]').nth(1).fill('4'); await q.locator('.sr input[data-f="reps"]').nth(1).blur(); await carrera(q, 0, 'Por la tarde'); await toca(q, '.sesb:not(.add)', 0); await entrena(q, 0); await toca(q, '[data-act="trnota"]'); await q.locator('#gdia').fill('Agarre ancho'); await toca(q, '.sheet .btn[data-sa="close"]'); await toca(q, '[data-act="trmin"]'); await q.waitForTimeout(600);
  await vuelve(b, q); await guardado(q); await vuelve(a, p);
  await expect.poll(async () => { const w = await semana(yo), s = w.days[0].rows[0].s; return [s[0].kg, s[0].done, s[1].reps, s[1].done, w.days[0].rows[0].nota.split('\n').sort(), carreras(w)]; }, T).toEqual([97.5, true, 4, false, ['Agarre ancho', 'Hombro cargado'], ['0 Por la tarde']]);
  await guardado(p); await expect(p.locator('.ex').first()).toContainText('Agarre ancho'); await expect(q.locator('.ex').first()).toContainText('Hombro cargado', T);
});
test('la misma semana nueva creada en los dos: el bloque de uno y la carrera del otro', async ({aparato, yo}) => {
  const d = await siembra(yo.uid, planeado()), a = await aparato(), b = await aparato(), p = await a.estrena(), q = await b.estrena(), sig = mas(HOY_LUNES, 7); a.red('apagada'); b.red('apagada');
  await toca(p, '[data-tab="plan"]'); await p.locator(`[data-act="wmenu"][data-k="${HOY_LUNES}"]`).tap(); await toca(p, '[data-sa="wblock"]'); await toca(p, '[data-sa="bn"][data-v="-1"]'); await toca(p, '[data-sa="bgo"]'); await expect(p.locator('.sheet')).toHaveCount(0);
  await toca(q, '[data-act="wnext"]'); await carrera(q, OTRO, 'Solo en el otro'); await q.waitForTimeout(600); await vuelve(a, p); await guardado(p); await vuelve(b, q);
  await expect.poll(async () => { const w = (await lee(yo.uid, sig))?.o; return w && [w.days[HOY_I].type, !!w.days[HOY_I].ses?.some(s => s.k === 'run' && s.tipo === 'intervalos'), carreras(w).filter(x => /Solo/.test(x)), w.blk]; }, T).toEqual(['Torso', true, [OTRO + ' Solo en el otro'], '2/3']); await guardado(q);
  expect(await semanas(yo.uid)).toEqual([...Object.keys(d.weeks), sig, mas(HOY_LUNES, 14)].sort());
});
test('lo que se apunta antes de que conteste la cuenta no borra lo que había cambiado otro', async ({aparato, yo}) => {
  await siembra(yo.uid, conocidos()); const a = await aparato(), b = await aparato(); let p = await a.estrena(); const q = await b.estrena(); await p.close(); await carrera(q, OTRO, 'Mientras tanto'); await guardado(q);
  a.red('colgada'); p = await a.abre(); await carrera(p, OTRO2, 'Nada más abrir'); await p.waitForTimeout(500); await vuelve(a, p); await expect.poll(async () => carreras(await semana(yo)).sort(), T).toEqual([OTRO + ' Mientras tanto', OTRO2 + ' Nada más abrir'].sort());
  await ve(p, OTRO, 'Mientras tanto'); await guardado(p);
});
test('dos ventanas en el mismo dispositivo: se ven los cambios sin conexión y se suben una vez', async ({aparato, yo}) => {
  await siembra(yo.uid, conocidos()); const m = await aparato(), p = await m.estrena(), q = await m.abre(); m.red('apagada'); await carrera(p, OTRO, 'Primera ventana'); await ve(q, OTRO, 'Primera ventana');
  await carrera(q, OTRO2, 'Segunda ventana'); await ve(p, OTRO2, 'Segunda ventana'); await p.close(); await vuelve(m, q);
  await expect.poll(async () => carreras(await semana(yo)).sort(), T).toEqual([OTRO + ' Primera ventana', OTRO2 + ' Segunda ventana'].sort()); await guardado(q); await expect.poll(() => pendientes(q)).toBe(0);
});
test('cerrar sesión con cambios sin subir: avisa y no los pierde', async ({aparato, yo}) => {
  await siembra(yo.uid, conocidos()); const m = await aparato(), p = await m.estrena(); m.red('apagada'); await carrera(p, OTRO, 'Sin subir'); await ajustes(p); await toca(p, '[data-act="logout"]'); await expect(p.locator('.sheet')).toContainText('Cambios sin subir', {timeout: 9000}); await toca(p, '.sheet .opt', 0); await expect(p.locator('.sheet')).toHaveCount(0);
  await toca(p, '[data-tab="semana"]'); await expect(p.locator('.card.run .nm').first()).toContainText('Sin subir'); await vuelve(m, p); await expect.poll(async () => carreras(await semana(yo)), T).toEqual([OTRO + ' Sin subir']); await guardado(p);
  /* si aun así se cierra, no queda nada de la cuenta en el dispositivo, tampoco lo que no se había subido; la app sigue abriendo sin conexión */
  m.red('apagada'); await toca(p, '[data-tab="semana"]'); await carrera(p, OTRO, 'Se pierde a propósito'); await p.waitForTimeout(500); expect(await pendientes(p)).toBe(1); await ajustes(p); await toca(p, '[data-act="logout"]'); await toca(p, '.sheet .opt', 1); await p.waitForSelector('#fbgo', {timeout: 15000});
  expect(await p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('mesociclo')))).toEqual([]); expect(await copias(p)).toEqual([]); expect(carreras(await semana(yo))).toEqual([OTRO + ' Sin subir']); await p.reload(); await expect(p.locator('#fbgo')).toBeVisible({timeout: 15000});
});
