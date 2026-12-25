/* Mesociclo: guarda la app en el dispositivo para abrirla sin conexión. Archivo generado: se edita en src/sw.js.
   - La app se abre siempre desde aquí, sin esperar a la red. Con mala cobertura se abre igual de rápido.
   - Cuando hay una versión publicada distinta, el navegador descarga el sw.js nuevo, que guarda su propia copia y espera. La página
     avisa, y solo cambia de versión al pulsar «Actualizar» o al cerrar la app del todo.
   - Los datos no pasan por aquí: ni la cuenta (Firestore), ni el inicio de sesión, ni /__/, que es de Firebase. */
'use strict';
const VERSION = '4.0.0-596e804';
const ARCHIVOS = {
  "/": "948255fa5bc8e2362fd868480f82d45db0bd18b4ae4b4752bf5124e14196450f",
  "/manifest.webmanifest": "502dbb838929ef8cf5530f262ca8143be2389541be1aef4c1322185cfd2edfc9",
  "/icono-192.png": "681626b856628d3a0da9c575e1add549d9e86ad6d4906a87d788fb7c3e129fb5",
  "/icono-512.png": "85a89906d49b565d2450898b7d1366ce8f6bb27151df20da117cdac3a1771f7f",
  "/icono-recortable-512.png": "9934e2918a1a07d3c87b79172c7a60bed129e052d253a30aa7e09604e2c88b9c",
  "/apple-touch-icon.png": "7c0b5d0685bf772e4ce981dad0f04ba862d85ee46dfb9e6f1415e32e6e6f8aff"
}; /* huella SHA-256 de cada uno: si lo descargado no coincide, esta versión no se instala */
const LETRAS = [
  "https://fonts.gstatic.com/s/barlow/v13/7cHpv4kjgoGqM7E_A8s52Hs.woff2",
  "https://fonts.gstatic.com/s/barlow/v13/7cHpv4kjgoGqM7E_Ass52Hs.woff2",
  "https://fonts.gstatic.com/s/barlow/v13/7cHpv4kjgoGqM7E_DMs5.woff2",
  "https://fonts.gstatic.com/s/barlow/v13/7cHqv4kjgoGqM7E3_-gs6FospT4.woff2",
  "https://fonts.gstatic.com/s/barlow/v13/7cHqv4kjgoGqM7E3_-gs6VospT4.woff2",
  "https://fonts.gstatic.com/s/barlow/v13/7cHqv4kjgoGqM7E3_-gs51os.woff2",
  "https://fonts.gstatic.com/s/barlow/v13/7cHqv4kjgoGqM7E30-8s6FospT4.woff2",
  "https://fonts.gstatic.com/s/barlow/v13/7cHqv4kjgoGqM7E30-8s6VospT4.woff2",
  "https://fonts.gstatic.com/s/barlow/v13/7cHqv4kjgoGqM7E30-8s51os.woff2",
  "https://fonts.gstatic.com/s/barlowcondensed/v13/HTxwL3I-JCGChYJ8VI-L6OO_au7B4-Lwz3nWuZEC.woff2",
  "https://fonts.gstatic.com/s/barlowcondensed/v13/HTxwL3I-JCGChYJ8VI-L6OO_au7B4-Lwz3jWuZEC.woff2",
  "https://fonts.gstatic.com/s/barlowcondensed/v13/HTxwL3I-JCGChYJ8VI-L6OO_au7B4-Lwz3bWuQ.woff2",
  "https://fonts.gstatic.com/s/barlowcondensed/v13/HTxwL3I-JCGChYJ8VI-L6OO_au7B4873z3nWuZEC.woff2",
  "https://fonts.gstatic.com/s/barlowcondensed/v13/HTxwL3I-JCGChYJ8VI-L6OO_au7B4873z3jWuZEC.woff2",
  "https://fonts.gstatic.com/s/barlowcondensed/v13/HTxwL3I-JCGChYJ8VI-L6OO_au7B4873z3bWuQ.woff2",
  "https://fonts.gstatic.com/s/barlowcondensed/v13/HTxwL3I-JCGChYJ8VI-L6OO_au7B46r2z3nWuZEC.woff2",
  "https://fonts.gstatic.com/s/barlowcondensed/v13/HTxwL3I-JCGChYJ8VI-L6OO_au7B46r2z3jWuZEC.woff2",
  "https://fonts.gstatic.com/s/barlowcondensed/v13/HTxwL3I-JCGChYJ8VI-L6OO_au7B46r2z3bWuQ.woff2"
];
const APP = 'mesociclo-app-' + VERSION, TIPOS = 'mesociclo-letras';

const huella = async r => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await r.arrayBuffer()))].map(b => b.toString(16).padStart(2, '0')).join('');

/* ---------- instalar y activar ---------- */
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(APP);
  await Promise.all(Object.keys(ARCHIVOS).map(async u => {
    const r = await fetch(new Request(u, {cache: 'reload'}));
    if (!r.ok || r.redirected || await huella(r.clone()) !== ARCHIVOS[u]) throw new Error('No coincide ' + u);
    await c.put(u, r);
  }));
  /* sin las letras también funciona: no se espera mucho, y se vuelve a intentar cada vez que se abre */
  await Promise.race([letras().catch(() => {}), new Promise(ok => setTimeout(ok, 8000))]);
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('mesociclo-app-') && k !== APP) await caches.delete(k);
  await self.clients.claim();
})()));

/* ---------- letras de Google ---------- */
/* Se descargan todas de una vez: si no, un grosor que aún no se hubiera usado saldría sin conexión con otra letra */
async function letras() {
  const c = await caches.open(TIPOS), hay = (await c.keys()).map(q => q.url);
  await Promise.all(LETRAS.filter(u => !hay.includes(u)).map(async u => { const r = await fetch(u); if (r.ok) await c.put(u, r); }));
  for (const u of hay) if (!LETRAS.includes(u)) await c.delete(u);
}

/* ---------- peticiones ---------- */
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET') return;
  if (u.origin === self.location.origin) {
    if (u.pathname.startsWith('/__/')) return;
    const f = u.pathname === '/index.html' ? '/' : u.pathname;
    if (f === '/' ? q.mode === 'navigate' : ARCHIVOS[f]) { e.respondWith(guardado(APP, f, q)); if (f === '/') e.waitUntil(alAbrir()); }
  } else if (LETRAS.includes(u.href)) e.respondWith(guardado(TIPOS, u.href, q));
});
const guardado = async (donde, que, q) => await caches.match(que, {cacheName: donde}) || fetch(q);
const alAbrir = async () => { if (await sigue().catch(() => true)) await letras().catch(() => {}); };
/* Si se vuelve a publicar una versión anterior a esta, sin service worker, el navegador no lo quita solo: seguiría abriendo
   esta para siempre. Cuando la web responde pero sw.js ya no existe, se borra lo guardado, se da de baja y avisa a la página. */
async function sigue() {
  if ((await fetch('/sw.js', {cache: 'no-cache'})).status !== 404 || !(await fetch('/', {cache: 'no-store'})).ok) return true;
  for (const k of await caches.keys()) if (k.startsWith('mesociclo-')) await caches.delete(k);
  await self.registration.unregister();
  for (const c of await self.clients.matchAll({type: 'window', includeUncontrolled: true})) c.postMessage({t: 'retirado'});
  return false;
}

/* ---------- mensajes de la página ---------- */
self.addEventListener('message', e => {
  const t = e.data && e.data.t;
  if (t === 'actualizar') self.skipWaiting();
  else if (t === 'comprobar') e.waitUntil(sigue().catch(() => {}));
});
