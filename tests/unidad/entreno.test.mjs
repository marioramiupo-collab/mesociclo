import test from 'node:test';
import assert from 'node:assert/strict';
import {cargarNueva} from '../cargar.mjs';
import {CASO, LUNES, azar} from '../datos.mjs';

const AHORA = new Date('2026-12-23T18:00:00').getTime(), HOY = 2, SEG = 1000, MIN = 6e4, HORA = 36e5;
function nueva(navegador, weeks) {
  const A = cargarNueva(navegador); A.reloj.ahora = AHORA; A.state.cfg = A.defaultCfg(); A.setGymEx('e15', {rest: 180}); A.store.booted = true; A.store.uid = 'local'; A.ui.wk = LUNES; A.ui.di = HOY;
  if (weeks) A.state.weeks = A.sanitizeWeeks(A.clone(weeks)); else { A.setType(LUNES, HOY, 'Torso'); A.mutDay(LUNES, HOY, d => { d.rows = [{ex: 'e15', s: [1, 2, 3].map(() => ({kg: 100, reps: 5, rpe: '', rir: '', dist: '', time: '', done: false}))}, {ex: 'e16', s: [{kg: 70, reps: 8, rpe: '', rir: '', dist: '', time: '', done: false}]}]; }); }
  return A;
}
/* la misma página, vuelta a abrir al cabo de un rato */
const reabre = (A, ms = 0, uid = 'local') => { const B = nueva(A.entorno, A.state.weeks); B.reloj.ahora = A.reloj.ahora + ms; B.store.uid = uid; B.loadTr(); return B; };
const ve = A => { const x = A.restNow(); return x && x.k + ' ' + x.t; };

test('el descanso sale de la hora de fin: correcto aunque el móvil haya estado bloqueado', () => {
  const A = nueva(); A.startRest('e15'); assert.equal(ve(A), 'down 3:00'); A.reloj.ahora += 41 * SEG; assert.equal(ve(A), 'down 2:19'); A.reloj.ahora += 600; assert.equal(ve(A), 'down 2:19'); assert.ok(Math.abs(A.restNow().f - 138.4 / 180) < 1e-9);
  /* bloqueado: ningún paso intermedio */
  A.reloj.ahora = AHORA + 180 * SEG - 1; assert.equal(ve(A), 'down 0:01'); A.reloj.ahora += 1; assert.equal(ve(A), 'over +0:00'); A.reloj.ahora = AHORA + 11 * MIN + 5 * SEG; assert.equal(ve(A), 'over +8:05'); A.reloj.ahora = AHORA + 2 * HORA; assert.equal(ve(A), 'over +1:57:00');
});
test('sin descanso puesto cuenta el tiempo desde la última serie', () => { const A = nueva(); A.startRest('e16'); assert.equal(A.T.rest.end, 0); A.reloj.ahora += 95 * SEG; assert.equal(ve(A), 'up 1:35'); A.reloj.ahora = AHORA - 5 * SEG; assert.equal(ve(A), 'up 0:00', 'si el reloj retrocede'); });
test('más y menos tiempo, también cuando ya ha terminado', () => {
  const A = nueva(); A.startRest('e15'); A.moreRest(15); assert.equal(ve(A), 'down 3:15'); A.moreRest(-15); A.moreRest(-15); assert.equal(ve(A), 'down 2:45'); A.reloj.ahora += 160 * SEG; A.moreRest(-15); assert.equal(ve(A), 'over +0:00'); assert.equal(A.T.rest.rung, true, 'acortarlo no hace sonar el aviso');
  A.reloj.ahora += 30 * SEG; assert.equal(ve(A), 'over +0:30'); A.moreRest(15); assert.equal(ve(A), 'down 0:15', 'desde ahora'); assert.equal(A.T.rest.rung, false); A.startRest('e16'); A.moreRest(15); assert.equal(A.T.rest.end, 0);
});
test('cambiar el descanso de un ejercicio se aplica al que está corriendo', () => {
  const A = nueva(), hecho = ex => A.sheetAct({dataset: {sa: 'close'}, classList: {contains: () => false}}, {}); A.startRest('e16'); A.reloj.ahora += 20 * SEG; assert.equal(ve(A), 'up 0:20');
  A.SHEETS.exgym(A.ui.sheet = {t: 'exgym', ex: 'e16'}, () => ''); A.setGymEx('e16', {rest: 90}); hecho(); assert.equal(ve(A), 'down 1:10');
  A.SHEETS.exgym(A.ui.sheet = {t: 'exgym', ex: 'e16'}, () => ''); A.moreRest(15); hecho(); assert.equal(ve(A), 'down 1:25', 'si no se cambia, no se toca'); A.setGymEx('e16', {rest: 10}); A.reRest('e16'); assert.equal(ve(A), 'over +0:10'); assert.equal(A.T.rest.rung, true); A.setGymEx('e16', {rest: ''}); A.reRest('e16'); assert.equal(ve(A), 'up 0:20'); A.setGymEx('e15', {rest: 5}); A.reRest('e15'); assert.equal(ve(A), 'up 0:20', 'el de otro ejercicio no');
});
test('al reabrir la página sigue el entrenamiento, la serie y el descanso', () => {
  const A = nueva(); A.startTrain(LUNES, HOY, 'g'); A.tickSet(LUNES, HOY, 'g', 0, 0, true); A.startRest('e15'); A.T.ses.j = 1; A.saveTr();
  const B = reabre(A, 65 * SEG); assert.equal(ve(B), 'down 1:55'); assert.equal(B.isLive(LUNES, HOY, 'g'), true); assert.equal(B.T.open, true); assert.deepEqual([B.T.ses.i, B.T.ses.j, B.T.ses.ini], [0, 1, AHORA]);
  assert.equal(reabre(B, 5 * HORA).isLive(LUNES, HOY, 'g'), true); const C = reabre(B, 6 * HORA); assert.equal(C.T.ses, null, 'tras 6 horas sin tocar nada se da por terminado'); assert.equal(C.T.rest, null); assert.equal(C.datos.has('mesociclo.entreno'), false);
  assert.equal(C.sesById(C.getWeek(LUNES).days[HOY], 'g').real.time, 60, 'lo registrado sigue ahí');
});
test('un descanso olvidado fuera de un entrenamiento desaparece una hora después de acabar', () => {
  const A = nueva(); A.startRest('e15'); A.reloj.ahora += 62 * MIN; A.trClock(); assert.equal(ve(A), 'over +59:00'); A.reloj.ahora += MIN; A.trClock(); assert.equal(A.T.rest, null); assert.equal(A.barHtml(), ''); assert.equal(A.datos.has('mesociclo.entreno'), false);
  /* entrenando no: ahí dice cuánto llevas parado */
  A.startTrain(LUNES, HOY, 'g'); A.startRest('e15'); A.reloj.ahora += 2 * HORA; A.trClock(); assert.equal(ve(A), 'over +1:57:00');
});
test('otra cuenta, otra sesión o datos estropeados no abren nada', () => {
  const A = nueva(); A.startTrain(LUNES, HOY, 'g'); A.tickSet(LUNES, HOY, 'g', 0, 0, true); assert.equal(reabre(A, 0, 'otra').T.ses, null); A.state.weeks[LUNES].days[HOY] = {type: 'Descanso', rows: null}; assert.equal(reabre(A).T.ses, null);
  const r = azar(3), cosas = [null, '', 'x', -1, 2.5, 1e99, true, [], {}, LUNES, 'g', AHORA, 2, 0], una = () => cosas[Math.floor(r() * cosas.length)];
  for (let i = 0; i < 1500; i++) { const B = i % 50 ? null : nueva(), C = B || A; C.state.weeks[LUNES].days[HOY] = {type: 'Torso', rows: null}; C.T.ses = C.T.rest = null; C.T.open = false; C.datos.set('mesociclo.entreno', i % 7 ? JSON.stringify({uid: 'local', open: una(), ses: {wk: r() < 0.7 ? LUNES : una(), di: r() < 0.7 ? HOY : una(), sid: r() < 0.7 ? 'g' : una(), ini: r() < 0.7 ? AHORA : una(), at: r() < 0.7 ? AHORA : una(), i: una(), j: una(), n: una(), prev: una()}, rest: {ex: r() < 0.7 ? 'e15' : una(), from: r() < 0.7 ? AHORA : una(), end: una(), rung: una()}}) : 'x{' + i); C.loadTr(); if (C.T.ses) C.trView(C.trCur()); C.restNow(); C.barHtml(); }
});
test('quitar, vaciar o sustituir la sesión que se entrena termina el entrenamiento', () => {
  const casos = {quitar: A => A.removeSes(LUNES, HOY, 'g'), descanso: A => { A.setType(LUNES, HOY, 'Descanso'); A.ui.sheet?.actions?.[0].fn(); }, 'copiar encima': A => A.copyWeek(A.addDays(LUNES, 7), LUNES, 0), 'copiar un día encima': A => { A.copyDay({k: LUNES, i: 0}, {k: LUNES, i: HOY}); A.ui.sheet.actions[0].fn(); }, restaurar: A => { A.importJsonText(A.copyJson(A.state.cfg, A.state.weeks)); A.ui.sheet.actions[0].fn(); }};
  for (const [n, f] of Object.entries(casos)) { const A = nueva(); A.startTrain(LUNES, HOY, 'g'); A.startRest('e15'); f(A); assert.equal(A.T.ses, null, n); assert.equal(A.T.rest, null, n); assert.equal(A.barHtml(), '', n); }
  /* si se quita otra sesión, no; y si la que se entrena pasa a ser la principal, se sigue con ella */
  const A = nueva(); A.addGym(LUNES, HOY, 'Brazo'); const b = A.ui.sid, c = A.addRun(LUNES, HOY, CASO()); A.startTrain(LUNES, HOY, b); A.tickSet(LUNES, HOY, b, 0, 0, true); A.removeSes(LUNES, HOY, c); assert.equal(A.isLive(LUNES, HOY, b), true); A.removeSes(LUNES, HOY, 'g'); assert.equal(A.isLive(LUNES, HOY, 'g'), true); assert.equal(A.trBox().g.type, 'Brazo'); assert.equal(A.trBox().S.real.time, 60);
});
test('mover, unir o quitar ejercicios no cambia el que se está haciendo', () => {
  const A = nueva(); A.mutDay(LUNES, HOY, d => d.rows.push({ex: 'e17', s: [{kg: 1, reps: 1, done: false}]})); A.startTrain(LUNES, HOY, 'g'); A.T.ses.i = 1; const ex = () => A.trCur().r.ex; A.mutRows(LUNES, HOY, 'g', l => A.moveRow(l, 1, -1)); assert.equal(ex(), 'e16'); assert.equal(A.T.ses.i, 0); A.mutRows(LUNES, HOY, 'g', l => A.moveRow(l, 1, 1)); assert.equal(ex(), 'e16'); A.mutRows(LUNES, HOY, 'g', l => l.splice(0, 1)); assert.equal(A.trCur().rows.length, 2); A.T.ses.i = 1; A.mutRows(LUNES, HOY, 'g', l => l.splice(1, 1)); assert.equal(A.T.ses.i, 0); A.mutRows(LUNES, HOY, 'g', l => l.splice(0, 1)); assert.equal(A.trCur().r, undefined); assert.match(A.trView(A.trCur()), /Sin ejercicios/);
});
test('empezar otra sesión con una en marcha pregunta; si no se había tocado, no', () => {
  const A = nueva(); A.setType(LUNES, 3, 'Pierna'); A.askTrain(LUNES, HOY, 'g'); assert.equal(A.isLive(LUNES, HOY, 'g'), true); A.askTrain(LUNES, 3, 'g'); assert.equal(A.isLive(LUNES, 3, 'g'), true); A.tickSet(LUNES, 3, 'g', 0, 0, true); A.askTrain(LUNES, HOY, 'g'); assert.equal(A.isLive(LUNES, 3, 'g'), true); assert.deepEqual(A.ui.sheet.actions.map(x => x.l), ['Seguir con Pierna', 'Dejarla así y empezar esta', 'Cancelar']);
  A.ui.sheet.actions[1].fn(); assert.equal(A.isLive(LUNES, HOY, 'g'), true); assert.equal(A.getWeek(LUNES).days[3].rows[0].s[0].done, true);
});
test('cerrar recién abierta no deja nada en marcha; pasado un minuto, sí', () => {
  const A = nueva(); A.startTrain(LUNES, HOY, 'g'); A.hideTrain(); assert.equal(A.T.ses, null); A.startTrain(LUNES, HOY, 'g'); A.reloj.ahora += 5 * MIN; A.hideTrain(); assert.equal(A.isLive(LUNES, HOY, 'g'), true); assert.equal(A.T.open, false); assert.match(A.barHtml(), /Entrenando · Torso.*Press banca · serie 1 de 3/);
});
test('el botón «Entrenar ahora» sale hoy y en la sesión en marcha', () => {
  const A = nueva(), b = di => { A.ui.di = di; const d = A.getWeek(LUNES).days[di]; return (A.trainBtn(A.sesOf(d)[0], A.addDays(LUNES, di)).match(/<\/svg>(.*)<\/button>/) || [])[1]; }; A.setType(LUNES, 4, 'Torso');
  assert.equal(b(HOY), 'Entrenar ahora'); assert.equal(b(4), undefined); A.startTrain(LUNES, 4, 'g'); assert.equal(b(4), 'Seguir entrenando'); A.stopTrain(); A.mutGymReal(LUNES, HOY, 'g', r => { r.time = 3600; }); assert.equal(b(HOY), 'Retomar la sesión');
});
