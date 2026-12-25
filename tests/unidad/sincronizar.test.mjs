import test from 'node:test';
import assert from 'node:assert/strict';
import {cargarNueva, cargarReferencia} from '../cargar.mjs';
import {CASO, LUNES, datosAntiguos} from '../datos.mjs';
import {mundo} from '../cuenta.mjs';
import {propias, mezcladas} from '../partidas.mjs';

const OTRO = '2026-12-14', J = JSON.stringify;
const serie = x => ({kg: '', reps: '', rpe: '', rir: '', dist: '', time: '', done: false, ...x});
const fila = (ex, ...s) => ({ex, s: s.map(serie)});
/* una cuenta con la semana del LUNES: lunes de Torso con dos ejercicios de dos series; el resto, descanso */
async function cuenta(op = {}) {
  const M = mundo(op.semilla || 1), A = cargarNueva(), dias = Array.from({length: 7}, () => ({type: 'Descanso', rows: null}));
  dias[0] = {type: 'Torso', rows: [fila('e15', {kg: 100, reps: 5}, {kg: 100, reps: 5}), fila('e16', {kg: 70, reps: 8}, {kg: 70, reps: 8})]};
  if (!op.vacia) { M.pon('cfg', {j: J(A.defaultCfg()), updated: M.ahora}); M.pon(LUNES, {j: J({v: 4, ...A.sanitizeWeek({days: dias})}), updated: M.ahora}); }
  return M;
}
const dia = (P, i = 0) => P.A.getWeek(LUNES).days[i], nombres = P => P.A.runsOf(dia(P)).map(s => s.nom);
const poner = (P, nom, i = 0) => P.A.addRun(LUNES, i, {...CASO(), nom}), marcar = (P, ex, j, kg) => P.A.mutDay(LUNES, 0, d => { Object.assign(d.rows.find(r => r.ex === ex).s[j], {kg, done: true}); });
const enCuenta = (M, i = 0) => M.lee(LUNES).days[i];
async function abierta(D, op) { const P = await D.abre(op); assert.equal(P.A.store.booted, true); return P; }
const guardado = (...l) => l.forEach(P => { assert.equal(P.A.pending(), false); assert.equal(P.A.store.sv, 'saved'); assert.equal([...P.D.datos.keys()].some(k => k.startsWith('mesociclo.pend')), false, 'no queda nada apartado'); });

test('sin conexión se ve lo que se cambia, y sigue ahí al volver a abrir', async () => {
  const M = await cuenta(), D = M.aparato(); let P = await abierta(D); D.conecta(false);
  poner(P, 'uno'); marcar(P, 'e15', 0, 102.5); await M.avanza(1000);
  assert.equal(P.A.store.sv, 'offline'); assert.match(P.A.syncText(), /guardados en este dispositivo y se subirán solos/); assert.equal(M.guardados, 2, 'no se ha subido nada');
  /* se cierra sin avisar y se abre otra vez, todavía sin conexión */
  P.cierra(false); P = await abierta(D); assert.deepEqual(nombres(P), ['uno']); assert.equal(dia(P).rows[0].s[0].kg, 102.5); assert.equal(P.A.store.sv, 'offline');
  poner(P, 'dos'); await M.avanza(1000); D.conecta(true); await M.avanza(5000);
  assert.deepEqual(enCuenta(M).ses.map(s => s.nom), [undefined, 'uno', 'dos']); assert.equal(M.guardados, 3, 'con una vez basta'); guardado(P); assert.deepEqual(M.lee(OTRO), null);
});
test('dos dispositivos cambian la misma semana sin conexión: se conserva lo de los dos', async () => {
  const M = await cuenta(), X = M.aparato(), Y = M.aparato({desfase: -36e5}), movil = await abierta(X), mesa = await abierta(Y);
  X.conecta(false); Y.conecta(false);
  marcar(movil, 'e15', 0, 102.5); marcar(movil, 'e15', 1, 102.5); poner(movil, 'del móvil'); /* el lunes, en los dos */
  marcar(mesa, 'e16', 0, 72.5); poner(mesa, 'del ordenador'); poner(mesa, 'martes', 1);
  mesa.A.state.cfg.routines.Torso.push('e1'); mesa.A.markDirty('cfg'); movil.A.setGymEx('e15', {rest: 180, nota: 'Banco en el 3'}); movil.A.markDirty('cfg');
  await M.avanza(2000); X.conecta(true); await M.avanza(5000); Y.conecta(true); await M.avanza(8000);
  for (const d of [dia(movil), dia(mesa), enCuenta(M)]) {
    assert.deepEqual(d.rows.map(r => r.s.map(t => [t.kg, t.done])), [[[102.5, true], [102.5, true]], [[72.5, true], [70, false]]]);
    assert.deepEqual(d.ses.map(s => s.nom).filter(Boolean).sort(), ['del móvil', 'del ordenador']);
  }
  assert.equal(enCuenta(M, 1).ses[0].nom, 'martes'); assert.equal(M.lee('cfg').gym.ex.e15.rest, 180); assert.equal(M.lee('cfg').routines.Torso.at(-1), 'e1');
  assert.equal(movil.A.seenText(LUNES), mesa.A.seenText(LUNES)); assert.equal(movil.A.seenText('cfg'), mesa.A.seenText('cfg')); guardado(movil, mesa);
});
test('si otro dispositivo cambia algo y aquí no se ha tocado, se ve lo suyo y no se sube nada', async () => {
  const M = await cuenta(), P = await abierta(M.aparato()), Q = await abierta(M.aparato()); poner(Q, 'otra'); await M.avanza(5000);
  assert.deepEqual(nombres(P), ['otra']); assert.equal(M.guardados, 3); guardado(P, Q);
});
test('si se pierde la respuesta, lo subido no cuenta como un cambio de otro dispositivo', async () => {
  const M = await cuenta(), D = M.aparato(), P = await abierta(D); D.pierde = 1; marcar(P, 'e15', 0, 100); marcar(P, 'e15', 1, 100); await M.avanza(1400);
  assert.equal(enCuenta(M).rows[0].s[1].done, true, 'ha llegado'); D.pierde = 0;
  /* se corrige aquí antes de saber que llegó, y otro dispositivo parte ya de eso */
  P.A.mutDay(LUNES, 0, d => { d.rows[0].s[1].done = false; d.rows[0].s[1].kg = 95; }); const Q = await M.aparato().abre({espera: 0}); await M.avanza(60000);
  assert.deepEqual(enCuenta(M).rows[0].s.map(t => [t.kg, t.done]), [[100, true], [95, false]], 'vale la corrección'); poner(Q, 'después'); await M.avanza(8000); assert.deepEqual(nombres(P), ['después']); guardado(P, Q);
});
test('en los ajustes tampoco: vale la corrección hecha antes de saber que había llegado', async () => {
  const M = await cuenta(), D = M.aparato(), P = await abierta(D), pon = (X, f) => { f(X.A.state.cfg); X.A.markDirty('cfg'); }; D.pierde = 1; pon(P, c => { c.gym.rest = 120; }); await M.avanza(1400); assert.equal(M.lee('cfg').gym.rest, 120, 'ha llegado'); D.pierde = 0; D.conecta(false);
  pon(P, c => { c.gym.rest = 90; }); await M.avanza(1000); const Q = await abierta(M.aparato()); pon(Q, c => { c.mode = 'done'; }); await M.avanza(3000); D.conecta(true); await M.avanza(60000);
  assert.deepEqual([M.lee('cfg').gym.rest, M.lee('cfg').mode], [90, 'done']); assert.equal(Q.A.state.cfg.gym.rest, 90); guardado(P, Q);
});
test('dos ventanas que suben a la vez, con respuestas perdidas: vale lo último que se hizo aquí', async () => {
  let choques = 0;
  for (let semilla = 1; semilla <= 60; semilla++) {
    const M = await cuenta({semilla}), D = M.aparato(), P = await abierta(D), Q = await abierta(D); D.pierde = 1; marcar(P, 'e15', 1, 100); await M.avanza(420 + semilla % 12 * 40);
    /* la otra ventana ya lo ve y lo corrige mientras se sube, en momentos distintos */
    assert.equal(dia(Q).rows[0].s[1].done, true); Q.A.mutDay(LUNES, 0, d => { Object.assign(d.rows[0].s[1], {done: false, kg: 95}); }); Q.A.flushAll(); await M.avanza(1500); D.pierde = 0; await M.avanza(60000); choques += M.repetidas > 0;
    for (const d of [enCuenta(M), dia(P), dia(Q)]) assert.deepEqual([d.rows[0].s[1].kg, d.rows[0].s[1].done], [95, false], 'semilla ' + semilla); guardado(P, Q);
  }
  assert.ok(choques > 15, 'tienen que coincidir algunas veces: ' + choques);
});
test('con la clave de acceso caducada, lo hecho sin conexión se sube en cuanto vuelve', async () => {
  const M = await cuenta(), D = M.aparato(), P = await abierta(D); D.conecta(false, true); D.clave = 0; poner(P, 'al día siguiente'); await M.avanza(30000);
  assert.equal(P.A.store.sv, 'offline', 'no es un error: falta la conexión'); D.conecta(true); await M.avanza(8000); assert.deepEqual(enCuenta(M).ses.map(s => s.nom).filter(Boolean), ['al día siguiente']); assert.equal(M.colgadas, 0); guardado(P);
});
test('lo que la versión anterior dejó sin subir en la cola del SDK se junta con lo de aquí', async () => {
  const M = await cuenta(), D = M.aparato(); (await abierta(D)).cierra(); D.conecta(false); const w = M.lee(LUNES); delete w.v; w.days[0].rows[0].s[0].kg = 111; w.days.forEach(d => { delete d.u; });
  const d = {j: J(w), updated: M.ahora}; for (let i = 1; i < 9; i++) D.cola.push({k: '2026-0' + i + '-05', d: {j: J(w), updated: M.ahora}, ok() {}}); D.cola.push({k: LUNES, d, ok() {}}); D.cache.set(LUNES, d); await M.avanza(60000); const P = await abierta(D); P.A.store.nocopy = true; assert.equal(dia(P).rows[0].s[0].kg, 111, 'se ve');
  poner(P, 'con la nueva'); await M.avanza(1000); D.conecta(true); let esta = false; for (let i = 0; i < 200; i++) { await M.avanza(100); const hay = enCuenta(M).ses?.length === 2; assert.ok(hay || !esta, 'lo subido no desaparece de la cuenta ni un momento'); esta = hay; } for (const x of [enCuenta(M), dia(P)]) { assert.equal(x.rows[0].s[0].kg, 111); assert.equal(x.ses.length, 2); } guardado(P);
});
test('un aviso atrasado no devuelve la pantalla atrás', async () => {
  const M = await cuenta(), P = await abierta(M.aparato()), t0 = M.docs.get(LUNES).d; poner(P, 'uno'); await M.avanza(3000); const t1 = M.docs.get(LUNES).d; poner(P, 'dos'); await M.avanza(3000);
  P.A.got(LUNES, t1.j, t1.updated); assert.deepEqual(nombres(P), ['uno', 'dos']); P.A.got(LUNES, t0.j, t0.updated, true); assert.deepEqual(nombres(P), ['uno', 'dos']); await M.avanza(8000); assert.deepEqual(nombres(P), ['uno', 'dos']); assert.equal(M.guardados, 4); guardado(P);
});
test('una versión antigua en un dispositivo con la hora atrasada también se lee', async () => {
  const M = await cuenta(), P = await abierta(M.aparato()); poner(P, 'uno'); await M.avanza(3000); const w = M.lee(LUNES); w.days[0].rows[0].s[0].kg = 110;
  M.pon(LUNES, {j: J(w), updated: M.ahora - 36e5}); await M.avanza(9000); assert.equal(dia(P).rows[0].s[0].kg, 110); assert.deepEqual(nombres(P), ['uno']); guardado(P);
  /* y lo siguiente que se guarda aquí parte de eso */
  poner(P, 'dos'); await M.avanza(3000); assert.equal(enCuenta(M).rows[0].s[0].kg, 110); assert.deepEqual(nombres(P), ['uno', 'dos']); guardado(P);
});
test('si otro dispositivo deja el documento como estaba antes, se lee', async () => {
  const M = await cuenta(), P = await abierta(M.aparato()), Q = await abierta(M.aparato()), modo = (X, m) => { X.A.state.cfg.mode = m; X.A.markDirty('cfg'); };
  modo(P, 'done'); await M.avanza(3000); modo(P, 'planned'); await M.avanza(3000); modo(Q, 'done'); await M.avanza(3000); assert.equal(P.A.state.cfg.mode, 'done'); guardado(P, Q);
});
test('la hora de edición de un día nunca va hacia atrás, aunque otro dispositivo tenga el reloj adelantado', async () => {
  const M = await cuenta(), P = await abierta(M.aparato({desfase: 36e5})), Q = await abierta(M.aparato()); marcar(P, 'e15', 0, 101); await M.avanza(3000); const u = enCuenta(M).u; assert.ok(u > M.ahora + 3e6);
  marcar(Q, 'e15', 1, 102); await M.avanza(3000); assert.equal(enCuenta(M).u, u + 1); guardado(P, Q);
});
test('mientras se escribe o hay una hoja abierta, lo de otro dispositivo espera', async () => {
  const M = await cuenta(), P = await abierta(M.aparato()), Q = await abierta(M.aparato()); P.A.openSheet({t: 'type', wk: LUNES, di: 1}); poner(Q, 'otra'); await M.avanza(5000);
  assert.deepEqual(nombres(P), []); poner(P, 'mía'); await M.avanza(5000); assert.deepEqual(nombres(P), ['mía']); assert.equal(P.A.pending(), true, 'lo suyo espera también');
  P.A.closeSheet(); await M.avanza(5000); assert.deepEqual(nombres(P).sort(), ['mía', 'otra']); assert.deepEqual(enCuenta(M).ses.length, 3); guardado(P, Q);
  /* un aviso más viejo que el que espera no lo borra */
  P.A.openSheet({t: 'type', wk: LUNES, di: 1}); const v = M.docs.get(LUNES).d; poner(Q, 'tercera'); await M.avanza(3000); P.A.take(LUNES, v.j, v.updated); P.A.closeSheet(); await M.avanza(100); assert.equal(nombres(P).length, 3);
});
test('dos ventanas del mismo dispositivo comparten lo pendiente', async () => {
  const M = await cuenta(), D = M.aparato(), P = await abierta(D), Q = await abierta(D); D.conecta(false); poner(P, 'de una'); await M.avanza(1000); assert.deepEqual(nombres(Q), ['de una'], 'la otra lo ve enseguida');
  poner(Q, 'de la otra'); marcar(P, 'e15', 0, 105); await M.avanza(1000); assert.deepEqual(nombres(P).sort(), ['de la otra', 'de una']);
  /* se cierra la que lo cambió antes de que vuelva la conexión */
  P.cierra(); D.conecta(true); await M.avanza(9000); assert.equal(enCuenta(M).rows[0].s[0].kg, 105); assert.equal(enCuenta(M).ses.length, 3); guardado(Q);
});
test('cuenta nueva: los datos de antes de iniciar sesión se suben y solo entonces se borran del navegador', async () => {
  const M = await cuenta({vacia: true}), D = M.aparato(), L = cargarNueva(); L.state.cfg = L.defaultCfg(); L.addRun(LUNES, 0, {...CASO(), nom: 'de antes'}); D.datos.set('mesociclo.v1', J({cfg: L.state.cfg, weeks: {[LUNES]: L.state.weeks[LUNES]}}));
  D.pierde = 1; const P = await D.abre({espera: 1200}); assert.equal(D.datos.has('mesociclo.v1'), true, 'no hasta que la cuenta lo confirma'); D.pierde = 0; await M.avanza(60000);
  assert.equal(enCuenta(M).ses.find(s => s.k === 'run').nom, 'de antes'); assert.equal(D.datos.has('mesociclo.v1'), false); guardado(P);
});
test('si en el dispositivo no cabe nada más, se guarda como antes: directamente en la cuenta', async () => {
  const M = await cuenta(), D = M.aparato(), P = await abierta(D); P.lleno(true); poner(P, 'x'); await M.avanza(3000); assert.deepEqual(enCuenta(M).ses.map(s => s.nom).filter(Boolean), ['x']); assert.equal(P.A.pending(), false); assert.equal(P.A.store.sv, 'saved');
  D.conecta(false); poner(P, 'y'); await M.avanza(1000); assert.equal(P.A.pending(), true); D.conecta(true); await M.avanza(3000); assert.equal(enCuenta(M).ses.length, 3); assert.equal(P.A.pending(), false);
});
test('si las reglas no dejan leer un documento suelto pero sí guardarlo, se guarda', async () => {
  const M = await cuenta(), P = await abierta(M.aparato({sinLectura: true})); poner(P, 'x'); await M.avanza(3000); assert.equal(enCuenta(M).ses.length, 2); assert.equal(!!P.A.store.denied, false); guardado(P);
  marcar(P, 'e15', 0, 101); await M.avanza(3000); assert.equal(enCuenta(M).rows[0].s[0].kg, 101); guardado(P);
});
test('un fallo que no es de conexión se dice y se sigue intentando', async () => {
  const M = await cuenta(), D = M.aparato(), P = await abierta(D); D.falla = 'resource-exhausted'; poner(P, 'x'); await M.avanza(15000); assert.equal(P.A.store.sv, 'err'); assert.match(P.A.syncText(), /Se reintenta/);
  D.falla = null; await M.avanza(60000); assert.equal(enCuenta(M).ses.length, 2); guardado(P);
});

/* ---------- copia previa, datos que no se pueden leer y versiones más nuevas ---------- */
test('un documento antiguo que no esté en ninguna copia previa detiene la subida hasta copiarlo', () => {
  const A = cargarNueva(), d = datosAntiguos(cargarReferencia()), viejo = J(d.weeks[LUNES]); Object.assign(A.store, {uid: 'u1', safe: true, booted: true}); A.got('cfg', J(A.defaultCfg()));
  A.got(LUNES, viejo); assert.equal(A.store.safe, false); assert.deepEqual(A.unkept(), [LUNES]);
  A.store.kept[LUNES] = viejo; assert.deepEqual(A.unkept(), []);
  A.store.safe = true; A.store.raw = {}; A.got(LUNES, viejo); assert.equal(A.store.safe, true, 'si ya está copiado, no');
});
test('sin copia posible no se sube nada: el cambio se queda en el dispositivo hasta que se descarga', async () => {
  const M = await cuenta({vacia: true}), d = datosAntiguos(cargarReferencia()); M.pon('cfg', {j: J(d.cfg), updated: M.ahora}); M.pon(LUNES, {j: J(d.weeks[LUNES]), updated: M.ahora});
  const D = M.aparato(); let P = await abierta(D); poner(P, 'x'); await M.avanza(20000); assert.equal(M.guardados, 2); assert.equal(P.A.ui.sheet.title, 'Copia antes de guardar'); assert.equal(P.A.store.sv, 'err');
  /* se cierra sin responder: al volver sigue ahí y se vuelve a preguntar */
  P.cierra(); P = await abierta(D); assert.deepEqual(nombres(P), ['x']); assert.equal(M.guardados, 2); await M.avanza(9000); assert.equal(P.A.ui.sheet.title, 'Copia antes de guardar');
  P.A.ui.sheet.actions[1].fn(); await M.avanza(3000); assert.equal(M.lee(LUNES).v, 4); assert.equal(M.lee('cfg').v, 3, 'lo que no se ha cambiado sigue en su formato'); assert.deepEqual(nombres(P), ['x']); guardado(P);
});
test('una semana que no se puede leer no se sobrescribe', async () => {
  const M = await cuenta(), mala = '{"days":[1,2]}'; M.pon(LUNES, {j: mala, updated: M.ahora}); const P = await abierta(M.aparato()); assert.equal(P.A.store.bad[LUNES], true); poner(P, 'x'); await M.avanza(5000); P.cierra(); assert.equal(M.docs.get(LUNES).d.j, mala);
});
test('con datos de una versión más nueva no se sube nada, y lo que se cambie se queda en el dispositivo', async () => {
  const M = await cuenta(), D = M.aparato(), P = await abierta(D); const w = {...M.lee(LUNES), v: 5}; M.pon(LUNES, {j: J(w), updated: M.ahora}); await M.avanza(2000); assert.equal(P.A.store.newer, true); assert.equal(P.A.ui.sheet.title, 'Hay una versión más nueva'); assert.match(P.A.ui.sheet.text, /se queda en este dispositivo/);
  const n = M.guardados; poner(P, 'x', 2); P.A.state.cfg.mode = 'done'; P.A.markDirty('cfg'); await M.avanza(5000); assert.equal(M.guardados, n); assert.equal(P.A.store.sv, 'err'); assert.ok(D.datos.has('mesociclo.pend.u1.' + LUNES)); P.cierra(); assert.equal(M.guardados, n);
});
test('lo apartado por una versión más nueva en este dispositivo no se toca', async () => {
  const M = await cuenta(), D = M.aparato(), k = 'mesociclo.pend.u1.' + LUNES, suyo = J({j: J({...M.lee(LUNES), v: 5, nuevo: 1}), b: null, t: 0, a: [], at: 1}); let P = await abierta(D); D.conecta(false);
  P.e.localStorage.setItem(k, suyo); poner(P, 'x'); await M.avanza(2000); assert.equal(P.A.store.newer, true); assert.match(P.A.ui.sheet.text, /no guardo nada/); D.conecta(true); await M.avanza(5000); assert.equal(D.datos.get(k), suyo); assert.equal(M.guardados, 2);
});
test('lo apartado que no se puede leer no impide abrir la app', async () => {
  const M = await cuenta(), D = M.aparato(); D.datos.set('mesociclo.pend.u1.' + LUNES, '{roto'); D.datos.set('mesociclo.pend.u1.cfg', J({j: 3, a: 7})); D.datos.set('mesociclo.pend.u1.nada', '1'); const P = await abierta(D); assert.equal(dia(P).type, 'Torso'); poner(P, 'x'); await M.avanza(3000); assert.equal(enCuenta(M).ses.length, 2);
});
test('una página antigua guarda los ajustes sin los valores de los bloques: se recuperan y se vuelven a guardar', async () => {
  const M = await cuenta(), P = await abierta(M.aparato()); P.A.state.cfg.blk = P.A.sBlk({n: 6, run: {t: {larga: {vol: 8}}, des: [6], dv: 30}}); P.A.markDirty('cfg'); await M.avanza(3000); const {run, gym, blk, v, ...vieja} = M.lee('cfg'); assert.equal(blk.n, 6);
  M.pon('cfg', {j: J({...vieja, v: 3, mode: 'done'}), updated: M.ahora}); P.A.store.nocopy = true; await M.avanza(9000); assert.equal(P.A.state.cfg.mode, 'done'); assert.deepEqual(JSON.parse(J(P.A.state.cfg.blk)), blk); assert.deepEqual(M.lee('cfg').blk, blk); assert.equal(M.lee('cfg').v, 6);
});
test('las recuperaciones que se cuentan, en palabras', () => {
  const A = cargarNueva(), t = (n, rf) => A.recNote({n, rf});
  assert.equal(t(8, false), 'Se cuentan 7 recuperaciones: tras la última repetición no hay.'); assert.equal(t(8, true), 'Se cuentan 8 recuperaciones.');
  assert.equal(t(2, false), 'Se cuenta 1 recuperación: tras la última repetición no hay.'); assert.equal(t(1, true), 'Se cuenta 1 recuperación.'); assert.equal(t(1, false), 'No se cuenta ninguna recuperación: tras la última repetición no hay.');
});

/* ---------- partidas al azar (partidas.mjs). SEMILLAS=1-500 para probar muchas más ---------- */
const [de, a] = (process.env.SEMILLAS || '1-40').split('-').map(Number);
for (const [nombre, f] of [['cada ventana sigue viendo lo suyo, y al final está en todas partes', propias], ['todas cambian lo mismo: no se pierde nada y acaban iguales', mezcladas]])
  test(`dos dispositivos con dos ventanas, cortes, cierres y horas mal puestas: ${nombre}`, async () => {
    let n = 0; for (let s = de; s <= a; s++) { const x = await f(s); assert.deepEqual(x.fallos, [], 'semilla ' + s); n += x.guardados; }
    assert.ok(n > (a - de) * 8, 'se ha subido de verdad: ' + n);
  });
