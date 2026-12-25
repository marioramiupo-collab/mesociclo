// Exactamente lo que se publicaría: los archivos de public/, tal cual, con las cabeceras de firebase.json. Sin conexión a la cuenta
import {readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {test, expect} from '@playwright/test';
import {RAIZ} from '../../tools/build.mjs';
import {web} from '../web.mjs';

const publica = async (cambia = f => f) => web(cambia(Object.fromEntries(readdirSync(join(RAIZ, 'public')).map(n => [n, readFileSync(join(RAIZ, 'public', n))]))));
test('la app publicada abre, pide entrar con Google, se guarda para usarla sin conexión y no hay ningún bloqueo de seguridad', async ({page, context}) => {
  const w = await publica(), errores = [], fuera = [];
  page.on('pageerror', e => errores.push(e.message));
  /* se corta toda conexión con otros sitios, también con el proyecto real; solo pasan las letras. La biblioteca de Google ni se pide:
     con service worker, Safari no deja cortar esa petición desde aquí */
  await context.addInitScript(() => Object.defineProperty(Window.prototype, 'gapi', {configurable: true, get: () => ({load: (n, o) => o.ontimeout()}), set() {}}));
  await context.route(u => u.hostname !== '127.0.0.1' && u.hostname !== 'fonts.gstatic.com', r => { fuera.push(new URL(r.request().url()).hostname); return r.abort(); });
  await page.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI)); });
  const r = await page.goto(w.url); expect(r.headers()['content-security-policy']).toContain("frame-ancestors 'none'"); expect(r.headers()['x-frame-options']).toBe('DENY');
  await expect(page.locator('#fbgo')).toHaveText('Entrar con Google'); expect(await page.evaluate(() => window.FB_CFG.projectId)).toBe('mesociclo-app-92804'); expect(await page.evaluate(() => window.FB_EMU)).toBe(undefined);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), {timeout: 15000}).toBe(true);
  w.pon('apagada'); await page.reload(); await expect(page.locator('#fbgo')).toHaveText('Entrar con Google');
  expect(await page.evaluate(() => window.__csp)).toEqual([]); expect(errores).toEqual([]);
  expect(fuera).toEqual([]); w.cierra();
});
test('un script cambiado sin volver a montar lo bloquea el navegador', async ({page, context}) => {
  const w = await publica(f => ({...f, 'index.html': String(f['index.html']).replace('startSw();initStore();\n})();', 'startSw();initStore();window.__intruso=1;\n})();')})); expect(w.archivos['index.html']).toContain('__intruso');
  await context.route(u => u.hostname !== '127.0.0.1', r => r.abort());
  await page.goto(w.url); await page.waitForTimeout(500); expect(await page.evaluate(() => window.__intruso)).toBe(undefined); await expect(page.locator('#fbgo')).toHaveCount(0); w.cierra();
});
