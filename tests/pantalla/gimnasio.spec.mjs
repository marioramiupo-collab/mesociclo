// «Entrenar ahora»: uso con el dedo, descanso con el móvil bloqueado, recarga a medias, superseries, notas y registro.
import {test, expect, abrir, toca, pestana, encaja, esperaGuardar, guardado, pasa, bloquea} from './ayuda.mjs';
import {cargarReferencia} from '../cargar.mjs';
import {datosGimnasio, CASO, LUNES} from '../datos.mjs';

const MIN = 60, datos = () => datosGimnasio(cargarReferencia()), HOY = '2026-12-23T18:00:00';
const abre = (page, op = {}) => abrir(page, {datos: datos(), hoy: HOY, reloj: true, ...op});
const entrena = async (page, op) => { await abre(page, op); await toca(page, '[data-act="train"]'); await expect(page.locator('#train .tr')).toBeVisible(); };
const caja = (page, f, q) => page.locator(`#train [data-tr="${f}"]${q ? `[data-q="${q}"]` : ''}`);
const mas = (page, f, v) => toca(page, `[data-act="trstep"][data-f="${f}"][data-v="${v}"]`);
const hecha = page => toca(page, '#train .trok[data-act="trok"]');
const descanso = page => page.locator('#trrest [data-clk]'), franja = page => page.locator('#trrest .trz');
const donde = async (page, ejercicio, serie) => { await expect(page.locator('.trh h1')).toHaveText(ejercicio); await expect(page.locator('.trq h2')).toHaveText(serie); };
const hoja = page => page.locator('.sheet'), cierra = page => toca(page, '.sheet h2 [data-sa="close"]');
const lista = (d, di = 2) => d.weeks[LUNES].days[di].rows;
/* la app guarda al cabo de un instante: con el reloj parado hay que dejarlo pasar */
const alGuardar = async (page, f) => { await pasa(page, 2); return esperaGuardar(page, f); };
const ponDescanso = async (page, m, s, boton = '#trrest [data-act="trcfg"]') => { await toca(page, boton); await hoja(page).locator('[data-ge="rest"][data-q="m"]').fill(String(m)); if (s) await hoja(page).locator('[data-ge="rest"][data-q="s"]').fill(String(s)); await toca(page, '.sheet .btn[data-sa="close"]'); await expect(hoja(page)).toHaveCount(0); };

test('entrenar de principio a fin: lo programado queda aparte de lo hecho', async ({page}) => {
  await entrena(page); await donde(page, 'Press banca', 'Serie 1 de 3'); await expect(page.locator('.tro')).toHaveText('Última vez, 16 dic: 3 × 80 kg × 6 @8'); await expect(page.locator('#trpl')).toContainText('Programado 80 kg × 6'); await expect(page.locator('#trrest')).toContainText('Sin descanso puesto');
  await encaja(page, 'entrenar'); await ponDescanso(page, 3); await expect(page.locator('#trrest')).toContainText('Descanso de 3:00 al marcarla');
  /* 82,5 kg en vez de 80, con RPE 8,5 */
  await pasa(page, 10 * MIN); await expect(page.locator('#trel')).toHaveText('10 min · 0 de 9 series'); await mas(page, 'kg', 2.5); await expect(caja(page, 'kg')).toHaveValue('82,5'); await toca(page, '[data-act="tropt"][data-v="8.5"]'); await expect(caja(page, 'rpe')).toHaveValue('8,5'); await hecha(page);
  await donde(page, 'Press banca', 'Serie 2 de 3'); await expect(page.locator('.trk')).toContainText('Más peso: 82,5 kg (antes 80) · 1RM estimado: 99 kg (antes 96)'); await expect(descanso(page)).toHaveText('3:00'); await encaja(page, 'descanso');
  /* la segunda, tecleada; la tercera, tal cual */
  await pasa(page, 170.1); await expect(descanso(page)).toHaveText('0:10'); await caja(page, 'kg').fill('77,5'); await caja(page, 'reps').fill('5'); await expect(page.locator('.trs [aria-pressed=true] span')).toHaveText('77,5×5'); await hecha(page); await expect(page.locator('.trk')).toHaveCount(0); await pasa(page, 3 * MIN); await hecha(page); await expect(page.locator('#trel')).toHaveText('16 min · 3 de 9 series');
  await donde(page, 'Remo máquina PM', 'Serie 1 de 2'); await pasa(page, 2 * MIN); await toca(page, '#train [data-act="trend"]');
  await expect(hoja(page).locator('.cmp')).toHaveText('ProgramadoHechoSeries93Reps6217Kg34801363RPE medio–8,5'); await expect(hoja(page)).toContainText('Quedan 6 series programadas sin marcar'); await expect(hoja(page).locator('[data-gr="time"]')).toHaveValue('16'); await encaja(page, 'terminar');
  await toca(page, '[data-sa="trrpe"][data-v="7"]'); await expect(page.locator('#gload').last()).toHaveText('Carga 112 (RPE × minutos)'); await toca(page, '[data-sa="trsave"]');
  await expect(page.locator('#train .tr')).toHaveCount(0); await expect(page.locator('#main [data-gr="time"]')).toHaveValue('16'); await expect(page.locator('#main [data-gr="rpe"]')).toHaveValue('7'); await expect(page.locator('#gini')).toHaveText('Empezaste a las 18:00.'); await expect(page.locator('.ex').first()).toContainText('Programado: 3 × 80 kg × 6'); await encaja(page, 'semana, con el registro');
  const d = await alGuardar(page, x => x.weeks[LUNES].days[2].ses), s = o => ({kg: '', reps: '', rpe: '', rir: '', dist: '', time: '', done: false, ...o});
  expect(lista(d)[0].s).toEqual([s({kg: 82.5, reps: 6, rpe: 8.5, done: true, p: {kg: 80, reps: 6}}), s({kg: 77.5, reps: 5, done: true, p: {kg: 80, reps: 6}}), s({kg: 80, reps: 6, done: true, p: {kg: 80, reps: 6}})]); expect(lista(d)[1].s).toEqual([s({kg: 70, reps: 8}), s({kg: 70, reps: 8})]);
  expect(d.weeks[LUNES].days[2].ses).toEqual([{id: 'g', k: 'gym', mom: '', real: {ini: new Date(HOY).getTime(), time: 16 * MIN, rpe: 7}}]); expect(d.cfg.gym.ex).toEqual({e15: {rest: 180}});
  await page.reload(); await page.waitForSelector('.days'); await expect(page.locator('#main [data-gr="rpe"]')).toHaveValue('7'); await expect(page.locator('#trbar')).toBeEmpty(); await expect(page.locator('.sr').first().locator('input').first()).toHaveValue('82,5');
});
test('móvil bloqueado: al volver, el descanso es el correcto', async ({page}) => {
  await entrena(page); await ponDescanso(page, 2, 30); await hecha(page); await expect(descanso(page)).toHaveText('2:30');
  await bloquea(page, 100); await expect(descanso(page)).toHaveText('0:50'); await expect(franja(page)).toHaveClass(/down/); await toca(page, '[data-act="trmore"][data-v="15"]'); await expect(descanso(page)).toHaveText('1:05'); await toca(page, '[data-act="trmore"][data-v="-15"]');
  await pasa(page, 51.1); await expect(franja(page)).toHaveClass(/over/); await expect(franja(page)).toContainText('Descanso terminado'); await expect(descanso(page)).toHaveText('+0:01'); await bloquea(page, 12 * MIN + 7); await expect(descanso(page)).toHaveText('+12:08'); await encaja(page, 'descanso terminado');
  await toca(page, '[data-act="trskip"]'); await expect(page.locator('#trrest')).toContainText('Descanso de 2:30 al marcarla');
});
test('si el móvil cierra la página a medias, se vuelve al mismo punto', async ({page}) => {
  await entrena(page); await ponDescanso(page, 3); await mas(page, 'kg', 2.5); await hecha(page); await pasa(page, 20); await caja(page, 'kg').fill('81,25'); await pasa(page, 2);
  await page.reload(); await donde(page, 'Press banca', 'Serie 2 de 3'); await expect(caja(page, 'kg')).toHaveValue('81,25'); await expect(descanso(page)).toHaveText('2:38'); await expect(page.locator('#trel')).toHaveText('0 min · 1 de 9 series'); await encaja(page, 'tras recargar');
  /* y si había salido de la pantalla, queda la barra para volver */
  await pasa(page, 2 * MIN); await toca(page, '[data-act="trmin"]'); await expect(page.locator('#trbar')).toContainText('Entrenando · Torso'); await pestana(page, 'plan'); await expect(page.locator('#trbar [data-clk]')).toHaveText('0:38'); await encaja(page, 'barra'); await page.reload(); await page.waitForSelector('#trbar .trbar'); await expect(page.locator('#train .tr')).toHaveCount(0);
  await toca(page, '#trbar [data-act="tropen"]'); await donde(page, 'Press banca', 'Serie 2 de 3');
});
test('el botón «atrás» del móvil cierra la pantalla y la hoja, no la app', async ({page}) => {
  await entrena(page); await hecha(page); await toca(page, '[data-act="trnota"]'); await expect(hoja(page)).toHaveCount(1); expect(new URL(page.url()).hash).toBe('#entrenar');
  await page.goBack(); await expect(hoja(page)).toHaveCount(0); await expect(page.locator('#train .tr')).toHaveCount(0); await expect(page.locator('.days')).toBeVisible(); await expect(page.locator('#trbar')).toContainText('Press banca · serie 2 de 3');
  await page.goForward(); await donde(page, 'Press banca', 'Serie 2 de 3'); await toca(page, '[data-act="trmin"]'); await expect(page.locator('.days')).toBeVisible(); expect(new URL(page.url()).hash).not.toBe('#entrenar');
  /* con la dirección guardada y nada en marcha, se abre la semana */
  await toca(page, '#trbar [data-act="tropen"]'); await toca(page, '#train [data-act="trend"]'); await toca(page, '[data-sa="trsave"]'); await page.goto('/#entrenar'); await page.reload(); await page.waitForSelector('.days'); await expect(page.locator('#train .tr')).toHaveCount(0);
});
test('superserie: se une, alterna los ejercicios y solo descansa al acabar la ronda', async ({page}) => {
  await abre(page); await toca(page, '.ex[data-i="2"] [data-act="rowmenu"]'); await expect(hoja(page)).toContainText('Unir en superserieCon Press inclinado'); await encaja(page, 'menú del ejercicio'); await toca(page, '[data-sa="ssjoin"]'); await expect(page.locator('.ssg .ex')).toHaveCount(2); await expect(page.locator('.ssg .trx')).toHaveText('Superserie A'); await encaja(page, 'superserie en la semana');
  await toca(page, '[data-act="train"]'); await toca(page, '[data-act="trlist"]'); await encaja(page, 'lista'); await toca(page, '[data-sa="trpick"][data-v="3"]'); await ponDescanso(page, 1, 30, '[data-act="trnota"]'); await toca(page, '[data-act="trex"][data-v="-1"]');
  await donde(page, 'Dominadas lastradas', 'Serie 1 de 2'); await expect(page.locator('.trx').last()).toHaveText('Superserie A · con Press inclinado'); await expect(page.locator('#trrest')).toContainText('Sin descanso: después, Press inclinado'); await encaja(page, 'superserie'); await hecha(page);
  await donde(page, 'Press inclinado', 'Serie 1 de 2'); await expect(descanso(page)).toHaveCount(0); await hecha(page); await donde(page, 'Dominadas lastradas', 'Serie 2 de 2'); await expect(descanso(page)).toHaveText('1:30'); await hecha(page); await expect(descanso(page)).toHaveCount(0); await hecha(page); await donde(page, 'Press banca', 'Serie 1 de 3');
  /* sacarla desde el menú, sin perder el ejercicio en curso */
  await toca(page, '[data-act="trlist"]'); await toca(page, '[data-sa="trpick"][data-v="2"]'); await toca(page, '[data-act="trmenu"]'); await toca(page, '[data-sa="ssleave"]'); await expect(page.locator('#train .trx')).toHaveCount(0); await donde(page, 'Dominadas lastradas', 'Serie 2 de 2');
  const d = await alGuardar(page, x => x.weeks[LUNES].days[2].ses); expect(lista(d).map(r => r.ss)).toEqual([undefined, undefined, undefined, undefined]); expect(lista(d)[3].s.every(t => t.done)).toBe(true);
});
test('notas: la de hoy y la fija, y la de la última vez a la vista', async ({page}) => {
  const d0 = datos(); d0.weeks['2026-12-14'].v = 3; d0.weeks['2026-12-14'].days[2].rows[0].nota = 'Última con ayuda'; d0.cfg.v = 5;
  await entrena(page, {datos: d0}); await expect(page.locator('.trnt')).toHaveText('16 dic: Última con ayuda'); await toca(page, '[data-act="trnota"]'); await page.locator('#gdia').fill('Hombro cargado\nbajar peso'); await page.locator('#gnota').fill('Banco en el 3'); await hoja(page).locator('[data-ge="paso"]').fill('1,25'); await encaja(page, 'notas'); await toca(page, '.sheet .btn[data-sa="close"]');
  await expect(page.locator('.trnt')).toHaveText(['Fija: Banco en el 3', 'Hoy: Hombro cargado\nbajar peso', '16 dic: Última con ayuda']); await encaja(page, 'con notas'); await mas(page, 'kg', 1.25); await expect(caja(page, 'kg')).toHaveValue('81,25');
  await toca(page, '[data-act="trmin"]'); await expect(page.locator('.ex').first()).toContainText('Nota fija: Banco en el 3'); await expect(page.locator('.ex').first()).toContainText('Nota: Hombro cargado'); await expect(page.locator('.ex').first()).toContainText('Nota: Última con ayuda');
  /* la fija también se edita en Biblioteca, y se guarda con el botón */
  await pestana(page, 'biblioteca'); await page.locator('#q').fill('Press banca'); await toca(page, '[data-act="editex"]'); await expect(page.locator('#gnota')).toHaveValue('Banco en el 3'); await page.locator('#gnota').fill('Banco en el 4'); await hoja(page).locator('[data-ge="rest"][data-q="m"]').fill('2'); await encaja(page, 'ficha del ejercicio'); await cierra(page); await toca(page, '[data-act="editex"]'); await expect(page.locator('#gnota'), 'cerrar sin guardar no cambia nada').toHaveValue('Banco en el 3'); await page.locator('#gnota').fill('Banco en el 4'); await toca(page, '[data-sa="esave"]');
  const d = await alGuardar(page, x => x.cfg.gym.ex.e15?.nota === 'Banco en el 4'); expect(d.cfg.gym.ex).toEqual({e15: {paso: 1.25, nota: 'Banco en el 4'}}); expect(lista(d)[0].nota).toBe('Hombro cargado\nbajar peso');
});
test('serie vacía: se proponen los valores y se guardan al marcarla', async ({page}) => {
  const d0 = datos(); d0.weeks[LUNES].days[2].rows[0].s.forEach(t => { t.kg = t.reps = ''; }); await entrena(page, {datos: d0});
  await expect(page.locator('#trpl')).toHaveText('Sin programar. En gris, lo de la última vez: se guarda al marcarla.'); await expect(caja(page, 'kg')).toHaveValue('80'); await expect(caja(page, 'reps')).toHaveValue('6'); await mas(page, 'reps', 1); await expect(page.locator('#trpl')).toContainText('Sin programar'); await hecha(page);
  await expect(page.locator('#trpl')).toContainText('En gris, lo de la serie anterior'); await expect(caja(page, 'reps')).toHaveValue('7'); await hecha(page); const d = await alGuardar(page, x => x.weeks[LUNES].days[2].rows[0].s[1].done); expect(lista(d)[0].s.map(t => [t.kg, t.reps, t.done, t.p])).toEqual([[80, 7, true, null], [80, 7, true, null], ['', '', false, undefined]]);
});
test('escribir con coma, valores raros, desmarcar, añadir y quitar series', async ({page}) => {
  await entrena(page); await caja(page, 'kg').fill('82,5'); await caja(page, 'reps').focus(); await expect(caja(page, 'kg')).toHaveValue('82,5'); await caja(page, 'kg').fill('abc'); await caja(page, 'reps').focus(); await expect(caja(page, 'kg')).toHaveValue('82,5'); await caja(page, 'rpe').fill('14'); await caja(page, 'reps').focus(); await expect(caja(page, 'rpe')).toHaveValue('10');
  await toca(page, '[data-act="tresc"]'); await expect(page.locator('.trsc')).toHaveText('RIR'); await toca(page, '[data-act="tropt"][data-v="1"]'); await expect(caja(page, 'rir')).toHaveValue('1'); await toca(page, '[data-act="tropt"][data-v="1"]'); await expect(caja(page, 'rir')).toHaveValue(''); await toca(page, '[data-act="tresc"]');
  await hecha(page); await toca(page, '[data-act="trset"][data-j="0"]'); await expect(page.locator('#train .trok')).toHaveText('Siguiente serie'); await toca(page, '[data-act="trundo"]'); await expect(page.locator('#train .trok')).toHaveText('Serie hecha'); await hecha(page);
  await toca(page, '[data-act="tradd"]'); await donde(page, 'Press banca', 'Serie 4 de 4'); await expect(page.locator('#trpl')).toContainText('Sin programar'); await toca(page, '[data-act="trsm"]'); await encaja(page, 'opciones de la serie'); await toca(page, '[data-sa="sdel"]'); await donde(page, 'Press banca', 'Serie 3 de 3');
  /* volver a lo programado */
  await toca(page, '[data-act="trset"][data-j="0"]'); await toca(page, '[data-act="trsm"]'); await expect(hoja(page)).toContainText('Volver a lo programado80 kg × 6'); await encaja(page, 'opciones con plan'); await toca(page, '[data-sa="splan"]'); await expect(caja(page, 'kg')).toHaveValue('80'); await expect(caja(page, 'rpe')).toHaveValue('');
});
test('ejercicios de distancia: metros, tiempo y carga', async ({page}) => {
  await abre(page, {hoy: '2026-12-25T10:00:00'}); await toca(page, '[data-act="train"]'); await donde(page, 'SkiErg', 'Serie 1 de 2'); await expect(page.locator('.tro')).toHaveText('Última vez, 18 dic: 2 × 1000 m en 4:00'); await caja(page, 'time', 'm').fill('3'); await caja(page, 'time', 's').fill('75'); await caja(page, 'dist').focus(); await expect(caja(page, 'time', 'm')).toHaveValue('4'); await expect(caja(page, 'time', 's')).toHaveValue('15');
  await caja(page, 'time', 'm').fill('3'); await caja(page, 'time', 's').fill('55'); await encaja(page, 'distancia'); await hecha(page); await expect(page.locator('.trk')).toContainText('Mejor tiempo en 1000 m: 3:55 (antes 4:00)'); await toca(page, '[data-act="trex"][data-v="1"]'); await donde(page, 'Sled Push', 'Serie 1 de 1'); await expect(page.locator('.trv .trc')).toHaveCount(3); await mas(page, 'kg', 2.5); await encaja(page, 'distancia con carga'); await hecha(page);
  const d = await alGuardar(page, x => x.weeks[LUNES].days[4].rows[1].s[0].done); expect(lista(d, 4)[0].s[0]).toEqual({kg: '', reps: '', rpe: '', rir: '', dist: 1000, time: 235, done: true, p: {dist: 1000}}); expect(lista(d, 4)[1].s[0].p).toEqual({dist: 50, kg: 100}); expect(lista(d, 4)[1].s[0].kg).toBe(102.5);
});
test('marcar desde la semana: descanso en la barra, sin abrir la pantalla', async ({page}) => {
  const d0 = datos(); d0.cfg.v = 5; d0.cfg.gym = {ex: {e15: {rest: 90}}}; await abre(page, {datos: d0}); await expect(page.locator('.ex').first()).toContainText('descanso 1:30'); await toca(page, '[data-act="sdone"]'); await expect(page.locator('#trbar')).toContainText('Press banca'); await expect(page.locator('#trbar [data-clk]')).toHaveText('1:30'); await encaja(page, 'barra de descanso');
  await toca(page, '#trbar [data-act="trmore"]'); await pasa(page, 106); await expect(page.locator('#trbar')).toContainText('Descanso terminado'); await toca(page, '#trbar [data-act="trskip"]'); await expect(page.locator('#trbar')).toBeEmpty();
  /* un ejercicio sin descanso puesto no enseña nada, y otro día tampoco */
  await page.locator('.ex').nth(1).locator('[data-act="sdone"]').first().tap(); await expect(page.locator('#trbar')).toBeEmpty(); await toca(page, '[data-act="wprev"]'); await page.locator('[data-act="sdone"]').first().tap(); await page.locator('[data-act="sdone"]').first().tap(); await expect(page.locator('#trbar')).toBeEmpty();
});
test('aviso al terminar el descanso: suena y vibra una vez, y no si se vuelve tarde', async ({page}) => {
  await page.addInitScript(() => {
    window.avisos = {sonido: 0, vibra: 0}; Object.defineProperty(navigator, 'vibrate', {configurable: true, value: () => { window.avisos.vibra++; return true; }});
    const nada = () => {}, C = class { constructor() { this.state = 'running'; this.currentTime = 0; } createOscillator() { window.avisos.sonido++; return {frequency: {}, connect: nada, start: nada, stop: nada}; } createGain() { return {gain: {setValueAtTime: nada, exponentialRampToValueAtTime: nada}, connect: nada}; } resume() { this.state = 'running'; return Promise.resolve(); } suspend() { this.state = 'suspended'; return Promise.resolve(); } };
    window.AudioContext = window.webkitAudioContext = C;
  });
  const avisos = () => page.evaluate(() => window.avisos); await entrena(page); await ponDescanso(page, 1); await hecha(page); await pasa(page, 58); expect(await avisos()).toEqual({sonido: 0, vibra: 0}); await pasa(page, 3); expect(await avisos()).toEqual({sonido: 3, vibra: 1}); await pasa(page, 30); expect(await avisos()).toEqual({sonido: 3, vibra: 1});
  await hecha(page); await bloquea(page, 5 * MIN); await expect(descanso(page)).toHaveText('+4:00'); expect((await avisos()).sonido, 'al volver tarde no suena').toBe(3);
  /* se puede quitar en Ajustes */
  await toca(page, '[data-act="trmin"]'); await pestana(page, 'biblioteca'); await toca(page, '[data-act="extab"][data-v="aju"]'); await toca(page, '[data-act="gymset"][data-v="son"]'); await toca(page, '[data-act="gymset"][data-v="vib"]'); await encaja(page, 'ajustes'); await toca(page, '#trbar [data-act="tropen"]'); await hecha(page); await pasa(page, 61); expect(await avisos()).toEqual({sonido: 3, vibra: 1});
});
test('pantalla encendida: solo si se activa y solo mientras se entrena', async ({page}) => {
  await page.addInitScript(() => { window.luz = []; Object.defineProperty(navigator, 'wakeLock', {configurable: true, value: {request: async t => { window.luz.push('pide ' + t); return {addEventListener() {}, release: async () => { window.luz.push('suelta'); }}; }}}); });
  await entrena(page); await hecha(page); expect(await page.evaluate(() => window.luz)).toEqual([]); await toca(page, '[data-act="trmin"]'); await pestana(page, 'biblioteca'); await toca(page, '[data-act="extab"][data-v="aju"]'); await toca(page, '[data-act="gymset"][data-v="luz"]'); await toca(page, '#trbar [data-act="tropen"]'); await expect.poll(() => page.evaluate(() => window.luz)).toEqual(['pide screen']); await toca(page, '[data-act="trmin"]'); await expect.poll(() => page.evaluate(() => window.luz)).toEqual(['pide screen', 'suelta']);
});
test('abrir y cerrar «Entrenar ahora» sin tocar nada no guarda ni deja nada en marcha', async ({page}) => {
  await abre(page); const antes = JSON.stringify(await guardado(page)); await toca(page, '[data-act="train"]'); await pasa(page, 20); await toca(page, '[data-act="trex"][data-v="1"]'); await toca(page, '[data-act="trmin"]'); await pasa(page, 5); expect(JSON.stringify(await guardado(page))).toBe(antes); await expect(page.locator('#trbar')).toBeEmpty(); expect(await page.evaluate(() => localStorage.getItem('mesociclo.entreno'))).toBe(null);
});
test('retomar una sesión terminada suma el tiempo y no la pausa', async ({page}) => {
  await entrena(page); await pasa(page, 30 * MIN); await hecha(page); await toca(page, '#train [data-act="trend"]'); await toca(page, '[data-sa="trsave"]'); await bloquea(page, 90 * MIN); await toca(page, '[data-act="train"]'); await expect(page.locator('#trel')).toHaveText('30 min · 1 de 9 series'); await donde(page, 'Press banca', 'Serie 2 de 3'); await pasa(page, 10 * MIN); await hecha(page);
  await toca(page, '#train [data-act="trend"]'); await expect(hoja(page).locator('[data-gr="time"]')).toHaveValue('40'); await hoja(page).locator('[data-gr="time"]').fill('42'); await hoja(page).locator('[data-gr="rpe"]').fill('6,5'); await expect(hoja(page).locator('#gload')).toHaveText('Carga 273 (RPE × minutos)'); await toca(page, '[data-sa="trsave"]'); await expect(page.locator('#main [data-gr="time"]')).toHaveValue('42');
  /* en la semana se corrige escribiendo */
  await page.locator('#main [data-gr="rpe"]').fill('8'); await expect(page.locator('#main #gload')).toHaveText('Carga 336 (RPE × minutos)'); const d = await alGuardar(page, x => x.weeks[LUNES].days[2].ses[0].real.rpe === 8); expect(d.weeks[LUNES].days[2].ses[0].real.time).toBe(42 * MIN);
});
test('entrenar pasada la medianoche: se guarda en el día en que se empezó y, al terminar, es el que se ve', async ({page}) => {
  await entrena(page, {hoy: '2026-12-23T23:50:00'}); await hecha(page); await bloquea(page, 15 * MIN); await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await donde(page, 'Press banca', 'Serie 2 de 3'); await hecha(page); await toca(page, '#train [data-act="trend"]'); await toca(page, '[data-sa="trrpe"][data-v="7"]'); await toca(page, '[data-sa="trsave"]'); await expect(page.locator('#main [data-gr="rpe"]')).toHaveValue('7'); await expect(page.locator('#main [data-gr="time"]')).toHaveValue('15');
  const d = await alGuardar(page, x => x.weeks[LUNES].days[2].ses); expect(lista(d)[0].s.map(t => t.done)).toEqual([true, true, false]); expect(d.weeks[LUNES].days[3].ses).toBe(undefined);
});
test('dos sesiones el mismo día: se entrena la elegida', async ({page}) => {
  const d0 = datos(); d0.weeks[LUNES].v = 2; d0.cfg.v = 4; d0.weeks[LUNES].days[2].ses = [{...CASO(), id: 'c1', mom: 'am'}, {id: 'g', k: 'gym', mom: ''}, {id: 'c2', k: 'gym', mom: 'pm', type: 'Brazo', rows: [{ex: 'e8', s: [{kg: 14, reps: 10, rpe: '', rir: '', dist: '', time: '', done: false}]}]}];
  await abre(page, {datos: d0}); await expect(page.locator('[data-act="train"]')).toHaveCount(0); await toca(page, '.sesb', 2); await toca(page, '[data-act="train"]'); await expect(page.locator('.trn b')).toHaveText('Brazo'); await donde(page, 'Curl de bíceps con mancuerna', 'Serie 1 de 1'); await hecha(page); await expect(page.locator('#train .trok')).toHaveText('Terminar sesión'); await toca(page, '#train .trok'); await toca(page, '[data-sa="trrpe"][data-v="5"]'); await toca(page, '[data-sa="trsave"]');
  const d = await alGuardar(page, x => x.weeks[LUNES].days[2].ses[2].real), l = d.weeks[LUNES].days[2]; expect(l.ses[2].real.rpe).toBe(5); expect(l.ses[2].rows[0].s[0].done).toBe(true); expect(l.ses[1]).toEqual({id: 'g', k: 'gym', mom: ''}); expect(l.rows).toEqual(datos().weeks[LUNES].days[2].rows); await expect(page.locator('.sesb').nth(2).locator('svg')).toHaveCount(1);
});
test('entrenar otro día desde el menú, y copiar partiendo de lo programado', async ({page}) => {
  await abre(page, {hoy: '2026-12-24T09:00:00'}); await toca(page, '.dp[data-i="2"]'); await expect(page.locator('[data-act="train"]')).toHaveCount(0); await toca(page, '[data-act="daymenu"]'); await encaja(page, 'menú del día'); await toca(page, '[data-sa="strain"]'); await expect(page.locator('.trn b')).toHaveText('Torso · 23 dic'); await mas(page, 'kg', -2.5); await hecha(page); await toca(page, '#train [data-act="trend"]'); await toca(page, '[data-sa="trsave"]');
  await pestana(page, 'plan'); await page.locator('[data-act="wmenu"][data-k="2026-12-28"]').tap(); await toca(page, '[data-sa="wcopy"]'); await expect(hoja(page)).toContainText('Partir de'); await encaja(page, 'copiar semana'); await toca(page, '[data-sa="cpfrom"][data-v="1"]'); await toca(page, '[data-sa="docopy"]'); let d = await alGuardar(page, x => x.weeks['2026-12-28']); expect(d.weeks['2026-12-28'].days[2].rows[0].s.map(t => [t.kg, t.done, t.p])).toEqual([[80, false, undefined], [80, false, undefined], [80, false, undefined]]);
  await page.locator('[data-act="wmenu"][data-k="2026-12-28"]').tap(); await toca(page, '[data-sa="wcopy"]'); await toca(page, '[data-sa="docopy"]'); d = await alGuardar(page, x => x.weeks['2026-12-28'].days[2].rows[0].s[0].kg === 77.5); expect(d.weeks['2026-12-28'].days[2].ses).toBe(undefined);
});
for (const [w, h] of [[390, 664], [375, 553], [360, 640], [320, 568]]) test(`se maneja con el pulgar en ${w} × ${h}`, async ({page}) => {
  await page.setViewportSize({width: w, height: h}); await entrena(page); await ponDescanso(page, 3); await hecha(page); await encaja(page, 'entrenar');
  const m = await page.evaluate(() => ['.trok', '.trs', '.trq', '[data-tr="kg"]', '[data-act="trstep"]', '.trz', '[data-act="trex"]', 'h1', '.trr .nb', '.trops button:last-child'].map(q => { const b = document.querySelector('#train ' + q).getBoundingClientRect(), x = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return [q, b.top >= 0 && b.bottom <= innerHeight && !!x && !!x.closest(q + ',.trq,.trs,.trz,.trr'), Math.round(b.height)]; }));
  expect(m.filter(x => !x[1]), 'a la vista sin desplazar').toEqual([]); const alto = q => m.find(x => x[0] === q)[2]; expect(alto('.trok')).toBeGreaterThanOrEqual(52); expect(alto('[data-act="trstep"]')).toBeGreaterThanOrEqual(42);
  /* detrás no se puede desplazar la página */
  expect(await page.evaluate(() => [document.body.classList.contains('lock'), document.querySelector('#app').inert])).toEqual([true, true]);
});
