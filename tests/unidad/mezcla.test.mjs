import test from 'node:test';
import assert from 'node:assert/strict';
import {cargarNueva} from '../cargar.mjs';
import {azar} from '../cuenta.mjs';
import {difiere} from '../partidas.mjs';
import {CASO} from '../datos.mjs';

const N = cargarNueva(), J = JSON.stringify, copia = o => JSON.parse(J(o)); N.state.cfg = N.defaultCfg();
const serie = x => ({kg: '', reps: '', rpe: '', rir: '', dist: '', time: '', done: false, ...x}), fila = (ex, ...s) => ({ex, s: s.map(serie)});
const carrera = (id, x) => ({...CASO(), id, nom: id, real: null, ...x});
/* semana con el lunes lleno; f cambia una copia y u es cuándo se editó ese día */
const BASE = N.sanitizeWeek({days: [{type: 'Torso', rows: [fila('e15', {kg: 100, reps: 5}, {kg: 100, reps: 5}), fila('e16', {kg: 70, reps: 8}), fila('e17', {kg: 10, reps: 6})], ses: [{id: 'g', k: 'gym', mom: 'am'}, carrera('c1')], u: 1000},
  ...Array.from({length: 6}, () => ({type: 'Descanso', rows: null}))]});
const con = (f, u = 2000, i = 0) => { const w = copia(BASE), d = w.days[i]; f(d, w); if (u) d.u = u; return N.sanitizeWeek(w); };
/* junta en los dos sentidos: tiene que dar lo mismo */
const junta = (l, r, a = BASE) => { const x = N.mixWeek(a, copia(l), copia(r)), y = N.mixWeek(a, copia(r), copia(l)); assert.equal(difiere(x, y), '', 'da lo mismo desde los dos dispositivos'); assert.equal(J(N.sanitizeWeek(copia(x))), J(x)); return x; };
const lunes = w => w.days[0], fuerza = d => d.rows.map(r => [r.ex, ...r.s.map(t => (t.done ? '✓' : '') + t.kg)].join(' ')), ids = d => (d.ses || []).map(s => s.id);

test('lo que solo ha cambiado un dispositivo se queda como lo dejó', () => {
  const l = con(d => { d.rows[0].s[0].done = true; }), r = con((d, w) => { w.days[3] = {type: 'Descanso', rows: null, ses: [carrera('c9')], u: 2500}; }, 0), m = junta(l, r);
  assert.deepEqual(fuerza(lunes(m)), ['e15 ✓100 100', 'e16 70', 'e17 10']); assert.deepEqual(ids(m.days[3]), ['c9']); assert.deepEqual([m.days[0].u, m.days[3].u], [2000, 2500]);
  assert.equal(J(junta(l, BASE)), J(l)); assert.equal(J(junta(l, l)), J(l));
});
test('el mismo día, cada uno lo suyo: gimnasio en uno y carrera en el otro', () => {
  const m = lunes(junta(con(d => { d.rows[1].s[0] = serie({kg: 72.5, reps: 8, done: true}); d.ses[0].real = {ini: '', time: 3600, rpe: 8}; }), con(d => { d.ses[1].real = {dist: 7600, time: 2352, hr: '', rpe: 7, nota: ''}; }, 3000)));
  assert.deepEqual(fuerza(m), ['e15 100 100', 'e16 ✓72.5', 'e17 10']); assert.equal(m.ses[0].real.time, 3600); assert.equal(m.ses[1].real.dist, 7600); assert.equal(m.u, 3000);
});
test('la misma serie en los dos: gana la hecha, después la que tiene más datos y después la última', () => {
  const s = (x, y, ux = 2000, uy = 3000) => lunes(junta(con(d => { d.rows[0].s[0] = serie(x); }, ux), con(d => { d.rows[0].s[0] = serie(y); }, uy))).rows[0].s[0], q = t => [t.kg, t.reps, t.rpe, t.done];
  assert.deepEqual(q(s({kg: 105, reps: 5, done: true}, {kg: 110, reps: 3})), [105, 5, '', true], 'la hecha, aunque la otra sea posterior');
  assert.deepEqual(q(s({kg: 105, reps: 5, rpe: 8, done: true}, {kg: 105, reps: 5, done: true})), [105, 5, 8, true], 'la que tiene más');
  assert.deepEqual(q(s({kg: 105, reps: 5, done: true}, {kg: 102.5, reps: 5, done: true})), [102.5, 5, '', true], 'la última'); assert.deepEqual(q(s({kg: 105, reps: 5, done: true}, {kg: 102.5, reps: 5, done: true}, 4000)), [105, 5, '', true]);
});
test('quitar y cambiar', () => {
  const sin = f => con(d => { f(d); });
  assert.deepEqual(fuerza(lunes(junta(sin(d => { d.rows.splice(1, 1); }), con(d => { d.rows[0].s[0].kg = 105; }, 3000)))), ['e15 105 100', 'e17 10'], 'lo que uno quita y el otro no toca se va');
  assert.deepEqual(fuerza(lunes(junta(sin(d => { d.rows.splice(1, 1); }), con(d => { d.rows[1].s[0].done = true; }, 1500)))), ['e15 100 100', 'e16 ✓70', 'e17 10'], 'lo que uno quita y el otro cambia se queda');
  assert.deepEqual(ids(lunes(junta(sin(d => { d.ses.pop(); }), con(d => { d.ses[1].real = {dist: 5000, time: 1500, hr: '', rpe: '', nota: ''}; })))), ['g', 'c1']); assert.deepEqual(ids(lunes(junta(sin(d => { d.ses.pop(); }), con(d => { d.rows[0].s[0].kg = 1; })))), ['g']);
  assert.deepEqual(fuerza(lunes(junta(sin(d => { d.rows[0].s.pop(); }), con(d => { d.rows[0].s[0].done = true; })))), ['e15 ✓100', 'e16 70', 'e17 10']);
  /* un día entero que pasa a descanso mientras en el otro se entrena */
  assert.deepEqual(fuerza(lunes(junta(con(d => { d.type = 'Descanso'; d.rows = null; d.ses = d.ses.slice(1); }, 5000), con(d => { d.rows[0].s[0].done = true; })))), ['e15 ✓100 100', 'e16 70', 'e17 10']);
});
test('lo que añade cada uno se suma y se respeta el orden de quien lo ha cambiado', () => {
  const l = con(d => { d.rows.push(fila('e1', {kg: 1})); d.rows[0].s.push(serie({kg: 90})); }), r = con(d => { d.rows.reverse(); d.rows.unshift(fila('e2', {kg: 2})); }, 3000);
  assert.deepEqual(fuerza(lunes(junta(l, r))), ['e2 2', 'e17 10', 'e1 1', 'e16 70', 'e15 100 100 90']);
  /* cambiar el orden cuenta aunque lo último que se edite sea otra cosa en el otro dispositivo */
  assert.deepEqual(fuerza(lunes(junta(con(d => { d.rows.reverse(); }, 2000), con(d => { d.rows[0].s[0].kg = 101; }, 9000)))), ['e17 10', 'e16 70', 'e15 101 100']); assert.deepEqual(fuerza(lunes(junta(con(d => { d.rows.reverse(); }, 9000), con(d => { d.rows[0].s[0].kg = 101; }, 2000)))), ['e17 10', 'e16 70', 'e15 101 100']);
  /* el mismo ejercicio dos veces en el día se empareja por el orden en que aparece */
  const dos = N.sanitizeWeek({days: BASE.days.map((d, i) => i ? d : {...copia(d), rows: [fila('e15', {kg: 1}), fila('e16', {kg: 2}), fila('e15', {kg: 3})]})}), cambia = (f, u) => { const w = copia(dos); f(w.days[0].rows); w.days[0].u = u; return w; };
  assert.deepEqual(fuerza(lunes(junta(cambia(l => { l[0].s[0].done = true; }, 2000), cambia(l => { l[2].s[0].done = true; }, 3000), dos))), ['e15 ✓1', 'e16 2', 'e15 ✓3']);
  assert.deepEqual(ids(lunes(junta(con(d => { d.ses.push(carrera('a')); }), con(d => { d.ses.push(carrera('b')); }, 3000)))).sort(), ['a', 'b', 'c1', 'g']);
});
test('una nota guarda los dos textos, y lo que ya estaba sale una vez', () => {
  const nota = (a, l, r) => { const w = t => N.sanitizeWeek({days: BASE.days.map((d, i) => { d = copia(d); if (!i) { d.rows[0].nota = t; d.u = t.length; } return d; })}); return lunes(junta(w(l), w(r), w(a))).rows[0].nota; };
  assert.equal(nota('', 'Hombro', 'Codo bien').split('\n').sort().join('|'), 'Codo bien|Hombro'); assert.equal(nota('Hombro', 'Hombro cargado', 'Hombro'), 'Hombro cargado'); assert.equal(nota('a', 'a b', 'a b c'), 'a b c');
  assert.equal(nota('Banco 3\nHombro', 'Banco 3\nHombro\nCodo', 'Banco 4\nHombro').split('\n').sort().join('|'), 'Banco 4|Codo|Hombro');
});
test('dos gimnasios de distinto tipo: si los dos tienen algo, quedan como dos sesiones; si no, el que lo tiene', () => {
  const l = con(d => { d.type = 'Pierna'; d.rows = [fila('e1', {kg: 140, reps: 5, done: true}, {kg: 140, reps: 5, done: true})]; }), r = con(d => { d.type = 'Brazo'; d.rows = [fila('e8', {kg: 12, reps: 12, done: true})]; d.ses[0].real = {ini: '', time: 1800, rpe: ''}; }, 9000), m = lunes(junta(l, r));
  assert.equal(m.type, 'Pierna', 'la que tiene más series hechas'); assert.deepEqual(fuerza(m), ['e1 ✓140 ✓140']); const x = m.ses.find(s => s.k === 'gym' && s.id !== 'g'); assert.deepEqual([x.type, ...fuerza(x), x.real.time], ['Brazo', 'e8 ✓12', 1800]);
  /* y juntarlo otra vez con lo que ya había no añade otra */
  const w = N.mixWeek(BASE, copia(l), copia(r)); assert.equal(J(N.mixWeek(BASE, copia(w), copia(r))), J(w)); assert.equal(J(N.mixWeek(BASE, copia(l), copia(w))), J(w));
  const v = lunes(junta(l, con(d => { d.type = 'Brazo'; d.rows = null; }, 9000))); assert.equal(v.type, 'Pierna'); assert.deepEqual(ids(v), ['g', 'c1']);
  const n = lunes(junta(l, con(d => { d.type = 'Brazo'; d.rows = [{...fila('e8', {}), nota: 'Codo'}]; }, 9000))); assert.equal(n.ses.find(s => s.type === 'Brazo').rows[0].nota, 'Codo', 'una nota también cuenta');
});
test('el plan de una carrera se toma entero, nunca a trozos de dos', () => {
  const p = n => { const c = CASO().plan; c[1].n = n; return c; }, q = n => { const c = CASO().plan; c[1].p.a = n; return c; };
  const m = lunes(junta(con(d => { d.ses[1].plan = p(6); d.ses[1].nom = 'Series'; }), con(d => { d.ses[1].plan = q(200); d.ses[1].mom = 'pm'; }, 3000))).ses.find(s => s.id === 'c1'); assert.deepEqual(m.plan, N.sPlan(q(200))); assert.equal(m.nom, 'Series'); assert.equal(m.mom, 'pm');
});
test('una versión antigua no anota la hora de cada día: vale la del documento', () => {
  const l = con(d => { d.rows[0].s[0].kg = 105; }, 5000), viejo = f => { const w = copia(BASE); w.days.forEach(d => { delete d.u; }); f(w.days[0]); return w; }, kg = at => lunes(N.mixWeek(BASE, copia(l), viejo(d => { d.rows[0].s[0].kg = 80; }), at)).rows[0].s[0].kg;
  assert.equal(kg(4000), 105); assert.equal(kg(6000), 80);
});
test('sin nada anterior en la cuenta se parte de la semana vacía', () => {
  const l = N.sanitizeWeek({days: BASE.days.map((d, i) => i === 1 ? {type: 'Descanso', rows: null, ses: [carrera('a')], u: 10} : {type: 'Descanso', rows: null})}), r = copia(BASE), m = N.mixWeek(null, l, r); assert.deepEqual(ids(m.days[1]), ['a']); assert.deepEqual(fuerza(lunes(m)), fuerza(lunes(BASE)));
});
test('ajustes: se juntan por ejercicio, rutina, zona y plantilla', () => {
  const a = N.defaultCfg(); a.run.zones.hr = [{id: 'h1', n: 'Z1', a: 100, b: 130}, {id: 'h2', n: 'Z2', a: 131, b: 150}]; const l = copia(a), r = copia(a);
  l.exercises[0].name = 'Mi press'; l.routines.Torso.push('e1'); l.run.zones.hr[0].b = 135; l.landmarks.Pectoral[0] = 9; l.gym.ex.e15 = {rest: 180}; l.blk.n = 6; l.mode = 'done'; l.run.tpl.push({id: 'p1', nom: 'A', tipo: 'libre', rpe: '', plan: []});
  r.exercises[0].group = 'Hombro'; r.routines.Torso = r.routines.Torso.slice(1); r.run.zones.hr[1].a = 136; r.landmarks.Pectoral[2] = 25; r.gym.ex.e15 = {nota: 'Banco en el 3'}; r.gym.rest = 90; r.run.tpl.push({id: 'p2', nom: 'B', tipo: 'libre', rpe: '', plan: []}); r.exercises.push({...copia(a.exercises[3]), id: 'nuevo', name: 'Nuevo'});
  const m = N.mixCfg(a, l, r, true), v = N.mixCfg(a, r, l, false); assert.equal(difiere(m, v), ''); assert.equal(J(N.sanitizeCfg(copia(m))), J(m));
  assert.deepEqual([m.exercises[0].name, m.exercises[0].group, m.exercises.at(-1).name], ['Mi press', 'Hombro', 'Nuevo']); assert.deepEqual(m.routines.Torso, a.routines.Torso.slice(1).concat('e1')); assert.deepEqual(m.run.zones.hr.map(z => [z.a, z.b]), [[100, 135], [136, 150]]);
  assert.deepEqual([m.landmarks.Pectoral[0], m.landmarks.Pectoral[2]], [9, 25]); assert.deepEqual(m.gym.ex.e15, {rest: 180, nota: 'Banco en el 3'}); assert.deepEqual([m.gym.rest, m.blk.n, m.mode], [90, 6, 'done']); assert.deepEqual(m.run.tpl.map(t => t.nom).sort(), ['A', 'B']);
});
test('lo que se subió sin saber que había llegado no se toma por un cambio de otro dispositivo', () => {
  const uno = con(d => { d.rows[0].s[0].kg = 105; d.ses.push(carrera('mía')); }), dos = con(d => { d.rows[0].s[0].kg = 110; d.ses.push(carrera('mía')); }), aqui = con(d => { d.rows[0].s[0].kg = 107; }, 4000);
  /* llegó el primero, y otro dispositivo le añadió algo; aquí ya se había corregido el peso y quitado la carrera */
  const alli = copia(uno); alli.days[0].rows[1].s[0].done = true; alli.days[0].u = 9000; const m = lunes(N.mixWeek(BASE, copia(aqui), alli, 0, [uno, dos]));
  assert.equal(m.rows[0].s[0].kg, 107); assert.equal(m.rows[1].s[0].done, true); assert.deepEqual(ids(m), ['g', 'c1']);
  assert.equal(lunes(N.mixWeek(BASE, copia(aqui), copia(alli))).rows[0].s[0].kg, 105, 'sin saberlo, parecería un cambio posterior de otro');
  /* lo que ya se había quitado y llegó no vuelve, y lo que se vuelve a poner, sí */
  const sin = con(d => { d.rows.splice(1, 1); }, 2000), otra = copia(sin); otra.days[0].rows[0].s[0].done = true; otra.days[0].u = 3000; assert.deepEqual(fuerza(lunes(N.mixWeek(BASE, con(d => { d.rows[1].s[0].kg = 71; }, 4000), otra, 0, [sin]))), ['e15 ✓100 100', 'e16 71', 'e17 10']);
});
test('con cambios al azar da lo mismo desde los dos dispositivos, está limpio y no pierde ninguna serie hecha', () => {
  const EJ = ['e15', 'e16', 'e17', 'e8'], TIPOS = ['Torso', 'Pierna', 'Brazo', 'Hyrox'];
  for (let s = 1; s <= 1500; s++) {
    const r = azar(s), cambia = (w, u) => { w = copia(w); for (let n = r.entre(1, 5); n--;) { const d = w.days[r.entre(0, 1)], q = r.entre(0, 7); d.u = u;
      if (q < 4) { if (d.type === 'Descanso') { d.type = r.uno(TIPOS); d.rows = null; } d.rows ||= []; const e = r.uno(EJ); let x = d.rows.find(y => y.ex === e); if (!x) d.rows.push(x = fila(e, {})); const t = serie({kg: r.entre(1, 200), reps: 5, done: q < 3}); const j = x.s.findIndex(y => !y.done); if (j < 0) x.s.push(t); else x.s[j] = t; }
      else if (q === 4) (d.ses ||= d.type === 'Descanso' ? [] : [{id: 'g', k: 'gym', mom: ''}]).push(carrera('c' + r.entre(1, 99999)));
      else if (q === 5 && d.rows) d.rows.reverse(); else if (q === 6 && d.rows?.length) r.uno(d.rows).nota = 'n' + r.entre(1, 99); else if (d.type !== 'Descanso' && !(d.rows || []).some(x => x.s.some(t => t.done))) { d.type = r.uno(TIPOS); d.rows = null; } }
      return N.sanitizeWeek(w); };
    const a = cambia(BASE, 1000), u = r.uno([[2000, 3000], [3000, 2000], [2000, 2000]]), l = cambia(a, u[0]), v = cambia(a, u[1]), m = junta(l, v, a);
    const hechas = (w, i) => { const o = {}; [w.days[i], ...(w.days[i].ses || []).filter(x => x.k === 'gym' && x.id !== 'g')].forEach(g => (g.rows || []).forEach(x => { o[x.ex] = (o[x.ex] || 0) + x.s.filter(t => t.done).length; })); return o; };
    for (const i of [0, 1]) for (const w of [l, v]) for (const [e, n] of Object.entries(hechas(w, i))) assert.ok((hechas(m, i)[e] || 0) >= n, `semilla ${s}: ${e}, día ${i}`);
    for (const w of [l, v]) for (const i of [0, 1]) for (const c of ids(w.days[i])) if (c !== 'g') assert.ok(ids(m.days[i]).includes(c), `semilla ${s}: ${c}`);
  }
});
