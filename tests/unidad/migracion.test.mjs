import test from 'node:test';
import assert from 'node:assert/strict';
import {cargarNueva, cargarReferencia, cargarFase1, cargarFase2} from '../cargar.mjs';
import {datosAntiguos, datosFase1, datosFase2, CASO, LUNES, azar} from '../datos.mjs';

const copia = o => JSON.parse(JSON.stringify(o));
const texto = o => JSON.stringify(o);
/* la versión de referencia y la nueva, con los mismos datos antiguos */
function pareja(op) {
  const R = cargarReferencia(), N = cargarNueva(), d = datosAntiguos(R, op);
  R.state.cfg = R.sanitizeCfg(copia(d.cfg)); R.migrate(R.state.cfg); R.state.weeks = R.sanitizeWeeks(copia(d.weeks));
  N.state.cfg = N.sanitizeCfg(copia(d.cfg)); N.state.weeks = N.sanitizeWeeks(copia(d.weeks)); N.store.booted = true;
  for (const A of [R, N]) A.ui.wk = LUNES;
  return {R, N, d};
}

/* la versión de la fase 1 y la nueva, con lo que guardó la fase 1 */
function parejaFase1(op) {
  const F = cargarFase1(), N = cargarNueva(), docs = datosFase1(cargarFase1(), cargarReferencia(), op);
  for (const A of [F, N]) { A.state.cfg = A.sanitizeCfg(JSON.parse(docs.cfg)); A.state.weeks = {}; Object.keys(docs).forEach(k => { if (k !== 'cfg') A.state.weeks[k] = A.sanitizeWeek(JSON.parse(docs[k])); }); A.store.booted = true; A.ui.wk = LUNES; }
  return {F, N, docs};
}
/* la versión de la fase 2 y la nueva, con lo que guardó la fase 2 */
function parejaFase2(op) {
  const F = cargarFase2(), N = cargarNueva(), docs = datosFase2(cargarFase2(), cargarFase1(), cargarReferencia(), op);
  for (const A of [F, N]) { A.state.cfg = A.sanitizeCfg(JSON.parse(docs.cfg)); A.state.weeks = {}; Object.keys(docs).forEach(k => { if (k !== 'cfg') A.state.weeks[k] = A.sanitizeWeek(JSON.parse(docs[k])); }); A.store.booted = true; A.ui.wk = LUNES; }
  return {F, N, docs};
}
/* ajustes de la fase 2 que nacen al leer una configuración antigua: ningún descanso puesto */
const GYM0 = {rest: '', son: true, vib: true, luz: false, esc: 'rpe', ex: {}};
/* y de la 3: los valores con los que ya se creaban los bloques de gimnasio, y ninguno de carrera */
const BLK0 = {n: 4, gym: {kg: 2.5, ser: 1, cada: 2, dur: true, des: [4], ds: 40, dk: 10}, run: {t: {}, des: [], dv: ''}};
/* las zonas ganan un id; lo demás no cambia */
const sinId = run => ({...run, zones: Object.fromEntries(Object.entries(run.zones).map(([k, l]) => [k, l.map(({id, ...z}) => z)]))});

test('las semanas antiguas se leen exactamente igual que en la versión de referencia', () => {
  for (let semilla = 1; semilla <= 25; semilla++) {
    const {R, N, d} = pareja({semilla, semanas: 8});
    assert.equal(texto(N.state.weeks), texto(R.state.weeks));
    for (const k of Object.keys(d.weeks)) assert.equal(N.sanitizeWeek(d.weeks[k]).days.some(x => x.ses || x.u), false);
  }
});
test('las semanas de la fase 1 se leen exactamente igual que en la fase 1', () => {
  for (let semilla = 1; semilla <= 12; semilla++) {
    const {F, N, docs} = parejaFase1({semilla, semanas: 6}); assert.equal(texto(N.state.weeks), texto(F.state.weeks));
    assert.equal(JSON.parse(docs[LUNES]).v, 2); assert.ok(F.runsOf(N.state.weeks[LUNES].days[0]).length, 'los datos de prueba llevan carreras');
    const {gym, blk, v, ...resto} = N.state.cfg, {v: v0, ...antes} = F.state.cfg; assert.equal(texto({...resto, run: sinId(resto.run)}), texto(antes)); assert.deepEqual([v0, v], [4, 6]); assert.deepEqual(gym, GYM0); assert.deepEqual(blk, BLK0);
  }
});
test('las semanas y los ajustes de la fase 2 se leen exactamente igual que en la fase 2', () => {
  for (let semilla = 1; semilla <= 12; semilla++) {
    const {F, N, docs} = parejaFase2({semilla, semanas: 6}); assert.equal(texto(N.state.weeks), texto(F.state.weeks)); assert.equal(JSON.parse(docs[LUNES]).v, 3);
    const w = Object.values(F.state.weeks); assert.ok(w.some(x => x.days[0].ses.some(s => s.real && s.k === 'gym')) && w.some(x => x.days[0].rows.some(r => r.ss && r.s.length)) && w.some(x => x.days[0].rows[0].s[0].p), 'los datos de prueba llevan lo de la fase 2');
    const {blk, v, ...resto} = N.state.cfg, {v: v0, ...antes} = F.state.cfg; assert.equal(texto({...resto, run: sinId(resto.run)}), texto(antes)); assert.deepEqual([v0, v], [5, 6]); assert.deepEqual(blk, BLK0);
    /* a cada zona le toca siempre el mismo id mientras no se guarde */
    assert.deepEqual(N.state.cfg.run.zones.pace.map(z => z.id), ['p1', 'p2']); assert.deepEqual(N.sanitizeCfg(JSON.parse(docs.cfg)).run, N.state.cfg.run);
  }
});
test('la configuración antigua conserva todo y solo gana los apartados de carrera y gimnasio, vacíos, y el de los bloques', () => {
  const {R, N} = pareja();
  const {run, gym, blk, v, ...resto} = N.state.cfg, {v: v0, ...antes} = R.state.cfg; assert.deepEqual(blk, BLK0);
  assert.equal(texto(resto), texto(antes)); assert.equal(v0, 3); assert.equal(v, 6); assert.deepEqual(run, {zones: {pace: [], hr: []}, tpl: []}); assert.deepEqual(gym, GYM0);
  /* configuraciones de versiones 1 y 2, con y sin campos que entonces no existían */
  for (const ver of [undefined, 1, 2, 3]) {
    const c = copia(R.state.cfg); if (ver === undefined) delete c.v; else c.v = ver;
    c.defaultWeek = ['Pierna', 'Brazo', 'Descanso', 'Torso', 'Full Body', 'Descanso', 'Descanso']; c.exercises.forEach(e => { delete e.load; delete e.run; });
    const r = R.sanitizeCfg(copia(c)); R.migrate(r); const n = N.sanitizeCfg(copia(c)); delete n.run; delete n.gym; delete n.blk; delete n.v; delete r.v;
    assert.equal(texto(sorted(n)), texto(sorted(r)), 'versión ' + ver);
  }
});
const sorted = o => Array.isArray(o) ? o.map(sorted) : o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).sort().map(k => [k, sorted(o[k])])) : o;

test('la migración se puede repetir: leer lo ya leído no cambia nada', () => {
  const {N} = pareja();
  let c = N.state.cfg, w = N.state.weeks;
  for (let i = 0; i < 3; i++) { const c2 = N.sanitizeCfg(copia(c)), w2 = N.sanitizeWeeks(copia(w)); assert.equal(texto(c2), texto(c)); assert.equal(texto(w2), texto(w)); c = c2; w = w2; }
});
test('volumen, historial, medias y textos coinciden con la versión de referencia', () => {
  for (const semilla of [2, 9, 14]) {
    const {R, N} = pareja({semilla, semanas: 9});
    for (const done of [false, true]) for (const k of Object.keys(R.state.weeks)) {
      const a = R.aggW(k, done), {runN, runMiss, runS, ...b} = N.aggW(k, done); assert.equal(texto(b), texto(a)); assert.equal(runN, 0);
    }
    for (const e of R.state.cfg.exercises) {
      const a = R.history(e.id), b = N.history(e.id); assert.equal(texto(b), texto(a)); assert.equal(R.usageOf(e.id), N.usageOf(e.id));
      a.forEach((x, i) => assert.equal(N.fmtSet(b[i].r, N.exOf(e.id)), R.fmtSet(x.r, R.exOf(e.id))));
    }
    for (const m of ['2026-11', '2026-12']) { const a = R.monthAgg(m), b = N.monthAgg(m); assert.equal(a.n, b.n); assert.equal(texto(sinCarrera(b.a)), texto(a.a)); }
  }
});
const sinCarrera = a => { const {runN, runMiss, runS, ...b} = a; return b; };
test('con datos de la fase 1, los totales de gimnasio y carrera no cambian', () => {
  for (const semilla of [4, 11]) {
    const {F, N} = parejaFase1({semilla, semanas: 7});
    for (const done of [false, true]) for (const k of Object.keys(F.state.weeks)) assert.equal(texto(N.aggW(k, done)), texto(F.aggW(k, done)));
    for (const e of F.state.cfg.exercises) { assert.equal(texto(N.history(e.id)), texto(F.history(e.id))); assert.equal(N.usageOf(e.id), F.usageOf(e.id)); }
    for (const m of ['2026-11', '2026-12']) assert.equal(texto(N.monthAgg(m)), texto(F.monthAgg(m)));
    assert.equal(N.strengthSection(), F.strengthSection(), 'el 1RM actual no cambia');
  }
});

test('con datos de la fase 2, los totales y los récords no cambian', () => {
  for (const semilla of [4, 11]) {
    const {F, N} = parejaFase2({semilla, semanas: 7});
    for (const done of [false, true]) for (const k of Object.keys(F.state.weeks)) assert.equal(texto(N.aggW(k, done)), texto(F.aggW(k, done)));
    for (const e of F.state.cfg.exercises) { assert.equal(texto(N.history(e.id)), texto(F.history(e.id))); assert.equal(texto(N.lastRow(e.id, LUNES)), texto(F.lastRow(e.id, LUNES))); }
    for (const k of Object.keys(F.state.weeks)) for (let i = 0; i < 7; i++) assert.equal(texto(N.sesRecords(N.state.weeks[k].days[i], N.addDays(k, i))), texto(F.sesRecords(F.state.weeks[k].days[i], F.addDays(k, i))));
    for (const m of ['2026-11', '2026-12']) assert.equal(texto(N.monthAgg(m)), texto(F.monthAgg(m)));
    assert.equal(N.strengthSection(), F.strengthSection(), 'el 1RM actual no cambia');
  }
});

/* Diferencias a propósito entre las pantallas de antes y las de ahora cuando solo hay datos antiguos.
   Todo lo demás tiene que ser idéntico, carácter a carácter. */
function sinFase3(h) {
  h = h.replace(/<div id="wks">.*?(?=<div class="sec">Volumen de la semana)/s, '');                       // resumen de la semana
  h = h.replace(/<div class="bk tz">.*?(?=<label class="l8" for="rnota">)/gs, '');                         // tiempo por zona de una carrera
  h = h.replace(/<div class="card acc"><button class="acch" data-act="pgtoggle" data-v="load".*?<\/button><\/div>/, ''); // carga semanal, cerrada
  h = h.replace(' En el resumen de la semana, una zona de ritmo y otra de FC con el mismo nombre cuentan como la misma.', '');
  /* duración y RPE del gimnasio: ahora con una columna para lo previsto. Se comparan las casillas y la carga de lo hecho */
  return h.replace(/<div class="sec">Duración y RPE<\/div><div class="card run"><div class="ge">.*?(<input class="nb" data-gr="time"[^>]*>).*?(<input class="nb" data-gr="rpe"[^>]*>).*?<b id="glh">(.*?)<\/b><\/div>/g,
    (m, t, r, l) => '<div class="sec">Realizado</div><div class="card run"><div class="rg"><div><label class="l8">Duración (min)</label>' + t + '</div><div><label class="l8">RPE (1 a 10)</label>' + r + '</div></div><div class="note" id="gload">Carga ' + l + ' <span>(RPE × minutos)</span></div>');
}
function sinFase2(h) {
  h = sinFase3(h);
  h = h.replace(/<button class="btn block go" data-act="train">.*?<\/button>/g, '');                      // «Entrenar ahora», solo hoy
  h = h.replace(/<div class="sec">Realizado<\/div><div class="card run"><div class="rg">.*?<div id="gini"><\/div><div id="gcmp"><\/div><\/div>/g, ''); // duración y RPE de la sesión, vacíos
  return h.replace(/<div class="sec">Al entrenar<\/div>.*?(?=<div class="sec">Zonas de carrera)/s, '');  // apartado nuevo de Ajustes
}
function comoAntes(h) {
  const quita = (t, x) => t.split(x).join('');
  h = sinFase2(h);
  h = h.replace(/value="(-?\d+),(\d+)"/g, 'value="$1.$2"');                                             // las casillas usan coma decimal
  h = quita(h, '<div id="rsum"></div>');
  h = h.replace(/<button class="btn alt block" style="margin-top:8px" data-act="addses">.*?Añadir sesión<\/button>/g, '');  // botón nuevo
  h = h.replace(/<button class="typebtn" style="--tc:var\(--t-run\)" data-act="addses" data-v="run">Carrera<\/button>/g, ''); // botón nuevo del día libre
  h = quita(h, '<button data-act="extab" data-v="car" aria-pressed="false">Carreras</button>');          // apartado nuevo
  h = h.replace(/<div class="sec">Zonas de carrera<\/div>.*?(?=<div class="sec">Plantilla para semanas nuevas)/s, '');
  h = quita(h, '<button class="btn alt block" style="margin-top:8px" data-act="exportruns">Exportar carreras a CSV</button>');
  h = quita(h, '<div id="bkc"></div>');
  h = h.replace('asignarles ese tipo de gimnasio. Las carreras del día no cambian.', 'asignarles ese tipo.');
  h = h.replace('Cuentan las sesiones de carrera y los ejercicios marcados', 'Cuentan los ejercicios marcados').replace('El ritmo usa solo las sesiones y series con', 'El ritmo usa solo series con');
  return h;
}
test('las pantallas muestran los datos antiguos igual que antes', () => {
  const {R, N} = pareja({semanas: 7});
  let n = 0; const ver = (f, prep) => { for (const A of [R, N]) prep && prep(A); assert.equal(comoAntes(N[f]()), R[f]()); n++; };
  for (const k of Object.keys(R.state.weeks).concat(R.addDays(LUNES, 7))) for (let di = 0; di < 7; di++) ver('viewSemana', A => { A.ui.wk = k; A.ui.di = di; A.ui.sid = null; });
  for (const m of ['2026-11', '2026-12']) for (const modo of ['open', 'paint', 'copy']) ver('viewPlan', A => { A.ui.month = m; A.ui.plan.mode = modo; });
  for (const view of ['sem', 'mes']) for (const metric of ['ton', 'reps', 'sets', 'st']) ver('viewProgreso', A => { A.ui.prog.view = view; A.ui.prog.metric = metric; });
  for (const rm of ['dist', 'time', 'pace']) for (const vm of ['ton', 'reps', 'sets']) ver('viewProgresiones', A => { A.ui.prg.open = {run: true, vol: true}; A.ui.prg.rm = rm; A.ui.prg.vm = vm; });
  for (const t of ['cat', 'rut', 'aju']) ver('viewBiblioteca', A => { A.ui.exTab = t; });
  assert.equal(n, 7 * 8 + 6 + 8 + 9 + 3);
});
test('las pantallas muestran los datos de la fase 1 igual que en la fase 1', () => {
  const {F, N} = parejaFase1({semanas: 6});
  let n = 0; const ver = (f, prep) => { for (const A of [F, N]) prep && prep(A); assert.equal(sinFase2(N[f]()), F[f]()); n++; };
  for (const mode of ['planned', 'done']) {
    for (const A of [F, N]) { A.state.cfg.mode = mode; A.state.ver++; }
    for (const k of Object.keys(F.state.weeks)) for (let di = 0; di < 7; di++) for (const s of F.sesOf(F.state.weeks[k].days[di]).map(x => x.id).concat(null)) ver('viewSemana', A => { A.ui.wk = k; A.ui.di = di; A.ui.sid = s; });
    for (const m of ['2026-11', '2026-12']) ver('viewPlan', A => { A.ui.month = m; });
    for (const metric of ['ton', 'reps', 'sets', 'st']) ver('viewProgreso', A => { A.ui.prog.metric = metric; });
    for (const rm of ['dist', 'time', 'pace']) ver('viewProgresiones', A => { A.ui.prg.open = {run: true, vol: true}; A.ui.prg.rm = rm; });
    for (const t of ['cat', 'rut', 'car', 'aju']) ver('viewBiblioteca', A => { A.ui.exTab = t; });
  }
  assert.ok(n > 120, 'pantallas comparadas: ' + n);
});
test('las pantallas muestran los datos de la fase 2 igual que en la fase 2', () => {
  const {F, N} = parejaFase2({semanas: 6});
  let n = 0; const ver = (f, prep) => { for (const A of [F, N]) prep && prep(A); assert.equal(sinFase3(N[f]()), F[f]()); n++; };
  for (const mode of ['planned', 'done']) {
    for (const A of [F, N]) { A.state.cfg.mode = mode; A.state.ver++; }
    for (const k of Object.keys(F.state.weeks)) for (let di = 0; di < 7; di++) for (const s of F.sesOf(F.state.weeks[k].days[di]).map(x => x.id).concat(null)) ver('viewSemana', A => { A.ui.wk = k; A.ui.di = di; A.ui.sid = s; });
    for (const m of ['2026-11', '2026-12']) ver('viewPlan', A => { A.ui.month = m; });
    for (const metric of ['ton', 'reps', 'sets', 'st']) ver('viewProgreso', A => { A.ui.prog.metric = metric; });
    for (const rm of ['dist', 'time', 'pace']) ver('viewProgresiones', A => { A.ui.prg.open = {run: true, vol: true}; A.ui.prg.rm = rm; });
    for (const t of ['cat', 'rut', 'car', 'aju']) ver('viewBiblioteca', A => { A.ui.exTab = t; });
  }
  assert.ok(n > 120, 'pantallas comparadas: ' + n);
});
test('contando «solo hecho» también coincide', () => {
  const {R, N} = pareja({semanas: 5, semilla: 3});
  for (const A of [R, N]) { A.state.cfg.mode = 'done'; A.state.ver++; A.ui.di = 1; A.ui.month = '2026-12'; }
  for (const f of ['viewSemana', 'viewProgreso', 'viewProgresiones']) assert.equal(comoAntes(N[f]()), R[f]());
  assert.equal(comoAntes(N.viewPlan()).replace('son las series hechas.', 'son las series programadas.'), R.viewPlan()); // el texto de antes no se ajustaba al modo
});

test('abrir datos antiguos no deja nada pendiente de escribir', () => {
  const {R, N, d} = pareja();
  N.state.cfg = null; N.state.weeks = {}; N.store.uid = 'u1';
  N.readCfg(JSON.stringify(d.cfg)); Object.keys(d.weeks).forEach(k => N.readWeek(k, JSON.stringify(d.weeks[k])));
  assert.deepEqual(N.store.dirty, {}); assert.equal(texto(N.state.weeks), texto(R.state.weeks));
  assert.equal(Object.values(N.store.old).every(Boolean), true, 'todos siguen marcados como formato antiguo');
});
test('al guardar una semana solo se anota la hora en los días que han cambiado', () => {
  const {N, d} = pareja(); N.store.uid = 'u1'; N.state.weeks = {};
  N.readCfg(JSON.stringify(d.cfg)); N.readWeek(LUNES, JSON.stringify(d.weeks[LUNES]));
  N.addRun(LUNES, 3, CASO());
  const g = JSON.parse(N.docText(LUNES));
  assert.equal(g.v, 4); assert.deepEqual(g.days.map(x => !!x.u), [false, false, false, true, false, false, false]);
  /* lo demás queda como estaba */
  g.days.forEach((x, i) => { assert.equal(texto(x.rows), texto(N.sanitizeWeek(d.weeks[LUNES]).days[i].rows)); });
  const otra = N.docText(LUNES); assert.equal(otra, texto(g), 'guardar otra vez sin cambios no toca la hora');
});

/* semana nueva con todo lo que puede llevar */
function semanaCompleta(N) {
  const s = {days: Array.from({length: 7}, () => ({type: 'Descanso', rows: null})), blk: '1/4'};
  s.days[0] = {type: 'Torso', rows: [{ex: 'e15', s: [{kg: 97.5, reps: 4, rpe: 8, rir: 2, dist: '', time: '', done: true, p: {kg: 100, reps: 5}}, {kg: 90, reps: 6, rpe: '', rir: '', dist: '', time: '', done: true, p: null}], nota: 'Hombro\ncargado'},
    {ex: 'e16', s: [{kg: 70, reps: 8, rpe: '', rir: '', dist: '', time: '', done: false}], ss: 1}, {ex: 'e17', s: [{kg: 10, reps: 6, rpe: '', rir: '', dist: '', time: '', done: false}], ss: 1}], u: 1798065247179, ses: [
    {id: 'g', k: 'gym', mom: 'am', rpe: 7.5, time: 3600, real: {ini: 1798060000000, time: 3900, rpe: 8}},
    {...CASO(), id: 'c1', nom: 'Series', real: {dist: 7600, time: 2352, hr: 162, rpe: 7, nota: 'Viento\nen contra', zt: [{id: 'h1', n: 'Z1', t: 600}, {id: 'hc9x', n: '', t: 1500}]}},
    {id: 'c2', k: 'gym', mom: 'pm', time: 1500, real: {ini: '', time: 1800, rpe: ''}, type: 'Brazo', rows: [{ex: 'e8', s: [{kg: 12.5, reps: 12, rpe: '', rir: '', dist: '', time: '', done: true, p: {kg: 12, reps: 12, rpe: 8}}], nota: 'Codo bien'}]}]};
  s.days[2] = {type: 'Descanso', rows: null, ses: [{id: 'c3', k: 'run', mom: '', tipo: 'larga', nom: '', rpe: '', plan: [{t: 'con', p: {by: 'time', val: 5400, ob: 'hr', a: 140, b: 150, est: 345}}], real: null}]};
  return s;
}
test('cada zona tiene un id distinto: se respeta el que trae, y el que falta o se repite se pone siempre igual', () => {
  const N = cargarNueva(), z = l => N.sanitizeCfg({...N.defaultCfg(), run: {zones: {hr: l, pace: l}, tpl: []}}).run.zones, l = [{id: 'h7', n: 'A'}, {id: 'h7', n: 'B'}, {n: 'C'}, {id: 'h3', n: 'D'}, {id: '<b>', n: 'E'}], r = z(l);
  assert.deepEqual(r.hr.map(x => x.n + x.id), ['Ah7', 'Bh2', 'Ch4', 'Dh3', 'Eh5']); assert.deepEqual(r.pace.map(x => x.id), ['p1', 'p2', 'p3', 'p4', 'p5']); assert.equal(JSON.stringify(z(r.hr).hr), JSON.stringify(r.hr));
});
test('todos los campos nuevos sobreviven a guardar y volver a leer', () => {
  const N = cargarNueva(); N.state.cfg = N.defaultCfg();
  const s = semanaCompleta(N), l = N.sanitizeWeek(copia(s));
  assert.deepEqual(sorted(l), sorted(s));
  assert.equal(texto(N.sanitizeWeek(copia(l))), texto(l));
  const c = N.defaultCfg(); c.run = {zones: {pace: [{id: 'pc1a', n: 'Z2', a: 330, b: 360}], hr: [{id: 'h1', n: 'Z2', a: 140, b: 155}]}, tpl: [{id: 'p1', nom: '8 × 400', tipo: 'intervalos', rpe: 8, plan: CASO().plan}]};
  c.blk = {n: 6, gym: {kg: '', ser: 2, cada: 3, dur: false, des: [3, 6], ds: 50, dk: ''}, run: {t: {larga: {vol: 8}, intervalos: {rep: 1, cada: 2, tam: 5, rit: 2}}, des: [6], dv: 30}};
  c.gym = {rest: 120, son: false, vib: false, luz: true, esc: 'rir', ex: {e15: {rest: 180, paso: 1.25, nota: 'Banco en el 3'}, e16: {rest: 90}}};
  assert.deepEqual(sorted(N.sanitizeCfg(copia(c)).run), sorted(c.run)); assert.deepEqual(sorted(N.sanitizeCfg(copia(c)).gym), sorted(c.gym)); assert.deepEqual(sorted(N.sanitizeCfg(copia(c)).blk), sorted(c.blk));
});
test('la versión anterior puede leer lo que guarda la nueva: conserva el gimnasio e ignora lo que no conoce', () => {
  const N = cargarNueva(), R = cargarReferencia(); N.state.cfg = N.defaultCfg(); R.state.cfg = R.defaultCfg();
  N.state.weeks = {[LUNES]: N.sanitizeWeek(semanaCompleta(N))}; N.store.base = {};
  const doc = JSON.parse(N.docText(LUNES)), r = R.sanitizeWeek(doc);
  /* las series se leen con lo hecho, que está donde siempre; lo programado aparte y las notas las ignora */
  const visto = rows => rows.map(x => ({ex: x.ex, s: x.s.map(({p, ...t}) => t)}));
  assert.deepEqual(r.days[0], {type: 'Torso', rows: visto(doc.days[0].rows)}); assert.equal(r.days[0].rows[0].s[0].kg, 97.5); assert.equal(r.blk, '1/4');
  const c = R.sanitizeCfg(JSON.parse(N.docText('cfg'))); assert.equal(c.v, 6); assert.equal(R.migrate(c), false, 'no la vuelve a migrar');
  /* una copia nueva también se puede restaurar en la versión anterior */
  R.importJsonText(N.copyJson(N.state.cfg, N.state.weeks)); assert.equal(R.ui.sheet.title, 'Restaurar copia'); R.ui.sheet.actions[0].fn();
  assert.deepEqual(R.state.weeks[LUNES].days[0].rows, visto(doc.days[0].rows));
  /* las de las fases 1 y 2 no: avisan de que es más nueva y no tocan nada */
  for (const F of [cargarFase1(), cargarFase2()]) {
    F.state.cfg = F.defaultCfg(); F.store.uid = 'u1'; F.readWeek(LUNES, N.docText(LUNES)); assert.equal(F.store.newer, true); assert.deepEqual(F.state.weeks, {});
    F.importJsonText(N.copyJson(N.state.cfg, N.state.weeks)); assert.equal(F.ui.sheet, null);
  }
});

test('una copia JSON antigua se restaura, y hacerlo dos veces da lo mismo', () => {
  const {R, d} = pareja(), N = cargarNueva(); N.state.cfg = N.defaultCfg();
  const archivo = JSON.stringify({app: 'mesociclo', v: 1, cfg: d.cfg, weeks: d.weeks});
  const restaura = () => { N.importJsonText(archivo); assert.equal(N.ui.sheet.title, 'Restaurar copia'); assert.equal(N.ui.sheet.actions.length, 2); N.ui.sheet.actions[0].fn(); };
  restaura(); assert.equal(texto(N.state.weeks), texto(R.state.weeks)); const una = texto([N.state.cfg, N.state.weeks]);
  restaura(); assert.equal(texto([N.state.cfg, N.state.weeks]), una);
});
test('restaurar una copia antigua avisa de las carreras que perderías y permite conservarlas', () => {
  const {d} = pareja(), archivo = JSON.stringify({app: 'mesociclo', v: 1, cfg: d.cfg, weeks: d.weeks});
  const prepara = () => { const N = cargarNueva(); N.state.cfg = N.defaultCfg(); N.state.cfg.run.zones.pace = [{n: 'Z1', a: 360, b: 400}]; N.state.cfg.gym = {...N.state.cfg.gym, rest: 90, ex: {e15: {rest: 120, nota: 'Banco en el 3'}, borrado: {rest: 60}}}; N.addRun(LUNES, 0, CASO()); N.addRun(LUNES, 2, CASO()); N.importJsonText(archivo); return N; };
  let N = prepara(); assert.match(N.ui.sheet.text, /tienes 2 carreras que la copia no incluye/);
  N.ui.sheet.actions[0].fn(); assert.equal(N.runsOf(N.state.weeks[LUNES].days[0]).length, 1); assert.equal(N.runsOf(N.state.weeks[LUNES].days[2]).length, 1);
  assert.equal(texto(N.state.weeks[LUNES].days[0].rows), texto(N.sanitizeWeek(d.weeks[LUNES]).days[0].rows)); assert.equal(N.state.cfg.run.zones.pace[0].n, 'Z1', 'las zonas se conservan'); assert.equal(N.state.cfg.gym.rest, 90); assert.deepEqual(N.state.cfg.gym.ex, {e15: {rest: 120, nota: 'Banco en el 3'}}, 'los descansos y las notas fijas, también');
  /* repetirlo no las duplica */
  N.importJsonText(archivo); N.ui.sheet.actions[0].fn(); assert.equal(N.runsOf(N.state.weeks[LUNES].days[0]).length, 1);
  N = prepara(); N.ui.sheet.actions[1].fn(); assert.equal(N.runsOf(N.state.weeks[LUNES].days[0]).length, 0);
});
test('una copia de la fase 2 se restaura entera y repetirlo no cambia nada; los valores de los bloques se conservan', () => {
  const {F, docs} = parejaFase2({semanas: 4}), N = cargarNueva(); N.state.cfg = N.defaultCfg(); N.state.cfg.blk.run.t.larga = {vol: 5};
  const weeks = {}; Object.keys(docs).forEach(k => { if (k !== 'cfg') weeks[k] = JSON.parse(docs[k]); }); const archivo = JSON.stringify({app: 'mesociclo', v: 3, cfg: JSON.parse(docs.cfg), weeks});
  const restaura = () => { N.importJsonText(archivo); assert.equal(N.ui.sheet.title, 'Restaurar copia'); N.ui.sheet.actions[0].fn(); };
  restaura(); assert.equal(texto(N.state.weeks), texto(F.state.weeks)); assert.deepEqual(N.state.cfg.blk.run.t, {larga: {vol: 5}}); assert.deepEqual(N.state.cfg.run.zones.pace.map(z => z.n), ['Z2', '']); const una = texto([N.state.cfg, N.state.weeks]); restaura(); assert.equal(texto([N.state.cfg, N.state.weeks]), una);
});
test('una copia nueva se restaura entera', () => {
  const N = cargarNueva(), M = cargarNueva(); N.state.cfg = N.defaultCfg(); M.state.cfg = M.defaultCfg();
  N.state.cfg.run.tpl = [{id: 'p1', nom: 'Mía', tipo: 'umbral', rpe: '', plan: CASO().plan}]; N.state.weeks = {[LUNES]: N.sanitizeWeek(semanaCompleta(N))};
  M.importJsonText(N.copyJson(N.state.cfg, N.state.weeks)); M.ui.sheet.actions[0].fn();
  assert.equal(texto(M.state.weeks), texto(N.state.weeks)); assert.equal(texto(M.state.cfg), texto(N.state.cfg));
});
test('no se restauran copias ni documentos de una versión más nueva', () => {
  const {N, d} = pareja(), antes = texto(N.state.weeks); N.ui.sheet = null;
  N.importJsonText(JSON.stringify({app: 'mesociclo', v: 5, cfg: d.cfg, weeks: d.weeks})); assert.equal(N.ui.sheet, null);
  N.importJsonText(JSON.stringify({app: 'mesociclo', v: 4, cfg: {...d.cfg, v: 7}, weeks: d.weeks})); assert.equal(N.ui.sheet, null);
  N.importJsonText(JSON.stringify({app: 'mesociclo', v: 4, cfg: d.cfg, weeks: {[LUNES]: {...d.weeks[LUNES], v: 5}}})); assert.equal(N.ui.sheet, null);
  N.store.uid = 'u1'; N.readWeek(LUNES, JSON.stringify({...d.weeks[LUNES], v: 5})); assert.equal(N.store.newer, true); assert.equal(texto(N.state.weeks), antes);
});

test('si una página antigua borra las carreras de una semana, se recuperan', () => {
  const N = cargarNueva(), R = cargarReferencia(); N.store.uid = 'u1'; R.state.cfg = R.defaultCfg();
  const cfg = N.defaultCfg(); cfg.run.zones.pace = [{n: 'Z2', a: 330, b: 360}]; cfg.gym.ex.e15 = {rest: 180, nota: 'Banco en el 3'}; cfg.blk.run = {t: {larga: {vol: 5}}, des: [4], dv: 20}; N.readCfg(JSON.stringify(cfg));
  const nueva = {v: 4, ...semanaCompleta(N)}; N.readWeek(LUNES, JSON.stringify(nueva));
  assert.deepEqual(N.store.dirty, {});
  /* la página antigua lee la semana, cambia una serie y la guarda a su manera */
  const vieja = R.sanitizeWeek(copia(nueva)); vieja.days[0].rows[0].s[0].kg = 105; vieja.days[5].type = 'Pierna';
  assert.equal(N.readWeek(LUNES, JSON.stringify(vieja)), true);
  const w = N.state.weeks[LUNES];
  assert.equal(w.days[0].rows[0].s[0].kg, 105, 'se respeta lo que cambió la página antigua'); assert.equal(w.days[5].type, 'Pierna');
  assert.deepEqual(w.days[0].ses.map(s => s.id), ['g', 'c1', 'c2']); assert.equal(w.days[0].ses[1].real.nota, 'Viento\nen contra'); assert.equal(w.days[2].ses[0].id, 'c3');
  /* y lo del gimnasio: lo programado aparte, la nota, la superserie, la duración y el RPE */
  const g = w.days[0].rows; assert.deepEqual(g[0].s.map(t => t.p), [{kg: 100, reps: 5}, null]); assert.equal(g[0].nota, 'Hombro\ncargado'); assert.deepEqual(g.map(r => r.ss), [undefined, 1, 1]); assert.deepEqual(w.days[0].ses[0].real, {ini: 1798060000000, time: 3900, rpe: 8});
  /* y lo de la planificación: la duración y el RPE previstos y el tiempo por zona */
  assert.deepEqual([w.days[0].ses[0].time, w.days[0].ses[0].rpe, w.days[0].ses[2].time], [3600, 7.5, 1500]); assert.deepEqual(w.days[0].ses[1].real.zt, [{id: 'h1', n: 'Z1', t: 600}, {id: 'hc9x', n: '', t: 1500}]);
  assert.deepEqual(w.days[0].ses[2].rows[0].s[0].p, {kg: 12, reps: 12, rpe: 8});
  assert.deepEqual(N.store.dirty, {[LUNES]: true}, 'y se vuelve a guardar completa');
  /* lo mismo con los ajustes */
  const c = R.sanitizeCfg(JSON.parse(JSON.stringify(cfg))); c.mode = 'done'; N.readCfg(JSON.stringify(c));
  assert.equal(N.state.cfg.mode, 'done'); assert.equal(N.state.cfg.run.zones.pace[0].n, 'Z2'); assert.deepEqual(N.state.cfg.gym.ex, {e15: {rest: 180, nota: 'Banco en el 3'}}); assert.deepEqual(N.state.cfg.blk.run, {t: {larga: {vol: 5}}, des: [4], dv: 20}); assert.equal(N.store.dirty.cfg, true);
});
test('si una versión antigua quita o cambia de orden ejercicios, lo recuperado va con el suyo', () => {
  const N = cargarNueva(), R = cargarReferencia(); N.store.uid = 'u1'; R.state.cfg = R.defaultCfg(); N.readCfg(JSON.stringify(N.defaultCfg()));
  const nueva = {v: 4, ...semanaCompleta(N)}; N.readWeek(LUNES, JSON.stringify(nueva)); const vieja = R.sanitizeWeek(copia(nueva)), l = vieja.days[0].rows;
  vieja.days[0].rows = [l[2], {ex: 'e8', s: [{kg: 1, reps: 1, rpe: '', rir: '', dist: '', time: '', done: false}]}, {...l[0], s: l[0].s.slice(0, 1)}]; N.readWeek(LUNES, JSON.stringify(vieja));
  const g = N.state.weeks[LUNES].days[0].rows; assert.deepEqual(g.map(r => r.ex), ['e17', 'e8', 'e15']); assert.equal(g[0].ss, undefined, 'su pareja ya no está'); assert.equal(g[1].nota, undefined); assert.equal(g[2].nota, 'Hombro\ncargado'); assert.deepEqual(g[2].s.map(t => t.p), [{kg: 100, reps: 5}]);
});
test('volver a la versión de la fase 1 y regresar: se recupera lo del gimnasio y las carreras las decide la fase 1', () => {
  const N = cargarNueva(); N.store.uid = 'u1'; N.readCfg(JSON.stringify(N.defaultCfg())); const nueva = {v: 4, ...semanaCompleta(N)}; N.readWeek(LUNES, JSON.stringify(nueva));
  /* lo que guardaría la fase 1: con sesiones, sin lo que no conoce, y con una carrera quitada a propósito */
  const w = {v: 2, ...cargarFase1().sanitizeWeek(copia(nueva))}; w.days[0].ses = w.days[0].ses.filter(s => s.id !== 'c1'); assert.ok(!JSON.stringify(w).match(/"p":\{"kg|"ini"|"zt"|"rpe":7\.5|"time":(3600|1500)/), 'la fase 1 pierde lo que no conoce'); w.days[0].rows[0].s[0].kg = 95;
  N.readWeek(LUNES, JSON.stringify(w)); const d = N.state.weeks[LUNES].days[0];
  assert.deepEqual(d.ses.map(s => s.id), ['g', 'c2'], 'la carrera que se quitó no vuelve'); assert.deepEqual([d.ses[0].real.time, d.ses[0].time, d.ses[0].rpe, d.ses[1].time], [3900, 3600, 7.5, 1500]); assert.equal(d.ses[1].rows[0].nota, 'Codo bien'); assert.equal(d.rows[0].s[0].kg, 95); assert.deepEqual(d.rows[0].s[0].p, {kg: 100, reps: 5}); assert.equal(N.store.dirty[LUNES], true);
});
test('volver a la versión de la fase 2 y regresar: se recupera lo previsto del gimnasio, el tiempo por zona y los valores de los bloques', () => {
  const N = cargarNueva(), F = cargarFase2(); F.state.cfg = F.defaultCfg(); N.store.uid = 'u1'; const cfg = N.defaultCfg(); cfg.blk = {...cfg.blk, n: 6, run: {t: {larga: {vol: 5}}, des: [4], dv: 20}}; N.readCfg(JSON.stringify(cfg));
  const nueva = {v: 4, ...semanaCompleta(N)}; N.readWeek(LUNES, JSON.stringify(nueva)); assert.deepEqual(N.store.dirty, {});
  /* la fase 2 guarda la semana sin lo que no conoce y con un RPE y una distancia corregidos */
  const w = {v: 3, ...F.sanitizeWeek(copia(nueva))}, l = w.days[0].ses; assert.deepEqual([l[0].time, l[0].rpe, l[1].real.zt, l[2].time], [undefined, undefined, undefined, undefined]); l[0].real.rpe = 9; l[1].real.dist = 7700; delete w.days[2].ses;
  N.readWeek(LUNES, JSON.stringify(w)); const d = N.state.weeks[LUNES].days; assert.deepEqual([d[0].ses[0].time, d[0].ses[0].rpe, d[0].ses[0].real.rpe, d[0].ses[2].time], [3600, 7.5, 9, 1500]); assert.equal(d[0].ses[1].real.dist, 7700); assert.equal(d[0].ses[1].real.zt.length, 2); assert.equal(d[2].ses, undefined, 'lo que quitaste allí no vuelve'); assert.equal(N.store.dirty[LUNES], true);
  const c = F.sanitizeCfg(JSON.parse(JSON.stringify(cfg))); assert.equal(c.blk, undefined); N.readCfg(JSON.stringify({...c, v: 5})); assert.deepEqual(N.state.cfg.blk, cfg.blk); assert.equal(N.store.dirty.cfg, true);
});
const limpia = r => { delete r.nota; delete r.ss; r.s.forEach(t => { delete t.p; }); };
test('quitar una carrera en la versión nueva no la hace volver', () => {
  for (const v of [2, 3, 4]) {
    const N = cargarNueva(); N.store.uid = 'u1'; N.readCfg(JSON.stringify(N.defaultCfg()));
    /* cada versión escribe solo lo que conoce */
    const s = {v, ...semanaCompleta(N)}; if (v < 4) s.days[0].ses.forEach(x => { if (x.k === 'gym') { delete x.rpe; delete x.time; } else if (x.real) delete x.real.zt; });
    if (v === 2) s.days[0].rows.concat(s.days[0].ses[2].rows).forEach(limpia), s.days[0].ses.forEach(x => { if (x.k === 'gym') delete x.real; }); N.readWeek(LUNES, JSON.stringify(s));
    const sin = copia(s); sin.days.forEach(d => { delete d.ses; }); N.readWeek(LUNES, JSON.stringify(sin));
    assert.equal(N.state.weeks[LUNES].days[0].ses, undefined); assert.equal(N.readShadow(LUNES), null); assert.deepEqual(N.store.dirty, {});
  }
});

test('datos manipulados: solo pasa lo conocido, acotado y como texto', () => {
  const N = cargarNueva(); N.state.cfg = N.defaultCfg();
  const malo = '<img src=x onerror=alert(1)>';
  const w = N.sanitizeWeek({days: [{type: malo, rows: 'x', ses: [
    {id: '"><script>', k: 'run', tipo: malo}, {id: 'c1', k: 'run', mom: malo, tipo: malo, nom: malo.repeat(9), rpe: '99', plan: [{t: malo, p: {by: malo, val: malo, ob: malo, a: malo}}, 'x', null, {t: 'rep', n: 1e9, p: null, r: []}], real: {dist: -5, time: 'NaN', hr: Infinity, rpe: 50, nota: {}}, extra: malo},
    {id: 'c1', k: 'run'}, {id: 'g', k: 'run'}, {id: 'c2', k: 'gym', type: 'Descanso'}, {id: 'c3', k: 'otro'}, 7, null]}, null, 5, {type: 'Torso', ses: {}}, {type: 'Torso', rows: [{ex: malo}, {ex: 'e1', s: [{kg: malo}]}]}, {}, {}]});
  const d = w.days[0]; assert.equal(d.type, 'Descanso'); assert.equal(d.rows, null); assert.deepEqual(d.ses.map(s => s.id), ['c1']);
  const c = d.ses[0]; assert.equal(c.tipo, 'libre'); assert.equal(c.mom, ''); assert.equal(c.nom.length, 60); assert.equal(c.rpe, 10); assert.equal(c.extra, undefined);
  assert.deepEqual(c.plan, [{t: 'con', p: {by: 'dist', val: '', ob: '', a: '', b: '', est: ''}}, {t: 'rep', n: 500, p: {by: 'dist', val: '', ob: '', a: '', b: '', est: ''}, r: {by: 'dist', val: '', ob: '', a: '', b: '', est: ''}, rf: false}]);
  assert.deepEqual(c.real, {dist: '', time: '', hr: '', rpe: 10, nota: ''}); assert.equal(w.days[4].rows.length, 1);
  /* y al pintarlo sale escapado */
  N.state.weeks[LUNES] = w; N.ui.wk = LUNES; N.ui.di = 0; const h = N.viewSemana(); assert.ok(!h.includes('<img')); assert.ok(h.includes('&lt;img'));
  const cfg = N.sanitizeCfg({exercises: [], run: {zones: {pace: [{n: malo, a: 'x', b: -1}, 3], hr: 'no'}, tpl: [{id: 'a b', nom: 'x'}, {id: 'ok', nom: '', plan: 'x'}, {id: 'ok'}]}});
  assert.deepEqual(cfg.run.zones, {pace: [{id: 'p1', n: malo.slice(0, 20), a: '', b: ''}], hr: []}); assert.deepEqual(cfg.run.tpl, [{id: 'ok', nom: 'Plantilla', tipo: 'libre', rpe: '', plan: []}]);
  N.state.cfg.run = cfg.run; for (const v of [N.zonesCard(), N.viewCar()]) assert.ok(!v.includes('<img'));
  assert.equal(N.sanitizeWeek({days: []}), null); assert.equal(N.sanitizeWeek(null), null); assert.equal(N.sanitizeCfg({}), null);
});
test('basura al azar no rompe la lectura', () => {
  const N = cargarNueva(); N.state.cfg = N.defaultCfg(); const r = azar(77);
  const piezas = [null, '', 'x', -1, 0, 3.7, 1e99, true, [], {}, 'run', 'gym', 'g', 'rep', 'cal', 'dist', 'time', 'pace', 'Torso', 'am', NaN];
  const claves = ['type', 'rows', 'ses', 'u', 'id', 'k', 'mom', 'tipo', 'nom', 'rpe', 'plan', 'real', 't', 'n', 'p', 'r', 'rf', 'by', 'val', 'ob', 'a', 'b', 'est', 'dist', 'time', 'hr', 'nota', 's', 'ex', 'ss', 'ini', 'kg', 'reps', 'done'];
  const cosa = n => { const q = r(); if (n <= 0 || q < 0.45) return piezas[Math.floor(r() * piezas.length)]; if (q < 0.6) return Array.from({length: Math.floor(r() * 4)}, () => cosa(n - 1)); const o = {}; for (let i = 0; i < 6; i++) o[claves[Math.floor(r() * claves.length)]] = cosa(n - 1); return o; };
  for (let i = 0; i < 4000; i++) {
    if (i % 10 === 0) { const c = {...N.defaultCfg(), run: cosa(4), gym: cosa(4)}, l = N.sanitizeCfg(copia(c)); assert.equal(texto(N.sanitizeCfg(copia(l))), texto(l)); }
    const w = N.sanitizeWeek({days: Array.from({length: 7}, () => cosa(5))}); assert.equal(w.days.length, 7);
    assert.equal(texto(N.sanitizeWeek(copia(w))), texto(w)); if (i % 40 === 0) { N.state.weeks = {[LUNES]: w}; N.state.ver++; N.ui.wk = LUNES; for (let d = 0; d < 7; d++) { N.ui.di = d; N.viewSemana(); } N.viewPlan(); N.viewProgresiones(); }
  }
});
