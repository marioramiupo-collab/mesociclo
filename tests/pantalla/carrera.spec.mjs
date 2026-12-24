import {test, expect, abrir, toca, pestana, encaja, casilla, tramo, programaCaso, totales, esperaGuardar, guardado, antiguos} from './ayuda.mjs';
import {LUNES} from '../datos.mjs';

const dia = (page, i) => toca(page, `.dp[data-i="${i}"]`);
const nuevaCarrera = async page => { await dia(page, 2); await toca(page, '[data-act="addses"][data-v="run"]'); };

test('programar, registrar y recargar el caso de prueba', async ({page}) => {
  await abrir(page); await nuevaCarrera(page); await programaCaso(page);
  expect(await totales(page, '#rtot')).toBe('7,6 | 39:12 | 5:09 | 274'); await expect(page.locator('#rmiss')).toBeHidden();
  await encaja(page, 'editor'); await toca(page, '[data-sa="runsave"]');
  await expect(page.locator('.sheet')).toHaveCount(0); expect(await totales(page, '.card.run .wsum')).toBe('7,6 | 39:12 | 5:09 | 274');
  await expect(page.locator('.card.run .nm').first()).toContainText('8 × 400 m'); await expect(page.locator('.dp[data-i="2"] i')).toHaveText('INT');
  /* registro: se guarda al escribir */
  await page.locator('[data-real="dist"]').fill('7,55'); await page.locator('[data-real="time"][data-q="m"]').fill('40'); await page.locator('[data-real="time"][data-q="s"]').fill('5');
  await page.locator('[data-real="hr"]').fill('162'); await page.locator('[data-real="rpe"]').fill('7,5'); await page.locator('#rnota').fill('Viento en contra\ny lluvia');
  await expect(page.locator('#rcmp')).toContainText('7,55 km'); await expect(page.locator('#rcmp')).toContainText('40:05'); await expect(page.locator('#rcmp')).toContainText('301'); await encaja(page, 'realizado');
  const d = await esperaGuardar(page, x => x.weeks[LUNES].days[2].ses?.[0].real?.nota), s = d.weeks[LUNES].days[2].ses[0];
  expect(s.real).toEqual({dist: 7550, time: 2405, hr: 162, rpe: 7.5, nota: 'Viento en contra\ny lluvia'});
  expect(s.plan).toEqual([{t: 'cal', p: p(2000, 360)}, {t: 'rep', n: 8, p: p(400, 240), r: p(200, 360), rf: false}, {t: 'vc', p: p(1000, 360)}]);
  await page.reload(); await page.waitForSelector('.days'); await dia(page, 2);
  await expect(page.locator('[data-real="dist"]')).toHaveValue('7,55'); await expect(page.locator('[data-real="time"][data-q="s"]')).toHaveValue('05'); await expect(page.locator('#rnota')).toHaveValue('Viento en contra\ny lluvia');
});
const p = (val, a) => ({by: 'dist', val, ob: 'pace', a, b: '', est: ''});

test('el editor avisa de lo que falta y responde mientras se escribe', async ({page}) => {
  await abrir(page); await nuevaCarrera(page); await toca(page, '[data-sa="newrun"][data-v="umbral"]');
  await expect(page.locator('#rmiss'), 'sin escribir nada no avisa').toBeHidden(); expect(await totales(page, '#rtot')).toBe('– | – | – | –'); await casilla(page, 0, 'p', 'val').fill('2'); await expect(page.locator('#rmiss')).toContainText('a 1 bloque le falta'); await casilla(page, 0, 'p', 'val').fill('');
  await toca(page, '[data-sa="rbopen"][data-b="1"]');
  const menos = page.locator('[data-sa="rbn"][data-v="-1"]'); await expect(menos).toBeDisabled();
  await casilla(page, 1, '', 'n').fill('3'); await expect(menos).toBeEnabled(); await expect(page.locator('#rrec')).toHaveText('Se cuentan 2 recuperaciones: tras la última repetición no hay.');
  await toca(page, '[data-sa="rbn"][data-v="1"]'); await expect(casilla(page, 1, '', 'n')).toHaveValue('4');
  /* por tiempo y con FC: hace falta un ritmo estimado para saber la distancia */
  await toca(page, '[data-sa="runit"][data-k="p"][data-v="t"]'); await casilla(page, 1, 'p', 'val', 'm').fill('10'); await toca(page, '[data-sa="rob"][data-k="p"][data-v="hr"]');
  await casilla(page, 1, 'p', 'a').fill('160'); await casilla(page, 1, 'p', 'b').fill('168'); await toca(page, '[data-sa="rbrec"]'); await toca(page, '[data-sa="rbopen"][data-b="0"]'); await toca(page, '[data-sa="rbdel"][data-b="0"]');
  await toca(page, '[data-sa="rbopen"][data-b="1"]'); await toca(page, '[data-sa="rbdel"][data-b="1"]'); await expect(page.locator('#bk0')).toHaveText('4 × 10 min a 160–168 ppm');
  expect(await totales(page, '#rtot')).toBe('– | 40:00 | – | –'); await expect(page.locator('#rmiss')).toContainText('a 1 bloque le falta');
  await toca(page, '[data-sa="rbopen"][data-b="0"]'); await casilla(page, 0, 'p', 'est', 'm').fill('4'); await casilla(page, 0, 'p', 'est', 's').fill('30'); await page.locator('#rr').fill('8');
  expect(await totales(page, '#rtot')).toBe('8,89 | 40:00 | 4:30 | 320'); await encaja(page, 'editor con FC');
  /* cambiar de objetivo y volver no pierde lo escrito */
  await toca(page, '[data-sa="rob"][data-k="p"][data-v="rpe"]'); await toca(page, '[data-sa="rob"][data-k="p"][data-v="hr"]'); await expect(casilla(page, 0, 'p', 'a')).toHaveValue('160');
  /* 75 segundos se reparten al salir de la casilla */
  await toca(page, '[data-sa="rbrec"]'); await toca(page, '[data-sa="runit"][data-k="r"][data-v="t"]'); await casilla(page, 0, 'r', 'val', 's').fill('75'); await page.locator('#rr').focus();
  await expect(casilla(page, 0, 'r', 'val', 'm')).toHaveValue('1'); await expect(casilla(page, 0, 'r', 'val', 's')).toHaveValue('15');
});
test('salir del editor pregunta si hay cambios, y si la página se cierra se recuperan', async ({page}) => {
  await abrir(page); await nuevaCarrera(page); await toca(page, '[data-sa="newrun"][data-v="rodaje"]'); await toca(page, '.rfoot [data-sa="close"]'); await expect(page.locator('.sheet')).toHaveCount(0);
  await toca(page, '[data-act="addses"][data-v="run"]'); await toca(page, '[data-sa="newrun"][data-v="rodaje"]'); await tramo(page, 0, 'p', {val: '12,5', ritmo: [5, 30]});
  await toca(page, '.rfoot [data-sa="close"]'); await expect(page.locator('.sheet h2')).toContainText('Descartar cambios'); await toca(page, '.sheet .opt', 0); await expect(casilla(page, 0, 'p', 'val')).toHaveValue('12,5');
  await page.reload(); await expect(page.locator('.sheet h2')).toContainText('Nueva carrera'); await expect(casilla(page, 0, 'p', 'val')).toHaveValue('12,5'); await expect(casilla(page, 0, 'p', 'a', 's')).toHaveValue('30');
  await toca(page, '[data-sa="runsave"]'); await esperaGuardar(page, d => d.weeks[LUNES].days[2].ses?.[0].plan[0].p.val === 12500);
  await page.reload(); await page.waitForSelector('.days'); await expect(page.locator('.sheet')).toHaveCount(0);
});
test('gimnasio y carrera el mismo día: momento, orden, cambio de sesión y quitar', async ({page}) => {
  await abrir(page); await dia(page, 0); const antes = await page.locator('.ex').count(); await toca(page, '.btn[data-act="addses"]'); await programaCaso(page); await toca(page, '[data-sa="runsave"]');
  const chips = page.locator('.sesb:not(.add)'); await expect(chips).toHaveCount(2); await expect(chips.nth(1)).toHaveAttribute('aria-pressed', 'true'); expect(await page.evaluate(() => scrollY)).toBe(0);
  await expect(page.locator('.dp[data-i="0"] em')).toHaveText(['TOR', 'INT']); await encaja(page, 'dos sesiones');
  await toca(page, '[data-act="daymenu"]'); await encaja(page, 'menú de la carrera'); await toca(page, '[data-sa="smom"][data-v="am"]'); await toca(page, '.sheet h2 [data-sa="close"]');
  await expect(chips.nth(0)).toContainText('Intervalos'); await expect(chips.nth(0)).toContainText('Mañana');
  await chips.nth(1).tap(); expect(await page.locator('.ex').count()).toBe(antes); await toca(page, '[data-act="daymenu"]'); await toca(page, '[data-sa="smom"][data-v="pm"]'); await toca(page, '.sheet h2 [data-sa="close"]'); await expect(chips.nth(1)).toContainText('Tarde');
  /* un segundo gimnasio y marcar una serie en él no toca el primero */
  await toca(page, '.sesb.add'); await toca(page, '[data-sa="newgym"][data-v="Brazo"]'); await expect(chips).toHaveCount(3); await page.locator('.sr input[data-f="kg"]').first().fill('12,5'); await page.locator('.sr input[data-f="reps"]').first().fill('10'); await toca(page, '[data-act="sdone"]');
  const d = await esperaGuardar(page, x => x.weeks[LUNES].days[0].ses?.find(s => s.type === 'Brazo')?.rows?.[0].s[0].done), l = d.weeks[LUNES].days[0];
  expect(l.type).toBe('Torso'); expect(JSON.stringify(l.rows)).toBe(JSON.stringify(antiguos().weeks[LUNES].days[0].rows)); expect(l.ses.map(s => s.id === 'g' ? 'g' : s.type || s.tipo)).toEqual(['intervalos', 'Brazo', 'g']); await encaja(page, 'tres sesiones');
  await toca(page, '[data-act="daymenu"]'); await toca(page, '[data-sa="sesdel"]'); await toca(page, '.sheet .opt.danger'); await expect(chips).toHaveCount(2);
});
test('copiar una carrera a otros días y a otra semana', async ({page}) => {
  await abrir(page); await nuevaCarrera(page); await programaCaso(page); await toca(page, '[data-sa="runsave"]'); await toca(page, '[data-act="realplan"]');
  await toca(page, '[data-act="daymenu"]'); await toca(page, '[data-sa="sescopy"]'); await expect(page.locator('[data-sa="cpgo"]')).toBeDisabled(); await toca(page, '[data-sa="cpday"][data-v="4"]'); await toca(page, '[data-sa="cpwk"][data-v="1"]'); await toca(page, '[data-sa="cpday"][data-v="1"]');
  await expect(page.locator('.sheet')).toContainText('2 días elegidos'); await encaja(page, 'copiar'); await toca(page, '[data-sa="cpgo"]');
  const d = await esperaGuardar(page, x => x.weeks['2026-12-28']?.days[1].ses), a = d.weeks[LUNES].days;
  expect(a[4].ses.map(s => s.k)).toEqual(['gym', 'run']); expect(a[4].ses[1].real).toBe(null); expect(a[2].ses[0].real.dist).toBe(7600); expect(d.weeks['2026-12-28'].days[1].ses[0].plan).toEqual(a[2].ses[0].plan);
});
test('plantillas y zonas propias', async ({page}) => {
  await abrir(page); await nuevaCarrera(page); await programaCaso(page); await page.locator('#rn').fill('Series cortas'); await toca(page, '[data-sa="runsave"]'); await toca(page, '[data-act="daymenu"]'); await toca(page, '[data-sa="sestpl"]');
  await pestana(page, 'biblioteca'); await toca(page, '[data-act="extab"][data-v="car"]'); await expect(page.locator('.li')).toContainText('Intervalos · 7,6 km · 39:12'); await encaja(page, 'plantillas');
  await toca(page, '[data-act="edittpl"]'); await expect(page.locator('#rm')).toHaveCount(0); await page.locator('#rn').fill('Series 400'); await encaja(page, 'editar plantilla'); await toca(page, '[data-sa="runsave"]');
  /* zonas: vacías hasta que se escriben */
  await toca(page, '[data-act="extab"][data-v="aju"]'); await expect(page.locator('.card.zn [data-zn]')).toHaveCount(0); await toca(page, '[data-act="zadd"][data-v="pace"]');
  await page.locator('[data-zn="pace"][data-f="n"]').fill('Z4'); for (const [f, m, s] of [['a', 3, 50], ['b', 4, 10]]) { await page.locator(`[data-zn="pace"][data-f="${f}"][data-q="m"]`).fill(String(m)); await page.locator(`[data-zn="pace"][data-f="${f}"][data-q="s"]`).fill(String(s)); }
  await toca(page, '[data-act="zadd"][data-v="hr"]'); await page.locator('[data-zn="hr"][data-f="n"]').fill('Zona 2 larga'); await page.locator('[data-zn="hr"][data-f="a"]').fill('140'); await page.locator('[data-zn="hr"][data-f="b"]').fill('152'); await encaja(page, 'zonas');
  await esperaGuardar(page, d => d.cfg.run.zones.hr[0]?.b === 152); await pestana(page, 'semana'); await expect(page.locator('.zt')).toHaveText('Z4');
  /* usar la plantilla en otro día y elegir una zona como objetivo */
  await dia(page, 6); await toca(page, '[data-act="addses"][data-v="run"]'); await encaja(page, 'añadir carrera con plantillas'); await toca(page, '[data-sa="usetpl"]'); await expect(page.locator('.card.run .nm').first()).toContainText('Series 400');
  await toca(page, '.btn[data-act="runedit"]'); await toca(page, '[data-sa="rbopen"][data-b="0"]'); await toca(page, '[data-sa="rob"][data-v="hr"]'); await toca(page, '[data-sa="rzone"]'); await expect(page.locator('#bk0')).toHaveText('2 km a 140–152 ppm'); await encaja(page, 'editor con zonas');
  await toca(page, '[data-sa="runsave"]'); const d = await esperaGuardar(page, x => x.weeks[LUNES].days[6].ses?.[0].plan[0].p.ob === 'hr'); expect(d.cfg.run.tpl[0].plan[0].p.ob).toBe('pace');
});
test('«Descanso» en un día con dos sesiones pregunta antes de borrar', async ({page}) => {
  await abrir(page); await dia(page, 1); await toca(page, '.btn[data-act="addses"]'); await programaCaso(page); await toca(page, '[data-sa="runsave"]'); await toca(page, '.sesb', 0); await toca(page, '[data-act="typeSheet"]'); await toca(page, '[data-sa="settype"][data-v="Descanso"]');
  await expect(page.locator('.sheet .opt')).toHaveText(['Quitar solo Pierna', 'Dejar el día libre y borrar las 2', 'Cancelar']); await toca(page, '.sheet .opt', 0);
  const d = await esperaGuardar(page, x => x.weeks[LUNES].days[1].type === 'Descanso'); expect(d.weeks[LUNES].days[1].ses.map(s => s.k)).toEqual(['run']);
});
test('abrir la app no escribe nada', async ({page}) => {
  await abrir(page); const a = JSON.stringify(await guardado(page)); for (const t of ['plan', 'progreso', 'progresiones', 'biblioteca', 'semana']) await pestana(page, t); await page.waitForTimeout(800);
  expect(JSON.stringify(await guardado(page))).toBe(a); expect(a).toBe(JSON.stringify(antiguos()));
});
