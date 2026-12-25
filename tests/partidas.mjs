// Partidas al azar para la sincronización: dos dispositivos, con dos ventanas cada uno, editan lo mismo mientras se quedan sin red, se
// pierden respuestas, se cierran a medias, se congelan, tienen la hora mal y se les caduca la clave de acceso. Con la misma semilla sale siempre la misma partida.
//   propias:   cada ventana cambia solo lo suyo. Tiene que verlo tal como lo dejó en todo momento, y al final, en todas partes.
//   mezcladas: todas cambian lo mismo, sin borrar. No se puede perder ninguna serie hecha, nota, sesión ni plantilla, y al final todas
//              las ventanas y la cuenta tienen que tener lo mismo.
// A mano: node tests/partidas.mjs mezcladas 1-500        muchas seguidas
//         node tests/partidas.mjs mezcladas 7 cfg.gym.ex.e16.nota        una, con lo que va pasando y el valor de ese dato en cada paso
import {pathToFileURL} from 'node:url';
import {mundo, azar} from './cuenta.mjs';

const [S1, S2] = ['2026-12-07', '2026-12-14'], SEMANAS = [S1, S2], DOCS = ['cfg', ...SEMANAS];
/* sin que cuente el orden de los campos */
const J = o => JSON.stringify(o, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a < b ? -1 : 1)) : v), EJ = ['e15', 'e16', 'e17', 'e18'], GRUPO = ['Pectoral', 'Espalda', 'Pierna', 'Hombro'];

/* primera diferencia entre dos datos, para saber dónde mirar */
export function difiere(a, b, p = '') {
  if (J(a) === J(b)) return '';
  if (a && b && typeof a === 'object' && typeof b === 'object') for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = difiere(a[k], b[k], p + '.' + k); if (d) return d; }
  return `${p}: ${J(a)?.slice(0, 200)} ≠ ${J(b)?.slice(0, 200)}`;
}

/* La partida. v: una ventana, {w: número, d: dispositivo, p: página, A: la app}.
   edita(v): cambia algo · ve(v): se llama con cada ventana abierta después de cada paso, por si no se ve lo que debería ·
   cierra(v, sucio): se ha cerrado; sucio = sin tiempo para apartar lo último · final(v): con todo ya en la cuenta */
async function juega(semilla, {empieza, edita, ve, cierra, final}, {pasos = 60, di = () => {}, traza} = {}) {
  const M = mundo(semilla), r = M.r, c = azar(semilla + 1e6), V = [], fallos = [], mal = (v, t) => { if (t) fallos.push(`ventana ${v.w}: ${t}`); };
  const D = [0, 1].map(() => M.aparato({desfase: r.uno([0, 0, -36e5, 9e6, 5000])}));
  D.forEach(d => { V.push({w: V.length, d}, {w: V.length + 1, d}); d.pierde = r.uno([0, .1, .4]); });
  const hora = () => ((M.ahora - Date.UTC(2026, 11, 7, 9)) / 1000).toFixed(1).padStart(7), cuenta = (...x) => di(hora(), ...x);
  if (traza) M.traza = (que, P, k, x) => { const t = traza(k, que === 'sube' ? {j: x} : JSON.parse(x)); if (t) cuenta('   ', que, V.find(v => v.p === P)?.w ?? '?', t); };
  const abre = async v => { v.p = await v.d.abre({espera: 0}); v.A = v.p.A; }, abierta = v => v.p?.viva && !v.p.parada && v.A.store.booted;
  const sucia = v => Object.keys(v.A.store.dirty).length > 0, mira = () => V.filter(abierta).forEach(v => mal(v, ve(v)));
  await abre(V[0]); await M.avanza(4000); empieza(V[0].A, V); await M.avanza(5000);
  for (let n = 0; n < pasos && !fallos.length; n++) {
    const v = r.uno(V), t = r.n();
    if (!v.p?.viva) { if (t < .5) { cuenta('abre', v.w); await abre(v); } }
    else if (v.p.parada) { if (t < .6) { cuenta('vuelve', v.w); v.p.frente(); } }
    else if (!v.A.store.booted) ;
    else if (t < .62) { mal(v, ve(v)); edita(v, r); cuenta('edita', v.w); }
    else if (t < .74) { cuenta('red del dispositivo', D.indexOf(v.d), v.d.red ? 'no' : 'sí'); v.d.conecta(!v.d.red, r.si(.3)); }
    else if (t < .80) { cuenta('cierra', v.w); v.p.cierra(); cierra(v, false); }
    else if (t < .84) { cuenta('mata', v.w); const s = sucia(v); v.p.cierra(false); cierra(v, s); }
    else if (t < .90) { cuenta('al fondo', v.w); v.p.fondo(); }
    else if (t < .96) { cuenta('hoja', v.w); if (v.A.ui.sheet) v.A.closeSheet(); else v.A.openSheet({t: 'type', wk: S1, di: 0}); }
    if (c.si(.08)) { const d = c.uno(D); d.clave = 0; cuenta('caduca la clave del dispositivo', D.indexOf(d)); }
    await M.avanza(r.uno([0, 50, 200, 400, 1000, 4000, 20000])); mira();
  }
  /* se acaba: vuelve la red, se abren todas y se cierran las hojas */
  D.forEach(d => { d.pierde = 0; d.conecta(true); });
  for (const v of V) { if (!v.p?.viva) await abre(v); else if (v.p.parada) v.p.frente(); }
  await M.avanza(20000); mira(); V.forEach(v => { if (v.A.ui.sheet) v.A.closeSheet(); }); await M.avanza(240000); mira();
  const foto = v => DOCS.map(k => JSON.parse(v.A.seenText(k))), f0 = foto(V[0]), A = V[0].A;
  V.forEach(v => {
    mal(v, final(v)); const d = difiere(foto(v), f0); if (d) mal(v, 'no acaba igual que la 0: ' + d);
    if (v.A.pending() || v.A.store.sv !== 'saved') mal(v, `sigue con cosas por subir: ${Object.keys(v.A.store.held)} ${v.A.store.sv}`);
  });
  DOCS.forEach((k, i) => { const x = M.lee(k), d = difiere(k === 'cfg' ? A.sanitizeCfg(x) : {v: A.WEEK_V, ...A.sanitizeWeek(x)}, f0[i]); if (d) fallos.push(`${k} en la cuenta no es lo que se ve: ${d}`); });
  D.forEach((d, i) => { const l = [...d.datos.keys()].filter(k => k.startsWith('mesociclo.pend')); if (l.length) fallos.push(`quedan cosas apartadas en el dispositivo ${i}: ${l}`); });
  return {fallos, guardados: M.guardados, repetidas: M.repetidas, colgadas: M.colgadas};
}

const serie = x => ({kg: '', reps: '', rpe: '', rir: '', dist: '', time: '', done: false, ...x});
/* las dos semanas, con los cuatro ejercicios de lunes a viernes */
function siembra(A) {
  SEMANAS.forEach(k => { A.ensureWeek(k).days.forEach((d, i) => { if (i < 5) { d.type = 'Torso'; d.rows = EJ.map(ex => ({ex, s: [serie({kg: 50, reps: 5})]})); } }); A.markDirty(k); });
}

/* ---------- cada ventana, lo suyo ---------- */
export function propias(semilla, op) {
  let n = 0;
  /* lo que solo cambia la ventana w */
  const parte = ({A, w}) => {
    const {cfg: c, weeks} = A.clone(A.state), mia = id => id.startsWith('w' + w + '_');
    return J({sem: SEMANAS.map(k => weeks[k]?.days.map((d, i) => ({car: (d.ses || []).filter(s => s.k === 'run' && mia(s.id)).sort((a, b) => a.id < b.id ? -1 : 1), ser: i < 5 ? (d.rows || []).filter(x => x.ex === EJ[w]) : 0, tipo: i === 5 + w ? d.type : 0}))),
      ej: c.exercises.find(e => e.id === EJ[w]), gym: c.gym.ex[EJ[w]], tpl: c.run.tpl.filter(t => mia(t.id)), zon: c.run.zones.hr.filter(z => z.id === 'hw' + w), lm: c.landmarks[GRUPO[w]]});
  };
  const cambios = [
    ({A, w}, r) => { const k = r.uno(SEMANAS), i = r.entre(0, 6), id = A.addRun(k, i, A.blankRun('rodaje')), s = id && A.state.weeks[k].days[i].ses.find(x => x.id === id); if (s) { s.id = 'w' + w + '_' + (++n); s.nom = 'c' + n; } },
    ({A, w}, r) => { const k = r.uno(SEMANAS), l = A.ensureWeek(k).days.flatMap(d => (d.ses || []).filter(s => s.id.startsWith('w' + w + '_')).map(s => [d, s])); if (!l.length) return; const [d, s] = r.uno(l);
      if (r.si(.25)) A.setSes(d, d.ses.filter(x => x !== s)); else s.real = {dist: r.entre(1, 20) * 1000, time: r.entre(1000, 5000), hr: '', rpe: r.entre(1, 10), nota: r.si(.3) ? 'n' + (++n) : ''}; A.markDirty(k); },
    ({A, w}, r) => A.mutDay(r.uno(SEMANAS), r.entre(0, 4), d => { let x = d.rows.find(q => q.ex === EJ[w]); if (!x) d.rows.push(x = {ex: EJ[w], s: [serie()]}); const j = r.entre(0, x.s.length);
      if (j === x.s.length) x.s.push(serie({kg: r.entre(1, 200), reps: r.entre(1, 12), done: r.si(.5)})); else if (r.si(.15) && x.s.length > 1) x.s.splice(j, 1); else Object.assign(x.s[j], {kg: r.entre(1, 200), done: r.si(.6)}); if (r.si(.2)) x.nota = 'nota ' + (++n); }),
    ({A, w}, r) => { if (w < 2) A.setType(r.uno(SEMANAS), 5 + w, r.uno(['Pierna', 'Brazo', 'Descanso', 'Hyrox'])); },
    ({A}, r) => A.mutRows(r.uno(SEMANAS), r.entre(0, 4), 'g', l => A.moveRow(l, r.entre(0, l.length - 1), r.si(.5) ? 1 : -1)),
    ({A, w}) => { A.state.cfg.exercises.find(x => x.id === EJ[w]).name = 'ej ' + (++n); A.markDirty('cfg'); },
    ({A, w}, r) => { A.setGymEx(EJ[w], {rest: r.entre(30, 300), nota: 'g' + (++n)}); A.markDirty('cfg'); },
    ({A, w}, r) => { const l = A.state.cfg.run.tpl, i = l.findIndex(t => t.id.startsWith('w' + w + '_')); if (i > -1 && r.si(.3)) l.splice(i, 1); else l.push({id: 'w' + w + '_t' + (++n), nom: 'p' + n, tipo: 'libre', rpe: '', plan: []}); A.markDirty('cfg'); },
    ({A, w}, r) => { const h = A.state.cfg.run.zones.hr, z = h.find(x => x.id === 'hw' + w); if (z) z.a = r.entre(90, 180); else h.push({id: 'hw' + w, n: 'Z' + w, a: 100, b: 200}); A.markDirty('cfg'); },
    ({A, w}, r) => { A.state.cfg.landmarks[GRUPO[w]][r.entre(0, 2)] = r.entre(1, 40); A.markDirty('cfg'); },
  ];
  const ve = v => { const x = parte(v); if (v.duda) { v.duda = false; v.quiere = x; } return x === v.quiere ? '' : 'no ve lo suyo: ' + difiere(JSON.parse(x), JSON.parse(v.quiere)); };
  return juega(semilla, {ve, final: ve, empieza: (A, V) => { siembra(A); V.forEach(v => { v.quiere = parte({A, w: v.w}); }); },
    edita: (v, r) => { r.uno(cambios)(v, r); v.quiere = parte(v); }, cierra: (v, sucio) => { v.duda = sucio; }}, op);
}

/* ---------- todas, lo mismo ---------- */
export function mezcladas(semilla, op) {
  let n = 0; const dichos = [];
  const filas = d => [d, ...(d.ses || []).filter(s => s.k === 'gym' && s.id !== 'g')].flatMap(s => s.rows || []), hechas = (d, ex) => filas(d).filter(x => x.ex === ex).flatMap(x => x.s).filter(t => t.done).length;
  /* lo que tiene que seguir ahí: [qué es, cómo se comprueba] */
  const dia = (k, i, t, f) => [k, `${k} día ${i}: ${t}`, A => f(A.getWeek(k).days[i])], conf = (t, f) => ['cfg', t, A => f(A.state.cfg)];
  const cambios = [
    /* marca una serie, o añade otra ya hecha */
    ({A}, r) => { const k = r.uno(SEMANAS), i = r.entre(0, 4); let x = null; A.mutDay(k, i, d => { x = r.uno(d.rows); const t = x.s.find(q => !q.done); if (t) Object.assign(t, {kg: r.entre(1, 200), reps: 5, done: true}); else x.s.push(serie({kg: r.entre(1, 200), reps: 5, done: true})); });
      const m = hechas(A.getWeek(k).days[i], x.ex); return dia(k, i, `${m} hechas de ${x.ex}`, d => hechas(d, x.ex) >= m); },
    ({A}, r) => { const k = r.uno(SEMANAS), i = r.entre(0, 4), t = 'n' + (++n) + '.'; A.mutDay(k, i, d => { const x = r.uno(d.rows); x.nota = (x.nota ? x.nota + r.uno([' ', '\n']) : '') + t; }); return dia(k, i, 'nota ' + t, d => filas(d).some(x => (x.nota || '').includes(t))); },
    ({A}, r) => { const k = r.uno(SEMANAS), i = r.entre(0, 6), id = A.addRun(k, i, A.blankRun('libre')); return id && dia(k, i, 'carrera ' + id, d => d.ses.some(s => s.id === id)); },
    ({A}, r) => { const k = r.uno(SEMANAS), l = A.ensureWeek(k).days.flatMap((d, i) => (d.ses || []).filter(s => s.k === 'run').map(s => [i, s])); if (!l.length) return; const [i, s] = r.uno(l), t = 'n' + (++n) + '.';
      s.real = {dist: r.entre(1, 20) * 1000, time: r.entre(1000, 5000), hr: '', rpe: r.entre(1, 10), nota: (s.real?.nota ? s.real.nota + ' ' : '') + t}; A.markDirty(k); return dia(k, i, `${s.id} registrada, ${t}`, d => d.ses.some(x => x.id === s.id && x.real?.dist && x.real.nota.includes(t))); },
    /* cambia el tipo de un día en el que no ve nada registrado */
    ({A}, r) => { const k = r.uno(SEMANAS), l = A.ensureWeek(k).days.map((d, i) => i).filter(i => { const d = A.state.weeks[k].days[i]; return !filas(d).some(x => x.nota || x.s.some(t => t.done)); }); if (l.length) { A.state.weeks[k].days.forEach((d, i) => { if (l.includes(i) && d.rows) d.rows.forEach(x => { x.s = [serie()]; }); }); A.setType(k, r.uno(l), r.uno(['Pierna', 'Brazo', 'Hyrox', 'Torso'])); } },
    ({A}, r) => { const k = r.uno(SEMANAS), i = r.entre(0, 4); A.mutRows(k, i, 'g', l => A.moveRow(l, r.entre(0, l.length - 1), r.si(.5) ? 1 : -1)); },
    ({A}, r) => { r.uno(A.state.cfg.exercises).name = 'ej ' + (++n); A.markDirty('cfg'); },
    ({A}, r) => { const id = 't' + (++n); A.state.cfg.run.tpl.push({id, nom: 'p' + n, tipo: 'libre', rpe: '', plan: []}); A.markDirty('cfg'); return conf('plantilla ' + id, c => c.run.tpl.some(t => t.id === id)); },
    ({A}, r) => { const e = r.uno(EJ), t = 'n' + (++n) + '.', x = A.state.cfg.gym.ex[e]; A.setGymEx(e, {rest: r.entre(30, 300), nota: (x?.nota ? x.nota + ' ' : '') + t}); A.markDirty('cfg'); return conf(`nota ${t} de ${e}`, c => (c.gym.ex[e]?.nota || '').includes(t)); },
    ({A}, r) => { const l = A.state.cfg.routines[r.uno(['Torso', 'Pierna'])], e = r.uno(EJ), i = l.indexOf(e); if (i < 0) l.splice(r.entre(0, l.length), 0, e); else if (r.si(.5)) l.splice(i, 1); A.markDirty('cfg'); },
    ({A}, r) => { A.state.cfg.landmarks[r.uno(GRUPO)][r.entre(0, 2)] = r.entre(1, 40); A.markDirty('cfg'); },
  ];
  const falta = (l, A) => l.filter(x => !x[2](A)).map(x => x[1]).join(', '), seguro = v => { v.nuevo.forEach(x => dichos.push(x)); v.suyo.push(...v.nuevo); v.nuevo = []; };
  return juega(semilla, {empieza: (A, V) => { siembra(A); V.forEach(v => { v.suyo = []; v.nuevo = []; }); },
    edita: (v, r) => { const x = r.uno(cambios)(v, r); if (x) v.nuevo.push(x); },
    /* cada una sigue viendo lo que ha hecho ella, también lo que aún no ha apartado */
    ve: v => { const f = falta(v.suyo.concat(v.nuevo), v.A); if (f) return 'ya no ve ' + f; if (!Object.keys(v.A.store.dirty).length) seguro(v); return ''; },
    cierra: (v, sucio) => { if (sucio) v.nuevo = v.nuevo.filter(x => !v.A.store.dirty[x[0]]); seguro(v); },
    final: ({A}) => {
      const f = falta(dichos, A), ids = SEMANAS.flatMap(k => A.getWeek(k).days.flatMap((d, i) => (d.ses || []).map(s => k + i + s.id)));
      return f ? 'se ha perdido ' + f : new Set(ids).size < ids.length ? 'hay sesiones repetidas' : '';
    }}, op);
}

/* a mano */
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [juego, cuales, dato] = process.argv.slice(2), [a, b] = cuales.split('-').map(Number), f = {propias, mezcladas}[juego], t0 = Date.now(), op = {};
  if (!b) {
    op.di = (...x) => console.log(...x);
    if (dato) { const [doc, ...camino] = dato.split('.'), saca = j => { let o = JSON.parse(j); for (const c of camino) o = o?.[c]; return J(o); };
      op.traza = (k, o) => k !== doc && k !== 'mesociclo.pend.u1.' + doc ? '' : o.b === undefined ? saca(o.j) : `${saca(o.j)} de ${o.b ? saca(o.b) : null} (${o.t % 1e8}) intentos ${o.a.map(saca)}${o.j === o.b ? ' · ya subido' : ''}`; }
  }
  let mal = 0, g = 0, s = a;
  for (; s <= (b || a) && Date.now() - t0 < 50000; s++) { const x = await f(s, op).catch(e => ({fallos: [e.stack], guardados: 0})); g += x.guardados; if (x.fallos.length) { mal++; if (mal < 4) console.log('semilla', s, x.fallos.slice(0, 2).map(q => q.slice(0, 500)).join('\n  ')); } }
  console.log(`${juego} ${a}-${s - 1}: ${mal} mal, ${g} guardados, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  process.exitCode = mal ? 1 : 0;
}
