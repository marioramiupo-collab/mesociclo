import test from 'node:test';
import assert from 'node:assert/strict';
import {cargarNueva} from '../cargar.mjs';
import {CASO, LUNES} from '../datos.mjs';

const serie = (o = {}) => ({kg: '', reps: '', rpe: '', rir: '', dist: '', time: '', done: false, ...o});
const series = (n, o) => Array.from({length: n}, () => serie(o));
const paso = (by, val, o = {}) => ({by, val, ob: '', a: '', b: '', est: '', ...o});
const hecho = (o = {}) => ({dist: '', time: '', hr: '', rpe: '', nota: '', ...o});
/* zonas inventadas: una de ritmo se llama como una de FC y otra de FC no tiene nombre */
const ZONAS = () => ({hr: [{id: 'h1', n: 'Z1', a: 100, b: 130}, {id: 'h2', n: 'Z2', a: 131, b: 150}, {id: 'h3', n: '', a: 151, b: 165}, {id: 'h4', n: '', a: '', b: ''}], pace: [{id: 'p1', n: 'z2', a: 330, b: 360}, {id: 'p2', n: 'Series', a: 250, b: 230}]});
const nueva = zonas => { const A = cargarNueva(); A.state.cfg = A.defaultCfg(); if (zonas) A.state.cfg.run.zones = zonas; A.store.booted = true; A.ui.wk = LUNES; return A; };
const texto = h => h.replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');
const largo = (o = {}) => ({...CASO(), tipo: 'larga', rpe: '', plan: [{t: 'con', p: paso('dist', 15000, {ob: 'hr', a: 140, b: 150, est: 345})}], ...o});

test('carga de una carrera: RPE × minutos, prevista y hecha', () => {
  const A = nueva(), s = {...CASO(), id: 'c1', real: hecho({dist: 7550, time: 2400, rpe: 7.5})};
  const p = A.effort(s, false), h = A.effort(s, true); assert.deepEqual([p.t, p.rpe, Math.round(p.load)], [2352, 7, 274]); assert.deepEqual([h.t, h.rpe, h.load], [2400, 7.5, 300]);
  assert.equal(A.effort({...s, rpe: ''}, false).load, 0); assert.equal(A.effort({...s, real: hecho({rpe: 7})}, true).load, 0); assert.equal(A.effort({...s, real: null}, true).load, 0);
  /* si a un bloque le falta el ritmo no se sabe cuánto dura, y no se inventa */
  assert.deepEqual(A.effort({...s, plan: [...s.plan, {t: 'con', p: paso('dist', 1000)}]}, false), {t: 0, rpe: 7, load: 0});
});
test('carga de gimnasio: con la duración y el RPE de la sesión', () => {
  const A = nueva(), s = {id: 'g', k: 'gym', mom: '', time: 3600, rpe: 7, real: {ini: '', time: 3900, rpe: 6.5}};
  assert.deepEqual(A.effort(s, false), {t: 3600, rpe: 7, load: 420}); assert.deepEqual(A.effort(s, true), {t: 3900, rpe: 6.5, load: 422.5});
  assert.deepEqual(A.effort({id: 'g', k: 'gym', mom: ''}, false), {t: 0, rpe: '', load: 0}); assert.equal(texto(A.prevText(s)), '|Previsto: 60 min · RPE 7 · carga 420.|'); assert.equal(A.prevText({id: 'g', k: 'gym', mom: ''}), '');
});
test('una sesión está hecha si tiene registro o alguna serie con ✓', () => {
  const A = nueva(), d = hecha => ({type: 'Torso', rows: [{ex: 'e15', s: [serie({kg: 1, reps: 1}), serie({kg: 1, reps: 1, done: hecha})]}]}), g = {id: 'g', k: 'gym', mom: ''};
  assert.equal(A.sesDone(d(false), g), false); assert.equal(A.sesDone(d(true), g), true); assert.equal(A.sesDone(d(false), {...g, real: {ini: '', time: 60, rpe: ''}}), true);
  assert.equal(A.sesDone({type: 'Descanso', rows: null}, {...CASO(), id: 'c'}), false); assert.equal(A.sesDone({type: 'Descanso', rows: null}, {...CASO(), id: 'c', real: hecho({nota: 'x'})}), true);
});

test('tus zonas: una de FC y una de ritmo con el mismo nombre son la misma; las vacías no cuentan', () => {
  const A = nueva(ZONAS()); assert.deepEqual(A.zoneList().map(z => [z.q, z.n, z.ids.join()]), [['z1', 'Z1', 'h1'], ['z2', 'Z2', 'h2,p1'], ['zona 3', 'Zona 3', 'h3'], ['series', 'Series', 'p2']]);
  assert.deepEqual(nueva().zoneList(), [], 'sin zonas escritas no se inventa ninguna');
});
test('tiempo programado en cada zona: suma el total de la sesión', () => {
  const A = nueva(ZONAS()), Z = A.zoneList(), z = A.planZones(CASO().plan, Z);
  /* 720 + 7 × 72 + 360 s a 6:00 /km y 8 × 96 s a 4:00 /km */
  assert.deepEqual(z, {t: {z2: 1584, series: 768}, none: 0}); assert.equal(z.t.z2 + z.t.series, A.planCalc(CASO().plan).t);
  const conUltima = CASO().plan; conUltima[1].rf = true; assert.equal(A.planZones(conUltima, Z).t.z2, 1584 + 72); assert.deepEqual(A.planZones(CASO().plan, []), {t: {}, none: 2352});
});
test('zona de un tramo: la FC del objetivo; si no, el ritmo, objetivo o estimado; si tampoco, ninguna', () => {
  const A = nueva(ZONAS()), Z = A.zoneList(), f = o => (A.zoneOfStep(paso('time', 600, o), Z) || {q: '–'}).q;
  assert.equal(f({ob: 'hr', a: 140, b: 150, est: 240}), 'z2', 'manda la FC'); assert.equal(f({ob: 'hr', a: 126, b: 140}), 'z2', 'con un rango, su valor medio'); assert.equal(f({ob: 'hr', a: 160}), 'zona 3');
  assert.equal(f({ob: 'hr', a: 190, est: 240}), 'series', 'fuera de tus zonas de FC, por el ritmo estimado'); assert.equal(f({ob: 'pace', a: 330, b: 350}), 'z2'); assert.equal(f({ob: 'rpe', a: 6, est: 235}), 'series'); assert.equal(f({ob: 'rpe', a: 6}), '–'); assert.equal(f({}), '–'); assert.equal(f({ob: 'pace', a: 300}), '–');
  assert.deepEqual(A.planZones([{t: 'con', p: paso('time', 600, {ob: 'rpe', a: 6})}, {t: 'con', p: paso('dist', 5000)}], Z), {t: {}, none: 600}, 'lo que no se sabe cuánto dura no suma');
});
test('tiempo hecho en cada zona: por su id; si ya no existe, por su nombre; si tampoco, con el que tenía', () => {
  const A = nueva(ZONAS()), r = hecho({zt: [{id: 'h2', n: 'Z2', t: 600}, {id: 'p1', n: 'z2', t: 60}, {id: 'h9', n: 'Z1', t: 300}, {id: 'hx9', n: 'Umbral', t: 120}, {id: 'hx8', n: '', t: 30}]});
  assert.deepEqual(A.doneZones(r, A.zoneList()).map(z => [z.q, z.n, z.t]), [['z2', 'Z2', 660], ['z1', 'Z1', 300], ['umbral', 'Umbral', 120], ['otra zona', 'Otra zona', 30]]); assert.deepEqual(A.doneZones(null, []), []); assert.deepEqual(A.doneZones(hecho(), []), []);
  /* al cambiar el nombre de una zona, lo registrado la sigue */
  A.state.cfg.run.zones.hr[1].n = 'Base'; A.state.ver++; assert.equal(A.doneZones(r, A.zoneList())[0].n, 'Base');
});

/* lunes: gimnasio hecho a medias y las series, hechas. miércoles: tirada sin RPE. jueves: carrera sin programar. viernes: gimnasio sin RPE */
function semana() {
  const A = nueva(ZONAS());
  A.setType(LUNES, 0, 'Torso'); A.mutDay(LUNES, 0, g => { g.rows = [{ex: 'e15', s: [...series(2, {kg: 100, reps: 5, done: true}), serie({kg: 100, reps: 5})]}, {ex: 'e16', s: series(2, {kg: 50, reps: 10})}]; });
  A.mutSes(LUNES, 0, l => { Object.assign(l[0], {time: 3600, rpe: 7}); }); A.mutGymReal(LUNES, 0, 'g', r => { r.time = 3000; r.rpe = 8; });
  A.addRun(LUNES, 0, {...CASO(), real: hecho({dist: 7550, time: 2400, hr: 160, rpe: 7.5, zt: [{id: 'h2', n: 'Z2', t: 1500}, {id: 'p2', n: 'Series', t: 800}]})});
  A.addRun(LUNES, 2, largo()); A.addRun(LUNES, 3, {...CASO(), tipo: 'libre', rpe: '', plan: [], real: hecho({dist: 5000, time: 1500})});
  A.setType(LUNES, 4, 'Pierna'); A.mutDay(LUNES, 4, g => { g.rows = [{ex: 'e4', s: series(4, {kg: 80, reps: 5})}]; });
  return A;
}
test('resumen de la semana: programado frente a hecho, con lo que falta', () => {
  const A = semana(), {P, D, zones} = A.weekSum(LUNES);
  assert.deepEqual([P.n, P.km, P.kmMiss, P.t, P.tMiss, P.sets, P.ton], [4, 22600, 0, 7527, 0, 9, 4100]); assert.deepEqual([D.n, D.km, D.kmMiss, D.t, D.tMiss, D.sets, D.ton], [3, 12550, 0, 3900, 0, 2, 1000]);
  assert.deepEqual([P.run, P.runMiss, P.gym, P.gymMiss], [274, 1, 420, 1]); assert.deepEqual([D.run, D.runMiss, D.gym, D.gymMiss], [300, 1, 400, 0]);
  assert.deepEqual([P.z, P.zn], [{z2: 1584 + 5175, series: 768}, 0]); assert.deepEqual([D.z, D.zn], [{z2: 1500, series: 800}, 100 + 1500], 'lo que no repartiste queda sin zona'); assert.deepEqual(zones.map(z => z.n), ['Z2', 'Series']);
  assert.equal(P.z.z2 + P.z.series + P.zn, P.t); assert.equal(D.z.z2 + D.z.series + D.zn, D.t);
  assert.equal(texto(A.weekCard(LUNES)), '|Programado|Hecho|Sesiones|4|3|Km de carrera|22,6|12,6|Series|9|2|Carga|≥ 694|≥ 700|Carrera|≥ 274|≥ 300|Gimnasio|≥ 420|400|Tiempo de carrera|2:05:27|1:05:00|Z2|1:52:39|25:00|Series|12:48|13:20|Sin zona|–|26:40|Carga = RPE de la sesión × minutos. Falta el RPE o la duración en 2 sesiones programadas y 1 hecha. |');
});
test('la barra compara solo cuando se sabe todo lo programado', () => {
  const A = semana(), barras = () => [...A.weekCard(LUNES).matchAll(/<div class="wr(?: sub)?"><span>([^<]*)<\/span>.*?<\/b><b>.*?<\/b>(<i>)?/g)].filter(m => m[2]).map(m => m[1]);
  assert.deepEqual(barras(), ['Sesiones', 'Km de carrera', 'Series', 'Tiempo de carrera', 'Z2', 'Series']);
  A.mutSes(LUNES, 2, l => { l[0].rpe = 5; }); assert.deepEqual(barras(), ['Sesiones', 'Km de carrera', 'Series', 'Carrera', 'Tiempo de carrera', 'Z2', 'Series']); A.mutSes(LUNES, 4, l => { Object.assign(l[0], {time: 3600, rpe: 7}); });
  assert.deepEqual(barras(), ['Sesiones', 'Km de carrera', 'Series', 'Carga', 'Carrera', 'Gimnasio', 'Tiempo de carrera', 'Z2', 'Series']);
  A.mutSes(LUNES, 2, l => { l[0].plan.push({t: 'con', p: paso('dist', 1000)}); }); assert.deepEqual(barras(), ['Sesiones', 'Km de carrera', 'Series', 'Gimnasio']); assert.match(texto(A.weekCard(LUNES)), /Tiempo de carrera\|≥ 2:05:27\|/);
});
test('el total de la semana es la suma de las cargas que se ven en cada sesión', () => {
  const A = nueva(); for (let i = 0; i < 3; i++) A.addRun(LUNES, i, CASO()); assert.equal(A.weekSum(LUNES).P.run, 3 * 274); assert.match(A.weekCard(LUNES), />822</);
});
test('el resumen se rehace al cambiar cualquier dato', () => {
  const A = semana(), antes = A.weekSum(LUNES); assert.equal(A.weekSum(LUNES), antes, 'sin cambios no se recalcula'); A.mutSes(LUNES, 2, l => { l[0].rpe = 5; }); assert.equal(A.weekSum(LUNES).P.run, 274 + 431); assert.equal(A.weekSum(LUNES).P.runMiss, 0);
});
test('los ejercicios de gimnasio marcados como carrera suman km y tiempo, sin zona', () => {
  const A = nueva(ZONAS()), corre = A.state.cfg.exercises.find(e => e.run); A.setType(LUNES, 4, 'Hyrox'); A.mutDay(LUNES, 4, g => { g.rows = [{ex: corre.id, s: [serie({dist: 1000, time: 240, done: true}), serie({dist: 1000, time: 250})]}]; });
  const {P, D} = A.weekSum(LUNES); assert.deepEqual([P.km, P.t, P.zn, P.sets], [2000, 490, 490, 2]); assert.deepEqual([D.km, D.t, D.zn, D.sets], [1000, 240, 240, 1]); assert.equal(P.km / 1000, A.aggW(LUNES, false).runD / 1000, 'los mismos km que en Progresiones');
});
test('los km y las series del resumen coinciden con los de Semana', () => {
  const A = semana(); for (const done of [false, true]) { const x = A.weekSum(LUNES)[done ? 'D' : 'P'], a = A.aggW(LUNES, done); assert.equal(x.sets, a.sets); assert.equal(x.ton, a.ton); if (!done) assert.equal(x.km, a.runD); }
});
test('una semana sin sesiones no enseña resumen, y sin zonas escritas se dice dónde ponerlas', () => {
  const A = nueva(); assert.equal(A.weekCard(LUNES), ''); assert.equal(A.weekSec(LUNES), ''); A.addRun(LUNES, 0, CASO()); assert.match(texto(A.weekCard(LUNES)), /\|Tiempo de carrera\|39:12\|–\|Carga = RPE de la sesión × minutos\. Para ver el tiempo por zona, escribe tus zonas en Biblioteca › Ajustes\.\|$/);
  A.state.cfg.run.zones = {hr: [{id: 'h1', n: 'Z1', a: 100, b: 130}], pace: []}; A.state.ver++; A.mutSes(LUNES, 0, l => { l[0].plan = [{t: 'con', p: paso('dist', 5000)}]; }); assert.match(texto(A.weekCard(LUNES)), /Tiempo de carrera\|sin dato\|–\|.*Tiempo por zona: sin dato\./);
  const G = nueva(); G.setType(LUNES, 0, 'Torso'); assert.match(texto(G.weekCard(LUNES)), /\|Sesiones\|1\|–\|.*\|Carga de gimnasio\|sin dato\|–\|Carga = [^|]+ Falta el RPE o la duración en 1 sesión programada\. \|$/); assert.doesNotMatch(texto(G.weekCard(LUNES)), /Km|Tiempo|zona/);
  assert.deepEqual([[0, 0], [1, 0], [3, 0], [0, 1], [0, 2], [1, 1], [2, 3]].map(x => A.lackText(...x).replace('Falta el RPE o la duración en ', '')), ['', '1 sesión programada. ', '3 sesiones programadas. ', '1 sesión hecha. ', '2 sesiones hechas. ', '1 sesión programada y 1 hecha. ', '2 sesiones programadas y 3 hechas. ']);
});
test('carga semanal en Progresiones: total, carrera y gimnasio, sin porcentaje si falta algo', () => {
  const A = semana(), sig = A.addDays(LUNES, 7); A.addRun(sig, 0, {...CASO(), real: hecho({time: 2352, rpe: 7})}); const wks = A.progWeeks(); assert.deepEqual(wks, [LUNES, sig]);
  const filas = m => { A.ui.prg.lm = m; return A.loadInner(wks, ['a', 'b']).replace(/<div class="note">.*/, '').split('<div class="row2">').slice(1).map(texto); };
  assert.deepEqual(filas('tot'), ['|Sem 53 · b|Programada 274 · Completada 274|100 %|', '|Sem 52 · a|Programada ≥ 694 · Completada ≥ 700|']); assert.deepEqual(filas('gym'), ['|Sem 53 · b|Programada –|', '|Sem 52 · a|Programada ≥ 420 · Completada 400|']); assert.match(filas('run')[1], /Programada ≥ 274 · Completada ≥ 300/);
  A.ui.prg.open = {load: true}; assert.match(texto(A.viewProgresiones()), /Carga semanal\|Total\|Carrera\|Gimnasio\|/);
});
test('carga semanal: una semana pasada sin hacer nada es 0, y las que aún no han llegado no cuentan', () => {
  const A = semana(); for (const n of [-7, 7, 14]) A.addRun(A.addDays(LUNES, n), 0, CASO()); A.ui.prg.lm = 'tot'; const h = A.loadInner(A.progWeeks(), ['a', 'b', 'c', 'd']);
  assert.deepEqual(h.replace(/<div class="note">.*/, '').split('<div class="row2">').slice(1).map(texto), ['|Sem 1 · d|Programada 274|', '|Sem 53 · c|Programada 274|', '|Sem 52 · b|Programada ≥ 694 · Completada ≥ 700|', '|Sem 51 · a|Programada 274 · Completada –|0 %|']);
  assert.deepEqual(h.split('<svg').slice(1).map(x => x.match(/<circle/g).length), [4, 2], 'puntos de cada gráfica');
});
test('CSV de carreras: tiempo por zona programado y hecho, con el nombre de cada zona', async () => {
  const A = semana(); let csv = ''; A.entorno.window.claude = {use: async () => ({save: async x => { csv = x.data; }})}; await A.exportRuns();
  const l = csv.replace(/^\ufeff/, '').split('\n').map(x => x.slice(1, -1).split('","')); assert.deepEqual(l[0].slice(-3), ['notas', 'prog_zonas_s', 'zonas_s']); assert.deepEqual(l.slice(1).map(x => x.slice(-2)), [['Z2: 1584 | Series: 768', 'Z2: 1500 | Series: 800'], ['Z2: 5175', ''], ['', '']]);
});
