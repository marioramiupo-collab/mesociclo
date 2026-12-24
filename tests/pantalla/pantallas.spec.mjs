// Recorre todas las pantallas y hojas: nada se sale, nada se recorta y no hay errores de consola.
import {test, expect, abrir, toca, pestana, encaja, antiguos} from './ayuda.mjs';
import {CASO, LUNES, HOY} from '../datos.mjs';

/* datos antiguos más sesiones con textos y números lo más largos posible */
function extremos() {
  const d = antiguos(), dias = d.weeks[LUNES].days, largo = 'Tirada progresiva con nombre larguísimo para ver si cabe bien', run = o => ({...CASO(), ...o});
  d.weeks[LUNES].v = 4; d.cfg.v = 6;
  /* gimnasio: nombre, notas y cifras al máximo, superserie de cuatro y una sesión anterior con lo mismo */
  const s = (n, o) => Array.from({length: n}, (_, j) => ({kg: '', reps: '', rpe: 9.5, rir: '', dist: '', time: '', done: false, ...o, ...(j === 1 && o.done ? {p: {kg: 1020.25, reps: 100, rpe: 10}} : {})})), nota = 'Nota larga sobre el agarre y la altura del banco. ';
  d.cfg.exercises.push({id: 'elargo', name: 'Extensión de tríceps por encima de la cabeza en polea alta con cuerda, sentado', types: [], group: 'Tríceps', kind: 'fuerza', load: true, run: false}, {id: 'epalabra', name: 'Supercalifragilisticoespialidosamente'.repeat(2), types: [], group: 'Hombro', kind: 'fuerza', load: true, run: false});
  const filas = (done, mas) => [{ex: 'elargo', nota: nota.repeat(19), s: s(12, {kg: 1017.5 + mas, reps: 100, rir: 10, done})}, {ex: 'epalabra', nota: 'x'.repeat(1000), ss: 1, s: s(3, {kg: -120.25, reps: 100, done})}, {ex: 'e23', ss: 1, s: s(5, {kg: 999.75, dist: 100000, time: done ? 5999 : '', done})}, {ex: 'eabc1', ss: 1, s: s(1, {})}, {ex: 'e2', ss: 1, s: s(2, {dist: 100000, time: 5999, done})}, {ex: 'borrado', s: s(1, {kg: 80, reps: 5})}];
  dias[0] = {type: 'Full Body', rows: filas(false, 2.5)}; const antes = d.weeks[Object.keys(d.weeks).sort().at(-2)]; antes.v = 3; antes.days[0] = {type: 'Full Body', rows: filas(true, 0)};
  d.cfg.gym = {rest: 3600, son: true, vib: true, luz: true, esc: 'rpe', ex: {elargo: {rest: 3599, paso: 12.25, nota: nota.repeat(10)}, epalabra: {nota: 'x'.repeat(500)}}};
  dias[0].ses = [run({id: 'c1', mom: 'am', nom: largo, tipo: 'competicion', rpe: 9.5, plan: [{t: 'con', p: {by: 'dist', val: 100000, ob: 'pace', a: 412, b: 455, est: ''}}, {t: 'rep', n: 120, p: {by: 'time', val: 5430, ob: 'hr', a: 145, b: 158, est: 372}, r: {by: 'time', val: 95, ob: 'rpe', a: 2.5, b: 3.5, est: 480}, rf: true}],
    real: {dist: 142195, time: 86399, hr: 158, rpe: 9.5, nota: 'x'.repeat(300) + '\n' + 'palabra '.repeat(60), zt: [{id: 'h1', n: 'Z1', t: 71999}, {id: 'p3', n: 'Zona de ritmo núm. 2', t: 14399}, {id: 'hviejo', n: 'M'.repeat(20), t: 3600}]}}), {id: 'g', k: 'gym', mom: 'pm', time: 86340, rpe: 9.5, real: {ini: 1798060000000, time: 86340, rpe: 9.5}}];
  dias[5].ses = [{id: 'g', k: 'gym', mom: '', time: 5400, rpe: 7.5}, run({id: 'f1', tipo: 'libre', nom: 'M'.repeat(60), rpe: '', plan: [], real: {dist: 12345, time: '', hr: '', rpe: 5, nota: ''}})];
  /* bloque más largo y con todo relleno */
  const sube = {vol: 12.5, rep: 12, cada: 12, tam: 12.5, rit: 120}; d.cfg.blk = {n: 16, gym: {kg: 12.25, ser: 20, cada: 12, dur: true, des: [4, 8, 12, 16], ds: 37.5, dk: 12.5}, run: {t: Object.fromEntries(['rodaje', 'larga', 'umbral', 'intervalos', 'cuestas', 'competicion', 'libre'].map(t => [t, sube])), des: [5, 10, 15], dv: 37.5}};
  dias[2].ses = Array.from({length: 12}, (_, i) => run({id: 'd' + i, mom: ['am', '', 'pm'][Math.floor(i / 4)], tipo: ['rodaje', 'larga', 'umbral', 'intervalos', 'cuestas', 'competicion', 'libre'][i % 7]}));
  dias[4].ses = [{id: 'g', k: 'gym', mom: ''}, run({id: 'e1', plan: [{t: 'con', p: {by: 'dist', val: 12000, ob: 'hr', a: 150, b: '', est: ''}}]})];
  d.cfg.run = {zones: {pace: Array.from({length: 7}, (_, i) => ({n: 'Zona de ritmo núm. ' + i, a: 200 + i * 40, b: 240 + i * 40})), hr: Array.from({length: 7}, (_, i) => ({n: 'Z' + (i + 1), a: 100 + i * 14, b: 114 + i * 14}))}, tpl: Array.from({length: 4}, (_, i) => ({id: 'p' + i, nom: largo, tipo: 'competicion', rpe: 7, plan: CASO().plan}))};
  return d;
}
async function recorre(page, ancho) {
  const mira = n => encaja(page, `${n} (${ancho} px)`), cierra = () => toca(page, '.sheet h2 [data-sa="close"]');
  /* «Hoy» en cada día de la semana: con doce sesiones, con todo al máximo y libre */
  for (let i = 0; i < 7; i++) { await page.clock.setFixedTime(new Date(2026, 11, 21 + i, 10)); await pestana(page, 'hoy'); await expect(page.locator('#top')).toContainText(String(21 + i)); await mira('hoy, día ' + (i + 1)); if (i === 0) { await toca(page, '[data-ses="c1"] [data-act="reg"]'); await mira('registrar'); await cierra(); if (await page.locator('[data-act="hmore"]').count()) { await toca(page, '[data-act="hmore"]'); await mira('hoy, rutina desplegada'); } } }
  await page.clock.setFixedTime(new Date(HOY)); await pestana(page, 'semana');
  for (let i = 0; i < 7; i++) { await toca(page, `.dp[data-i="${i}"]`); await mira('semana, día ' + (i + 1)); }
  await toca(page, '.dp[data-i="2"]'); await toca(page, '.sesb', 5); await mira('sexta sesión'); await toca(page, '[data-act="daymenu"]'); await mira('menú de sesión'); await toca(page, '[data-sa="sescopy"]'); await mira('copiar sesión'); await cierra();
  await toca(page, '.dp[data-i="0"]'); await toca(page, '.sesb', 0); await toca(page, '[data-act="runedit"]'); await mira('editor'); await toca(page, '[data-sa="rbopen"][data-b="0"]'); await mira('editor, bloque de ritmo'); await toca(page, '[data-sa="rbopen"][data-b="1"]'); await mira('editor, repeticiones');
  for (const k of ['p', 'r']) for (const o of ['pace', 'hr', 'rpe', '']) for (const u of ['m', 'km', 't']) { await toca(page, `[data-sa="rob"][data-k="${k}"][data-v="${o}"]`); await toca(page, `[data-sa="runit"][data-k="${k}"][data-v="${u}"]`); await mira(`editor ${k} ${o} ${u}`); }
  await toca(page, '.rfoot [data-sa="close"]'); await mira('descartar'); await toca(page, '.sheet .opt', 1);
  await toca(page, '.sesb', 1); for (const a of ['typeSheet', 'daymenu', 'addEx', 'rowmenu', 'setmenu', 'addses']) { await toca(page, `[data-act="${a}"]`); await mira(a); await cierra(); }
  await toca(page, '[data-act="rowmenu"]', 1); await toca(page, '[data-sa="exgym"]'); await mira('notas y descanso'); await cierra(); await toca(page, '[data-act="wprev"]'); await toca(page, '.dp[data-i="0"]'); await mira('semana anterior, hecha'); await toca(page, '[data-act="setmenu"]', 1); await mira('serie con lo programado aparte'); await cierra(); await toca(page, '[data-act="wnext"]');
  /* entrenar: cada ejercicio, sin marcar y marcado, y las hojas */
  await toca(page, '.dp[data-i="0"]'); await toca(page, '.sesb', 1); await toca(page, '[data-act="daymenu"]'); await toca(page, '[data-sa="strain"]'); for (let i = 0; i < 6; i++) { if (i) { await toca(page, '[data-act="trlist"]'); await toca(page, `[data-sa="trpick"][data-v="${i}"]`); } await mira('entrenar, ejercicio ' + (i + 1)); await toca(page, '#train [data-act="trok"]'); await mira('entrenar, ejercicio ' + (i + 1) + ', marcado'); }
  await toca(page, '[data-act="trlist"]'); await toca(page, '[data-sa="trpick"][data-v="0"]'); await toca(page, '[data-act="tresc"]'); await mira('entrenar, RIR'); await toca(page, '[data-act="tresc"]'); for (const a of ['trlist', 'trnota', 'trmenu', 'trsm', 'trend']) { await toca(page, `#train [data-act="${a}"]`); await mira('entrenar, ' + a); await cierra(); } await toca(page, '[data-act="trmin"]'); await mira('barra de entrenamiento');
  await pestana(page, 'plan'); for (const m of ['paint', 'copy', 'open']) { await toca(page, `[data-act="pmode"][data-v="${m}"]`); await mira('plan ' + m); }
  await toca(page, '[data-act="wmenu"]', 3); await mira('menú de semana'); await cierra(); await toca(page, '[data-act="wmenu"]', 3); await toca(page, '[data-sa="wblock"]'); await mira('crear bloque'); for (const k of ['gym', 'run']) { await toca(page, `[data-sa="bopen"][data-v="${k}"]`); await mira('crear bloque, ' + k); } await cierra();
  await toca(page, '[data-act="wmenu"]', 2); await toca(page, '[data-sa="wblock"]'); await mira('crear bloque desde otra semana'); await toca(page, '[data-sa="bgo"]'); await mira('confirmar bloque'); await toca(page, '.sheet .opt', 1); await cierra();
  await pestana(page, 'progreso'); await mira('progreso'); await pestana(page, 'progresiones'); await toca(page, '[data-act="pgtoggle"][data-v="vol"]'); for (const m of ['pace', 'time', 'dist']) { await toca(page, `[data-act="pgrm"][data-v="${m}"]`); await mira('progresiones ' + m); }
  await toca(page, '[data-act="pgtoggle"][data-v="load"]'); for (const m of ['tot', 'run', 'gym']) { await toca(page, `[data-act="pglm"][data-v="${m}"]`); await mira('carga semanal ' + m); }
  await pestana(page, 'biblioteca'); for (const t of ['cat', 'rut', 'car', 'aju']) { await toca(page, `[data-act="extab"][data-v="${t}"]`); await mira('biblioteca ' + t); }
}
test('todo cabe en 390 × 844', async ({page}) => { await abrir(page, {datos: extremos()}); await recorre(page, 390); });
test('todo cabe también en un móvil de 360 de ancho', async ({page}) => { await page.setViewportSize({width: 360, height: 740}); await abrir(page, {datos: extremos()}); await recorre(page, 360); });
test('con el modo del móvil cambian los colores', async ({page}, info) => {
  await abrir(page); const fondo = await page.evaluate(() => getComputedStyle(document.body).backgroundColor); expect(fondo).toBe(info.project.name.includes('oscuro') ? 'rgb(14, 20, 26)' : 'rgb(238, 240, 243)');
});
test('app sin datos: todas las pestañas se abren', async ({page}) => { await abrir(page, {datos: null}); for (const t of ['hoy', 'plan', 'progreso', 'progresiones', 'biblioteca', 'semana']) { await pestana(page, t); await encaja(page, t); } await pestana(page, 'plan'); await toca(page, '[data-act="newblock"]'); await encaja(page, 'crear bloque'); });
