import test from 'node:test';
import assert from 'node:assert/strict';
import {cargarNueva, cargarReferencia} from '../cargar.mjs';
import {datosAntiguos, CASO, LUNES, azar} from '../datos.mjs';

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

test('las semanas antiguas se leen exactamente igual que en la versión de referencia', () => {
  for (let semilla = 1; semilla <= 25; semilla++) {
    const {R, N, d} = pareja({semilla, semanas: 8});
    assert.equal(texto(N.state.weeks), texto(R.state.weeks));
    for (const k of Object.keys(d.weeks)) assert.equal(N.sanitizeWeek(d.weeks[k]).days.some(x => x.ses || x.u), false);
  }
});
test('la configuración antigua conserva todo y solo gana el apartado de carrera, vacío', () => {
  const {R, N} = pareja();
  const {run, v, ...resto} = N.state.cfg, {v: v0, ...antes} = R.state.cfg;
  assert.equal(texto(resto), texto(antes)); assert.equal(v0, 3); assert.equal(v, 4); assert.deepEqual(run, {zones: {pace: [], hr: []}, tpl: []});
  /* configuraciones de versiones 1 y 2, con y sin campos que entonces no existían */
  for (const ver of [undefined, 1, 2, 3]) {
    const c = copia(R.state.cfg); if (ver === undefined) delete c.v; else c.v = ver;
    c.defaultWeek = ['Pierna', 'Brazo', 'Descanso', 'Torso', 'Full Body', 'Descanso', 'Descanso']; c.exercises.forEach(e => { delete e.load; delete e.run; });
    const r = R.sanitizeCfg(copia(c)); R.migrate(r); const n = N.sanitizeCfg(copia(c)); delete n.run; delete n.v; delete r.v;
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

/* Diferencias a propósito entre las pantallas de antes y las de ahora cuando solo hay datos antiguos.
   Todo lo demás tiene que ser idéntico, carácter a carácter. */
function comoAntes(h) {
  const quita = (t, x) => t.split(x).join('');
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
  assert.equal(g.v, 2); assert.deepEqual(g.days.map(x => !!x.u), [false, false, false, true, false, false, false]);
  /* lo demás queda como estaba */
  g.days.forEach((x, i) => { assert.equal(texto(x.rows), texto(N.sanitizeWeek(d.weeks[LUNES]).days[i].rows)); });
  const otra = N.docText(LUNES); assert.equal(otra, texto(g), 'guardar otra vez sin cambios no toca la hora');
});

/* semana nueva con todo lo que puede llevar */
function semanaCompleta(N) {
  const s = {days: Array.from({length: 7}, () => ({type: 'Descanso', rows: null})), blk: '1/4'};
  s.days[0] = {type: 'Torso', rows: [{ex: 'e15', s: [{kg: 100, reps: 5, rpe: 8, rir: 2, dist: '', time: '', done: true}]}], u: 1798065247179, ses: [
    {id: 'g', k: 'gym', mom: 'am'},
    {...CASO(), id: 'c1', nom: 'Series', real: {dist: 7600, time: 2352, hr: 162, rpe: 7, nota: 'Viento\nen contra'}},
    {id: 'c2', k: 'gym', mom: 'pm', type: 'Brazo', rows: [{ex: 'e8', s: [{kg: 12.5, reps: 12, rpe: '', rir: '', dist: '', time: '', done: false}]}]}]};
  s.days[2] = {type: 'Descanso', rows: null, ses: [{id: 'c3', k: 'run', mom: '', tipo: 'larga', nom: '', rpe: '', plan: [{t: 'con', p: {by: 'time', val: 5400, ob: 'hr', a: 140, b: 150, est: 345}}], real: null}]};
  return s;
}
test('todos los campos nuevos sobreviven a guardar y volver a leer', () => {
  const N = cargarNueva(); N.state.cfg = N.defaultCfg();
  const s = semanaCompleta(N), l = N.sanitizeWeek(copia(s));
  assert.deepEqual(sorted(l), sorted(s));
  assert.equal(texto(N.sanitizeWeek(copia(l))), texto(l));
  const c = N.defaultCfg(); c.run = {zones: {pace: [{n: 'Z2', a: 330, b: 360}], hr: [{n: 'Z2', a: 140, b: 155}]}, tpl: [{id: 'p1', nom: '8 × 400', tipo: 'intervalos', rpe: 8, plan: CASO().plan}]};
  assert.deepEqual(sorted(N.sanitizeCfg(copia(c)).run), sorted(c.run));
});
test('la versión anterior puede leer lo que guarda la nueva: conserva el gimnasio e ignora lo que no conoce', () => {
  const N = cargarNueva(), R = cargarReferencia(); N.state.cfg = N.defaultCfg(); R.state.cfg = R.defaultCfg();
  N.state.weeks = {[LUNES]: N.sanitizeWeek(semanaCompleta(N))}; N.store.base = {};
  const doc = JSON.parse(N.docText(LUNES)), r = R.sanitizeWeek(doc);
  assert.deepEqual(r.days[0], {type: 'Torso', rows: doc.days[0].rows}); assert.equal(r.blk, '1/4');
  const c = R.sanitizeCfg(JSON.parse(N.docText('cfg'))); assert.equal(c.v, 4); assert.equal(R.migrate(c), false, 'no la vuelve a migrar');
  /* una copia nueva también se puede restaurar en la versión anterior */
  R.importJsonText(N.copyJson(N.state.cfg, N.state.weeks)); assert.equal(R.ui.sheet.title, 'Restaurar copia'); R.ui.sheet.actions[0].fn();
  assert.deepEqual(R.state.weeks[LUNES].days[0].rows, doc.days[0].rows);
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
  const prepara = () => { const N = cargarNueva(); N.state.cfg = N.defaultCfg(); N.state.cfg.run.zones.pace = [{n: 'Z1', a: 360, b: 400}]; N.addRun(LUNES, 0, CASO()); N.addRun(LUNES, 2, CASO()); N.importJsonText(archivo); return N; };
  let N = prepara(); assert.match(N.ui.sheet.text, /tienes 2 carreras que la copia no incluye/);
  N.ui.sheet.actions[0].fn(); assert.equal(N.runsOf(N.state.weeks[LUNES].days[0]).length, 1); assert.equal(N.runsOf(N.state.weeks[LUNES].days[2]).length, 1);
  assert.equal(texto(N.state.weeks[LUNES].days[0].rows), texto(N.sanitizeWeek(d.weeks[LUNES]).days[0].rows)); assert.equal(N.state.cfg.run.zones.pace[0].n, 'Z1', 'las zonas se conservan');
  /* repetirlo no las duplica */
  N.importJsonText(archivo); N.ui.sheet.actions[0].fn(); assert.equal(N.runsOf(N.state.weeks[LUNES].days[0]).length, 1);
  N = prepara(); N.ui.sheet.actions[1].fn(); assert.equal(N.runsOf(N.state.weeks[LUNES].days[0]).length, 0);
});
test('una copia nueva se restaura entera', () => {
  const N = cargarNueva(), M = cargarNueva(); N.state.cfg = N.defaultCfg(); M.state.cfg = M.defaultCfg();
  N.state.cfg.run.tpl = [{id: 'p1', nom: 'Mía', tipo: 'umbral', rpe: '', plan: CASO().plan}]; N.state.weeks = {[LUNES]: N.sanitizeWeek(semanaCompleta(N))};
  M.importJsonText(N.copyJson(N.state.cfg, N.state.weeks)); M.ui.sheet.actions[0].fn();
  assert.equal(texto(M.state.weeks), texto(N.state.weeks)); assert.equal(texto(M.state.cfg), texto(N.state.cfg));
});
test('no se restauran copias ni documentos de una versión más nueva', () => {
  const {N, d} = pareja(), antes = texto(N.state.weeks); N.ui.sheet = null;
  N.importJsonText(JSON.stringify({app: 'mesociclo', v: 3, cfg: d.cfg, weeks: d.weeks})); assert.equal(N.ui.sheet, null);
  N.importJsonText(JSON.stringify({app: 'mesociclo', v: 2, cfg: d.cfg, weeks: {[LUNES]: {...d.weeks[LUNES], v: 3}}})); assert.equal(N.ui.sheet, null);
  N.store.uid = 'u1'; N.readWeek(LUNES, JSON.stringify({...d.weeks[LUNES], v: 3})); assert.equal(N.store.newer, true); assert.equal(texto(N.state.weeks), antes);
});

test('si una página antigua borra las carreras de una semana, se recuperan', () => {
  const N = cargarNueva(), R = cargarReferencia(); N.store.uid = 'u1'; R.state.cfg = R.defaultCfg();
  const cfg = N.defaultCfg(); cfg.run.zones.pace = [{n: 'Z2', a: 330, b: 360}]; N.readCfg(JSON.stringify(cfg));
  const nueva = {v: 2, ...semanaCompleta(N)}; N.readWeek(LUNES, JSON.stringify(nueva));
  assert.deepEqual(N.store.dirty, {});
  /* la página antigua lee la semana, cambia una serie y la guarda a su manera */
  const vieja = R.sanitizeWeek(copia(nueva)); vieja.days[0].rows[0].s[0].kg = 105; vieja.days[5].type = 'Pierna';
  assert.equal(N.readWeek(LUNES, JSON.stringify(vieja)), true);
  const w = N.state.weeks[LUNES];
  assert.equal(w.days[0].rows[0].s[0].kg, 105, 'se respeta lo que cambió la página antigua'); assert.equal(w.days[5].type, 'Pierna');
  assert.deepEqual(w.days[0].ses.map(s => s.id), ['g', 'c1', 'c2']); assert.equal(w.days[0].ses[1].real.nota, 'Viento\nen contra'); assert.equal(w.days[2].ses[0].id, 'c3');
  assert.deepEqual(N.store.dirty, {[LUNES]: true}, 'y se vuelve a guardar completa');
  /* lo mismo con los ajustes */
  const c = R.sanitizeCfg(JSON.parse(JSON.stringify(cfg))); c.mode = 'done'; N.readCfg(JSON.stringify(c));
  assert.equal(N.state.cfg.mode, 'done'); assert.equal(N.state.cfg.run.zones.pace[0].n, 'Z2'); assert.equal(N.store.dirty.cfg, true);
});
test('quitar una carrera en la versión nueva no la hace volver', () => {
  const N = cargarNueva(); N.store.uid = 'u1'; N.readCfg(JSON.stringify(N.defaultCfg()));
  const s = {v: 2, ...semanaCompleta(N)}; N.readWeek(LUNES, JSON.stringify(s));
  const sin = copia(s); sin.days.forEach(d => { delete d.ses; }); N.readWeek(LUNES, JSON.stringify(sin));
  assert.equal(N.state.weeks[LUNES].days[0].ses, undefined); assert.equal(N.readShadow(LUNES), null); assert.deepEqual(N.store.dirty, {});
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
  assert.deepEqual(cfg.run.zones, {pace: [{n: malo.slice(0, 20), a: '', b: ''}], hr: []}); assert.deepEqual(cfg.run.tpl, [{id: 'ok', nom: 'Plantilla', tipo: 'libre', rpe: '', plan: []}]);
  N.state.cfg.run = cfg.run; for (const v of [N.zonesCard(), N.viewCar()]) assert.ok(!v.includes('<img'));
  assert.equal(N.sanitizeWeek({days: []}), null); assert.equal(N.sanitizeWeek(null), null); assert.equal(N.sanitizeCfg({}), null);
});
test('basura al azar no rompe la lectura', () => {
  const N = cargarNueva(); N.state.cfg = N.defaultCfg(); const r = azar(77);
  const piezas = [null, '', 'x', -1, 0, 3.7, 1e99, true, [], {}, 'run', 'gym', 'g', 'rep', 'cal', 'dist', 'time', 'pace', 'Torso', 'am', NaN];
  const claves = ['type', 'rows', 'ses', 'u', 'id', 'k', 'mom', 'tipo', 'nom', 'rpe', 'plan', 'real', 't', 'n', 'p', 'r', 'rf', 'by', 'val', 'ob', 'a', 'b', 'est', 'dist', 'time', 'hr', 'nota', 's', 'ex'];
  const cosa = n => { const q = r(); if (n <= 0 || q < 0.45) return piezas[Math.floor(r() * piezas.length)]; if (q < 0.6) return Array.from({length: Math.floor(r() * 4)}, () => cosa(n - 1)); const o = {}; for (let i = 0; i < 6; i++) o[claves[Math.floor(r() * claves.length)]] = cosa(n - 1); return o; };
  for (let i = 0; i < 4000; i++) {
    const w = N.sanitizeWeek({days: Array.from({length: 7}, () => cosa(5))}); assert.equal(w.days.length, 7);
    assert.equal(texto(N.sanitizeWeek(copia(w))), texto(w)); if (i % 40 === 0) { N.state.weeks = {[LUNES]: w}; N.state.ver++; N.ui.wk = LUNES; for (let d = 0; d < 7; d++) { N.ui.di = d; N.viewSemana(); } N.viewPlan(); N.viewProgresiones(); }
  }
});
