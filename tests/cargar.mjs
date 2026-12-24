// Carga la app en Node, sin navegador, para probar sus funciones. Sirve para la versión de src/ y para la
// de referencia (la que estaba en uso el 2-12-2026), así se pueden comparar con los mismos datos.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {RAIZ, PARTES} from '../tools/build.mjs';

const lee = p => readFileSync(join(RAIZ, p), 'utf8');

/* elemento y navegador mínimos: lo justo para que el código se cargue y se puedan abrir hojas sin pintarlas */
function entorno() {
  const datos = new Map();
  const el = () => ({innerHTML: '', textContent: '', className: '', value: '', dataset: {}, style: {}, classList: {add() {}, remove() {}, toggle() {}},
    querySelector: () => null, querySelectorAll: () => [], insertAdjacentHTML() {}, closest: () => null, setAttribute() {}, focus() {}});
  const raiz = el();
  const localStorage = {getItem: k => datos.has(k) ? datos.get(k) : null, setItem: (k, v) => datos.set(k, String(v)), removeItem: k => datos.delete(k)};
  const document = {addEventListener() {}, querySelector: () => raiz, getElementById: () => null, body: el(), createElement: el, activeElement: null, hidden: false};
  const window = {addEventListener() {}, scrollTo() {}, scrollY: 0};
  return {window, document, localStorage, navigator: {}, location: {hash: '', reload() {}}, matchMedia: () => ({matches: false}), indexedDB: undefined, datos};
}

function ejecutar(codigo, nombres) {
  const e = entorno();
  const claves = ['window', 'document', 'localStorage', 'navigator', 'location', 'matchMedia', 'indexedDB', 'setTimeout', 'clearTimeout'];
  const f = new Function(...claves, "'use strict';\n" + codigo + '\nreturn {' + nombres.map(n => n + ':typeof ' + n + "==='undefined'?undefined:" + n).join(',') + '};');
  /* los temporizadores no se disparan: aquí no se prueba el guardado */
  const app = f(e.window, e.document, e.localStorage, e.navigator, e.location, e.matchMedia, e.indexedDB, () => 0, () => {});
  return Object.assign(app, {datos: e.datos});
}

const COMUNES = ['state', 'ui', 'store', 'defaultCfg', 'sanitizeCfg', 'sanitizeWeek', 'sanitizeWeeks', 'weekHasData', 'aggW', 'aggWeek', 'monthAgg', 'history', 'fmtSet',
  'fTime', 'pTime', 'fPace', 'f1', 'f2', 'dayRows', 'getWeek', 'ensureWeek', 'virtualWeek', 'copyWeek', 'copyDay', 'blockWeek', 'createBlock', 'syncDay', 'setType', 'mutDay', 'exOf',
  'usageOf', 'strengthSection', 'hyroxSection', 'viewSemana', 'viewPlan', 'viewProgreso', 'viewProgresiones', 'viewBiblioteca', 'viewCat', 'viewRut', 'viewAju', 'periods', 'migrate', 'fixWeek',
  'isoWeek', 'addDays', 'mondayKey', 'progWeeks', 'dayAgg', 'zoneBars', 'sumStrip', 'importJsonText', 'weeksWithData', 'boot'];
const NUEVAS = ['CFG_V', 'WEEK_V', 'COPY_V', 'RUNS', 'RUNK', 'planCalc', 'blockCalc', 'stepCalc', 'loadOf', 'runStats', 'runName', 'blockText', 'stepText', 'objText', 'missText', 'fDur', 'fSpan', 'fDist',
  'fIn', 'pNum', 'recNote', 'fbWrite', 'skip', 'unkept', 'keepCopy', 'markDirty', 'flush',  'epley', 'blankRun', 'blankBlock', 'blankStep', 'blockBlank', 'zoneFor', 'sPlan', 'sStep', 'sReal', 'sSes', 'sRunCfg', 'sesOf', 'sesById', 'runsOf', 'gymsOf', 'gymBox', 'setSes', 'curSes',
  'addGym', 'addRun', 'setMom', 'canMove', 'moveSes', 'removeSes', 'copySes', 'dupDay', 'mutSes', 'reattach', 'saveShadow', 'readShadow', 'shWeek', 'shRun', 'readWeek', 'readCfg', 'docText', 'stampDays', 'setBase',
  'copyJson', 'copyText', 'importJsonText', 'allWeeks', 'dayHasData', 'runCard', 'realCard', 'realCmp', 'dayStrip', 'dayLabel', 'dayNums', 'viewCar', 'zonesCard', 'SHEETS', 'SACT', 'openRun', 'runSig', 'askFree', 'totD', 'totT', 'clone'];

export const cargarNueva = () => ejecutar(PARTES.map(p => lee('src/js/' + p + '.js')).join(''), COMUNES.concat(NUEVAS));

export const HTML_REFERENCIA = () => lee('tests/referencia/index-2026-12-02.html');
export function cargarReferencia() {
  const s = [...HTML_REFERENCIA().matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).pop();
  const i = s.indexOf("'use strict';"), j = s.lastIndexOf('initStore();');
  if (i < 0 || j < 0) throw new Error('No reconozco la versión de referencia');
  return ejecutar(s.slice(i, j), COMUNES);
}
