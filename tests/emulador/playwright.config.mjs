// Pruebas de guardado con Firebase simulado. Se lanzan con «npm run test:nube», que arranca y para el emulador.
import {defineConfig} from '@playwright/test';
const PUERTO = 5069, movil = {viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, locale: 'es-ES', timezoneId: 'Europe/Madrid', baseURL: 'http://127.0.0.1:' + PUERTO};
export default defineConfig({
  testDir: '.', outputDir: '../../test-results/nube', fullyParallel: true, workers: 3, timeout: 60000, reporter: [['list']], expect: {timeout: 5000}, use: {actionTimeout: 8000, screenshot: 'only-on-failure'},
  webServer: {command: 'node ../servidor.mjs', url: 'http://127.0.0.1:' + PUERTO + '/', env: {PUERTO: String(PUERTO)}, reuseExistingServer: false},
  projects: [{name: 'chrome', use: {...movil, channel: 'chrome'}}, {name: 'safari', use: {...movil, browserName: 'webkit'}}],
});
