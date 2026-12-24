import test from 'node:test';
import assert from 'node:assert/strict';
import {cargarNueva, cargarReferencia, cargarFase1, cargarFase2} from '../cargar.mjs';
import {datosAntiguos, datosFase2, CASO, LUNES} from '../datos.mjs';

const copia = o => JSON.parse(JSON.stringify(o));
const serie = (o = {}) => ({kg: '', reps: '', rpe: '', rir: '', dist: '', time: '', done: false, ...o});
const nueva = () => { const A = cargarNueva(); A.state.cfg = A.defaultCfg(); A.store.booted = true; A.ui.wk = LUNES; return A; };
const NADA = {gym: {kg: '', ser: '', cada: 1, dur: true, des: [], ds: '', dk: ''}, run: {t: {}, des: [], dv: ''}};
const params = (o = {}) => ({k: LUNES, n: 4, ...copia(NADA), ...o, gym: {...copia(NADA.gym), ...o.gym}, run: {...copia(NADA.run), ...o.run}});
const paso = (by, val, o = {}) => ({by, val, ob: '', a: '', b: '', est: '', ...o});
const carrera = (tipo, plan) => ({k: 'run', mom: '', tipo, nom: '', rpe: '', plan, real: null});
const continua = (val, by = 'dist', o) => [{t: 'con', p: paso(by, val, o)}];
const semana = (A, w) => A.getWeek(A.addDays(LUNES, 7 * w));
const planes = (A, n, f) => Array.from({length: n}, (_, w) => f(A.runsOf(semana(A, w).days[0])[0].plan));

test('con los valores de siempre, el bloque de gimnasio sale igual que en las tres versiones anteriores', () => {
  const d = datosAntiguos(cargarReferencia(), {semilla: 6, semanas: 4}), f2 = datosFase2(cargarFase2(), cargarFase1(), cargarReferencia(), {semilla: 6, semanas: 4});
  const sinCarreras = w => w.days.map(x => ({type: x.type, rows: x.rows}));
  let n = 0;
  for (const [V, cfg, sem] of [[cargarReferencia(), d.cfg, d.weeks[LUNES]], [cargarFase1(), d.cfg, d.weeks[LUNES]], [cargarFase2(), JSON.parse(f2.cfg), JSON.parse(f2[LUNES])]]) {
    const N = cargarNueva(); N.store.booted = true;
    for (const semanas of [3, 4, 5, 6, 8]) for (const pct of [0, 2.5, 5]) for (const ser of ['none', 'w2', 'w']) for (const deload of [0, 1]) {
      for (const A of [V, N]) { A.state.cfg = A.sanitizeCfg(copia(cfg)); if (A.migrate) A.migrate(A.state.cfg); A.state.weeks = {[LUNES]: A.sanitizeWeek(copia(sem))}; A.state.ver++; }
      V.createBlock({k: LUNES, n: semanas, pct, ser, deload});
      N.createBlock(params({n: semanas, gym: {kg: pct || '', ser: ser === 'none' ? '' : 1, cada: ser === 'w2' ? 2 : 1, des: deload ? [semanas] : [], ds: 40, dk: 10}}));
      assert.deepEqual(Object.keys(N.state.weeks).sort(), Object.keys(V.state.weeks).sort());
      for (const k of Object.keys(V.state.weeks)) { assert.deepEqual(sinCarreras(N.state.weeks[k]), sinCarreras(V.state.weeks[k]), [semanas, pct, ser, deload, k].join(' ')); assert.equal(N.state.weeks[k].blk, V.state.weeks[k].blk); n++; }
    }
  }
  assert.equal(n, 3 * 18 * (3 + 4 + 5 + 6 + 8));
});
test('la hoja se abre con los valores de siempre en gimnasio y ninguno en carrera', () => {
  const A = nueva(); A.openBlock(LUNES); const s = A.ui.sheet;
  assert.deepEqual([s.n, s.gym, s.run], [4, {kg: 2.5, ser: 1, cada: 2, dur: true, des: [4], ds: 40, dk: 10}, {t: {}, des: [], dv: ''}]);
  s.gym.kg = 9; assert.equal(A.state.cfg.blk.gym.kg, 2.5, 'cambiar la hoja no toca lo guardado');
});
test('sin incrementos, carrera y gimnasio se copian tal cual a todas las semanas', () => {
  const A = nueva(); A.setType(LUNES, 1, 'Torso'); A.mutDay(LUNES, 1, g => { g.rows = [{ex: 'e15', s: [serie({kg: 62.25, reps: 5})]}]; });
  A.addRun(LUNES, 0, {...CASO(), plan: [...CASO().plan, {t: 'con', p: paso('dist', 21097)}]}); const plan = copia(A.runsOf(semana(A, 0).days[0])[0].plan);
  A.createBlock(params({n: 5}));
  for (let w = 1; w < 5; w++) { assert.deepEqual(A.runsOf(semana(A, w).days[0])[0].plan, plan); assert.equal(semana(A, w).days[1].rows[0].s[0].kg, 62.25); assert.equal(semana(A, w).blk, (w + 1) + '/5'); }
});
test('cada tipo de carrera sube con lo suyo y los demás no cambian', () => {
  const A = nueva(), pon = (d, t, plan) => A.addRun(LUNES, d, carrera(t, plan));
  pon(0, 'larga', continua(15000, 'dist', {ob: 'hr', a: 140, b: 150, est: 345})); pon(1, 'rodaje', continua(2400, 'time', {ob: 'pace', a: 345})); pon(2, 'intervalos', CASO().plan); pon(3, 'umbral', [{t: 'rep', n: 3, p: paso('time', 600, {ob: 'pace', a: 270, b: 280}), r: paso('time', 120), rf: false}]); pon(4, 'competicion', continua(10000));
  A.createBlock(params({n: 4, run: {t: {larga: {vol: 8}, rodaje: {vol: 10}, intervalos: {rep: 1, cada: 1, rit: 2}, umbral: {tam: 10, rep: 1, cada: 2, rit: 3}}, des: []}}));
  const de = (d, f) => Array.from({length: 4}, (_, w) => f(A.runsOf(semana(A, w).days[d])[0].plan));
  assert.deepEqual(de(0, p => p[0].p.val), [15000, 16200, 17400, 18600]); assert.deepEqual(de(0, p => [p[0].p.a, p[0].p.b, p[0].p.est]), Array(4).fill([140, 150, 345]), 'la FC y el ritmo estimado no cambian');
  assert.deepEqual(de(1, p => p[0].p.val), [2400, 2640, 2880, 3120]);
  assert.deepEqual(de(2, p => p[1].n), [8, 9, 10, 11]); assert.deepEqual(de(2, p => p[1].p.a), [240, 238, 236, 234]); assert.deepEqual(de(2, p => [p[0], p[1].r, p[2]]), Array(4).fill([CASO().plan[0], CASO().plan[1].r, CASO().plan[2]]), 'calentamiento, recuperación y vuelta a la calma, iguales');
  assert.deepEqual(de(3, p => p[0].n), [3, 3, 4, 4]); assert.deepEqual(de(3, p => p[0].p.val), [600, 660, 720, 780]); assert.deepEqual(de(3, p => [p[0].p.a, p[0].p.b]), [[270, 280], [267, 277], [264, 274], [261, 271]]);
  assert.deepEqual(de(4, p => p[0].p.val), Array(4).fill(10000));
});
test('la descarga de carrera y la de gimnasio van por separado, y después se sigue desde donde se dejó', () => {
  const A = nueva(); A.setType(LUNES, 0, 'Torso'); A.mutDay(LUNES, 0, g => { g.rows = [{ex: 'e15', s: [serie({kg: 100, reps: 5}), serie({kg: 100, reps: 5}), serie({kg: 100, reps: 5}), serie({kg: 100, reps: 5}), serie({kg: 100, reps: 5})]}]; });
  A.addRun(LUNES, 0, carrera('larga', [...continua(10000), {t: 'rep', n: 8, p: paso('dist', 400), r: null, rf: false}, {t: 'rep', n: 1, p: paso('dist', 2000), r: null, rf: false}]));
  A.createBlock(params({n: 6, gym: {kg: 10, des: [6], ds: 40, dk: 10}, run: {t: {larga: {vol: 10}}, des: [3, 6], dv: 25}}));
  const kg = Array.from({length: 6}, (_, w) => semana(A, w).days[0].rows[0].s), blk = Array.from({length: 6}, (_, w) => semana(A, w).blk);
  assert.deepEqual(kg.map(s => s[0].kg), [100, 110, 120, 130, 140, 126]); assert.deepEqual(kg.map(s => s.length), [5, 5, 5, 5, 5, 3]);
  /* 10 km, 11 km, descarga desde 11 (−25 %), 12 km, 13 km y descarga desde 13 */
  assert.deepEqual(planes(A, 6, p => p[0].p.val), [10000, 11000, 8300, 12000, 13000, 9800]); assert.deepEqual(planes(A, 6, p => p[1].n), [8, 8, 6, 8, 8, 6]);
  assert.deepEqual(planes(A, 6, p => [p[2].n, p[2].p.val]), [[1, 2000], [1, 2000], [1, 1500], [1, 2000], [1, 2000], [1, 1500]], 'con una sola repetición se acorta');
  assert.deepEqual(blk, ['1/6', '2/6', '3/6 D', '4/6', '5/6', '6/6 D']);
});
test('una semana de descarga solo se rotula si la semana base tiene ese deporte', () => {
  const A = nueva(); A.addRun(LUNES, 0, carrera('larga', continua(10000))); A.createBlock(params({n: 3, gym: {des: [2]}, run: {des: [3], dv: 20}}));
  assert.deepEqual([0, 1, 2].map(w => semana(A, w).blk), ['1/3', '2/3', '3/3 D']);
});
test('redondeos de carrera: medidas con las que se puede entrenar y nunca cero', () => {
  const A = nueva(), r = A.roundRun; assert.deepEqual([r(16234, 'dist'), r(1049, 'dist'), r(437, 'dist'), r(3, 'dist')], [16200, 1000, 440, 10]); assert.deepEqual([r(3333, 'time'), r(629, 'time'), r(94, 'time'), r(31.4, 'time'), r(0.2, 'time')], [3360, 600, 90, 31, 1]);
});
test('la duración prevista del gimnasio sigue a las series, o se queda fija si se prefiere', () => {
  for (const [dur, espera] of [[true, [3600, 4500, 5400, 2700]], [false, [3600, 3600, 3600, 3600]]]) {
    const A = nueva(); A.setType(LUNES, 0, 'Torso'); A.mutDay(LUNES, 0, g => { g.rows = [{ex: 'e15', s: Array.from({length: 4}, () => serie({kg: 100, reps: 5}))}, {ex: 'e16', s: Array.from({length: 4}, () => serie({kg: 50, reps: 5}))}]; });
    A.mutSes(LUNES, 0, l => { Object.assign(l[0], {time: 3600, rpe: 7}); }); A.addGym(LUNES, 0, 'Brazo'); const b = A.ui.sid; A.mutSes(LUNES, 0, l => { l.find(s => s.id === b).time = 1200; });
    A.createBlock(params({n: 4, gym: {ser: 1, cada: 1, dur, des: [4], ds: 50}}));
    const g = w => A.sesOf(semana(A, w).days[0]).filter(s => s.k === 'gym'); assert.deepEqual([0, 1, 2, 3].map(w => g(w)[0].time), espera); assert.deepEqual([1, 2, 3].map(w => g(w)[0].rpe), [7, 7, 7]);
    assert.deepEqual([1, 2, 3].map(w => g(w)[1].time), [1200, 1200, 1200], 'sin series con datos no hay con qué comparar');
  }
});
test('se parte de lo hecho o, si se pide, de lo programado; la semana base no se toca', () => {
  const A = nueva(); A.setType(LUNES, 0, 'Torso'); A.mutDay(LUNES, 0, g => { g.rows = [{ex: 'e15', s: [serie({kg: 90, reps: 5, done: true, p: {kg: 100, reps: 5}})]}]; }); const antes = JSON.stringify(A.getWeek(LUNES).days);
  A.createBlock(params({n: 2, gym: {kg: 10}})); assert.equal(semana(A, 1).days[0].rows[0].s[0].kg, 99); A.createBlock(params({n: 2, gym: {kg: 10}, plan: true})); assert.equal(semana(A, 1).days[0].rows[0].s[0].kg, 110); assert.equal(JSON.stringify(A.getWeek(LUNES).days), antes);
});
test('al crear se guardan los valores usados; si hay algo entrenado en esas semanas, se pregunta antes', () => {
  const A = nueva(); A.addRun(LUNES, 0, carrera('larga', continua(10000))); A.openBlock(LUNES); const s = A.ui.sheet; s.n = 3; s.gym.des = [3]; s.run.t.larga = {vol: 5};
  A.SACT.bgo(s); assert.equal(A.ui.sheet, null); assert.deepEqual(planes(A, 3, p => p[0].p.val), [10000, 10500, 11000]); assert.deepEqual([A.state.cfg.blk.n, A.state.cfg.blk.run.t], [3, {larga: {vol: 5}}]);
  A.openBlock(LUNES); assert.deepEqual(A.ui.sheet.run.t, {larga: {vol: 5}}, 'la próxima vez salen los mismos');
  /* con datos programados basta el aviso de la hoja; con algo hecho, hay que confirmarlo */
  assert.deepEqual(A.blOver(A.ui.sheet), {n: 2, done: 0}); const sig = A.addDays(LUNES, 7), id = A.runsOf(A.getWeek(sig).days[0])[0].id; A.mutSes(sig, 0, l => { l.find(x => x.id === id).real = {dist: 10000, time: 3000, hr: '', rpe: 5, nota: ''}; });
  const t = A.ui.sheet; assert.deepEqual(A.blOver(t), {n: 2, done: 1}); A.SACT.bgo(t); assert.equal(A.ui.sheet.title, 'Hay semanas ya entrenadas'); assert.equal(A.runsOf(A.getWeek(sig).days[0])[0].id, id);
  A.ui.sheet.actions[1].fn(); assert.equal(A.ui.sheet, t); A.SACT.bgo(t); A.ui.sheet.actions[0].fn(); assert.equal(A.runsOf(A.getWeek(sig).days[0])[0].real, null);
});
test('la vista previa coincide con lo que se crea', () => {
  const A = nueva(); A.setType(LUNES, 0, 'Torso'); A.mutDay(LUNES, 0, g => { g.rows = [{ex: 'e15', s: [serie({kg: 100, reps: 5}), serie({kg: 100, reps: 5})]}]; }); A.mutSes(LUNES, 0, l => { Object.assign(l[0], {time: 3000, rpe: 6}); }); A.addRun(LUNES, 0, CASO());
  const s = params({n: 5, gym: {kg: 5, ser: 1, cada: 2, des: [4], ds: 50, dk: 10}, run: {t: {intervalos: {rep: 2, cada: 2, rit: 1}}, des: [5], dv: 30}});
  const celdas = A.blPreview(s).split('<span class="w">').slice(1).map(x => x.replace(/<div class="note">.*/, '').split('</span>')[1].replace(/<[^>]+>/g, '|').split('|').filter(Boolean));
  A.createBlock(s);
  const f0 = v => Math.round(v).toLocaleString('es-ES'), km = v => (Math.round(v / 100) / 10).toLocaleString('es-ES');
  celdas.forEach((c, w) => { const p = A.weekSum(A.addDays(LUNES, 7 * w)).P; assert.deepEqual(c, [km(p.km), f0(p.sets), f0(p.ton), f0(p.run + p.gym)], 'semana ' + (w + 1)); });
  assert.equal(celdas.length, 5); assert.equal(celdas[0][0], '7,6');
});
test('al alargar o acortar el bloque, la descarga de la última semana sigue en la última', () => {
  const A = nueva(); A.openBlock(LUNES); const s = A.ui.sheet; s.run.des = [2]; A.SACT.bn(s, {v: '1'}); assert.deepEqual([s.n, s.gym.des, s.run.des], [5, [5], [2]]); A.SACT.bdes(s, {v: 'gym|3'}); A.SACT.bn(s, {v: '-1'}); A.SACT.bn(s, {v: '-1'}); assert.deepEqual([s.n, s.gym.des], [3, [3]]);
  A.SACT.bdes(s, {v: 'gym|3'}); assert.deepEqual(s.gym.des, []); for (let i = 0; i < 40; i++) A.SACT.bn(s, {v: '-1'}); assert.equal(s.n, 2); assert.deepEqual(s.run.des, [2]); for (let i = 0; i < 40; i++) A.SACT.bn(s, {v: '1'}); assert.equal(s.n, A.BLK_MAX); assert.deepEqual(s.run.des, [A.BLK_MAX]);
});
test('valores de bloque manipulados: se acotan o se descartan', () => {
  const A = nueva(), malo = '<img src=x>', b = A.sBlk({n: 900, gym: {kg: malo, ser: 2.6, cada: -1, dur: 'no', des: [1, 2, '3', 99, malo, 2], ds: 500, dk: -3}, run: {t: {larga: {vol: 1e9, x: 1}, nadie: {vol: 5}, rodaje: {vol: ''}, umbral: malo, intervalos: {rep: 0.2, rit: 9e9}}, des: malo, dv: '30'}, otro: 1});
  assert.deepEqual(b, {n: 16, gym: {kg: '', ser: 3, cada: 1, dur: true, des: [2, 3], ds: 100, dk: ''}, run: {t: {larga: {vol: 100}, intervalos: {rep: 1, cada: 1, rit: 120}}, des: [], dv: 30}});
  assert.deepEqual(A.sBlk(copia(b)), b); for (const x of [null, 3, 'x', [], {}]) assert.deepEqual(A.sBlk(x), A.BLK0);
  /* con los valores más altos no se rompe nada: 500 repeticiones como mucho y ritmos de 1 s/km como poco */
  A.addRun(LUNES, 0, CASO()); A.createBlock({k: LUNES, n: 16, gym: b.gym, run: {t: {intervalos: {rep: 50, cada: 1, tam: 100, rit: 120}}, des: [], dv: ''}}); const p = A.runsOf(semana(A, 15).days[0])[0].plan[1]; assert.equal(p.n, 500); assert.equal(p.p.a, 1);
  assert.deepEqual(A.sanitizeWeek(copia(semana(A, 15))).days[0].ses[0].plan, A.runsOf(semana(A, 15).days[0])[0].plan);
  /* ni se crea nada que al volver a leerlo se recorte: 60 series por ejercicio y 10.000 km como mucho */
  A.setType(LUNES, 1, 'Torso'); A.mutDay(LUNES, 1, g => { g.rows = [{ex: 'e15', s: [serie({kg: 100, reps: 5})]}]; }); A.addRun(LUNES, 2, carrera('larga', continua(9e6)));
  A.createBlock({k: LUNES, n: 16, gym: {...b.gym, ser: 20}, run: {t: {larga: {vol: 100}}, des: [], dv: ''}}); const u = semana(A, 15); assert.equal(u.days[1].rows[0].s.length, 60); assert.equal(A.runsOf(u.days[2])[0].plan[0].p.val, 1e7);
  const l = A.sanitizeWeek(copia(u)); assert.deepEqual(copia(l.days[1].rows), copia(u.days[1].rows)); assert.deepEqual(A.runsOf(l.days[2])[0].plan, A.runsOf(u.days[2])[0].plan);
});
