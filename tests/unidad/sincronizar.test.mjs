import test from 'node:test';
import assert from 'node:assert/strict';
import {cargarNueva, cargarReferencia} from '../cargar.mjs';
import {CASO, LUNES, datosAntiguos} from '../datos.mjs';

/* una página conectada a una cuenta, con Firestore de mentira: envios guarda lo que se manda */
function pagina(docs = {}) {
  const A = cargarNueva(), envios = [];
  const ref = k => ({set: d => { envios.push([k, d.j]); return Promise.resolve(); }});
  Object.assign(A.store, {mode: 'cloud', uid: 'u1', fb: {uid: 'u1'}, safe: true, booted: true, seen: true, appRef: ref('cfg'), weeksRef: {doc: ref}, fs: {waitForPendingWrites: () => Promise.resolve()}});
  A.readCfg(docs.cfg || JSON.stringify(A.defaultCfg())); Object.keys(docs).forEach(k => { if (k !== 'cfg') A.readWeek(k, docs[k]); });
  A.ui.wk = LUNES; A.ui.di = 0;
  return {A, envios, ultimo: k => envios.filter(x => x[0] === k).pop()[1]};
}
const nombres = A => A.runsOf(A.getWeek(LUNES).days[0]).map(s => s.nom);
const poner = (A, nom) => A.addRun(LUNES, 0, {...CASO(), nom});

test('un aviso atrasado de un guardado propio no devuelve la pantalla atrás', () => {
  const {A, ultimo} = pagina(); poner(A, 'uno'); A.fbWrite(LUNES); const t1 = ultimo(LUNES); poner(A, 'dos'); A.fbWrite(LUNES); const t2 = ultimo(LUNES);
  assert.notEqual(t1, t2); A.readWeek(LUNES, t1); assert.deepEqual(nombres(A), ['uno', 'dos']); A.readWeek(LUNES, t2); assert.deepEqual(nombres(A), ['uno', 'dos']);
});
test('si otro dispositivo deja el documento como estaba antes, se lee', () => {
  const {A, ultimo} = pagina(); A.state.cfg.mode = 'done'; A.fbWrite('cfg'); const t1 = ultimo('cfg'); A.readCfg(t1);
  A.state.cfg.mode = 'planned'; A.fbWrite('cfg'); A.readCfg(ultimo('cfg')); assert.equal(A.state.cfg.mode, 'planned');
  A.readCfg(t1); assert.equal(A.state.cfg.mode, 'done');
});
test('un cambio de otro dispositivo que se cruza con un guardado propio no gana si el propio es posterior', () => {
  const {A, ultimo} = pagina(), B = pagina(); poner(B.A, 'del ordenador'); B.A.fbWrite(LUNES); const remoto = B.ultimo(LUNES);
  poner(A, 'del móvil'); A.fbWrite(LUNES); const mio = ultimo(LUNES);
  A.readWeek(LUNES, remoto); assert.deepEqual(nombres(A), ['del ordenador']); A.readWeek(LUNES, mio); assert.deepEqual(nombres(A), ['del móvil']);
  /* y uno que llega después, sí */
  A.readWeek(LUNES, remoto); assert.deepEqual(nombres(A), ['del ordenador']);
});
test('lo que se está escribiendo no lo pisa un aviso', () => {
  const {A} = pagina(), B = pagina(); poner(B.A, 'otra'); B.A.fbWrite(LUNES); poner(A, 'mía'); assert.equal(A.store.dirty[LUNES], true);
  assert.equal(A.readWeek(LUNES, B.ultimo(LUNES)), false); assert.deepEqual(nombres(A), ['mía']);
});
test('un documento antiguo que no esté en ninguna copia previa detiene la escritura hasta copiarlo', () => {
  const {A} = pagina(), d = datosAntiguos(cargarReferencia()), viejo = JSON.stringify(d.weeks[LUNES]); assert.equal(A.store.safe, true);
  A.readWeek(LUNES, viejo); assert.equal(A.store.safe, false); assert.deepEqual(A.unkept(), [LUNES]);
  A.store.kept[LUNES] = viejo; assert.deepEqual(A.unkept(), []);
  A.store.safe = true; A.store.raw = {}; A.readWeek(LUNES, viejo); assert.equal(A.store.safe, true, 'si ya está copiado, no');
});
test('sin copia posible no se escribe, salvo que se cierre la página', () => {
  const {A, envios} = pagina(), d = datosAntiguos(cargarReferencia()); A.readWeek(LUNES, JSON.stringify(d.weeks[LUNES])); poner(A, 'x');
  A.flush(LUNES); assert.equal(envios.length, 0); assert.equal(A.store.dirty[LUNES], true);
  A.flush(LUNES, true); assert.equal(envios.length, 1); assert.equal(JSON.parse(envios[0][1]).v, 4);
});
test('una semana que no se puede leer no se sobrescribe', () => {
  const {A, envios} = pagina({[LUNES]: '{"days":[1,2]}'}); assert.equal(A.store.bad[LUNES], true); poner(A, 'x'); A.store.safe = true; A.flush(LUNES); A.flush(LUNES, true); assert.equal(envios.length, 0);
});
test('con datos de una versión más nueva no se escribe nada', () => {
  const {A, envios} = pagina(); poner(A, 'x'); A.readCfg(JSON.stringify({...A.defaultCfg(), v: 7})); assert.equal(A.store.newer, true); A.flush(LUNES); A.flush('cfg', true); assert.equal(envios.length, 0);
});
test('una página antigua guarda los ajustes sin los valores de los bloques: se recuperan y se vuelven a guardar', () => {
  const {A, ultimo} = pagina(); A.state.cfg.blk = A.sBlk({n: 6, run: {t: {larga: {vol: 8}}, des: [6], dv: 30}}); A.fbWrite('cfg'); const {run, gym, blk, v, ...vieja} = JSON.parse(ultimo('cfg')); assert.equal(blk.n, 6);
  A.readCfg(JSON.stringify({...vieja, v: 3, mode: 'done'})); assert.equal(A.state.cfg.mode, 'done'); assert.deepEqual(JSON.parse(JSON.stringify(A.state.cfg.blk)), blk); assert.equal(!!A.store.dirty.cfg, true);
});
test('las recuperaciones que se cuentan, en palabras', () => {
  const A = cargarNueva(), t = (n, rf) => A.recNote({n, rf});
  assert.equal(t(8, false), 'Se cuentan 7 recuperaciones: tras la última repetición no hay.'); assert.equal(t(8, true), 'Se cuentan 8 recuperaciones.');
  assert.equal(t(2, false), 'Se cuenta 1 recuperación: tras la última repetición no hay.'); assert.equal(t(1, true), 'Se cuenta 1 recuperación.'); assert.equal(t(1, false), 'No se cuenta ninguna recuperación: tras la última repetición no hay.');
});
