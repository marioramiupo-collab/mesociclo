// Recorre todas las pantallas y hojas: nada se sale, nada se recorta y no hay errores de consola.
import {test, expect, abrir, toca, pestana, encaja, antiguos} from './ayuda.mjs';
import {CASO, LUNES} from '../datos.mjs';

/* datos antiguos más sesiones con textos y números lo más largos posible */
function extremos() {
  const d = antiguos(), dias = d.weeks[LUNES].days, largo = 'Tirada progresiva con nombre larguísimo para ver si cabe bien', run = o => ({...CASO(), ...o});
  d.weeks[LUNES].v = 2; d.cfg.v = 4;
  dias[0].ses = [run({id: 'c1', mom: 'am', nom: largo, tipo: 'competicion', rpe: 9.5, plan: [{t: 'con', p: {by: 'dist', val: 100000, ob: 'pace', a: 412, b: 455, est: ''}}, {t: 'rep', n: 120, p: {by: 'time', val: 5430, ob: 'hr', a: 145, b: 158, est: 372}, r: {by: 'time', val: 95, ob: 'rpe', a: 2.5, b: 3.5, est: 480}, rf: true}],
    real: {dist: 142195, time: 86399, hr: 158, rpe: 9.5, nota: 'x'.repeat(300) + '\n' + 'palabra '.repeat(60)}}), {id: 'g', k: 'gym', mom: 'pm'}];
  dias[2].ses = Array.from({length: 12}, (_, i) => run({id: 'd' + i, mom: ['am', '', 'pm'][Math.floor(i / 4)], tipo: ['rodaje', 'larga', 'umbral', 'intervalos', 'cuestas', 'competicion', 'libre'][i % 7]}));
  dias[4].ses = [{id: 'g', k: 'gym', mom: ''}, run({id: 'e1', plan: [{t: 'con', p: {by: 'dist', val: 12000, ob: 'hr', a: 150, b: '', est: ''}}]})];
  d.cfg.run = {zones: {pace: Array.from({length: 7}, (_, i) => ({n: 'Zona de ritmo núm. ' + i, a: 200 + i * 40, b: 240 + i * 40})), hr: Array.from({length: 7}, (_, i) => ({n: 'Z' + (i + 1), a: 100 + i * 14, b: 114 + i * 14}))}, tpl: Array.from({length: 4}, (_, i) => ({id: 'p' + i, nom: largo, tipo: 'competicion', rpe: 7, plan: CASO().plan}))};
  return d;
}
async function recorre(page, ancho) {
  const mira = n => encaja(page, `${n} (${ancho} px)`), cierra = () => toca(page, '.sheet h2 [data-sa="close"]');
  for (let i = 0; i < 7; i++) { await toca(page, `.dp[data-i="${i}"]`); await mira('semana, día ' + (i + 1)); }
  await toca(page, '.dp[data-i="2"]'); await toca(page, '.sesb', 5); await mira('sexta sesión'); await toca(page, '[data-act="daymenu"]'); await mira('menú de sesión'); await toca(page, '[data-sa="sescopy"]'); await mira('copiar sesión'); await cierra();
  await toca(page, '.dp[data-i="0"]'); await toca(page, '.sesb', 0); await toca(page, '[data-act="runedit"]'); await mira('editor'); await toca(page, '[data-sa="rbopen"][data-b="0"]'); await mira('editor, bloque de ritmo'); await toca(page, '[data-sa="rbopen"][data-b="1"]'); await mira('editor, repeticiones');
  for (const k of ['p', 'r']) for (const o of ['pace', 'hr', 'rpe', '']) for (const u of ['m', 'km', 't']) { await toca(page, `[data-sa="rob"][data-k="${k}"][data-v="${o}"]`); await toca(page, `[data-sa="runit"][data-k="${k}"][data-v="${u}"]`); await mira(`editor ${k} ${o} ${u}`); }
  await toca(page, '.rfoot [data-sa="close"]'); await mira('descartar'); await toca(page, '.sheet .opt', 1);
  await toca(page, '.sesb', 1); for (const a of ['typeSheet', 'daymenu', 'addEx', 'rowmenu', 'setmenu', 'addses']) { await toca(page, `[data-act="${a}"]`); await mira(a); await cierra(); }
  await pestana(page, 'plan'); for (const m of ['paint', 'copy', 'open']) { await toca(page, `[data-act="pmode"][data-v="${m}"]`); await mira('plan ' + m); }
  await toca(page, '[data-act="wmenu"]', 3); await mira('menú de semana'); await cierra(); await toca(page, '[data-act="newblock"]'); await mira('crear bloque'); await cierra();
  await pestana(page, 'progreso'); await mira('progreso'); await pestana(page, 'progresiones'); await toca(page, '[data-act="pgtoggle"][data-v="vol"]'); for (const m of ['pace', 'time', 'dist']) { await toca(page, `[data-act="pgrm"][data-v="${m}"]`); await mira('progresiones ' + m); }
  await pestana(page, 'biblioteca'); for (const t of ['cat', 'rut', 'car', 'aju']) { await toca(page, `[data-act="extab"][data-v="${t}"]`); await mira('biblioteca ' + t); }
}
test('todo cabe en 390 × 844', async ({page}) => { await abrir(page, {datos: extremos()}); await recorre(page, 390); });
test('todo cabe también en un móvil de 360 de ancho', async ({page}) => { await page.setViewportSize({width: 360, height: 740}); await abrir(page, {datos: extremos()}); await recorre(page, 360); });
test('con el modo del móvil cambian los colores', async ({page}, info) => {
  await abrir(page); const fondo = await page.evaluate(() => getComputedStyle(document.body).backgroundColor); expect(fondo).toBe(info.project.name.includes('oscuro') ? 'rgb(14, 20, 26)' : 'rgb(238, 240, 243)');
});
test('app sin datos: todas las pestañas se abren', async ({page}) => { await abrir(page, {datos: null}); for (const t of ['plan', 'progreso', 'progresiones', 'biblioteca', 'semana']) { await pestana(page, t); await encaja(page, t); } });
