/* ============================ app instalada y versiones nuevas ============================ */
/* El service worker (sw.js) guarda la app en el dispositivo y la abre desde ahí. Aquí se registra, se avisa de las versiones
   nuevas y se ayuda a instalarla. La página nunca se recarga sola: la versión cambia al pulsar «Actualizar» o la próxima vez
   que se abra la app después de cerrarla del todo. */
const APP_V='@@VERSION@@';
/* reg: registro · had: ya hay una versión guardada (no vale con mirar «controller»: la primera vez, Safari puede darlo por puesto
   antes de avisar de que ha terminado de instalarse) · nv: hay otra esperando · go: se está cambiando desde aquí
   at: última vez que se buscó · ask: permiso de instalación que da Android */
const sw={reg:null,had:false,nv:false,go:false,at:0,ask:null};
let tapAt=0;
document.addEventListener('pointerdown',()=>{tapAt=Date.now()},{capture:true,passive:true});
function startSw(){
  const c=navigator.serviceWorker;if(!window.APP_SW||!c)return;
  try{const v=sessionStorage.getItem('mesociclo.version');sessionStorage.removeItem('mesociclo.version');if(v&&v!==APP_V)toast('App actualizada',4000)}catch(e){}
  window.addEventListener('beforeinstallprompt',e=>{sw.ask=e;fillApp()});
  window.addEventListener('appinstalled',()=>{sw.ask=null;fillApp()});
  sw.had=!!c.controller;
  c.addEventListener('controllerchange',()=>{
    if(sw.go){location.reload();return}
    /* la primera vez solo significa que ya se puede abrir sin conexión; después, que otra ventana ha cambiado de versión */
    if(sw.had)newV();sw.had=true;fillApp()});
  c.addEventListener('message',e=>{if(e.data&&e.data.t==='retirado')newV()});
  c.register(window.APP_SW).then(r=>{
    sw.reg=r;
    const watch=()=>{const w=r.installing;if(w)w.addEventListener('statechange',()=>{if(w.state==='installed'&&sw.had)newV();fillApp()})};
    if(r.waiting&&sw.had)newV();
    watch();r.addEventListener('updatefound',watch);fillApp();lookV();
  }).catch(()=>{if(sw.had)newV()}); /* la página venía de lo guardado y ya no hay sw.js: se ha dado de baja mientras abría */
  /* instalada, la app puede pasar días abierta sin volver a cargarse: se busca también al volver a ella */
  const again=()=>{if(!document.hidden&&Date.now()-sw.at>9e5)lookV()};
  document.addEventListener('visibilitychange',again);window.addEventListener('online',again);
}
/* El aviso empuja la pantalla hacia abajo: no sale mientras se está tocando o escribiendo */
function newV(){
  if(sw.nv)return;clearTimeout(sw.t);
  if(typing()||Date.now()-tapAt<2000){sw.t=setTimeout(newV,1000);return}
  sw.nv=true;
  $('#nv').innerHTML='<div class="nv"><span>Hay una versión nueva</span><button class="btn" id="nvgo">Actualizar</button></div>';
  $('#nvgo').onclick=updateNow;fillApp();
}
/* Busca otra versión y espera a que se descargue. Devuelve true si la hay, false si no y null si no se ha podido mirar */
async function lookV(){
  const r=sw.reg;if(!r||navigator.onLine===false)return null;sw.at=Date.now();
  try{await r.update()}catch(e){
    /* sin conexión, o la versión publicada es una anterior, sin sw.js: eso lo comprueba el propio service worker */
    if(r.active)r.active.postMessage({t:'comprobar'});return null}
  const w=r.installing;
  if(w)await new Promise(ok=>{const f=()=>{if(w.state!=='installing')ok()};w.addEventListener('statechange',f);f()});
  return !!r.waiting&&sw.had;
}
/* Guarda lo que haya a medias, cambia de versión y vuelve a abrir la app donde estaba */
async function updateNow(){
  if(sw.go)return;sw.go=true;
  toast('Actualizando…',30000);const b=$('#nvgo');if(b)b.disabled=true;
  flushAll();keepDraft();
  const r=sw.reg;if(r&&!r.waiting)await Promise.race([lookV(),new Promise(ok=>setTimeout(ok,20000))]);
  try{sessionStorage.setItem('mesociclo.version',APP_V)}catch(e){}
  /* al activarse la nueva, «controllerchange» recarga; si no llega, se recarga igualmente */
  if(r&&r.waiting){r.waiting.postMessage({t:'actualizar'});setTimeout(()=>location.reload(),5000)}else location.reload();
}

/* ---------- tarjeta de Ajustes ---------- */
const appCard=()=>window.APP_SW?'<div class="sec">App en este dispositivo</div><div class="card" style="padding:12px" id="appc">'+appBody()+'</div>':'';
function fillApp(){const e=$('#appc');if(e)e.innerHTML=appBody()}
function appBody(){
  const c=navigator.serviceWorker,on=!!(c&&(c.controller||sw.reg&&sw.reg.active)),d=window.FB_CFG&&window.FB_CFG.authDomain||'';
  return '<div style="font-size:14px"><b>'+(isStandalone()?'Instalada':'Sin instalar')+'</b> <span class="muted">· versión '+esc(APP_V)+'</span></div>'
    +'<div class="note" style="margin:6px 0 12px">'+(on?'Se abre sin conexión. Lo que apuntes se queda guardado aquí y se sube solo cuando vuelva.'
      :c?'Preparando el uso sin conexión…':'Este navegador no permite abrirla sin conexión.')+'</div>'
    +(isStandalone()?'':sw.ask?'<button class="btn block" style="margin-bottom:8px" data-act="instalar">Instalar en este dispositivo</button>'
      :'<div class="note" style="margin:0 0 12px"><b>Para instalarla:</b> '+('standalone' in navigator
        ?(d&&d!==location.hostname?'abre <a href="https://'+esc(d)+'">'+esc(d)+'</a> en Safari (es la misma app, con los mismos datos), ':'en Safari, ')+'pulsa Compartir y elige «Añadir a pantalla de inicio».'
        :'abre el menú del navegador y elige «Instalar app» o «Añadir a pantalla de inicio».')+'</div>')
    +(sw.nv?'<button class="btn block" data-act="actualizar">Actualizar a la versión nueva</button>':'<button class="btn alt block" data-act="buscarv">Buscar versión nueva</button>');
}
async function installApp(){
  const p=sw.ask;if(!p)return;sw.ask=null;
  try{await p.prompt()}catch(e){}
  fillApp();
}
async function searchV(){
  toast('Buscando…',20000);
  const v=await lookV();
  if(v){fillApp();toast('Hay una versión nueva')}
  else if(!sw.nv)toast(v===null?'No se ha podido comprobar. Mira si tienes conexión.':'Ya tienes la última versión',4000);
}
