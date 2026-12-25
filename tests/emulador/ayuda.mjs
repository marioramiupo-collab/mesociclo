// Ayudas de las pruebas con cuenta: la base de datos simulada, las cuentas inventadas y los «dispositivos».
import {test as base, expect} from '@playwright/test';
import {cargarReferencia, cargarFase1, cargarFase2, cargarFase3} from '../cargar.mjs';
import {web, version, cable} from '../web.mjs';
import {datosAntiguos, datosFase1, datosFase2, datosFase3, CASO, LUNES} from '../datos.mjs';
export {expect};

const FS = 'http://127.0.0.1:8080/v1/projects/demo-mesociclo/databases/(default)/documents/', AUTH = 'http://127.0.0.1:9099';
const DUENO = {Authorization: 'Bearer owner', 'Content-Type': 'application/json'}; // acceso de administrador del emulador: no existe fuera de él
export const copia = o => JSON.parse(JSON.stringify(o));

/* ---------- la base de datos, vista desde fuera de la app ---------- */
const ruta = (uid, k) => `data/users/${uid}/app` + (k === 'cfg' ? '' : '/weeks/' + k);
export async function escribe(uid, k, o) {
  const r = await fetch(FS + ruta(uid, k), {method: 'PATCH', headers: DUENO, body: JSON.stringify({fields: {j: {stringValue: typeof o === 'string' ? o : JSON.stringify(o)}, updated: {integerValue: String(Date.now())}}})});
  if (!r.ok) throw new Error('Emulador: ' + r.status + ' ' + await r.text());
}
export async function lee(uid, k) {
  const r = await fetch(FS + ruta(uid, k), {headers: DUENO}); if (r.status === 404) return null;
  const d = await r.json(); return {j: d.fields.j.stringValue, o: JSON.parse(d.fields.j.stringValue), campos: Object.keys(d.fields).sort(), hora: d.updateTime};
}
export const semanas = async uid => ((await (await fetch(FS + ruta(uid, 'cfg') + '/weeks?pageSize=300', {headers: DUENO})).json()).documents || []).map(d => d.name.split('/').pop()).sort();
/* cuenta de Google inventada: el emulador acepta un identificador sin firmar */
export async function cuenta(nombre) {
  const id = JSON.stringify({sub: nombre, email: nombre + '@example.com', email_verified: true});
  const r = await fetch(AUTH + '/identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=demo', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({postBody: 'id_token=' + encodeURIComponent(id) + '&providerId=google.com', requestUri: 'http://localhost', returnSecureToken: true})});
  const d = await r.json(); if (!d.localId) throw new Error('Emulador: ' + JSON.stringify(d)); return {uid: d.localId, id};
}

/* la cuenta deja de valer, o vuelve a valer. Es como la app ve que Google ha cerrado la sesión */
export async function suspende(uid, si) {
  const r = await fetch(AUTH + '/identitytoolkit.googleapis.com/v1/projects/demo-mesociclo/accounts:update', {method: 'POST', headers: DUENO, body: JSON.stringify({localId: uid, disableUser: si})});
  if (!r.ok) throw new Error('Emulador: ' + r.status + ' ' + await r.text());
}

/* ---------- páginas ---------- */
export const test = base.extend({
  yo: async ({}, use, info) => { await use(await cuenta('prueba' + info.workerIndex + '-' + info.testId.slice(-8) + '-' + info.retry)); },
  /* Un móvil con la app instalada: su web, con service worker, y su conexión con la cuenta. m.red('bien' | 'apagada' | 'colgada') cambia las
     dos a la vez. m.abre() abre la app, o la vuelve a abrir; la primera vez inicia sesión. Con null, ni inicia sesión ni espera a nada */
  aparato: async ({browser, yo}, use) => {
    const fallos = [], todos = [];
    /* sin conexión, el navegador anota cada petición que no llega: a la cuenta, a sw.js y, en Safari, al despedirse (Beacon) */
    const sinRed = m => /\/google\.firestore\.v1\.Firestore\/|\/documents:(batchGet|commit)|\/(identitytoolkit|securetoken)\.googleapis\.com\/|\/sw\.js|google\.com\/images\/cleardot|apis\.google\.com\/js\/api\.js/.test(m.location().url + ' ' + m.text()) || /Persistence|Could not reach Cloud Firestore backend|WebChannelConnection|Failed to get document because the client is offline/.test(m.text());
    await use(async () => {
      const cables = [await cable(9099), await cable(8080)], w = await web(version('', 'emulador', cables.map(c => c.puerto))), ctx = await browser.newContext(), m = {ctx, w}; todos.push(m);
      await ctx.route(u => !['127.0.0.1', 'fonts.gstatic.com'].includes(u.hostname), r => { if (!/cleardot|api\.js/.test(r.request().url())) fallos.push('salida a internet: ' + r.request().url()); return r.abort(); });
      /* la biblioteca de Google no se descarga: con service worker, Safari no deja cortar esa petición desde fuera */
      await ctx.addInitScript(() => Object.defineProperty(Window.prototype, 'gapi', {configurable: true, get: () => ({load: (n, o) => o.ontimeout()}), set() {}}));
      m.red = e => [w, ...cables].forEach(x => x.pon(e)); m.fin = () => { m.red('apagada'); [w, ...cables].forEach(x => x.cierra()); };
      m.abre = async (espera = '.days') => {
        const p = await ctx.newPage(); p.on('pageerror', e => { if (process.env.VER) console.log('PILA', e.stack); fallos.push('error: ' + e.message); });
        p.on('console', x => { if ((x.type() === 'error' || x.type() === 'warning') && !sinRed(x)) fallos.push(x.type() + ': ' + x.text() + ' ' + x.location().url); });
        await p.goto(w.url + (espera === '.days' ? '#semana' : '')); if (!espera) return p;
        await p.waitForSelector('#fbgo,.days,.hoy,#train .tr', {timeout: 15000});
        if (await p.locator('#fbgo').count()) await p.evaluate(id => firebase.auth().signInWithCredential(firebase.auth.GoogleAuthProvider.credential(id)).then(() => 1), yo.id);
        await p.waitForSelector(espera); return p;
      };
      /* abierta por primera vez, guardada en el dispositivo y con la copia previa hecha */
      m.estrena = async (espera, copiasPrevias = 1) => { const p = await m.abre(espera); await expect.poll(() => p.evaluate(() => !!navigator.serviceWorker.controller), {timeout: 20000}).toBe(true); await expect.poll(async () => (await copias(p)).length, {timeout: 8000}).toBe(copiasPrevias); return p; };
      return m;
    });
    for (const m of todos) { await m.ctx.close().catch(() => {}); m.fin(); }
    expect(fallos, 'errores de consola').toEqual([]);
  },
  /* abre un «dispositivo» nuevo con la sesión iniciada */
  abre: async ({browser, yo}, use) => {
    const fallos = [], todos = [], SDK = u => /^http:\/\/127\.0\.0\.1:8080\/google\.firestore\.v1\.Firestore\/(Listen|Write)\/channel/.test(u) || u.startsWith('https://www.google.com/images/cleardot.gif')
      || u.startsWith('https://apis.google.com/js/api.js'); /* en Safari, Firebase prepara la ventana de Google nada más abrir; la versión en uso también */
    await use(async (camino = '/nube', {ctx, espera = '.days', antesDe, dato} = {}) => {
      if (!ctx) { ctx = await browser.newContext(); todos.push(ctx); await ctx.route(u => u.hostname !== '127.0.0.1' && !/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname), r => { if (!SDK(r.request().url())) fallos.push('salida a internet: ' + r.request().url()); return r.abort(); }); }
      const p = await ctx.newPage(); if (antesDe) await p.addInitScript(antesDe, dato);
      p.on('pageerror', e => fallos.push('error: ' + e.message));
      /* al cerrar la página sin red, el SDK intenta despedirse del servidor (Beacon) y Safari lo anota como error;
         con el emulador, el canal del SDK se reinicia a veces: contesta 400 y el SDK comprueba si hay red pidiendo una imagen a google.com, que aquí se bloquea */
      p.on('response', async r => { if (r.status() >= 400 && process.env.VER) console.log(r.status(), r.url().slice(0, 200), await r.text().catch(() => '')); });
      /* sin red no se puede descargar un grosor de letra que aún no se había usado: ese texto sale con la letra del sistema (Chrome lo anota como ERR_INTERNET_DISCONNECTED) */
      const letra = m => m.location().url.startsWith('https://fonts.gstatic.com/') && /WebKit encountered an internal error/.test(m.text());
      /* el Safari de pruebas en Windows no sabe repetir un envío si el emulador acaba de cerrar esa conexión. La app lo vuelve a intentar sola */
      const envio = m => browser.browserType().name() === 'webkit' && /\/documents:(batchGet|commit)/.test(m.location().url + m.text()) && /rewinding of the data stream failed|"code":"unavailable"/.test(m.text());
      p.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !SDK(m.location().url) && !letra(m) && !envio(m) && !/enableMultiTabIndexedDbPersistence|enableIndexedDbPersistence|ERR_INTERNET_DISCONNECTED|Could not reach Cloud Firestore backend|WebChannelConnection|^Beacon API cannot load http:\/\/127\.0\.0\.1:8080\/google\.firestore/.test(m.text())) fallos.push(m.type() + ': ' + m.text() + ' ' + m.location().url); });
      await p.goto(camino + (espera === '.days' ? '#semana' : '')); await p.waitForSelector('#fbgo,.days,.hoy,#train .tr'); /* a medio entrenamiento, la app se abre en esa pantalla */
      if (await p.locator('#fbgo').count()) await p.evaluate(id => firebase.auth().signInWithCredential(firebase.auth.GoogleAuthProvider.credential(id)).then(() => 1), yo.id);
      if (espera) await p.waitForSelector(espera); return p;
    });
    for (const c of todos) await c.close().catch(() => {});
    expect(fallos, 'errores de consola').toEqual([]);
  },
});
export const toca = (p, s, n = 0) => p.locator(s).nth(n).tap();
export const dia = (p, i) => toca(p, `.dp[data-i="${i}"]`);
export const guardado = p => expect(p.locator('#sv')).toHaveText('Guardado ✓', {timeout: 8000});
export async function carrera(p, i, nombre, km = '10') { // programa una carrera sencilla en el día i
  await dia(p, i); await toca(p, '[data-act="addses"]'); await toca(p, '[data-sa="newrun"][data-v="rodaje"]'); await p.locator('[data-rs="val"]').fill(km); await p.locator('[data-rs="a"][data-q="m"]').fill('5'); await p.locator('[data-rs="a"][data-q="s"]').fill('30'); await p.locator('#rn').fill(nombre); await toca(p, '[data-sa="runsave"]');
}
export const carreras = w => w.days.flatMap((d, i) => (d.ses || []).filter(s => s.k === 'run').map(s => i + ' ' + s.nom));
export const copias = p => p.evaluate(() => new Promise((ok, ko) => { const o = indexedDB.open('mesociclo-copias', 1); o.onupgradeneeded = () => o.result.createObjectStore('copias', {keyPath: 'id'}); o.onerror = () => ko(o.error); o.onsuccess = () => { const q = o.result.transaction('copias').objectStore('copias').getAll(); q.onsuccess = () => { o.result.close(); ok(q.result); }; }; }));
/* semana actual de verdad: el emulador comprueba la hora de las sesiones, así que aquí no se cambia el reloj */
export const HOY_LUNES = (() => { const d = new Date(); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); })();
export const mas = (k, n) => { const p = k.split('-').map(Number), d = new Date(p[0], p[1] - 1, p[2] + n); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };
/* datos con el formato antiguo o con los de las fases 1 a 3, movidos para que la última semana sea la actual */
const leidos = ({cfg, ...w}) => mueve({cfg: JSON.parse(cfg), weeks: Object.fromEntries(Object.entries(w).map(([k, t]) => [k, JSON.parse(t)]))});
export const deFase1 = () => leidos(datosFase1(cargarFase1(), cargarReferencia())), deFase2 = () => leidos(datosFase2(cargarFase2(), cargarFase1(), cargarReferencia())),
  deFase3 = () => leidos(datosFase3(cargarFase3(), cargarFase2(), cargarFase1(), cargarReferencia()));
export const antiguos = () => mueve(datosAntiguos(cargarReferencia()));
export function mueve(d) {
  const dif = Math.round((new Date(HOY_LUNES + 'T12:00') - new Date(LUNES + 'T12:00')) / 864e5), weeks = {};
  Object.keys(d.weeks).forEach(k => { weeks[mas(k, dif)] = d.weeks[k]; }); return {cfg: d.cfg, weeks};
}
export async function siembra(uid, d = antiguos()) { await escribe(uid, 'cfg', d.cfg); for (const k of Object.keys(d.weeks)) await escribe(uid, k, d.weeks[k]); return d; }
export const foto = async (uid, d) => { const o = {cfg: await lee(uid, 'cfg')}; for (const k of Object.keys(d.weeks)) o[k] = await lee(uid, k); return JSON.stringify(o); };

/* ---------- datos conocidos y gestos ---------- */
/* abre «Entrenar ahora» en un día: con el botón si es hoy y, si no, desde el menú */
export async function entrena(p, i) { await dia(p, i); if (await p.locator('[data-act="train"]').count()) await toca(p, '[data-act="train"]'); else { await toca(p, '[data-act="daymenu"]'); await toca(p, '[data-sa="strain"]'); } await expect(p.locator('#train .tr')).toBeVisible(); }
/* gimnasio de la semana actual con valores conocidos: lunes, Torso */
export function conocidos(d = antiguos()) {
  const s = (n, kg, reps) => Array.from({length: n}, () => ({kg, reps, rpe: '', rir: '', dist: '', time: '', done: false}));
  d.weeks[HOY_LUNES].days[0] = {type: 'Torso', rows: [{ex: 'e15', s: s(2, 100, 5)}, {ex: 'e16', s: s(2, 70, 8)}, {ex: 'e17', s: s(1, 10, 6)}]}; return d;
}
/* hoy, Torso previsto (60 min, RPE 7) y las series; con una zona de FC y otra de ritmo */
export const HOY_I = (new Date().getDay() + 6) % 7;
export function planeado(d = conocidos()) {
  const w = d.weeks[HOY_LUNES]; w.v = 4; d.cfg.v = 6; w.days[HOY_I] = {type: 'Torso', rows: copia(w.days[0].rows), ses: [{id: 'g', k: 'gym', mom: 'am', time: 3600, rpe: 7}, {...CASO(), id: 'c1'}]};
  d.cfg.run = {zones: {hr: [{id: 'h1', n: 'Z2', a: 131, b: 150}], pace: [{id: 'p1', n: 'Z4', a: 230, b: 250}]}, tpl: []}; return d;
}
export const sesion = (w, id) => w.days[HOY_I].ses?.find(s => s.id === id), zonas = w => sesion(w, 'c1')?.real?.zt?.map(z => z.n + ' ' + z.t) || [];
/* registra la carrera de hoy desde «Hoy», con el tiempo en dos zonas */
export async function registra(p) {
  await toca(p, '[data-ses="c1"] [data-act="reg"]'); await p.locator('.sheet [data-real="dist"]').fill('7,55'); await p.locator('.sheet [data-real="time"][data-q="m"]').fill('40'); await p.locator('.sheet [data-real="rpe"]').fill('7'); await toca(p, '[data-act="ztopen"]'); await p.locator('[data-zt="h1"][data-q="m"]').fill('25'); await p.locator('[data-zt="p1"][data-q="m"]').fill('12'); await toca(p, '.sheet .btn[data-sa="close"]'); await expect(p.locator('[data-ses="c1"] .hok')).toBeVisible();
}
export const ZT = ['Z2 1500', 'Z4 720'];
