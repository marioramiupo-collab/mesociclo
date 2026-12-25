// Datos inventados con el formato que guardaba la versión del 2-12-2026. No son de nadie.
export const LUNES = '2026-12-21';           // semana «actual» de las pruebas
export const HOY = '2026-12-23T10:00:00';

export function azar(semilla) { // números repetibles
  let a = semilla >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const suma = (k, n) => { const p = k.split('-').map(Number), d = new Date(p[0], p[1] - 1, p[2] + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const TIPOS = ['Torso', 'Pierna', 'Descanso', 'Brazo', 'Hyrox', 'Full Body', 'Descanso'];

/* cfg y semanas antiguas a partir de la configuración por defecto de la versión de referencia */
export function datosAntiguos(ref, {semanas = 7, semilla = 5} = {}) {
  const r = azar(semilla), cfg = JSON.parse(JSON.stringify(ref.defaultCfg()));
  cfg.landmarks.Pierna = [9, 15, 21]; cfg.mode = 'planned';
  cfg.exercises.push({id: 'eabc1', name: 'Press «militar» <b>&', types: ['Torso'], group: 'Hombro', kind: 'fuerza', load: true, run: false});
  cfg.routines.Torso.push('eabc1');
  const ej = id => cfg.exercises.find(e => e.id === id), weeks = {};
  for (let s = 0; s < semanas; s++) {
    const k = suma(LUNES, -7 * (semanas - 1 - s)), pasada = s < semanas - 1;
    const w = {days: TIPOS.map((type, di) => {
      if (type === 'Descanso') return {type, rows: null};
      if (r() < 0.12) return {type, rows: null};                       // día con tipo y sin datos: usa la rutina
      const ids = cfg.routines[type].slice(0, type === 'Hyrox' ? 6 : 5).concat(type === 'Torso' ? ['eabc1'] : []);
      return {type, rows: ids.map(id => {
        const dist = ej(id).kind === 'dist', n = 1 + Math.floor(r() * 4), kg = 20 + Math.round(r() * 160) / 2;
        return {ex: id, s: Array.from({length: n}, () => dist
          ? {kg: ej(id).load ? kg : '', reps: '', rpe: r() < 0.5 ? 8 : '', rir: '', dist: 1000, time: 230 + Math.floor(r() * 90), done: pasada || di < 2}
          : {kg: r() < 0.08 ? '' : kg, reps: r() < 0.06 ? '' : 4 + Math.floor(r() * 9), rpe: r() < 0.3 ? '' : 6 + Math.floor(r() * 8) / 2, rir: r() < 0.6 ? '' : Math.floor(r() * 4), dist: '', time: '', done: (pasada || di < 2) && r() < 0.9})};
      })};
    })};
    if (s >= 2 && s < 6) w.blk = (s - 1) + '/4' + (s === 5 ? ' D' : '');
    weeks[k] = w;
  }
  /* una fila del formato más viejo, con las series resumidas */
  const primera = Object.keys(weeks)[0]; weeks[primera].days[1] = {type: 'Pierna', rows: [{ex: 'e4', sets: 3, kg: 120, reps: 5, rpe: 8, rir: '', done: true}]};
  return {cfg, weeks};
}
/* los mismos datos después de usar la fase 1: los escribe su propio código. Devuelve el texto de cada documento */
export function datosFase1(F, ref, op) {
  const d = datosAntiguos(ref, op), ks = Object.keys(d.weeks);
  F.state.cfg = F.sanitizeCfg(d.cfg); F.state.weeks = F.sanitizeWeeks(d.weeks); F.store.booted = true; F.store.base = {};
  F.state.cfg.run = {zones: {pace: [{n: 'Z2', a: 330, b: 360}], hr: [{n: 'Z2', a: 140, b: 152}]}, tpl: [{id: 'p1', nom: '8 × 400 m', tipo: 'intervalos', rpe: 7, plan: CASO().plan}]};
  ks.forEach((k, n) => {
    const c = F.addRun(k, 0, {...CASO(), real: n < ks.length - 1 ? {dist: 7550, time: 2400, hr: 160, rpe: 7.5, nota: 'Viento\ny lluvia'} : null}); F.setMom(k, 0, c, 'pm'); F.setMom(k, 0, 'g', 'am');
    F.addRun(k, 2, {...CASO(), tipo: 'larga', nom: 'Tirada', plan: [{t: 'con', p: {by: 'dist', val: 15000, ob: 'hr', a: 140, b: 150, est: 345}}]});
    F.addGym(k, 1, 'Brazo'); const g = F.getWeek(k).days[1].ses.find(s => s.type === 'Brazo');
    F.mutDay(k, 1, x => { x.rows = [{ex: 'e8', s: [{kg: 14 + n, reps: 10, rpe: 8, rir: '', dist: '', time: '', done: n < ks.length - 1}]}]; }, g.id);
  });
  const docs = {cfg: F.docText('cfg')}; ks.forEach(k => { docs[k] = F.docText(k); }); return docs;
}
/* y después de usar la fase 2: entrenamientos con lo hecho distinto de lo programado, notas, superseries, descansos, duración y RPE */
export function datosFase2(F2, F1, ref, op) {
  const d = datosFase1(F1, ref, op), ks = Object.keys(d).filter(k => k !== 'cfg');
  F2.state.cfg = F2.sanitizeCfg(JSON.parse(d.cfg)); F2.state.weeks = {}; ks.forEach(k => { F2.state.weeks[k] = F2.sanitizeWeek(JSON.parse(d[k])); }); F2.store.booted = true; F2.store.base = {};
  F2.setGymEx('e15', {rest: 180, nota: 'Banco en el 3'}); F2.state.cfg.gym.rest = 90; F2.state.cfg.run.zones.pace.push({n: '', a: 210, b: 260}); F2.state.cfg.run.zones.hr.push({n: 'Z4', a: 160, b: 172});
  ks.forEach((k, n) => {
    const g = F2.getWeek(k).days[0], hecha = n < ks.length - 1;
    F2.mutDay(k, 0, x => { x.rows = x.rows || F2.dayRows(x); x.rows[0].nota = 'Hombro cargado'; if (x.rows.length > 2) F2.joinNext(x.rows, 1); });
    if (hecha) F2.mutDay(k, 0, x => { const t = x.rows[0].s[0]; F2.tick(t, false); t.p = {kg: 100, reps: 5}; t.kg = 97.5; t.reps = 4; t.done = true; x.rows[0].s.push({...F2.freshRow(x.rows[0]).s[0], done: true, p: null}); });
    if (hecha && g.type !== 'Descanso') F2.mutGymReal(k, 0, 'g', r => { r.ini = 1798060000000; r.time = 3900; r.rpe = 8; });
    const b = F2.getWeek(k).days[1].ses.find(s => s.type === 'Brazo'); if (hecha && n % 2) F2.mutGymReal(k, 1, b.id, r => { r.time = 1800; });
  });
  const docs = {cfg: F2.docText('cfg')}; ks.forEach(k => { docs[k] = F2.docText(k); }); return docs;
}
/* y después de usar la fase 3: lo previsto del gimnasio, tiempo por zona de las carreras y valores para crear bloques */
export function datosFase3(F3, F2, F1, ref, op) {
  const d = datosFase2(F2, F1, ref, op), ks = Object.keys(d).filter(k => k !== 'cfg');
  F3.state.cfg = F3.sanitizeCfg(JSON.parse(d.cfg)); F3.state.weeks = {}; ks.forEach(k => { F3.state.weeks[k] = F3.sanitizeWeek(JSON.parse(d[k])); }); F3.store.booted = true; F3.store.base = {};
  F3.state.cfg.blk = F3.sBlk({n: 6, gym: {kg: 2, ser: 1, cada: 2, dur: true, des: [6], ds: 40, dk: 10}, run: {t: {larga: {vol: 8}}, des: [6], dv: 30}});
  const z = F3.state.cfg.run.zones.hr[0];
  ks.forEach((k, n) => {
    const s = F3.getWeek(k), g = F3.sesById(s.days[0], 'g'), r = F3.runsOf(s.days[0])[0]; if (g) { F3.mutSes(k, 0, l => { const x = l.find(q => q.id === 'g'); x.time = 3600; x.rpe = 7; }); }
    if (r && r.real) F3.mutSes(k, 0, l => { l.find(q => q.id === r.id).real.zt = [{id: z.id, n: z.n, t: 1500 + n}]; });
    s.blk = (n % 6 + 1) + '/6';
  });
  const docs = {cfg: F3.docText('cfg')}; ks.forEach(k => { docs[k] = F3.docText(k); }); return docs;
}
/* gimnasio con valores elegidos: la semana pasada, hecha, y la actual, programada. Miércoles, Torso; viernes, Hyrox */
export function datosGimnasio(ref) {
  const s = (n, o, done) => Array.from({length: n}, () => ({kg: '', reps: '', rpe: '', rir: '', dist: '', time: '', ...o, done}));
  const semana = hecha => ({days: Array.from({length: 7}, (_, i) => i === 2 ? {type: 'Torso', rows: [{ex: 'e15', s: s(3, {kg: 80, reps: 6, rpe: hecha ? 8 : ''}, hecha)}, {ex: 'e16', s: s(2, {kg: 70, reps: 8}, hecha)}, {ex: 'e17', s: s(2, {kg: 10, reps: 6}, hecha)}, {ex: 'e18', s: s(2, {kg: 50, reps: 8}, hecha)}]}
    : i === 4 ? {type: 'Hyrox', rows: [{ex: 'e2', s: s(2, {dist: 1000, time: hecha ? 240 : ''}, hecha)}, {ex: 'e23', s: s(1, {dist: 50, kg: 100, time: hecha ? 65 : ''}, hecha)}]} : {type: 'Descanso', rows: null})});
  return {cfg: JSON.parse(JSON.stringify(ref.defaultCfg())), weeks: {[suma(LUNES, -7)]: semana(true), [LUNES]: semana(false)}};
}
/* semana actual para planificar, sin nada hecho: miércoles, Torso (60 min, RPE 7) por la mañana y las series por la tarde;
   viernes, Hyrox; sábado, tirada larga por FC. Con zonas inventadas de FC y de ritmo */
export function datosPlan(ref) {
  const d = datosGimnasio(ref), w = d.weeks[LUNES]; d.cfg.v = 6; Object.values(d.weeks).forEach(x => { x.v = 4; });
  d.cfg.run = {zones: {hr: [{id: 'h1', n: 'Z1', a: 100, b: 130}, {id: 'h2', n: 'Z2', a: 131, b: 150}], pace: [{id: 'p1', n: 'Z2', a: 330, b: 360}, {id: 'p2', n: 'Z4', a: 230, b: 250}]}, tpl: []};
  w.days[2].ses = [{id: 'g', k: 'gym', mom: 'am', time: 3600, rpe: 7}, {...CASO(), id: 'c1'}];
  w.days[5].ses = [{...CASO(), id: 'c2', mom: '', tipo: 'larga', rpe: 5, plan: [{t: 'con', p: {by: 'dist', val: 15000, ob: 'hr', a: 140, b: 150, est: 345}}]}];
  return d;
}
/* caso de prueba de la carrera: 2 km + 8 × 400 m con 7 recuperaciones de 200 m + 1 km */
const paso = (val, a) => ({by: 'dist', val, ob: 'pace', a, b: '', est: ''});
export const CASO = () => ({k: 'run', mom: 'pm', tipo: 'intervalos', nom: '', rpe: 7, real: null,
  plan: [{t: 'cal', p: paso(2000, 360)}, {t: 'rep', n: 8, p: paso(400, 240), r: paso(200, 360), rf: false}, {t: 'vc', p: paso(1000, 360)}]});
