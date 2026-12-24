// Pruebas en pantalla de móvil (390 × 844), en claro y oscuro, con Chrome y con el motor de Safari.
import {defineConfig} from '@playwright/test';
/* con otro puerto se pueden lanzar varios grupos de pruebas a la vez */
const PUERTO = +(process.env.PUERTO_PANTALLA || 5067), movil = {viewport: {width: 390, height: 844}, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'es-ES', timezoneId: 'Europe/Madrid', baseURL: 'http://127.0.0.1:' + PUERTO};
const proyecto = (name, navegador, colorScheme) => ({name, use: {...movil, ...navegador, colorScheme}});
export default defineConfig({
  testDir: '.', outputDir: '../../test-results/pantalla' + (PUERTO === 5067 ? '' : '-' + PUERTO), fullyParallel: true, workers: 4, timeout: 45000, reporter: [['list']], expect: {timeout: 5000},
  use: {actionTimeout: 6000, screenshot: 'only-on-failure'},
  webServer: {command: 'node ../servidor.mjs', url: 'http://127.0.0.1:' + PUERTO + '/', env: {PUERTO: String(PUERTO)}, reuseExistingServer: false},
  projects: [
    proyecto('chrome-claro', {channel: 'chrome'}, 'light'), proyecto('chrome-oscuro', {channel: 'chrome'}, 'dark'),
    proyecto('safari-claro', {browserName: 'webkit'}, 'light'), proyecto('safari-oscuro', {browserName: 'webkit'}, 'dark'),
  ],
});
