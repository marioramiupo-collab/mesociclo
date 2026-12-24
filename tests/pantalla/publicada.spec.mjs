// El archivo que se publicaría, tal cual: carga, no lo bloquea su política de seguridad y pide iniciar sesión.
// Nada sale de este equipo: se corta toda conexión, también con el proyecto real.
import {test, expect} from '@playwright/test';
import {execFileSync} from 'node:child_process';

test('public/index.html corresponde a src/ y arranca hasta el inicio de sesión', async ({page, context}) => {
  execFileSync(process.execPath, ['tools/build.mjs', '--comprobar'], {cwd: new URL('../../', import.meta.url)});
  const errores = [], fuera = []; page.on('pageerror', e => errores.push(e.message));
  await context.route(u => u.hostname !== '127.0.0.1', r => { fuera.push(new URL(r.request().url()).hostname); return r.abort(); });
  await page.addInitScript(() => { window.__csp = []; addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI)); });
  const r = await page.goto('/publicada'); expect(r.headers()['content-security-policy']).toContain("frame-ancestors 'none'"); expect(r.headers()['x-frame-options']).toBe('DENY');
  await expect(page.locator('#fbgo')).toHaveText('Entrar con Google'); expect(await page.evaluate(() => window.FB_CFG.projectId)).toBe('mesociclo-app-92804'); expect(await page.evaluate(() => window.FB_EMU)).toBe(undefined);
  expect(await page.evaluate(() => window.__csp)).toEqual([]); expect(errores).toEqual([]); /* apis.google.com: en Safari, Firebase prepara la ventana de Google nada más abrir, igual que en la versión de antes */
  expect(fuera.filter(h => !/^(fonts\.(googleapis|gstatic)|apis\.google)\.com$/.test(h))).toEqual([]);
});
test('un script cambiado sin volver a montar lo bloquea el navegador', async ({page, context}) => {
  await context.route(u => u.hostname !== '127.0.0.1', r => r.abort());
  await page.route('**/publicada', async r => { const x = await r.fetch(); await r.fulfill({response: x, body: (await x.text()).replace('initStore();\n})();', 'initStore();window.__intruso=1;\n})();')}); });
  await page.goto('/publicada'); await page.waitForTimeout(500); expect(await page.evaluate(() => window.__intruso)).toBe(undefined); await expect(page.locator('#fbgo')).toHaveCount(0);
});
