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
/* caso de prueba de la carrera: 2 km + 8 × 400 m con 7 recuperaciones de 200 m + 1 km */
const paso = (val, a) => ({by: 'dist', val, ob: 'pace', a, b: '', est: ''});
export const CASO = () => ({k: 'run', mom: 'pm', tipo: 'intervalos', nom: '', rpe: 7, real: null,
  plan: [{t: 'cal', p: paso(2000, 360)}, {t: 'rep', n: 8, p: paso(400, 240), r: paso(200, 360), rf: false}, {t: 'vc', p: paso(1000, 360)}]});
