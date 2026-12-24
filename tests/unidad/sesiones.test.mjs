import test from 'node:test';
import assert from 'node:assert/strict';
import {cargarNueva} from '../cargar.mjs';
import {CASO, LUNES} from '../datos.mjs';

const nueva = () => { const A = cargarNueva(); A.state.cfg = A.defaultCfg(); A.store.booted = true; A.ui.wk = LUNES; A.ui.di = 0; return A; };
const dia = (A, i = 0, k = LUNES) => A.getWeek(k).days[i];
const ids = d => (d.ses || []).map(s => s.k === 'run' ? 'run' : s.id === 'g' ? 'g' : s.type);
const serie = o => Object.assign({kg: '', reps: '', rpe: '', rir: '', dist: '', time: '', done: false}, o);

test('gimnasio y carrera el mismo día, ordenados por momento', () => {
  const A = nueva(); A.setType(LUNES, 0, 'Torso');
  assert.equal(dia(A).ses, undefined, 'un día solo de gimnasio se guarda como siempre');
  const c = A.addRun(LUNES, 0, CASO()); assert.deepEqual(ids(dia(A)), ['g', 'run']);
  A.setMom(LUNES, 0, c, 'am'); assert.deepEqual(ids(dia(A)), ['run', 'g']);
  A.setMom(LUNES, 0, 'g', 'pm'); assert.deepEqual(ids(dia(A)), ['run', 'g']);
  A.setMom(LUNES, 0, c, 'pm'); assert.equal(A.canMove(dia(A), 'g', 1) || A.canMove(dia(A), 'g', -1), true, 'dentro del mismo momento se pueden reordenar');
  const a = ids(dia(A)); A.moveSes(LUNES, 0, 'g', A.canMove(dia(A), 'g', 1) ? 1 : -1); assert.deepEqual(ids(dia(A)), a.reverse());
  A.setMom(LUNES, 0, c, ''); A.setMom(LUNES, 0, 'g', ''); A.removeSes(LUNES, 0, c); assert.equal(dia(A).ses, undefined, 'y al quitar la carrera vuelve al formato de siempre');
});
test('un segundo gimnasio cuenta en el volumen, en el historial y en el 1RM', () => {
  const A = nueva(); A.setType(LUNES, 0, 'Torso'); A.addGym(LUNES, 0, 'Brazo');
  const b = dia(A).ses.find(s => s.type === 'Brazo').id;
  A.mutDay(LUNES, 0, g => { g.rows = [{ex: 'e15', s: [serie({kg: 100, reps: 5})]}]; }, 'g');
  A.mutDay(LUNES, 0, g => { g.rows = [{ex: 'e8', s: [serie({kg: 15, reps: 10}), serie({kg: 15, reps: 10})]}]; }, b);
  const a = A.aggW(LUNES, false); assert.equal(a.sets, 3); assert.equal(a.ton, 800); assert.equal(a.groups['Bíceps'].sets, 2); assert.equal(a.days, 1);
  assert.equal(A.history('e8').length, 1); assert.equal(A.usageOf('e8'), 1); assert.match(A.strengthSection(), /Curl de bíceps con mancuerna/);
  /* al quitar el principal, el otro ocupa su sitio, donde también lo ve la versión anterior */
  A.removeSes(LUNES, 0, 'g'); assert.equal(dia(A).type, 'Brazo'); assert.equal(dia(A).rows[0].ex, 'e8'); assert.equal(dia(A).ses, undefined);
});
test('si se quita el primer gimnasio, el otro conserva su momento, lo previsto y lo registrado', () => {
  const A = nueva(); A.setType(LUNES, 0, 'Torso'); A.addGym(LUNES, 0, 'Brazo'); const b = A.ui.sid, x = {mom: 'pm', time: 2400, rpe: 6, real: {ini: 1766570000000, time: 2500, rpe: 7}};
  A.mutSes(LUNES, 0, l => { Object.assign(l.find(s => s.id === b), x); }); A.removeSes(LUNES, 0, 'g'); assert.equal(dia(A).type, 'Brazo'); assert.deepEqual(JSON.parse(JSON.stringify(dia(A).ses)), [{id: 'g', k: 'gym', ...x}]);
});
test('las carreras suman km y tiempo, pero nunca series ni kilos', () => {
  const A = nueva(); const id = A.addRun(LUNES, 0, CASO()); A.mutDay(LUNES, 1, () => {});
  let p = A.aggW(LUNES, false), h = A.aggW(LUNES, true);
  assert.equal(p.runD, 7600); assert.equal(p.runT, 2352); assert.equal(p.runN, 1); assert.equal(p.sets, 0); assert.equal(p.ton, 0); assert.equal(h.runN, 0);
  A.mutSes(LUNES, 0, l => { l.find(s => s.id === id).real = {dist: 7500, time: 2400, hr: '', rpe: 8, nota: ''}; });
  h = A.aggW(LUNES, true); assert.equal(h.runD, 7500); assert.equal(h.runT, 2400); assert.equal(h.runN, 1); assert.equal(A.aggW(LUNES, false).runD, 7600, 'lo programado no cambia al registrar');
  /* solo registrada, sin programar: no cuenta como programada */
  A.addRun(LUNES, 2, Object.assign(A.blankRun('libre'), {plan: [], real: {dist: 5000, time: 1500, hr: '', rpe: '', nota: ''}}));
  assert.equal(A.aggW(LUNES, false).runN, 1); assert.equal(A.aggW(LUNES, true).runN, 2); assert.ok(A.progWeeks().includes(LUNES));
  /* incompleta: suma lo que se sabe, y el ritmo no la usa */
  A.addRun(LUNES, 3, Object.assign(A.blankRun('rodaje'), {plan: [{t: 'con', p: {by: 'dist', val: 10000, ob: 'hr', a: 140, b: '', est: ''}}]}));
  p = A.aggW(LUNES, false); assert.equal(p.runD, 17600); assert.equal(p.runMiss, 1); assert.equal(p.runDT, 7600);
});
test('«Carrera 1 km» y las sesiones suman en la misma gráfica', () => {
  const A = nueva(); A.setType(LUNES, 0, 'Hyrox'); A.mutDay(LUNES, 0, g => { g.rows = [{ex: 'e22', s: [serie({dist: 1000, time: 300})]}]; });
  assert.equal(A.exOf('e22').name, 'Carrera 1 km'); A.addRun(LUNES, 0, CASO());
  const p = A.aggW(LUNES, false); assert.equal(p.runD, 8600); assert.equal(p.runT, 2652); assert.equal(p.sets, 1); assert.equal(p.dist, 1000);
});
test('copiar una sesión a otros días: sale sin registrar, con otro id y sin tocar el original', () => {
  const A = nueva(), id = A.addRun(LUNES, 0, {...CASO(), real: {dist: 7600, time: 2352, hr: '', rpe: 7, nota: 'x'}}), sig = A.addDays(LUNES, 7);
  A.setType(LUNES, 3, 'Pierna');
  for (const [k, i] of [[LUNES, 3], [sig, 0], [LUNES, 0]]) assert.equal(A.copySes({k: LUNES, i: 0}, id, {k, i}), true);
  assert.deepEqual(ids(dia(A, 3)), ['g', 'run']); assert.equal(dia(A, 0, sig).type, 'Descanso'); assert.deepEqual(ids(dia(A, 0)), ['run', 'run']);
  const c = dia(A, 0, sig).ses[0]; assert.notEqual(c.id, id); assert.equal(c.real, null); assert.equal(c.mom, 'pm'); assert.deepEqual(c.plan, CASO().plan);
  c.plan[0].p.val = 1; assert.equal(A.sesById(dia(A, 0), id).plan[0].p.val, 2000); assert.equal(A.sesById(dia(A, 0), id).real.dist, 7600);
});
test('copiar un gimnasio: ocupa el sitio principal si está libre y se añade si no', () => {
  const A = nueva(); A.setType(LUNES, 0, 'Torso'); A.mutDay(LUNES, 0, g => { g.rows = [{ex: 'e15', s: [serie({kg: 100, reps: 5, done: true})]}]; });
  A.addRun(LUNES, 1, CASO()); A.setType(LUNES, 2, 'Pierna');
  for (const i of [1, 2, 4]) A.copySes({k: LUNES, i: 0}, 'g', {k: LUNES, i});
  assert.equal(dia(A, 1).type, 'Torso'); assert.deepEqual(ids(dia(A, 1)).sort(), ['g', 'run']); assert.equal(dia(A, 1).rows[0].s[0].done, false); assert.equal(dia(A, 0).rows[0].s[0].done, true);
  assert.equal(dia(A, 2).type, 'Pierna'); assert.deepEqual(ids(dia(A, 2)), ['g', 'Torso']); assert.equal(dia(A, 4).type, 'Torso'); assert.equal(dia(A, 4).ses, undefined);
});
test('copiar un día, una semana y crear un bloque también llevan las carreras', () => {
  const A = nueva(), sig = A.addDays(LUNES, 7); A.setType(LUNES, 0, 'Torso'); A.mutDay(LUNES, 0, g => { g.rows = [{ex: 'e15', s: [serie({kg: 100, reps: 5, done: true})]}]; });
  const id = A.addRun(LUNES, 0, {...CASO(), real: {dist: 1, time: 1, hr: '', rpe: '', nota: ''}});
  A.copyDay({k: LUNES, i: 0}, {k: LUNES, i: 5}); assert.deepEqual(ids(dia(A, 5)), ['g', 'run']); assert.equal(dia(A, 5).ses[1].real, null); assert.notEqual(dia(A, 5).ses[1].id, id);
  A.copyWeek(LUNES, sig, 5); assert.equal(dia(A, 0, sig).rows[0].s[0].kg, 105); assert.equal(dia(A, 0, sig).ses[1].real, null); assert.deepEqual(dia(A, 0, sig).ses[1].plan, CASO().plan);
  A.createBlock({k: LUNES, n: 4, gym: {kg: 2.5, ser: '', cada: 1, dur: true, des: [4], ds: 40, dk: 10}, run: {t: {}, des: [], dv: ''}});
  for (let w = 1; w < 4; w++) { const d = dia(A, 0, A.addDays(LUNES, 7 * w)); assert.deepEqual(d.ses.find(s => s.k === 'run').plan, CASO().plan); assert.equal(d.ses.find(s => s.k === 'run').real, null); }
  assert.equal(A.state.weeks[A.addDays(LUNES, 21)].blk, '4/4 D'); assert.equal(dia(A, 0).ses.find(s => s.id === id).real.dist, 1, 'la semana base no se toca');
  const todos = Object.values(A.state.weeks).flatMap(w => w.days).flatMap(d => (d.ses || []).filter(s => s.id !== 'g').map(s => s.id)); assert.equal(new Set(todos).size, todos.length, 'ningún id repetido');
});
test('cambiar el tipo de gimnasio no toca la carrera; «Descanso» pregunta', () => {
  const A = nueva(); A.addRun(LUNES, 0, CASO()); A.setType(LUNES, 0, 'Pierna'); assert.deepEqual(ids(dia(A)), ['g', 'run']); assert.equal(dia(A).type, 'Pierna');
  A.setType(LUNES, 0, 'Descanso'); assert.equal(dia(A).type, 'Pierna', 'hasta que respondas no cambia nada');
  const a = A.ui.sheet.actions; assert.deepEqual(a.map(x => x.l), ['Quitar solo Pierna', 'Dejar el día libre y borrar las 2', 'Cancelar']);
  a[0].fn(); assert.equal(dia(A).type, 'Descanso'); assert.deepEqual(ids(dia(A)), ['run']);
  A.setType(LUNES, 0, 'Descanso'); A.ui.sheet.actions[0].fn(); assert.equal(dia(A).ses, undefined);
});
test('no caben más de 12 sesiones en un día', () => {
  const A = nueva(); for (let i = 0; i < 15; i++) A.addRun(LUNES, 0, CASO()); assert.equal(dia(A).ses.length, 12); assert.equal(A.sanitizeWeek(A.clone(A.getWeek(LUNES))).days[0].ses.length, 12);
});
test('programado frente a hecho, con coma decimal', () => {
  const A = nueva(), s = {...CASO(), id: 'c1', real: {dist: 7550, time: 2400, hr: 160, rpe: 7.5, nota: ''}};
  const h = A.realCmp(s).replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');
  assert.equal(h, '|Programado|Hecho|Distancia|7,6 km|7,55 km|Tiempo|39:12|40:00|Ritmo|5:09 /km|5:18 /km|RPE|7|7,5|Carga|274|300|');
});
