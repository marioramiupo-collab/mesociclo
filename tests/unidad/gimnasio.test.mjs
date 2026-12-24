import test from 'node:test';
import assert from 'node:assert/strict';
import {cargarNueva} from '../cargar.mjs';
import {CASO, LUNES} from '../datos.mjs';

/* app recién abierta un miércoles a las 18:00, con el reloj en manos de la prueba */
const AHORA = new Date('2026-12-23T18:00:00').getTime(), HOY = 2, MIN = 6e4, HORA = 36e5;
const nueva = () => { const A = cargarNueva(); A.reloj.ahora = AHORA; A.state.cfg = A.defaultCfg(); A.store.booted = true; A.store.uid = 'local'; A.ui.wk = LUNES; A.ui.di = HOY; return A; };
const serie = o => Object.assign({kg: '', reps: '', rpe: '', rir: '', dist: '', time: '', done: false}, o);
const series = (n, o) => Array.from({length: n}, () => serie(o));
/* pone unos ejercicios en un día, como si se hubieran programado en otra visita: {id: series} o [id, series, extra] */
const pon = (A, di, filas, k = LUNES) => { A.ensureWeek(k).days[di] = {type: 'Torso', rows: filas.map(([ex, s, x]) => ({ex, s: s.map(serie), ...x}))}; A.markDirty(k); };
const filas = (A, di = HOY, k = LUNES) => A.getWeek(k).days[di].rows, t = (A, i = 0, j = 0, di = HOY, k = LUNES) => filas(A, di, k)[i].s[j];
const cambia = (A, i, j, o, di = HOY) => Object.entries(o).forEach(([k, v]) => A.editSet(LUNES, di, 'g', i, j, x => { x[k] = v; }));
/* cierra la página y la vuelve a abrir */
const recarga = A => { const B = cargarNueva(A.entorno); B.reloj.ahora = A.reloj.ahora; B.state.cfg = B.sanitizeCfg(A.clone(A.state.cfg)); B.state.weeks = B.sanitizeWeeks(A.clone(A.state.weeks)); B.store.booted = true; B.store.uid = 'local'; B.ui.wk = LUNES; B.ui.di = HOY; return B; };

test('entrenar: lo programado se guarda aparte de lo hecho', () => {
  const A = nueva(); pon(A, HOY, [['e15', series(2, {kg: 100, reps: 5})]]); A.startTrain(LUNES, HOY, 'g');
  cambia(A, 0, 0, {kg: 97.5, reps: 4, rpe: 8.5}); A.tickSet(LUNES, HOY, 'g', 0, 0, true);
  assert.deepEqual(t(A), serie({kg: 97.5, reps: 4, rpe: 8.5, done: true, p: {kg: 100, reps: 5}}));
  assert.equal(A.aggW(LUNES, false).ton, 1000, 'programado: 2 × 100 × 5'); assert.equal(A.aggW(LUNES, true).ton, 390, 'hecho: 97,5 × 4');
  assert.equal(A.planDiff(filas(A)[0]), true); assert.equal(A.setsTxt(A.planRow(filas(A)[0]).s, A.exOf('e15')), '2 × 100 kg × 5');
  /* volver a lo programado antes de marcarla no deja rastro */
  cambia(A, 0, 1, {kg: 90}); assert.deepEqual(t(A, 0, 1).p, {kg: 100, reps: 5}); cambia(A, 0, 1, {kg: 100}); assert.deepEqual(t(A, 0, 1), serie({kg: 100, reps: 5}));
});
test('corregir una serie hecha, aunque sea otro día, no cambia lo programado', () => {
  for (const vivo of [true, false]) {
    const A = nueva(); pon(A, HOY, [['e15', series(1, {kg: 100, reps: 5})]]); if (vivo) A.startTrain(LUNES, HOY, 'g');
    A.tickSet(LUNES, HOY, 'g', 0, 0, true); assert.deepEqual(t(A).p, {kg: 100, reps: 5}); assert.equal(A.planDiff(filas(A)[0]), false, 'hecha como estaba programada');
    A.reloj.ahora += 26 * HORA; const B = recarga(A); cambia(B, 0, 0, {reps: 4});
    assert.equal(t(B).reps, 4); assert.deepEqual(t(B).p, {kg: 100, reps: 5}); assert.equal(B.aggW(LUNES, false).ton, 500); assert.equal(B.aggW(LUNES, true).ton, 400);
  }
});
test('registrar en una serie vacía es como siempre: cuenta como programado y como hecho', () => {
  const A = nueva(); pon(A, HOY, [['e15', series(1)]]); cambia(A, 0, 0, {kg: 80, reps: 8}); A.tickSet(LUNES, HOY, 'g', 0, 0, true);
  assert.deepEqual(t(A), serie({kg: 80, reps: 8, done: true})); assert.equal(A.aggW(LUNES, false).ton, 640); assert.equal(A.aggW(LUNES, true).ton, 640);
  cambia(A, 0, 0, {reps: 7}); assert.equal(t(A).p, undefined, 'y corregirla enseguida, también');
});
test('programar por la mañana y cambiarlo por la tarde sin marcarlo sigue siendo programar', () => {
  const A = nueva(); pon(A, HOY, [['e15', series(1, {kg: 100, reps: 5})]]); cambia(A, 0, 0, {kg: 102.5}); A.reloj.ahora += 4 * HORA; A.tickSet(LUNES, HOY, 'g', 0, 0, true);
  assert.deepEqual(t(A).p, {kg: 102.5, reps: 5}); assert.equal(A.planDiff(filas(A)[0]), false);
  /* si se cambia y se marca en la misma visita, lo de antes era lo programado */
  const B = nueva(); pon(B, HOY, [['e15', series(1, {kg: 100, reps: 5})]]); cambia(B, 0, 0, {kg: 102.5}); B.reloj.ahora += 20 * MIN; B.tickSet(LUNES, HOY, 'g', 0, 0, true); assert.deepEqual(t(B).p, {kg: 100, reps: 5});
});
test('cambiar una serie justo antes de empezar es programar; con el entrenamiento en marcha, es lo hecho', () => {
  const A = nueva(); pon(A, HOY, [['e15', series(2, {kg: 100, reps: 5})]]); cambia(A, 0, 0, {kg: 102.5}); cambia(A, 0, 1, {kg: 102.5}); A.reloj.ahora += 5 * MIN; A.startTrain(LUNES, HOY, 'g');
  A.tickSet(LUNES, HOY, 'g', 0, 0, true); assert.deepEqual(t(A).p, {kg: 102.5, reps: 5}); cambia(A, 0, 1, {kg: 105}); A.tickSet(LUNES, HOY, 'g', 0, 1, true); assert.deepEqual(t(A, 0, 1).p, {kg: 102.5, reps: 5}); assert.equal(t(A, 0, 1).kg, 105);
});
test('lo que se añade al entrenar no estaba programado, pero cuenta en los totales de siempre', () => {
  const A = nueva(); pon(A, HOY, [['e15', series(1, {kg: 100, reps: 5})], ['e16', series(1)]]); A.startTrain(LUNES, HOY, 'g');
  A.ACT.tradd(); A.tickSet(LUNES, HOY, 'g', 0, 1, true); cambia(A, 1, 0, {kg: 60, reps: 10}); A.tickSet(LUNES, HOY, 'g', 1, 0, true);
  assert.equal(t(A, 0, 1).p, null); assert.equal(t(A, 1, 0).p, null); const g = A.getWeek(LUNES).days[HOY];
  assert.equal(A.gymTotals(g, false).sets, 1); assert.equal(A.gymTotals(g, true).sets, 2); assert.equal(A.aggW(LUNES, false).sets, 3);
  /* en la semana, una serie añadida sí se programa */
  const B = nueva(); pon(B, HOY, [['e15', series(1, {kg: 100, reps: 5})]]); B.mutDay(LUNES, HOY, d => { const q = d.rows[0].s; B.moreSet(LUNES, HOY, 'g', q, 1, q[0]); }); assert.deepEqual(t(B, 0, 1), serie({kg: 100, reps: 5})); assert.equal(B.gymTotals(B.getWeek(LUNES).days[HOY], false).sets, 2);
});
test('desmarcar, volver a lo programado y darlo por bueno', () => {
  const A = nueva(), hoja = a => A.sheetAct({dataset: {sa: a}, classList: {contains: () => false}}, {}); pon(A, HOY, [['e15', series(1, {kg: 100, reps: 5})]]); A.startTrain(LUNES, HOY, 'g');
  A.tickSet(LUNES, HOY, 'g', 0, 0, true); A.tickSet(LUNES, HOY, 'g', 0, 0, false); assert.deepEqual(t(A), serie({kg: 100, reps: 5}), 'desmarcar una serie sin cambios la deja como estaba');
  cambia(A, 0, 0, {kg: 95, rpe: 9}); A.tickSet(LUNES, HOY, 'g', 0, 0, true); const menu = {t: 'setmenu', wk: LUNES, di: HOY, sid: 'g', i: 0, j: 0};
  A.ui.sheet = {...menu}; hoja('splan'); assert.deepEqual(t(A), serie({kg: 100, reps: 5, done: true, p: {kg: 100, reps: 5}}));
  cambia(A, 0, 0, {kg: 95}); A.ui.sheet = {...menu}; hoja('sasplan'); assert.deepEqual(t(A), serie({kg: 95, reps: 5, done: true})); assert.equal(A.aggW(LUNES, false).ton, 475);
});
test('solo RPE programado: se proponen peso y repeticiones de la última vez y no se inventa el plan', () => {
  const A = nueva(); pon(A, 0, [['e15', series(2, {kg: 80, reps: 6, done: true})]]); pon(A, HOY, [['e15', series(2, {rpe: 8})]]); A.startTrain(LUNES, HOY, 'g');
  let c = A.trCur(); assert.deepEqual(c.sug, {v: {kg: 80, reps: 6, dist: '', time: ''}, now: false}); assert.match(A.trView(c), /Programado <b>RPE 8<\/b>\. En gris, lo de la última vez/);
  A.ACT.trok(); assert.deepEqual(t(A), serie({kg: 80, reps: 6, rpe: 8, done: true, p: {rpe: 8}})); assert.equal(A.aggW(LUNES, false).ton, 960 + 480, 'donde no hay peso programado cuenta el hecho');
});

test('copiar: por defecto lo de las casillas; si se pide, lo programado. Nada sale marcado ni con notas', () => {
  const A = nueva(), sig = A.addDays(LUNES, 7); pon(A, 0, [['e15', [serie({kg: 97.5, reps: 4, rpe: 9, done: true, p: {kg: 100, reps: 5}}), serie({kg: 60, reps: 12, done: true, p: null})], {nota: 'x', ss: 1}], ['e16', series(1, {kg: 70, reps: 8, done: true}), {ss: 1}]]);
  assert.equal(A.weekDiff(LUNES), true); A.copyWeek(LUNES, sig, 0); assert.deepEqual(filas(A, 0, sig), [{ex: 'e15', s: [serie({kg: 97.5, reps: 4, rpe: 9}), serie({kg: 60, reps: 12})], ss: 1}, {ex: 'e16', s: series(1, {kg: 70, reps: 8}), ss: 1}]);
  A.copyWeek(LUNES, sig, 5, true); assert.deepEqual(filas(A, 0, sig)[0], {ex: 'e15', s: [serie({kg: 105, reps: 5})], ss: 1});
  A.createBlock({k: LUNES, n: 3, gym: {kg: 2.5, ser: '', cada: 1, dur: true, des: [], ds: '', dk: ''}, run: {t: {}, des: [], dv: ''}, plan: true}); assert.equal(filas(A, 0, A.addDays(LUNES, 14))[0].s[0].kg, 105); assert.equal(filas(A, 0, A.addDays(LUNES, 14))[0].s.length, 1);
  assert.equal(A.weekDiff(sig), false); A.copyDay({k: LUNES, i: 0}, {k: LUNES, i: 4}); assert.deepEqual(filas(A, 4)[0].s[0], serie({kg: 97.5, reps: 4, rpe: 9})); assert.equal(filas(A, 4)[0].nota, undefined); assert.equal(filas(A, 0)[0].nota, 'x', 'el original no se toca');
});
test('si solo había series sin programar, la copia de lo programado deja una vacía', () => {
  const A = nueva(); assert.deepEqual(A.freshRow({ex: 'e15', s: [serie({kg: 60, reps: 12, done: true, p: null})]}, true), {ex: 'e15', s: [serie()]});
});

const ss = l => l.map(r => r.ex + (r.ss || '')).join(' ');
const R = (...x) => x.map(q => { const [ex, m] = q.split(':'); return {ex, s: series(3, {kg: 1, reps: 1}), ...(m ? {ss: +m} : {})}; });
test('superseries: unir, sacar, mover y numerar', () => {
  const A = nueva(); let l = R('a', 'b', 'c', 'd', 'e'); A.joinNext(l, 1); assert.equal(ss(l), 'a b1 c1 d e'); A.joinNext(l, 2); assert.equal(ss(l), 'a b1 c1 d1 e'); A.joinNext(l, 0); assert.equal(ss(l), 'a1 b1 c1 d1 e');
  l = R('a:1', 'b:1', 'c:1', 'd'); A.leaveSS(l, 1); assert.equal(ss(l), 'a1 c1 b d', 'el del medio pasa detrás'); A.leaveSS(l, 0); assert.equal(ss(l), 'a c b d', 'nadie se queda solo en una superserie');
  l = R('a:1', 'b:1', 'c:2', 'd:2'); assert.deepEqual(A.blocksOf(l), [[0, 1], [2, 3]]); A.joinNext(l, 1); assert.equal(ss(l), 'a1 b1 c1 d1');
  l = R('a', 'b:1', 'c:1', 'd'); A.moveRow(l, 1, 1); assert.equal(ss(l), 'a c1 b1 d', 'dentro, de uno en uno'); A.moveRow(l, 2, 1); assert.equal(ss(l), 'a d c1 b1', 'en el borde, entera'); A.moveRow(l, 0, 1); assert.equal(ss(l), 'd a c1 b1'); A.moveRow(l, 1, 1); assert.equal(ss(l), 'd c1 b1 a', 'y otro no la parte'); A.moveRow(l, 0, -1); A.moveRow(l, 3, 1); assert.equal(ss(l), 'd c1 b1 a');
  l = R('a:7', 'b:7', 'c:7', 'd', 'e:3', 'f:3'); A.fixSS(l); assert.equal(ss(l), 'a1 b1 c1 d e2 f2'); assert.equal(A.ssName(l[5]), 'Superserie B');
});
test('orden de las series: una de cada ejercicio por ronda, y lo saltado al final', () => {
  const A = nueva(), l = R('a', 'b:1', 'c:1'); l[0].s = series(2, {reps: 1}); l[2].s = series(2, {reps: 1});
  assert.equal(A.steps(l).map(x => l[x.i].ex + (x.j + 1)).join(' '), 'a1 a2 b1 c1 b2 c2 b3');
  const sig = (i, j) => { l[i].s[j].done = true; const n = A.nextStep(l, i, j); return n && l[n.i].ex + (n.j + 1); };
  assert.equal(sig(1, 0), 'c1'); assert.equal(sig(2, 0), 'b2'); assert.equal(sig(2, 1), 'b2', 'falta la de su ronda'); assert.equal(sig(1, 1), 'b3'); assert.equal(sig(1, 2), 'a1', 'lo que se había saltado'); assert.equal(sig(0, 0), 'a2'); assert.equal(sig(0, 1), null);
});
test('descanso: ninguno dentro de la ronda; después, el del último ejercicio hecho', () => {
  const A = nueva(); A.setGymEx('e15', {rest: 60}); A.setGymEx('e16', {rest: 150}); pon(A, HOY, [['e15', series(2, {kg: 1, reps: 1}), {ss: 1}], ['e16', series(2, {kg: 1, reps: 1}), {ss: 1}]]); A.startTrain(LUNES, HOY, 'g');
  const marca = (i, j) => { A.tickSet(LUNES, HOY, 'g', i, j, true); return A.restAfter(LUNES, HOY, 'g', i, j); };
  assert.deepEqual(marca(0, 0), {i: 1, j: 0}); assert.equal(A.T.rest, null); assert.deepEqual(marca(1, 0), {i: 0, j: 1}); assert.deepEqual(A.T.rest, {ex: 'e16', from: AHORA, end: AHORA + 150e3, rung: false});
  /* si se hacen al revés, también se descansa al completar la ronda */
  assert.deepEqual(marca(1, 1), {i: 0, j: 1}); assert.equal(A.T.rest, null); assert.equal(marca(0, 1), null); assert.equal(A.T.rest, null, 'tras la última serie de la sesión no hay descanso');
});
test('descanso y salto de kg: por ejercicio, si no el general; sin nada puesto no se inventa', () => {
  const A = nueva(); assert.equal(A.restOf('e15'), 0); assert.equal(A.kgStep('e15'), 2.5); A.state.cfg.gym.rest = 90; A.setGymEx('e15', {rest: 180, paso: 1.25}); assert.equal(A.restOf('e15'), 180); assert.equal(A.restOf('e16'), 90); assert.equal(A.kgStep('e15'), 1.25);
  A.setGymEx('e15', {rest: ''}); assert.equal(A.restOf('e15'), 90); A.setGymEx('e15', {paso: ''}); assert.deepEqual(A.state.cfg.gym.ex, {}, 'sin ajustes no queda nada guardado');
  A.setGymEx('e8', {nota: 'Codo pegado'}); A.ui.sheet = {t: 'exedit', id: 'e8'}; A.delEx({id: 'e8'}); assert.deepEqual(A.state.cfg.gym.ex, {}, 'al borrar un ejercicio, sus ajustes también');
});

test('la última vez: solo lo hecho con ✓, el día anterior más cercano', () => {
  const A = nueva(), ant = A.addDays(LUNES, -7); pon(A, 0, [['e15', series(2, {kg: 80, reps: 6, done: true}), {nota: 'Bien'}]], ant); pon(A, 0, [['e15', [serie({kg: 90, reps: 5, done: true}), serie({kg: 85, reps: 5})]], ['e15', series(1, {kg: 60, reps: 12, done: true})]]); pon(A, 1, [['e15', series(1, {kg: 200, reps: 1})]]);
  const hoy = A.addDays(LUNES, HOY), l = A.lastRow('e15', hoy, 0); assert.equal(l.date, LUNES); assert.deepEqual(l.r.s.map(x => x.kg), [90]); assert.deepEqual(A.lastRow('e15', hoy, 1).r.s.map(x => x.kg), [60], 'si sale dos veces, cada una con la suya');
  assert.equal(A.lastRow('e15', LUNES, 0).r.nota, 'Bien'); assert.equal(A.lastRow('e15', ant, 0), null); assert.equal(A.lastRow('e16', hoy, 0), null);
  /* propuesta para una serie vacía: la anterior de hoy o la misma de la última vez */
  const r = {ex: 'e15', s: [serie(), serie()]}; assert.deepEqual(A.suggest(r, 0, l).v, {kg: 90, reps: 5, dist: '', time: ''}); r.s[0] = serie({kg: 92.5, reps: 5}); assert.deepEqual(A.suggest(r, 1, l), {v: {kg: 92.5, reps: 5, dist: '', time: ''}, now: true}); assert.equal(A.suggest({ex: 'e16', s: [serie()]}, 0, null), null);
});

/* récords de una serie nueva frente a otras ya hechas */
const marca = (A, ex, o, antes) => A.recordsVs(A.exOf(ex), serie({...o, done: true}), antes.map(serie)).map(r => r.k + ' ' + Math.round(r.v * 10) / 10 + '>' + Math.round(r.old * 10) / 10).join(', ');
test('récords de fuerza: peso, 1RM estimado (Epley) y repeticiones con ese peso', () => {
  const A = nueva(), antes = [{kg: 100, reps: 5}, {kg: 90, reps: 8}];
  assert.equal(marca(A, 'e15', {kg: 102.5, reps: 5}, antes), 'kg 102.5>100, rm 119.6>116.7'); assert.equal(marca(A, 'e15', {kg: 100, reps: 6}, antes), 'rm 120>116.7, reps 6>5'); assert.equal(marca(A, 'e15', {kg: 102.5, reps: 1}, antes), 'kg 102.5>100');
  assert.equal(marca(A, 'e15', {kg: 100, reps: 5}, antes), '', 'igualar no es récord'); assert.equal(marca(A, 'e15', {kg: 90, reps: 9}, antes), 'rm 117>116.7, reps 9>8'); assert.equal(marca(A, 'e15', {kg: 80, reps: 8}, antes), '', 'ya hiciste 8 con más peso');
  assert.equal(marca(A, 'e15', {kg: 60, reps: 30}, [{kg: 60, reps: 20}]), 'reps 30>20', 'con más de 12 repeticiones no se estima el 1RM'); assert.equal(marca(A, 'e15', {kg: 100, reps: 5}, []), '', 'la primera vez no hay con qué comparar');
  assert.equal(A.markLine(A.recordsVs(A.exOf('e15'), serie({kg: 102.5, reps: 5, done: true}), antes.map(serie))).replace(/\u00a0/g, ' '), 'más peso: 102,5 kg (antes 100) · 1RM estimado: 119,6 kg (antes 116,7)');
});
test('récords sin peso, con ayuda y de distancia', () => {
  const A = nueva(); assert.equal(marca(A, 'e17', {reps: 12}, [{reps: 10}, {kg: 10, reps: 14}]), 'reps 12>10', 'sin peso solo se compara con lo hecho sin peso'); assert.equal(marca(A, 'e17', {kg: -20, reps: 9}, [{kg: -20, reps: 8}, {kg: -30, reps: 12}]), 'reps 9>8'); assert.equal(marca(A, 'e17', {kg: 5, reps: 5}, [{reps: 12}]), '');
  assert.equal(marca(A, 'e2', {dist: 1000, time: 230}, [{dist: 1000, time: 235}, {dist: 500, time: 100}]), 'time 230>235'); assert.equal(marca(A, 'e2', {dist: 1000, time: 240}, [{dist: 1000, time: 235}]), ''); assert.equal(marca(A, 'e2', {dist: 2000, time: 500}, [{dist: 1000, time: 235}]), '', 'otra distancia no se compara');
  assert.equal(A.exOf('e23').name, 'Sled Push'); assert.equal(marca(A, 'e23', {dist: 50, kg: 120, time: 80}, [{dist: 50, kg: 100, time: 60}]), 'kgd 120>100'); assert.equal(marca(A, 'e23', {dist: 50, kg: 100, time: 55}, [{dist: 50, kg: 100, time: 60}, {dist: 50, kg: 80, time: 40}]), 'time 55>60', 'el tiempo solo cuenta con la misma carga');
});
test('el aviso de récord cuenta solo series con ✓ de ese día o anteriores', () => {
  const A = nueva(); pon(A, 0, [['e15', [serie({kg: 100, reps: 5, done: true}), serie({kg: 150, reps: 5})]]]); pon(A, 5, [['e15', series(1, {kg: 140, reps: 5, done: true})]]); pon(A, HOY, [['e15', [serie({kg: 105, reps: 5}), serie({kg: 105, reps: 5}), serie({kg: 100, reps: 5})]]]);
  assert.deepEqual(A.tickSet(LUNES, HOY, 'g', 0, 0, true).map(r => [r.k, r.old === 100 || Math.round(r.old)]), [['kg', true], ['rm', 117]], 'la de 150 no tiene ✓ y la de 140 es de otro día posterior'); assert.deepEqual(A.tickSet(LUNES, HOY, 'g', 0, 1, true), [], 'repetirlo en la misma sesión ya no es récord'); assert.deepEqual(A.tickSet(LUNES, HOY, 'g', 0, 0, false), []);
  /* resumen de la sesión: el mejor de cada clase, frente a días anteriores */
  A.tickSet(LUNES, HOY, 'g', 0, 0, true); cambia(A, 0, 2, {kg: 107.5}); A.tickSet(LUNES, HOY, 'g', 0, 2, true); const l = A.sesRecords(A.getWeek(LUNES).days[HOY], A.addDays(LUNES, HOY)); assert.equal(l.length, 1); assert.deepEqual(l[0].l.map(r => [r.k, Math.round(r.v * 10) / 10]), [['kg', 107.5], ['rm', 125.4]]);
});

test('duración: del inicio a la última serie hecha. Carga = RPE × minutos', () => {
  const A = nueva(); pon(A, HOY, [['e15', series(3, {kg: 100, reps: 5})]]); A.startTrain(LUNES, HOY, 'g'); assert.equal(A.getWeek(LUNES).days[HOY].ses, undefined, 'empezar no guarda nada');
  A.reloj.ahora += 12 * MIN; A.tickSet(LUNES, HOY, 'g', 0, 0, true); A.reloj.ahora += 53 * MIN; A.tickSet(LUNES, HOY, 'g', 0, 1, true); A.reloj.ahora += 20 * MIN; cambia(A, 0, 2, {kg: 90});
  const S = () => A.sesById(A.getWeek(LUNES).days[HOY], 'g'); assert.deepEqual(S().real, {ini: AHORA, time: 65 * 60, rpe: ''}); assert.match(A.trInfo(), /^85 min · 2 de 3 series$/);
  A.mutGymReal(LUNES, HOY, 'g', r => { r.rpe = 7; }); assert.equal(A.gymLoad(S().real).replace(/<[^>]+>/g, ''), 'Carga 455 (RPE × minutos)');
});
test('retomar una sesión suma el tiempo de ahora al que ya tenía, sin contar la pausa', () => {
  const A = nueva(), real = () => A.sesById(A.getWeek(LUNES).days[HOY], 'g').real; pon(A, HOY, [['e15', series(3, {kg: 100, reps: 5})]]); A.startTrain(LUNES, HOY, 'g'); A.reloj.ahora += 60 * MIN; A.tickSet(LUNES, HOY, 'g', 0, 0, true); A.stopTrain();
  A.reloj.ahora += 180 * MIN; A.startTrain(LUNES, HOY, 'g'); assert.equal(A.T.ses.j, 1, 'sigue por la primera sin hacer'); assert.match(A.trInfo(), /^60 min/); A.reloj.ahora += 15 * MIN; A.tickSet(LUNES, HOY, 'g', 0, 1, true); assert.deepEqual(real(), {ini: AHORA, time: 75 * 60, rpe: ''});
  A.tickSet(LUNES, HOY, 'g', 0, 1, false); assert.equal(real().time, 75 * 60); const B = recarga(A); B.loadTr(); assert.equal(B.T.ses.prev, 3600, 'y sobrevive a una recarga');
});
test('marcar por error y desmarcar no deja una duración', () => {
  const A = nueva(); pon(A, HOY, [['e15', series(1, {kg: 100, reps: 5})]]); A.startTrain(LUNES, HOY, 'g'); A.tickSet(LUNES, HOY, 'g', 0, 0, true); A.tickSet(LUNES, HOY, 'g', 0, 0, false); assert.equal(A.getWeek(LUNES).days[HOY].ses, undefined); assert.deepEqual(t(A), serie({kg: 100, reps: 5}));
  /* y vaciar las casillas de la semana borra el registro entero */
  A.tickSet(LUNES, HOY, 'g', 0, 0, true); A.mutGymReal(LUNES, HOY, 'g', r => { r.time = ''; }); assert.equal(A.getWeek(LUNES).days[HOY].ses, undefined);
});
test('programado frente a hecho de una sesión', () => {
  const A = nueva(); pon(A, HOY, [['e15', series(3, {kg: 100, reps: 5, rpe: 8})], ['e2', series(1, {dist: 1000})]]); A.startTrain(LUNES, HOY, 'g'); cambia(A, 0, 0, {reps: 4, rpe: 9}); A.tickSet(LUNES, HOY, 'g', 0, 0, true); A.tickSet(LUNES, HOY, 'g', 0, 1, true); cambia(A, 1, 0, {time: 240}); A.tickSet(LUNES, HOY, 'g', 1, 0, true);
  assert.equal(A.gymCmp(A.getWeek(LUNES).days[HOY]).replace(/<[^>]+>/g, '|').replace(/\|+/g, '|'), '|Programado|Hecho|Series|4|3|Reps|15|9|Kg|1500|900|Metros|1000|1000|RPE medio|8|8,5|');
});
test('textos de una serie', () => {
  const A = nueva(), f = A.exOf('e15'), s = A.exOf('e2'), k = A.exOf('e23'), x = (o, e = f) => A.setTxt(serie(o), e);
  assert.equal(x({kg: 82.5, reps: 5, rpe: 8.5}), '82,5 kg × 5 @8,5'); assert.equal(x({reps: 12}), '12 reps'); assert.equal(x({kg: 80}), '80 kg'); assert.equal(x({rpe: 8}), 'RPE 8'); assert.equal(x({kg: 80, reps: 6, rir: 2}), '80 kg × 6 RIR 2'); assert.equal(x({kg: 0, reps: 8}), '8 reps'); assert.equal(x({}), '');
  assert.equal(x({dist: 1000, time: 235}, s), '1000 m en 3:55'); assert.equal(x({dist: 50, time: 75, kg: 100}, k), '50 m en 1:15 con 100 kg'); assert.equal(x({time: 75}, s), '1:15'); assert.equal(A.setsTxt([serie({kg: 80, reps: 6}), serie({kg: 80, reps: 6}), serie(), serie({kg: 85, reps: 4})], f), '2 × 80 kg × 6 · 85 kg × 4');
});
test('CSV: las columnas de siempre y, detrás, lo programado, la superserie, la nota y la sesión', async () => {
  const A = nueva(); pon(A, HOY, [['e15', [serie({kg: 97.5, reps: 4, rpe: 9, done: true, p: {kg: 100, reps: 5}}), serie({kg: 60, reps: 12, done: true, p: null})], {nota: 'Hombro; "cargado"', ss: 1}], ['e16', series(1, {kg: 70, reps: 8}), {ss: 1}]]); A.mutGymReal(LUNES, HOY, 'g', r => { r.time = 3900; r.rpe = 7; }); A.addRun(LUNES, HOY, CASO());
  A.mutSes(LUNES, HOY, l => { Object.assign(l[0], {time: 3600, rpe: 6.5}); });
  let csv = ''; A.entorno.window.claude = {use: async () => ({save: async x => { csv = x.data; }})}; await A.exportCsv(); const l = csv.replace(/^\ufeff/, '').split('\n').map(x => x.slice(1, -1).split('","'));
  assert.deepEqual(l[0].slice(0, 15), ['fecha', 'semana', 'dia', 'tipo', 'ejercicio', 'grupo', 'serie', 'kg', 'reps', 'rpe', 'rir', 'metros', 'tiempo_s', 'hecho', 'tonelaje_kg']); assert.equal(l[0].length, 27); assert.deepEqual(l[0].slice(23), ['sesion_min', 'sesion_rpe', 'prog_sesion_min', 'prog_sesion_rpe']); assert.equal(l.length, 4);
  assert.deepEqual(l[1], ['2026-12-23', '52', 'Miércoles', 'Torso', 'Press banca', 'Pectoral', '1', '97.5', '4', '9', '', '', '', '1', '390', '100', '5', '', '', '', '', 'A', 'Hombro; ""cargado""', '65', '7', '60', '6.5']); assert.deepEqual(l[2].slice(15, 21), ['', '', '', '', '', '']); assert.deepEqual(l[3].slice(13, 17), ['0', '560', '70', '8']);
});
test('valores raros en lo nuevo: se acotan o se descartan', () => {
  const A = nueva(), malo = '<img src=x onerror=alert(1)>', w = A.sanitizeWeek({days: [{type: 'Torso', rows: [{ex: 'e15', nota: malo.repeat(90), ss: malo, s: [{kg: 1, p: malo}, {kg: 1, p: {kg: malo, reps: '7', otro: 1}}, {kg: 1, p: {}}, {kg: 1, p: [1]}, {kg: 1, p: null}]}, {ex: 'e16', ss: 2, nota: '  ', s: []}, {ex: 'e17', ss: 2, s: []}, {ex: 'e18', ss: 500, s: []}], ses: [{id: 'g', k: 'gym', real: {ini: malo, time: -4, rpe: 50}}]}, {}, {}, {}, {}, {}, {}]});
  const l = w.days[0].rows; assert.equal(l[0].nota.length, 1000); assert.deepEqual(l[0].s.map(x => x.p), [undefined, {reps: 7}, null, undefined, null]); assert.deepEqual(l.map(r => r.ss), [undefined, 1, 1, undefined]); assert.equal(l[1].nota, undefined); assert.deepEqual(w.days[0].ses, [{id: 'g', k: 'gym', mom: '', real: {ini: '', time: '', rpe: 10}}]);
  const g = A.sanitizeCfg({...A.defaultCfg(), gym: {rest: 1e9, son: 'no', vib: false, luz: 1, esc: malo, ex: {e15: {rest: '90', paso: 999, nota: malo.repeat(50), x: 1}, nadie: {rest: 60}, e16: {rest: -5}, e17: 'x'}}}).gym; assert.deepEqual({...g, ex: 0}, {rest: 3600, son: true, vib: false, luz: false, esc: 'rpe', ex: 0}); assert.deepEqual(Object.keys(g.ex), ['e15']); assert.equal(g.ex.e15.rest, 90); assert.equal(g.ex.e15.paso, 100); assert.equal(g.ex.e15.nota.length, 500);
  /* y al pintarlo sale escapado */
  A.state.cfg.gym = g; A.state.weeks[LUNES] = w; A.ui.di = 0; A.startTrain(LUNES, 0, 'g'); for (const h of [A.viewSemana(), A.trView(A.trCur())]) { assert.ok(!h.includes('<img')); assert.ok(h.includes('&lt;img')); }
});
