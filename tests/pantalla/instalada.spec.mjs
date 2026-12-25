// La app instalada: abre sin conexión, avisa de las versiones nuevas y se puede volver a la anterior. Cada prueba tiene su propia web
// (tests/web.mjs), que cambia de versión, se apaga o se queda colgada.
import {test as base, expect, toca, pestana, encaja, antiguos} from './ayuda.mjs';
import {web, version, nombre, referencia} from '../web.mjs';
import {leePng} from '../png.mjs';

const A = version('a'), B = version('b'), VIEJA = {'index.html': referencia('fase3', 'local')};
const test = base.extend({
  w: async ({}, use) => { const w = await web(A); await use(w); w.cierra(); },
  /* igual que en las demás pruebas, pero la app se abre desde w. Con la web apagada, o con una versión sin sw.js ni iconos, el navegador
     anota que no los encuentra: es lo que tiene que pasar */
  page: async ({context, w}, use) => {
    const fallos = [], mira = p => {
      p.on('console', m => { if (/error|warning/.test(m.type()) && !/\/(sw\.js|icono-[\w-]+\.png|manifest\.webmanifest)/.test(m.location().url + m.text())) fallos.push(m.type() + ': ' + m.text() + ' ' + m.location().url); }); p.on('pageerror', e => fallos.push('error: ' + e.message)); };
    context.on('page', mira); await context.route(u => !['127.0.0.1', 'fonts.gstatic.com', 'fonts.googleapis.com'].includes(u.hostname), r => { fallos.push('salida a internet: ' + r.request().url()); return r.abort(); });
    await context.addInitScript(d => { if (location.protocol !== 'http:') return; if (!localStorage.getItem('mesociclo.v1')) localStorage.setItem('mesociclo.v1', d); window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI)); }, JSON.stringify(antiguos()));
    /* jueves con entrenamiento; el reloj sigue corriendo desde ahí, sea cual sea el día en que se pasen las pruebas */
    await context.clock.install({time: new Date('2026-12-24T09:00:00')});
    const p = await context.newPage(); await use(p);
    for (const q of context.pages()) expect(await q.evaluate(() => window.__csp || []), 'bloqueos de seguridad').toEqual([]); expect(fallos, 'errores de consola').toEqual([]);
  },
});
const abre = async (p, w, h = '') => { await p.goto(w.url + h); await p.waitForSelector('#main > *'); };
const recarga = async p => { await p.reload(); await p.waitForSelector('#main > *'); };
/* la app ya está guardada en el dispositivo, con sus letras */
const lista = p => expect.poll(() => p.evaluate(async () => navigator.serviceWorker.controller ? (await (await caches.open('mesociclo-letras')).keys()).length : -1), {timeout: 20000}).toBe(18);
const ajustes = async p => { await pestana(p, 'biblioteca'); await toca(p, '[data-act="extab"][data-v="aju"]'); await p.locator('#appc').scrollIntoViewIfNeeded(); };
const enUso = async p => { await ajustes(p); return (await p.locator('#appc').innerText()).match(/versión (\S+)/)[1]; };
const cachesDe = p => p.evaluate(async () => (await caches.keys()).sort());
const carrera = async (p, nombre) => { await pestana(p, 'semana'); await toca(p, '[data-act="addses"]'); await toca(p, '[data-sa="newrun"][data-v="rodaje"]'); await p.locator('[data-rs="val"]').fill('10'); await p.locator('#rn').fill(nombre); await toca(p, '[data-sa="runsave"]'); await expect(p.locator('#main')).toContainText(nombre); };
const seVe = async (p, nombre) => { await pestana(p, 'semana'); await p.locator('.sesb:not(.add)').last().tap(); await expect(p.locator('#main')).toContainText(nombre); };
const apuntada = (p, nombre) => expect.poll(() => p.evaluate(n => localStorage.getItem('mesociclo.v1').includes(n), nombre)).toBe(true);

test('se puede instalar: datos de la app, iconos y permiso de Android', async ({page: p, w, browserName}) => {
  await abre(p, w); const de = async s => p.request.get(w.url.slice(0, -1) + await p.locator(s).getAttribute('href')), m = await (await de('link[rel=manifest]')).json();
  expect([m.name, m.display, m.start_url, m.scope, m.lang]).toEqual(['Mesociclo', 'standalone', '/', '/', 'es']); expect(m.icons.map(i => i.purpose + i.sizes)).toEqual(['any192x192', 'any512x512', 'maskable512x512']);
  for (const i of m.icons) { const r = await p.request.get(w.url.slice(0, -1) + i.src), g = leePng(await r.body()); expect(r.headers()['content-type']).toBe('image/png'); expect(`${g.w}x${g.h}`).toBe(i.sizes); }
  const a = leePng(await (await de('link[rel="apple-touch-icon"]')).body()); expect([a.w, a.h]).toEqual([180, 180]);
  await lista(p);
  if (browserName === 'chromium') { /* lo que Chrome exige para ofrecer la instalación */
    const c = await p.context().newCDPSession(p); expect((await c.send('Page.getAppManifest')).errors).toEqual([]);
    expect((await c.send('Page.getInstallabilityErrors')).installabilityErrors.map(e => e.errorId).filter(e => e !== 'in-incognito')).toEqual([]);
  }
  /* cuando el navegador lo permite, sale el botón en Ajustes, y se usa una vez */
  await ajustes(p); await expect(p.locator('[data-act="instalar"]')).toHaveCount(0); await expect(p.locator('#appc')).toContainText('elige «Instalar app» o «Añadir a pantalla de inicio»');
  await p.evaluate(() => { const e = new Event('beforeinstallprompt'); e.prompt = async () => { window.__pide = (window.__pide || 0) + 1; }; window.dispatchEvent(e); });
  await toca(p, '[data-act="instalar"]'); expect(await p.evaluate(() => window.__pide)).toBe(1); await expect(p.locator('[data-act="instalar"]')).toHaveCount(0);
});
test('en un iPhone explica cómo añadirla a la pantalla de inicio y, ya instalada, no lo repite', async ({page: p, w}) => {
  await p.addInitScript(() => Object.defineProperty(navigator, 'standalone', {configurable: true, get: () => !!window.__puesta})); await abre(p, w); await ajustes(p);
  await expect(p.locator('#appc')).toContainText('Sin instalar'); await expect(p.locator('#appc')).toContainText('en Safari, pulsa Compartir y elige «Añadir a pantalla de inicio»'); await encaja(p, 'ajustes en iPhone');
  await p.evaluate(() => { window.__puesta = 1; }); await pestana(p, 'semana'); await ajustes(p); await expect(p.locator('#appc')).toContainText('Instalada'); await expect(p.locator('#appc')).not.toContainText('Compartir'); await encaja(p, 'ajustes, instalada');
});
test('sin conexión: abre enseguida, deja apuntar y sigue ahí al volver a abrir, con sus letras', async ({page: p, w}) => {
  await abre(p, w); await lista(p); expect(await enUso(p)).toBe(nombre(A)); await expect(p.locator('#appc')).toContainText('Se abre sin conexión'); await encaja(p, 'ajustes');
  w.pon('apagada'); const t = Date.now(); await recarga(p); expect(Date.now() - t).toBeLessThan(4000);
  for (const x of ['hoy', 'semana', 'plan', 'progreso', 'progresiones', 'biblioteca']) { await pestana(p, x); await expect(p.locator('#main > *').first()).toBeVisible(); await encaja(p, x); }
  await carrera(p, 'Sin cobertura'); await apuntada(p, 'Sin cobertura'); await recarga(p); await seVe(p, 'Sin cobertura');
  expect(await p.evaluate(async () => { const l = [...document.fonts]; await Promise.all(l.map(f => f.load().catch(() => {}))); return l.filter(f => f.status === 'loaded').length; }), 'letras').toBe(18);
  /* buscar una versión nueva sin conexión lo dice, y no deja el aviso puesto */
  await ajustes(p); await toca(p, '[data-act="buscarv"]'); await expect(p.locator('#toast')).toContainText('No se ha podido comprobar'); await expect(p.locator('#nv')).toBeEmpty();
  /* en el dispositivo solo se guardan los archivos de la app y las letras */
  expect(await cachesDe(p)).toEqual(['mesociclo-app-' + nombre(A), 'mesociclo-letras']); expect(await p.evaluate(async n => (await (await caches.open(n)).keys()).map(q => new URL(q.url).pathname).sort(), 'mesociclo-app-' + nombre(A))).toEqual(['/', '/apple-touch-icon.png', '/icono-192.png', '/icono-512.png', '/icono-recortable-512.png', '/manifest.webmanifest']);
});
test('con mala cobertura abre igual de rápido', async ({page: p, w}) => {
  await abre(p, w); await lista(p); w.pon('colgada'); const t = Date.now(); await recarga(p); await pestana(p, 'semana'); expect(Date.now() - t).toBeLessThan(4000); w.pon('bien');
});
test('la primera vez no avisa de nada, aunque el navegador la dé por guardada antes de tiempo, como hace a veces Safari', async ({page: p, w}) => {
  await p.addInitScript(() => { const P = ServiceWorkerContainer.prototype, d = Object.getOwnPropertyDescriptor(P, 'controller'), reg = P.register; let r = null;
    P.register = function (...x) { return reg.apply(this, x).then(y => r = y); }; Object.defineProperty(P, 'controller', {configurable: true, get() { return d.get.call(this) || r && (r.installing || r.waiting || r.active); }}); });
  await abre(p, w); await lista(p); await p.waitForTimeout(700); await expect(p.locator('#nv')).toBeEmpty(); expect(await enUso(p)).toBe(nombre(A));
});
test('hay una versión nueva: avisa sin recargar y, al actualizar, sigue donde estaba y con lo apuntado', async ({page: p, w}) => {
  await abre(p, w); await lista(p); await expect(p.locator('#nv')).toBeEmpty(); w.archivos = B; await recarga(p); await p.evaluate(() => { window.__misma = 1; });
  await expect(p.locator('#nv')).toContainText('Hay una versión nueva', {timeout: 15000}); await encaja(p, 'aviso de versión nueva'); expect(await enUso(p), 'sigue la de antes').toBe(nombre(A)); await expect(p.locator('[data-act="actualizar"]')).toBeVisible();
  expect(await p.evaluate(() => window.__misma), 'no se ha recargado sola').toBe(1);
  await carrera(p, 'Antes de actualizar'); /* y sin esperar a que se guarde: */ await toca(p, '#nvgo'); await expect.poll(() => p.evaluate(() => window.__misma).catch(() => 1), {timeout: 10000}).toBe(undefined);
  await expect(p.locator('#toast')).toContainText('App actualizada'); await expect(p.locator('#nv')).toBeEmpty(); await expect(p.locator('.dp.today')).toBeVisible(); await seVe(p, 'Antes de actualizar');
  expect(await enUso(p)).toBe(nombre(B)); expect(await cachesDe(p)).toEqual(['mesociclo-app-' + nombre(B), 'mesociclo-letras']); await toca(p, '[data-act="buscarv"]'); await expect(p.locator('#toast')).toContainText('Ya tienes la última versión');
  w.pon('apagada'); await recarga(p); expect(await enUso(p), 'y la nueva también abre sin conexión').toBe(nombre(B));
});
test('a medio entrenamiento: el aviso no molesta y al actualizar se sigue en la misma serie, con el descanso en marcha', async ({page: p, w}) => {
  await abre(p, w); await lista(p); await pestana(p, 'semana'); 
  await toca(p, '[data-act="train"]'); await p.waitForSelector('#train .tr'); await toca(p, '#trrest [data-act="trcfg"]'); await p.locator('.sheet [data-ge="rest"][data-q="m"]').fill('3'); await toca(p, '.sheet .btn[data-sa="close"]');
  await toca(p, '[data-act="trok"]'); await expect(p.locator('#train .trq h2')).toContainText('Serie 2'); await expect(p.locator('#trrest [data-clk]')).toHaveText(/^(3:00|2:5\d)$/);
  const pantalla = async () => (await p.locator('#train').innerText()).replace(/\d+:\d\d/g, 'h').replace(/récord personal\n.*\n/i, ''), /* el aviso de récord es pasajero */
     antes = await pantalla(), fin = await p.evaluate(() => JSON.parse(localStorage.getItem('mesociclo.entreno')).rest.end);
  w.archivos = B; await p.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update()); await expect(p.locator('#nvgo')).toHaveCount(1, {timeout: 15000}); expect(await pantalla(), 'la pantalla de entrenar sigue igual').toBe(antes);
  await p.evaluate(() => document.querySelector('#nvgo').click()); await expect(p.locator('#toast')).toContainText('App actualizada', {timeout: 10000}); await expect(p.locator('#train .tr')).toBeVisible(); expect(await pantalla()).toBe(antes); await expect(p.locator('#trrest [data-clk]')).toHaveText(/^2:[2-5]\d$/); expect(await p.evaluate(() => JSON.parse(localStorage.getItem('mesociclo.entreno')).rest.end), 'el descanso acaba a la misma hora').toBe(fin);
});
test('mientras se escribe, el aviso espera: empujaría la pantalla', async ({page: p, w}) => {
  await abre(p, w); await lista(p); await pestana(p, 'semana'); const c = p.locator('#main input:visible').first(); await c.focus(); w.archivos = B;
  await p.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update()); await expect.poll(() => p.evaluate(async () => !!(await navigator.serviceWorker.getRegistration()).waiting), {timeout: 15000}).toBe(true);
  await p.waitForTimeout(1500); await expect(p.locator('#nv')).toBeEmpty(); await c.blur(); await expect(p.locator('#nvgo')).toBeVisible();
});
test('si no se pulsa, cambia sola al cerrar la app del todo y abrirla otra vez', async ({page: p, w, context}) => {
  await abre(p, w); await lista(p); w.archivos = B; await recarga(p); await expect(p.locator('#nvgo')).toBeVisible({timeout: 15000}); await recarga(p); expect(await enUso(p), 'recargar no la cambia').toBe(nombre(A));
  const q = await context.newPage(); await q.goto('about:blank'); await p.close(); await q.waitForTimeout(800); await abre(q, w); expect(await enUso(q)).toBe(nombre(B)); await expect(q.locator('#nv')).toBeEmpty();
});
test('dos ventanas: al actualizar una, la otra avisa y no se recarga sola', async ({page: p, w, context}) => {
  await abre(p, w); await lista(p); const q = await context.newPage(); await abre(q, w, '#plan'); await q.evaluate(() => { window.__misma = 1; }); w.archivos = B; await recarga(p); await toca(p, '#nvgo'); await expect(p.locator('#toast')).toContainText('App actualizada', {timeout: 10000});
  await expect(q.locator('#nvgo')).toBeVisible({timeout: 10000}); expect(await q.evaluate(() => window.__misma)).toBe(1); await toca(q, '#nvgo'); await expect(q.locator('#toast')).toContainText('App actualizada', {timeout: 10000}); expect(await enUso(q)).toBe(nombre(B));
});
test('una descarga a medias o cambiada no se instala: sigue la que había', async ({page: p, w}) => {
  await abre(p, w); await lista(p); w.archivos = {...B, 'index.html': B['index.html'].replace('Mesociclo', 'Mesocicla')}; await recarga(p); await p.waitForTimeout(1500); await expect(p.locator('#nv')).toBeEmpty(); expect(await enUso(p)).toBe(nombre(A));
  const {'icono-512.png': x, ...falta} = B; w.archivos = falta; await recarga(p); await p.waitForTimeout(1500); await expect(p.locator('#nv')).toBeEmpty(); w.pon('apagada'); await recarga(p); expect(await enUso(p)).toBe(nombre(A));
  w.pon('bien'); w.archivos = B; await recarga(p); await expect(p.locator('#nvgo')).toBeVisible({timeout: 15000});
});
test('volver a publicar la versión anterior: avisa, se abre esa y no queda nada de esta guardado, salvo los datos', async ({page: p, w}) => {
  await abre(p, w); await lista(p); await carrera(p, 'De la versión nueva'); await apuntada(p, 'De la versión nueva'); w.archivos = VIEJA; await recarga(p); await expect(p.locator('#nvgo')).toBeVisible({timeout: 15000});
  await toca(p, '#nvgo'); await expect.poll(() => p.evaluate(() => document.querySelector('link[rel=manifest]') ? 0 : document.querySelectorAll('#main > *').length).catch(() => 0), {timeout: 12000}).toBeGreaterThan(0);
  expect(await p.evaluate(async () => [(await navigator.serviceWorker.getRegistrations()).length, (await caches.keys()).length])).toEqual([0, 0]); await seVe(p, 'De la versión nueva');
  /* y al publicar otra vez la nueva, se instala de nuevo */
  w.archivos = B; await recarga(p); await lista(p); expect(await enUso(p)).toBe(nombre(B)); await seVe(p, 'De la versión nueva');
});
