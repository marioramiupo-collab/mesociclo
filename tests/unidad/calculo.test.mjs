import test from 'node:test';
import assert from 'node:assert/strict';
import {cargarNueva} from '../cargar.mjs';
import {CASO} from '../datos.mjs';

const A = cargarNueva(); A.state.cfg = A.defaultCfg();
const p = (o) => Object.assign(A.blankStep(), o);

test('caso de carrera: 7,6 km, 39:12, 5:09/km y carga 274 con RPE 7', () => {
  const c = A.planCalc(CASO().plan);
  assert.equal(c.d, 7600); assert.equal(c.t, 2352); assert.equal(c.ok, true);
  assert.equal(A.f2(c.d / 1000), '7,6'); assert.equal(A.fDur(c.t), '39:12'); assert.equal(A.fPace(c.pace), '5:09');
  assert.equal(Math.round(A.loadOf(7, c.t)), 274);
});
test('caso de fuerza: 100 kg × 5 reps = 116,7 kg de 1RM (Epley)', () => {
  assert.equal(A.f1(A.epley(100, 5)), '116,7');
  A.state.weeks = {'2026-12-21': A.sanitizeWeek({days: [{type: 'Torso', rows: [{ex: 'e15', s: [{kg: 100, reps: 5, done: true}]}]}].concat(Array(6).fill({type: 'Descanso'}))})};
  assert.match(A.strengthSection(), /116,7 kg/); A.state.weeks = {};
});
test('la última recuperación solo cuenta si se pide', () => {
  const r = CASO().plan[1];
  assert.equal(A.blockCalc(r).d, 8 * 400 + 7 * 200);
  assert.equal(A.blockCalc({...r, rf: true}).d, 8 * 400 + 8 * 200);
  assert.equal(A.blockCalc({...r, r: null}).d, 8 * 400);
  const una = {...r, n: 1}; assert.equal(A.blockCalc(una).d, 400);
  assert.equal(A.blockCalc({...una, r: A.blankStep()}).tOk, true, 'una recuperación que no cuenta no deja el total incompleto');
});
test('bloques por tiempo, rangos de ritmo y ritmo estimado', () => {
  assert.deepEqual(A.stepCalc(p({by: 'time', val: 600, a: 300})), {d: 2000, t: 600, dOk: true, tOk: true});
  assert.equal(A.stepCalc(p({val: 1000, a: 330, b: 350})).t, 340, 'un rango usa la media');
  assert.deepEqual(A.stepCalc(p({val: 5000, ob: 'hr', a: 140, b: 150, est: 330})), {d: 5000, t: 1650, dOk: true, tOk: true});
});
test('si falta un dato, el total se marca como incompleto y no se inventa', () => {
  const c = A.planCalc([{t: 'con', p: p({val: 5000, a: 300})}, {t: 'con', p: p({val: 3000, ob: 'hr', a: 150})}]);
  assert.equal(c.d, 8000); assert.equal(c.dOk, true); assert.equal(c.tOk, false); assert.equal(c.ok, false); assert.equal(c.pace, 0); assert.equal(c.miss, 1);
  assert.equal(A.totD(c), '8'); assert.equal(A.totT(c), '≥ 25:00'); assert.match(A.missText(c), /1 bloque le falta/);
  const t = A.planCalc([{t: 'con', p: p({by: 'time', val: 600, ob: 'rpe', a: 6})}]);
  assert.equal(t.dOk, false); assert.equal(t.tOk, true); assert.equal(A.totD(t), '–'); assert.equal(A.totT(t), '10:00');
  assert.equal(A.planCalc([]).ok, false); assert.equal(A.planCalc([]).pace, 0);
});
test('una sesión nueva no trae ningún valor puesto', () => {
  A.RUNK.forEach(k => { const r = A.blankRun(k); assert.ok(r.plan.length); assert.ok(r.plan.every(A.blockBlank), k); assert.equal(r.rpe, ''); assert.equal(A.planCalc(r.plan).d, 0); });
  const c = A.defaultCfg(); assert.deepEqual(c.run, {zones: {pace: [], hr: []}, tpl: []});
});
test('carga: sin RPE o sin tiempo no hay carga', () => {
  assert.equal(A.loadOf('', 600), 0); assert.equal(A.loadOf(7, 0), 0); assert.equal(A.loadOf(5, 3600), 300);
});
test('tiempos: horas, minutos y formas incompletas', () => {
  assert.equal(A.pTime('1:05:30'), 3930); assert.equal(A.pTime('5:30'), 330); assert.equal(A.pTime('5:'), 300); assert.equal(A.pTime('1:05:'), 65);
  assert.equal(A.pTime('330'), 330); assert.equal(A.pTime('90,4'), 90); assert.equal(A.pTime(''), ''); assert.equal(A.pTime('abc'), ''); assert.equal(A.pTime('0:00'), '');
  assert.equal(A.fDur(2352), '39:12'); assert.equal(A.fDur(3930), '1:05:30'); assert.equal(A.fDur(3600), '1:00:00');
  assert.equal(A.fTime(3930), '65:30', 'las series antiguas se siguen viendo igual');
  assert.equal(A.fSpan(45), '45 s'); assert.equal(A.fSpan(90), '1:30 min'); assert.equal(A.fSpan(600), '10 min'); assert.equal(A.fSpan(5400), '1 h 30 min'); assert.equal(A.fSpan(3600), '1 h');
});
test('coma decimal al leer y al escribir', () => {
  assert.equal(A.fIn(22.5), '22,5'); assert.equal(A.fIn(''), ''); assert.equal(A.fIn(0), '0');
  assert.equal(A.pNum('12,5'), 12.5); assert.equal(A.pNum('12.5'), 12.5); assert.equal(A.pNum(''), ''); assert.equal(A.pNum('x'), null);
});
test('textos de los bloques y nombre de la sesión', () => {
  const r = CASO();
  assert.equal(A.blockText(r.plan[0]), '2 km a 6:00 /km');
  assert.equal(A.blockText(r.plan[1]), '8 × 400 m a 4:00 /km · rec. 200 m a 6:00 /km');
  assert.equal(A.runName(r), '8 × 400 m'); assert.equal(A.runName({...r, nom: 'Series cortas'}), 'Series cortas'); assert.equal(A.runName(A.blankRun('larga')), 'Tirada larga');
  assert.equal(A.stepText(p({by: 'time', val: 1200, ob: 'hr', a: 140, b: 150})), '20 min a 140–150 ppm');
  assert.equal(A.stepText(p({val: 1500, ob: 'rpe', a: 7.5})), '1,5 km a RPE 7,5');
});
test('zonas: vacías no clasifican nada; con valores tuyos, sí, en cualquier orden', () => {
  assert.equal(A.zoneFor('pace', 330), null);
  A.state.cfg.run.zones.pace = [{n: 'Z2', a: 360, b: 330}, {n: 'Z3', a: '', b: 320}];
  assert.equal(A.zoneFor('pace', 345).n, 'Z2'); assert.equal(A.zoneFor('pace', 325), null);
  A.state.cfg.run.zones.pace = [];
});
