import test from 'node:test';
import assert from 'node:assert/strict';
import {cargarNueva} from '../cargar.mjs';
import {CASO, LUNES} from '../datos.mjs';

const serie = (o = {}) => ({kg: '', reps: '', rpe: '', rir: '', dist: '', time: '', done: false, ...o});
const series = (n, o) => Array.from({length: n}, () => serie(o));
/* miércoles 23 de diciembre, a las diez */
const nueva = () => { const A = cargarNueva(); A.state.cfg = A.defaultCfg(); A.store.booted = true; A.reloj.ahora = new Date(2026, 11, 23, 10).getTime(); A.goToday(); return A; };
const texto = h => h.replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');
const ids = h => [...h.matchAll(/data-ses="([^"]*)"/g)].map(m => m[1]);

test('«Hoy» se pone siempre en el día de hoy y suelta la sesión elegida al cambiar de día', () => {
  const A = nueva(); assert.deepEqual([A.ui.wk, A.ui.di], [LUNES, 2]); A.ui.sid = 'c1'; A.goToday(); assert.equal(A.ui.sid, 'c1', 'el mismo día la conserva');
  A.ui.di = 5; A.goToday(); assert.deepEqual([A.ui.di, A.ui.sid], [2, null]); A.reloj.ahora = new Date(2026, 11, 28, 0, 1).getTime(); A.goToday(); assert.deepEqual([A.ui.wk, A.ui.di], ['2026-12-28', 0]);
});
test('es la primera pestaña y la pantalla inicial', () => { const A = cargarNueva(); assert.equal(A.TABS[0][0], 'hoy'); assert.equal(A.ui.tab, 'hoy'); });
test('día libre: lo dice y enseña la próxima sesión', () => {
  const A = nueva(); let t = texto(A.viewHoy()); assert.match(t, /Día libre\|Hoy no tienes nada programado\./); assert.match(t, /Añadir sesión/); assert.doesNotMatch(t, /Próxima sesión/); assert.match(t, /Todavía no hay sesiones esta semana\./);
  A.addRun('2026-12-28', 2, CASO()); assert.match(texto(A.viewHoy()), /Próxima sesión · miércoles 30 de diciembre\|8 × 400 m, 7,6 km\|/); assert.equal(A.nextDay().n, 7);
  A.setType(LUNES, 4, 'Pierna'); A.addRun(LUNES, 4, CASO()); assert.match(texto(A.viewHoy()), /Próxima sesión · viernes 25\|Pierna \|y\| 8 × 400 m, 7,6 km\|/); A.setType(LUNES, 3, 'Torso'); assert.match(texto(A.viewHoy()), /Próxima sesión · Mañana\|Torso\|/);
});
test('las sesiones del día, en su orden, con lo previsto y su botón', () => {
  const A = nueva(); A.setType(LUNES, 2, 'Torso'); A.mutDay(LUNES, 2, g => { g.rows = [{ex: 'e15', s: series(4, {kg: 80, reps: 6}), ss: 1}, {ex: 'e16', s: series(3, {kg: 60, reps: 8}), ss: 1}]; }); A.setMom(LUNES, 2, 'g', 'am'); A.mutSes(LUNES, 2, l => { Object.assign(l[0], {time: 3600, rpe: 7}); });
  const id = A.addRun(LUNES, 2, CASO()), h = A.viewHoy(), t = texto(h); assert.deepEqual(ids(h), ['g', id]);
  assert.match(t, /Mañana · Gimnasio · RPE 7\|Torso\|2\|Ejercicios\|7\|Series\|60\|Minutos\|420\|Carga\|A\|Press banca\|4 × 80 kg × 6\|A\|[^|]+\|3 × 60 kg × 8\|Entrenar ahora\|Editar\|/);
  assert.match(t, /Tarde · Carrera · Intervalos · RPE 7\|8 × 400 m\|7,6\|Km\|39:12\|Tiempo\|5:09\|Ritmo \/km\|274\|Carga\|Calentamiento\|/); assert.match(t, /Registrar\|Editar\|/); assert.doesNotMatch(t, /Hecha\|/);
});
test('sesiones hechas: programado frente a hecho; a medias, siguen pendientes', () => {
  const A = nueva(); A.setType(LUNES, 2, 'Torso'); A.mutDay(LUNES, 2, g => { g.rows = [{ex: 'e15', s: series(2, {kg: 80, reps: 6})}, {ex: 'e16', s: series(1, {kg: 60, reps: 8})}]; }); const id = A.addRun(LUNES, 2, CASO());
  const marca = (i, j) => A.mutDay(LUNES, 2, g => { g.rows[i].s[j].done = true; }); marca(0, 0); let t = texto(A.viewHoy()); assert.match(t, /Press banca\|1 de 2\|/); assert.match(t, /Entrenar ahora/); assert.doesNotMatch(t, /Hecha\|/);
  marca(0, 1); marca(1, 0); t = texto(A.viewHoy()); assert.match(t, /Torso\|Hecha\|Programado\|Hecho\|Series\|3\|3\|/); assert.match(t, /Retomar\|Editar\|/); assert.match(t, /Duración\|–\|–\|RPE\|–\|–\|Carga\|–\|–\|/, 'se ve qué falta por anotar');
  A.mutGymReal(LUNES, 2, 'g', r => { r.time = 3000; r.rpe = 8; }); assert.match(texto(A.viewHoy()), /Duración\|–\|50 min\|RPE\|–\|8\|Carga\|–\|400\|/);
  A.mutSes(LUNES, 2, l => { l.find(s => s.id === id).real = {dist: 7600, time: 2400, hr: '', rpe: 7, nota: ''}; }); t = texto(A.viewHoy()); assert.match(t, /8 × 400 m\|Hecha\|Programado\|Hecho\|Distancia\|7,6 km\|7,6 km\|Tiempo\|39:12\|40:00\|/); assert.match(t, /Cambiar el registro\|Editar\|/);
});
test('mientras entrenas se ve cuántas series llevas y el botón sigue donde lo dejaste', () => {
  const A = nueva(); A.setType(LUNES, 2, 'Torso'); A.mutDay(LUNES, 2, g => { g.rows = [{ex: 'e15', s: series(2, {kg: 80, reps: 6})}, {ex: 'e16', s: series(1, {kg: 60, reps: 8})}]; }); A.startTrain(LUNES, 2, 'g'); A.mutDay(LUNES, 2, g => { g.rows[0].s.forEach(t => { t.done = true; }); });
  const t = texto(A.viewHoy()); assert.match(t, /Press banca\|2 de 2\|/); assert.match(t, /\|60 kg × 8\|/); assert.match(t, /Seguir entrenando/); assert.doesNotMatch(t, /Hecha\|/);
});
test('una rutina larga se corta y se puede desplegar', () => {
  const A = nueva(); A.setType(LUNES, 2, 'Torso'); A.mutDay(LUNES, 2, g => { g.rows = Array.from({length: 14}, () => ({ex: 'e15', s: series(1, {kg: 80, reps: 6})})); }); const n = () => (A.viewHoy().match(/class="hr"/g) || []).length;
  assert.equal(n(), 9); assert.match(texto(A.viewHoy()), /Ver los 14 ejercicios/); A.ui.more = 'g'; assert.equal(n(), 14); assert.doesNotMatch(texto(A.viewHoy()), /Ver los/);
});
test('una carrera sin bloques se puede registrar igual, y una a la que le falta el ritmo lo avisa', () => {
  const A = nueva(); A.addRun(LUNES, 2, {...CASO(), tipo: 'libre', rpe: '', plan: []}); assert.match(texto(A.viewHoy()), /Carrera\|Libre\|Sin bloques: registra directamente lo que hagas\.\|Registrar\|/);
  A.addRun(LUNES, 2, {...CASO(), plan: [{t: 'con', p: {by: 'dist', val: 5000, ob: 'hr', a: 140, b: 150, est: ''}}]}); assert.match(texto(A.viewHoy()), /5\|Km\|–\|Tiempo\|.*1 bloque le falta/);
});
test('los textos escritos por ti salen como texto, no como código', () => {
  const A = nueva(), malo = '<img src=x onerror=alert(1)>'; A.state.cfg.run.zones = {hr: [{id: 'h1', n: malo.slice(0, 20), a: 100, b: 200}], pace: []}; A.state.cfg.exercises.find(e => e.id === 'e15').name = malo; A.setType(LUNES, 2, 'Torso'); A.mutDay(LUNES, 2, g => { g.rows = [{ex: 'e15', s: series(1, {kg: 80, reps: 6})}]; });
  A.addRun(LUNES, 2, {...CASO(), nom: malo, plan: [{t: 'con', p: {by: 'time', val: 600, ob: 'hr', a: 140, b: 150, est: ''}}], real: {dist: 1, time: 600, hr: '', rpe: '', nota: malo, zt: [{id: 'h1', n: malo.slice(0, 20), t: 60}, {id: 'h9', n: '<b>x', t: 5}]}}); A.addRun(LUNES, 3, {...CASO(), nom: malo});
  for (const h of [A.viewHoy(), A.weekCard(LUNES), A.viewSemana()]) { assert.ok(!/<img|<b>x/.test(h)); assert.ok(h.includes('&lt;img')); }
  A.openBlock(LUNES); A.ui.sheet.open = 'run'; const h = A.SHEETS.block(A.ui.sheet, t => t); assert.ok(!h.includes('<img')); A.ui.di = 2; const S = A.runsOf(A.getWeek(LUNES).days[2])[0]; A.ui.zt = true; assert.ok(!A.zonesBody(S).includes('<img')); assert.ok(A.zonesBody(S).includes('&lt;b&gt;x'));
});
