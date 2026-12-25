// Carga la app en Node, sin navegador, para probar sus funciones. Sirve para la versión de src/ y para las cuatro de
// referencia (la que estaba en uso el 2-12-2026 y las de las fases 1 a 3), así se pueden comparar con los mismos datos.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {RAIZ, PARTES} from '../tools/build.mjs';

const lee = p => readFileSync(join(RAIZ, p), 'utf8');

/* elemento y navegador mínimos: lo justo para que el código se cargue y se puedan abrir hojas sin pintarlas. datos: lo que hay en
   localStorage, para abrir otra página en el mismo dispositivo; los avisos del navegador se mandan con emite() */
export function entorno(datos = new Map()) {
  const oyentes = {}, oye = (t, f) => { (oyentes[t] ||= []).push(f); };
  const el = () => ({innerHTML: '', textContent: '', className: '', value: '', dataset: {}, style: {}, classList: {add() {}, remove() {}, toggle() {}},
    querySelector: () => null, querySelectorAll: () => [], insertAdjacentHTML() {}, closest: () => null, setAttribute() {}, focus() {}, blur() {}});
  const raiz = el();
  /* como el del navegador: sus claves se pueden recorrer con Object.keys. Con lleno = true no deja guardar */
  const metodos = {getItem: k => datos.has(k) ? datos.get(k) : null, setItem: (k, v) => { if (localStorage.lleno) throw new Error('QuotaExceededError'); datos.set(k, String(v)); }, removeItem: k => { datos.delete(k); }, lleno: false};
  const localStorage = new Proxy(metodos, {ownKeys: () => [...datos.keys()], getOwnPropertyDescriptor: (o, k) => datos.has(k) ? {value: datos.get(k), enumerable: true, configurable: true} : undefined});
  const document = {addEventListener: oye, querySelector: () => raiz, querySelectorAll: () => [], getElementById: () => null, body: el(), createElement: el, activeElement: null, hidden: false};
  const window = {addEventListener: oye, scrollTo() {}, scrollY: 0, history: {back() {}, replaceState() {}}};
  return {window, document, localStorage, navigator: {}, location: {hash: '', reload() {}}, matchMedia: () => ({matches: false}), indexedDB: undefined, datos,
    emite: (t, e = {}) => (oyentes[t] || []).forEach(f => f(e)), setTimeout: () => 0, clearTimeout() {}}; /* sin reloj propio, los temporizadores no se disparan */
}

/* reloj que las pruebas pueden parar y mover: app.reloj.ahora = milisegundos (sin valor, la hora de verdad) */
function conReloj() {
  const reloj = {ahora: null}, t = () => reloj.ahora ?? Date.now();
  return {reloj, Fecha: class extends Date { constructor(...a) { if (a.length) super(...a); else super(t()); } static now() { return t(); } }};
}

/* e: el mismo «navegador» de otra página, para probar una recarga */
function ejecutar(codigo, nombres, e = entorno()) {
  const {reloj, Fecha} = conReloj();
  const claves = ['window', 'document', 'localStorage', 'navigator', 'location', 'matchMedia', 'indexedDB', 'setTimeout', 'clearTimeout', 'Date'];
  const f = new Function(...claves, "'use strict';\n" + codigo + '\nreturn {' + nombres.map(n => n + ':typeof ' + n + "==='undefined'?undefined:" + n).join(',') + '};');
  const app = f(e.window, e.document, e.localStorage, e.navigator, e.location, e.matchMedia, e.indexedDB, e.setTimeout, e.clearTimeout, Fecha);
  return Object.assign(app, {datos: e.datos, entorno: e, reloj});
}

const COMUNES = ['state', 'ui', 'store', 'defaultCfg', 'sanitizeCfg', 'sanitizeWeek', 'sanitizeWeeks', 'weekHasData', 'aggW', 'aggWeek', 'monthAgg', 'history', 'fmtSet',
  'fTime', 'pTime', 'fPace', 'f1', 'f2', 'dayRows', 'getWeek', 'ensureWeek', 'virtualWeek', 'copyWeek', 'copyDay', 'blockWeek', 'createBlock', 'syncDay', 'setType', 'mutDay', 'exOf',
  'usageOf', 'strengthSection', 'hyroxSection', 'viewSemana', 'viewPlan', 'viewProgreso', 'viewProgresiones', 'viewBiblioteca', 'viewCat', 'viewRut', 'viewAju', 'periods', 'migrate', 'fixWeek',
  'isoWeek', 'addDays', 'mondayKey', 'progWeeks', 'dayAgg', 'zoneBars', 'sumStrip', 'importJsonText', 'weeksWithData', 'boot'];
const NUEVAS = ['CFG_V', 'WEEK_V', 'COPY_V', 'RUNS', 'RUNK', 'planCalc', 'blockCalc', 'stepCalc', 'loadOf', 'runStats', 'runName', 'blockText', 'stepText', 'objText', 'missText', 'fDur', 'fSpan', 'fDist',
  'fIn', 'pNum', 'recNote', 'fbWrite', 'readCfg', 'readWeek', 'skip', 'unkept', 'keepCopy', 'markDirty', 'flush', 'epley', 'blankRun', 'blankBlock', 'blankStep', 'blockBlank', 'zoneFor', 'sPlan', 'sStep', 'sReal', 'sSes', 'sRunCfg', 'sesOf', 'sesById', 'runsOf', 'gymsOf', 'gymBox', 'setSes', 'curSes',
  'addGym', 'addRun', 'setMom', 'canMove', 'moveSes', 'removeSes', 'copySes', 'dupDay', 'mutSes', 'reattach', 'saveShadow', 'readShadow', 'shWeek', 'shRun', 'docText', 'stampDays', 'setBase',
  'copyJson', 'copyText', 'importJsonText', 'allWeeks', 'dayHasData', 'runCard', 'realCard', 'realCmp', 'dayStrip', 'dayLabel', 'dayNums', 'viewCar', 'zonesCard', 'SHEETS', 'SACT', 'openRun', 'runSig', 'askFree', 'totD', 'totT', 'clone'];
/* fase 2: gimnasio */
const GIMNASIO = ['T', 'VAL', 'valTxt', 'planOf', 'planVals', 'planRow', 'planDiff', 'setTxt', 'setsTxt', 'gymTotals', 'editSet', 'tick', 'tickSet', 'moreSet', 'blocksOf', 'blockAt', 'fixSS', 'joinNext', 'leaveSS', 'moveRow', 'ssName',
  'steps', 'nextStep', 'inRound', 'gymEx', 'restOf', 'kgStep', 'setGymEx', 'lastRow', 'suggest', 'records', 'recordsVs', 'markLine', 'sesRecords', 'mutGymReal', 'sGymReal', 'sGymCfg', 'sGymEx', 'isLive', 'saveTr', 'loadTr', 'trBox', 'startTrain', 'stopTrain',
  'dropLive', 'startRest', 'stopRest', 'moreRest', 'reRest', 'restNow', 'trClock', 'trInfo', 'restAfter', 'mutRows', 'freshRow', 'undone', 'weekDiff', 'shRows', 'shGym', 'graft', 'regain', 'exportCsv', 'gymCard', 'gymCmp', 'gymLoad', 'trainBtn', 'trainCfg',
  'rowCards', 'rowStats', 'clearGym', 'removeSes', 'ACT', 'SACT', 'askTrain', 'hideTrain', 'trCur', 'trView', 'barHtml', 'act', 'sheetAct', 'mergeLocal', 'delEx', 'saveEx', 'flushAll'];

/* fase 3: carga, tiempo por zona, bloques y «Hoy» */
const PLANIFICACION = ['sesDone', 'effort', 'zoneList', 'zoneOfStep', 'planZones', 'doneZones', 'sumWeek', 'weekSum', 'blockTargets', 'blockLevel', 'isRest', 'growRun', 'roundRun', 'runKinds', 'sBlk', 'BLK0', 'BLK_MAX', 'sZones',
  'gymSet', 'gymPrev', 'shBlk', 'openBlock', 'blPreview', 'blOver', 'gymBlk', 'runBlk', 'kindLines', 'blockInput', 'viewHoy', 'weekCard', 'lackText', 'weekSec', 'nextDay', 'goToday', 'realAt', 'mutReal', 'zoneRows', 'zoneSum', 'zonesBody', 'exportRuns',
  'render', 'setTab', 'showTrain', 'loadInner', 'prevText', 'TABS', 'restoreDraft', 'keepDraft'];
/* fase 4: juntar cambios de dos dispositivos, lo pendiente de subir y la app instalada */
const MOVIL = ['mix', 'mixText', 'since', 'mixList', 'mixSets', 'mixRow', 'mixDay', 'mixWeek', 'mixCfg', 'mixSet', 'hold', 'pump', 'loadHeld', 'pending', 'got', 'take', 'later', 'wake', 'whenSaved', 'startCloud', 'syncText', 'goSafe', 'toast', 'seenText', 'tooNew', 'APP_V', 'sw', 'quickAuth',
  'clearDevice', 'closeSheet', 'openSheet', 'newId'];

export const cargarNueva = navegador => ejecutar(PARTES.map(p => lee('src/js/' + p + '.js')).join(''), COMUNES.concat(NUEVAS, GIMNASIO, PLANIFICACION, MOVIL), navegador);

/* versiones anteriores, tal como se publicaron o se entregaron */
export const REFERENCIAS = {antes: 'tests/referencia/index-2026-12-02.html', fase1: 'tests/referencia/index-2026-12-24-fase-1.html', fase2: 'tests/referencia/index-2026-12-24-fase-2.html',
  fase3: 'tests/referencia/index-2026-12-25-fase-3.html'};
function cargarHtml(ruta, nombres) {
  const s = [...lee(ruta).matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).pop();
  const i = s.indexOf("'use strict';"), j = s.lastIndexOf('initStore();');
  if (i < 0 || j < 0) throw new Error('No reconozco ' + ruta);
  return ejecutar(s.slice(i, j), nombres);
}
export const cargarReferencia = () => cargarHtml(REFERENCIAS.antes, COMUNES);
export const cargarFase1 = () => cargarHtml(REFERENCIAS.fase1, COMUNES.concat(NUEVAS));
export const cargarFase2 = () => cargarHtml(REFERENCIAS.fase2, COMUNES.concat(NUEVAS, GIMNASIO));
export const cargarFase3 = () => cargarHtml(REFERENCIAS.fase3, COMUNES.concat(NUEVAS, GIMNASIO, PLANIFICACION));
