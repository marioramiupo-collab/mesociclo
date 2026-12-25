// Una cuenta de mentira para probar la sincronización sin navegador: documentos, avisos y transacciones, con reloj propio,
// dispositivos que se quedan sin red y páginas que se cierran a medias. Imita lo que hace Firestore con la app:
// - la transacción lee del servidor y, si el documento cambia antes de guardarlo o falla la red, se repite (hasta cinco veces);
// - lo guardado puede llegar aunque la respuesta se pierda;
// - los avisos llegan con retraso y pueden saltarse versiones intermedias; sin red se ve la copia del dispositivo;
// - la clave de acceso dura una hora. Si caduca y no se puede renovar, la transacción no termina nunca: ni bien ni con error.
import {cargarNueva, entorno} from './cargar.mjs';

/* azar que se puede repetir */
export function azar(semilla) {
  let a = semilla >>> 0;
  const n = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  return {n, entre: (x, y) => x + Math.floor(n() * (y - x + 1)), uno: l => l[Math.floor(n() * l.length)], si: p => n() < p};
}

const respira = () => new Promise(ok => setImmediate(ok));
export function mundo(semilla = 1, inicio = Date.UTC(2026, 11, 7, 9)) {
  const r = azar(semilla), M = {r, ahora: inicio, docs: new Map(), v: 0, paginas: [], guardados: 0, repetidas: 0, colgadas: 0};
  let cola = [], n = 0;
  M.espera = (f, ms = 0) => { const id = ++n; cola.push({id, t: M.ahora + Math.max(0, ms), f}); return id; };
  M.cancela = id => { cola = cola.filter(x => x.id !== id); };
  M.avanza = async ms => {
    const fin = M.ahora + ms;
    for (;;) {
      await respira(); let p = null; for (const x of cola) if (x.t <= fin && (!p || x.t < p.t || x.t === p.t && x.id < p.id)) p = x;
      if (!p) break; cola = cola.filter(x => x !== p); M.ahora = Math.max(M.ahora, p.t); p.f();
    }
    M.ahora = fin; await respira();
  };
  const red = () => r.entre(15, 250), fallo = code => Object.assign(new Error(code), {code, name: 'FirebaseError'});
  const avisa = () => M.paginas.forEach(p => p.avisa());
  /* cambia un documento desde fuera de la app */
  M.pon = (k, d) => { M.docs.set(k, {d, v: ++M.v}); M.guardados++; avisa(); };
  M.lee = k => M.docs.has(k) ? JSON.parse(M.docs.get(k).d.j) : null;

  /* un aparato: su copia de Firestore y su localStorage siguen ahí al cerrar la página. desfase: lo que adelanta o atrasa su reloj ·
     sinLectura: las reglas no dejan leer un documento suelto · D.pierde: probabilidad de que se pierda una respuesta · D.falla: código
     del error que da la cuenta · D.clave: cuándo caduca la clave de acceso */
  M.aparato = ({desfase = 0, sinLectura = false} = {}) => {
    const D = {red: true, pierde: 0, falla: null, clave: M.ahora + 36e5, cache: new Map(), cola: [], datos: new Map(), desfase, paginas: []};
    /* miente: el navegador sigue diciendo que hay conexión */
    D.conecta = (si, miente) => { if (D.red === si) return; D.red = si; D.paginas.forEach(p => { p.e.navigator.onLine = si || !!miente; if (si) p.avisa(); }); if (si) sube(); D.paginas.forEach(p => p.e.emite(si ? 'online' : 'offline')); };
    /* cola del SDK para los guardados a ciegas */
    const sube = () => { if (!D.red || !D.cola.length || D.subiendo) return; D.subiendo = true; M.espera(() => { D.subiendo = false; if (!D.red) return; const x = D.cola.shift(); M.docs.set(x.k, {d: x.d, v: ++M.v}); M.guardados++; D.cache.set(x.k, x.d); x.ok(); avisa(); sube(); }, red()); };
    D.abre = async ({espera = 3000, antes} = {}) => {
      const e = entorno(D.datos), P = {D, e, viva: true, oye: {}, programado: false};
      e.navigator.onLine = D.red; e.setTimeout = (f, ms) => M.espera(() => { if (P.viva) f(); }, ms); e.clearTimeout = M.cancela;
      /* lo que guarda una ventana en localStorage llega a las demás del mismo aparato */
      const {setItem, removeItem} = e.localStorage, avisaVentanas = (key, a, b) => D.paginas.forEach(q => { if (q !== P && a !== b) M.espera(() => { if (q.viva && !q.parada) q.e.emite('storage', {key, oldValue: a, newValue: b}); }, r.entre(1, 40)); });
      const de = k => D.datos.has(k) ? D.datos.get(k) : null, metodos = e.localStorage;
      e.localStorage = new Proxy(metodos, {get: (o, p) => p === 'setItem' ? (k, v) => { const a = de(k); setItem(k, v); M.traza?.('apunta', P, k, v); avisaVentanas(k, a, String(v)); } : p === 'removeItem' ? k => { const a = de(k); removeItem(k); M.traza?.('quita', P, k, a); avisaVentanas(k, a, null); } : o[p]});
      P.lleno = si => { metodos.lleno = si; };
      const A = P.A = cargarNueva(e); Object.defineProperty(A.reloj, 'ahora', {get: () => M.ahora + D.desfase}); P.dichos = [];
      const viva = f => (...a) => { if (P.viva) f(...a); }, promesa = f => new Promise((ok, ko) => f(viva(ok), viva(ko)));
      const ref = k => ({k, collection: () => semanas, onSnapshot: (o, f) => { P.oye[k] = f; }, set: d => { D.cache.set(k, d); let p; const x = {k, d}; p = promesa(ok => { x.ok = ok; }); D.cola.push(x); sube(); P.avisa(); return p; }});
      const semanas = {doc: k => ref(k), onSnapshot: (o, f) => { P.oye.semanas = f; }};
      const llave = () => promesa((ok, ko) => { if (M.ahora < D.clave - 3e4) return ok(); M.espera(() => { if (!D.red) return ko(fallo('auth/network-request-failed')); D.clave = M.ahora + 36e5; ok(); }, red()); });
      const lee = k => promesa((ok, ko) => M.espera(() => { if (!D.red || D.falla || sinLectura) { ko(fallo(!D.red ? 'unavailable' : D.falla || 'permission-denied')); return; } const x = M.docs.get(k); M.espera(() => D.red ? ok({x, s: {exists: !!x, data: () => x.d}}) : ko(fallo('unavailable')), red()); }, red()));
      const guarda = (k, v, d) => promesa((ok, ko) => M.espera(() => { /* el envío ya ha salido: puede llegar aunque la página se cierre */
        if (!D.red) { ko(fallo('unavailable')); return; }
        if ((M.docs.get(k)?.v || 0) !== v) { M.repetidas++; ko(fallo('failed-precondition')); return; }
        M.docs.set(k, {d, v: ++M.v}); M.guardados++; M.traza?.('sube', P, k, d.j); avisa(); const perdida = r.si(D.pierde); M.espera(() => D.red && !perdida ? ok() : ko(fallo('unavailable')), red()); }, red()));
      const fs = {doc: () => ref('cfg'), terminate: async () => {}, clearPersistence: async () => { D.cache.clear(); },
        waitForPendingWrites: () => promesa(ok => { const mira = () => D.cola.length ? M.espera(mira, 50) : ok(); mira(); }),
        runTransaction: async f => {
          for (let i = 1; ; i++) {
            let k = null, v = 0, d = null;
            try { await f({get: async q => { await llave(); const {x, s} = await lee(q.k); k = q.k; v = x?.v || 0; return s; }, set: (q, x) => { d = {...x}; }}); if (d) { await llave(); await guarda(k, v, d); } return; }
            catch (e) { if (e?.name === 'FirebaseError' && e.code.startsWith('auth/')) { M.colgadas++; await new Promise(() => {}); } if (e?.name !== 'FirebaseError' || e.code === 'permission-denied' || i === 5) throw e; await promesa(ok => M.espera(ok, r.entre(300, 1000) * i)); }
          }
        }};
      /* avisos: primero la copia del aparato y, con red, lo del servidor */
      const foto = (servidor) => {
        const doc = k => ({exists: D.cache.has(k), id: k, data: () => D.cache.get(k), metadata: {fromCache: !servidor, hasPendingWrites: D.cola.some(x => x.k === k)}});
        P.oye.cfg?.(doc('cfg')); P.oye.semanas?.({docs: [...D.cache.keys()].filter(k => k !== 'cfg').map(doc), metadata: {fromCache: !servidor}});
      };
      P.avisa = () => { if (!P.viva || P.programado) return; P.programado = true; const local = D.cola.length; M.espera(() => { P.programado = false; if (!P.viva || P.parada) { P.debe = true; return; }
        const s = D.red; if (s) M.docs.forEach((x, k) => { if (!D.cola.some(y => y.k === k)) D.cache.set(k, x.d); }); if (s || local) { foto(s); D.paginas.forEach(q => { if (q.parada) q.debe = true; }); } }, r.entre(5, 700)); };
      /* cerrar: a veces el sistema la mata sin avisar */
      P.cierra = (avisa = true) => { if (!P.viva) return; if (avisa) { e.document.hidden = true; e.emite('visibilitychange'); e.emite('pagehide'); } P.viva = false; D.paginas = D.paginas.filter(q => q !== P); M.paginas = M.paginas.filter(q => q !== P); };
      /* al fondo: el móvil la congela; al volver recibe lo atrasado */
      P.fondo = () => { e.document.hidden = true; e.emite('visibilitychange'); P.parada = true; };
      P.frente = () => { P.parada = false; e.document.hidden = false; e.emite('visibilitychange'); if (P.debe) { P.debe = false; if (!D.red) M.espera(() => { if (P.viva && !P.parada) foto(false); }, r.entre(5, 60)); P.avisa(); } };
      D.paginas.push(P); M.paginas.push(P); if (antes) antes(A);
      Object.assign(A.store, {fb: {uid: 'u1', getIdToken: llave}, fs}); A.startCloud(fs, 'u1'); if (D.cache.size) M.espera(() => { if (P.viva) foto(false); }, r.entre(5, 60)); P.avisa();
      if (espera) await M.avanza(espera); return P;
    };
    return D;
  };
  return M;
}
