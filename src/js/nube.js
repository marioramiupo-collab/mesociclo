/* ============================ persistencia ============================ */
const SVT={saving:'Guardando…',err:'Sin guardar',saved:'Guardado ✓',offline:'Sin conexión'};
function setSv(s){store.sv=s;const e=document.getElementById('sv');if(e){e.className='sv'+(s==='err'?' err':s==='offline'?' off':'');e.textContent=SVT[s]||''}refreshAcct()}
function markDirty(kind){
  state.ver++;store.dirty[kind]=true;
  clearTimeout(store.timers[kind]);
  if(store.mode==='cloud'&&store.sv!=='err')setSv('saving');
  store.timers[kind]=setTimeout(()=>flush(kind),350);
}
function flushAll(){Object.keys(store.dirty).forEach(k=>{if(store.timers[k]||!store.safe){clearTimeout(store.timers[k]);flush(k,true)}})}
window.addEventListener('pagehide',()=>{flushAll();keepDraft()});
let lastDay=iso(new Date());
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){flushAll();keepDraft();return}
  if(!store.booted)return;
  dropDraft();
  /* si la app se queda abierta y cambia el día, «hoy» se actualiza al volver */
  const t=iso(new Date());
  if(t!==lastDay){const od=parse(lastDay),oldWk=mondayKey(od),oldDi=(od.getDay()+6)%7;lastDay=t;
    /* si se está escribiendo no se cambia de día: lo que se teclea sigue yendo al que se ve */
    if(ui.wk===oldWk&&ui.di===oldDi&&!T.open&&!typing()){ui.wk=mondayKey(new Date());ui.di=todayIdx();ui.sid=null}
    if(state.cfg)softRender()}
});
/* hora de la última edición de cada día (day.u): se anota al guardar y solo en los días que han cambiado */
const dayTxt=d=>{const c=Object.assign({},d);delete c.u;return JSON.stringify(c)};
const setBase=(k,w)=>{store.base[k]=w.days.map(dayTxt)};
function stampDays(k){
  const w=state.weeks[k],b=store.base[k]||virtualWeek().days.map(dayTxt),now=Date.now();
  w.days.forEach((d,i)=>{if(dayTxt(d)!==b[i])d.u=now});
  setBase(k,w);
}
/* texto que se guarda: la configuración, o la semana con la versión del modelo */
function docText(kind){
  if(kind==='cfg')return JSON.stringify(state.cfg);
  stampDays(kind);return JSON.stringify(Object.assign({v:WEEK_V},state.weeks[kind]));
}
const allWeeks=ws=>{const o={};Object.keys(ws).forEach(k=>{o[k]=Object.assign({v:WEEK_V},ws[k])});return o};
/* force: la app se está cerrando y no puede esperar a la copia previa, que ya se ha pedido */
function flush(kind,force){
  store.timers[kind]=null;
  if(store.newer){setSv('err');return}
  if(store.bad[kind]){setSv('err');toast('La semana guardada no se puede leer y no la sobrescribo. Descarga una copia en Ajustes.');return}
  if(!store.safe){prepare();if(!store.dirty[kind]||!store.safe&&!force)return} /* si no había nada que copiar, prepare() ya lo ha guardado */
  if(store.mode==='local'){if(kind!=='cfg')stampDays(kind);saveLocal();delete store.dirty[kind];return}
  if(store.mode!=='cloud')return;
  if(store.fb){fbWrite(kind);return}
  store.queue=store.queue.then(async()=>{
    try{
      if(kind==='cfg')await store.appRef.set({cfg:clone(state.cfg),updated:Date.now()});
      else await store.weeksRef.doc(kind).set(JSON.parse(docText(kind)));
    }catch(e){setSv('err');toast('No se pudo guardar. Reintentando…');store.timers[kind]=setTimeout(()=>flush(kind),4000);return}
    if(!store.timers[kind])delete store.dirty[kind];
    if(!Object.keys(store.dirty).length)setSv('saved');
  });
}
/* Firestore: cada documento se guarda como texto JSON (no admite listas dentro de listas).
   No se espera a la confirmación del servidor: el SDK lo guarda al instante en el dispositivo
   (IndexedDB) y lo sube en cuanto hay conexión, aunque la app se cierre entre medias. */
function fbWrite(kind){
  if(store.denied)return;
  delete store.dirty[kind];
  if(kind==='cfg'?!state.cfg:!state.weeks[kind])return;
  const ref=kind==='cfg'?store.appRef:store.weeksRef.doc(kind),j=docText(kind);
  store.raw[kind]=j;store.old[kind]=false;
  store.sent[kind]=(store.sent[kind]||[]).slice(-4).concat(j);
  shadow(kind);
  let p;try{p=ref.set({j:j,updated:Date.now()})}catch(e){p=Promise.reject(e)}
  p.catch(e=>{
    if(e&&e.code==='permission-denied'){fbDenied();return}
    store.dirty[kind]=true;setSv('err');
    if(!store.errToast){store.errToast=1;toast('No se pudo guardar. Reintentando…');setTimeout(()=>{store.errToast=0},8000)}
    clearTimeout(store.timers[kind]);store.timers[kind]=setTimeout(()=>flush(kind),5000);
  });
  trackSync();
}
function trackSync(){
  const n=++store.syncN;
  if(store.sv!=='err')setSv('saving');
  clearTimeout(store.offT);store.offT=setTimeout(()=>{if(store.syncN===n&&store.sv==='saving')setSv('offline')},3000);
  store.fs.waitForPendingWrites().then(()=>{
    if(store.syncN!==n)return;clearTimeout(store.offT);
    if(!Object.keys(store.dirty).length){store.lastSync=Date.now();setSv('saved')}
  },()=>{});
}
function syncText(){
  const t=store.lastSync?new Date(store.lastSync).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'}):'';
  return (store.sv==='offline'?'Sin conexión: los cambios están guardados en este dispositivo y se subirán solos cuando vuelva la conexión.'
    :store.sv==='err'?'No se pudo guardar el último cambio. Se reintenta automáticamente.'
    :store.sv==='saving'?'Guardando en tu cuenta…'
    :t?'Todo sincronizado con tu cuenta · '+t:'Conectando con tu cuenta…')
    +(store.noPersist?' Ojo: este navegador no permite guardar sin conexión (¿modo privado?).':'');
}
function refreshAcct(){const e=document.getElementById('acctsync');if(e)e.textContent=syncText()}
function saveLocal(){try{localStorage.setItem(LS_KEY,JSON.stringify({cfg:state.cfg,weeks:allWeeks(state.weeks)}))}catch(e){toast('No se pudo guardar en este navegador')}}
const rawLocal=()=>{try{const d=JSON.parse(localStorage.getItem(LS_KEY)||'null');return d&&typeof d==='object'?d:null}catch(e){return null}};
function readLocalData(){
  const d=rawLocal();if(!d)return null;
  const c=sanitizeCfg(d.cfg);return c?{cfg:c,weeks:sanitizeWeeks(d.weeks)}:null;
}
function clearLocal(){try{localStorage.removeItem(LS_KEY);localStorage.removeItem(LS_KEY+'.skip')}catch(e){}}
function loadLocal(){
  try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()}catch(e){}
  store.uid='local';
  const d=rawLocal(),L=readLocalData();
  if(d&&L){
    if(verOf(d.cfg)>CFG_V||Object.keys(d.weeks||{}).some(k=>verOf(d.weeks[k])>WEEK_V)){tooNew();return}
    store.raw.cfg=JSON.stringify(d.cfg);store.old.cfg=verOf(d.cfg)<CFG_V;
    Object.keys(L.weeks).forEach(k=>{store.raw[k]=JSON.stringify(d.weeks[k]);store.old[k]=verOf(d.weeks[k])<WEEK_V;setBase(k,L.weeks[k])});
    state.cfg=L.cfg;state.weeks=L.weeks;
  }else state.cfg=defaultCfg();
  boot();
}
let slowT=null;

/* ---------- cuenta de Google (Firebase) ---------- */
const AUTH_MSG={
  'auth/popup-blocked':'El navegador ha bloqueado la ventana de Google. Permite las ventanas emergentes para esta web y vuelve a pulsar el botón.',
  'auth/network-request-failed':'Sin conexión. Conéctate a internet y vuelve a intentarlo.',
  'auth/unauthorized-domain':'Esta dirección no está autorizada para iniciar sesión. Abre la app desde mesociclo-app-92804.web.app',
  'auth/operation-not-supported-in-this-environment':'Este navegador no permite iniciar sesión aquí. Abre la web en Safari o Chrome.',
  'auth/web-storage-unsupported':'El navegador bloquea el almacenamiento (¿modo privado o cookies bloqueadas?). Abre la web en una ventana normal.',
  'auth/too-many-requests':'Demasiados intentos seguidos. Espera un momento y vuelve a probar.',
  'auth/user-disabled':'Esta cuenta está desactivada.',
  'auth/internal-error':'Google no respondió bien. Vuelve a intentarlo en unos segundos.'
};
/* En la app instalada de un iPhone la ventana de Google puede no volver a la app. Si se abrió desde la misma dirección que usa el
   inicio de sesión, se puede ir a la página de Google y volver, sin ventana */
const iosApp=()=>navigator.standalone===true;
const byPage=()=>iosApp()&&location.hostname===window.FB_CFG.authDomain;
const IOS_MSG=()=>'Si Google no te devuelve a la app, borra este icono, abre '+window.FB_CFG.authDomain+' en Safari y añádela otra vez a la pantalla de inicio. Es la misma app, con los mismos datos.';
function isStandalone(){try{return navigator.standalone===true||matchMedia('(display-mode: standalone)').matches}catch(e){return false}}
function bareScreen(html){blankTrain();$('#top').innerHTML='';$('#tabs .tabs-in').innerHTML='';$('#main').innerHTML=html}
function fbLogin(msg){
  bareScreen('<div class="loading" style="padding:70px 8px"><b>Mesociclo</b>Tus entrenamientos, privados en tu cuenta de Google.'
    +'<div style="margin-top:24px"><button class="btn block" id="fbgo">Entrar con Google</button></div>'
    +'<div id="fbmsg" role="alert" style="margin-top:14px;font-size:13px;color:var(--danger)"></div>'
    +'<p class="note" style="margin-top:18px">Entra siempre con la misma cuenta: así tu progreso aparece en cualquier móvil u ordenador.'
    +(byPage()?'':iosApp()?' '+esc(IOS_MSG()):isStandalone()?' Si la ventana de Google no llega a abrirse, abre esta web en Chrome e inicia sesión allí.':'')+'</p></div>');
  if(msg)$('#fbmsg').textContent=msg;
  $('#fbgo').onclick=fbSignIn;
}
async function fbSignIn(){
  const b=$('#fbgo'),m=$('#fbmsg');
  if(b){b.disabled=true;b.textContent='Abriendo Google…'}if(m)m.textContent='';
  const p=new firebase.auth.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});
  if(iosApp()&&!byPage())setTimeout(()=>{if(!store.fb&&b.isConnected){b.disabled=false;b.textContent='Entrar con Google'}},15000);
  try{await (byPage()?firebase.auth().signInWithRedirect(p):firebase.auth().signInWithPopup(p))}
  catch(e){
    const c=(e&&e.code)||'';
    if(b){b.disabled=false;b.textContent='Entrar con Google'}
    if(c==='auth/popup-closed-by-user'||c==='auth/cancelled-popup-request'||c==='auth/user-cancelled')return;
    if(m)m.textContent=authMsg(c);
  }
}
const authMsg=c=>AUTH_MSG[c]||('No se pudo iniciar sesión ('+(c||'error desconocido')+'). Vuelve a intentarlo.');
/* Con la sesión ya iniciada, el SDK comprueba la cuenta antes de dejar entrar: pide un archivo a Google sin límite de tiempo y la
   cuenta con uno de 60 s. Con mala cobertura la app no llegaba a abrirse. Como nada de eso hace falta para enseñar lo que hay en el
   dispositivo, mientras abre se le contesta que no hay conexión, y entra con la sesión guardada. Después todo vuelve a ser normal:
   al pedir los datos se renueva la clave y, si la cuenta ya no vale, el SDK cierra la sesión. */
const IN_KEY='mesociclo.dentro';
function quickAuth(){
  try{if(!localStorage.getItem(IN_KEY))return null}catch(e){return null}
  const f=window.fetch;
  window.gapi={load:(n,o)=>o.ontimeout()};
  window.fetch=function(q){return /accounts:lookup|\/v1\/token/.test(String(q&&q.url||q))?Promise.reject(new TypeError('Failed to fetch')):f.apply(window,arguments)};
  return ()=>{window.fetch=f;delete window.gapi};
}
async function initFirebase(){
  if(!window.firebase||!firebase.auth||!firebase.firestore){bareScreen('<div class="loading"><b>Mesociclo</b>No se pudo cargar el inicio de sesión. Recarga la página.</div>');return}
  let quick=quickAuth();
  firebase.initializeApp(window.FB_CFG);
  const auth=firebase.auth(),fs=firebase.firestore();
  if(window.FB_EMU){auth.useEmulator(window.FB_EMU.auth,{disableWarnings:true});fs.useEmulator(window.FB_EMU.host,window.FB_EMU.port)} /* solo en pruebas locales */
  try{await fs.enablePersistence({synchronizeTabs:true})}catch(e){store.noPersist=true}
  store.fs=fs;
  let started=false;
  slowT=setTimeout(()=>retryScreen('No consigo conectar con Google. Para entrar por primera vez en este dispositivo hace falta conexión a internet.'),20000);
  auth.onAuthStateChanged(u=>{
    clearTimeout(slowT);
    const q=quick;quick=null;if(q)q();
    if(store.loggingOut)return;
    if(!u){
      if(started){location.reload();return}
      /* la sesión se había cerrado: para la ventana de Google hace falta lo que se ha saltado */
      if(q){try{localStorage.removeItem(IN_KEY)}catch(e){}location.reload();return}
      fbLogin();if(byPage())auth.getRedirectResult().catch(e=>fbLogin(authMsg(e&&e.code)));return}
    if(started)return;started=true;
    try{localStorage.setItem(IN_KEY,'1');if(isStandalone()&&navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{})}catch(e){}
    store.fb=u;
    bareScreen('<div class="loading"><b>Mesociclo</b>Cargando tu plan…</div>');
    startCloud(fs,u.uid);
  },()=>fbLogin('No se pudo comprobar la sesión. Recarga la página.'));
  window.addEventListener('pageshow',e=>{if(e.persisted&&$('#fbgo'))fbLogin()}); /* se vuelve atrás desde la página de Google */
}
function retryScreen(text){
  bareScreen('<div class="loading" style="padding:60px 8px"><b>Mesociclo</b>'+esc(text)+'<div style="margin-top:22px"><button class="btn alt block" id="rl">Reintentar</button></div></div>');
  $('#rl').onclick=()=>location.reload();
}
function fbDenied(){
  if(store.denied)return;store.denied=true;
  store.unsub.forEach(f=>{try{f()}catch(e){}});
  Object.keys(store.timers).forEach(k=>clearTimeout(store.timers[k]));
  clearTimeout(slowT);state.cfg=null;ui.sheet=null;renderSheet();
  bareScreen('<div class="loading" style="padding:60px 8px"><b>Sin acceso</b>La cuenta <span style="color:var(--ink);font-weight:600;word-break:break-all">'+esc(store.fb&&store.fb.email||'')+'</span> no tiene permiso para usar estos datos.'
    +'<div style="margin-top:22px"><button class="btn block" id="fbswitch">Entrar con otra cuenta</button></div></div>');
  $('#fbswitch').onclick=()=>fbLogout(true);
}
function fbPending(ms){return Promise.race([store.fs.waitForPendingWrites().then(()=>true,()=>false),new Promise(r=>setTimeout(()=>r(false),ms))])}
async function fbLogout(force){
  if(store.loggingOut)return;
  flushAll();
  if(!force&&!store.denied){
    toast('Comprobando que todo está subido…');
    if(!(await fbPending(5000))){
      openSheet({t:'confirm',title:'Cambios sin subir',text:'Hay cambios que todavía no se han subido a tu cuenta (parece que no hay conexión). Si cierras sesión ahora, se perderán. Conéctate a internet y espera a ver «Guardado ✓».',actions:[
        {l:'Cancelar',fn:closeSheet},
        {l:'Cerrar sesión y perder esos cambios',danger:1,fn:()=>{closeSheet();fbLogout(true)}}]});
      return;
    }
  }
  store.loggingOut=true;
  bareScreen('<div class="loading"><b>Mesociclo</b>Cerrando sesión…</div>');
  store.unsub.forEach(f=>{try{f()}catch(e){}});
  try{await firebase.auth().signOut()}catch(e){}
  /* borra la copia local de la cuenta en este dispositivo */
  try{await store.fs.terminate();await store.fs.clearPersistence()}catch(e){}
  await clearDevice();
  location.reload();
}
async function initStore(){
  if(window.FB_CFG)return initFirebase();
  let db=null,uid=null;
  try{
    if(window.claude&&window.claude.use){
      const u=await window.claude.use('user');uid=u?await u.id():null;
      db=await window.claude.use('db');
    }
  }catch(e){}
  if(db&&uid)startCloud(db,uid);
  else{store.mode='local';loadLocal()}
}
/* texto de un documento tal como está guardado, y su lectura */
const rawText=d=>d&&typeof d.j==='string'?d.j:JSON.stringify(d||null);
const parseDoc=j=>{try{return JSON.parse(j)}catch(e){return null}};
const cfgOf=o=>o&&Array.isArray(o.exercises)?o:o&&o.cfg;
/* ¿Se puede saltar este aviso? Firestore también avisa de lo que guarda esta misma página: un aviso atrasado de un
   guardado anterior al último devolvería la pantalla atrás. Cuando llega el del último, los anteriores ya no cuentan:
   si otro dispositivo vuelve a dejar el documento como estaba, hay que leerlo. */
function skip(k,j){
  const l=store.sent[k]||[],i=l.indexOf(j),z=l[l.length-1];
  if(i>-1&&z!==j)return true;
  if(i>-1)store.sent[k]=[j];
  return j===store.raw[k];
}
/* anota el texto leído; si es antiguo y no está en ninguna copia previa, hay que copiarlo antes de volver a escribir */
function gotDoc(k,j,old){store.raw[k]=j;store.old[k]=old;if(old&&!store.nocopy&&store.kept[k]!==j)store.safe=false}
/* Los datos ya los ha guardado una versión más nueva que esta página: no se escribe nada, para no perder lo que no conoce */
function tooNew(){
  if(store.newer)return;store.newer=true;clearTimeout(slowT);
  Object.keys(store.timers).forEach(k=>clearTimeout(store.timers[k]));
  const text='Tus datos ya se han guardado con una versión más nueva de la app. Actualízala para seguir. Mientras tanto no guardo nada, para no estropearlos.';
  if(store.booted){openSheet({t:'confirm',back:ui.sheet&&ui.sheet.t==='runedit'?ui.sheet:null,title:'Hay una versión más nueva',text:text,actions:[{l:'Actualizar',fn:updateNow}]});return}
  bareScreen('<div class="loading" style="padding:60px 8px"><b>Mesociclo</b>'+esc(text)+'<div style="margin-top:22px"><button class="btn block" id="rl">Actualizar</button></div></div>');
  $('#rl').onclick=updateNow;
}
/* leer nunca escribe; la única excepción es devolver a su sitio lo que haya borrado una versión antigua */
function readCfg(j){
  if(skip('cfg',j))return;
  const o=cfgOf(parseDoc(j));
  if(verOf(o)>CFG_V){tooNew();return}
  const c=sanitizeCfg(o);
  if(!c){if(!state.cfg){clearTimeout(slowT);bareScreen('<div class="loading"><b>Mesociclo</b>No se pueden leer los datos de tu cuenta. Avísame y lo revisamos: no se ha borrado nada.</div>')}return}
  gotDoc('cfg',j,verOf(o)<CFG_V);
  if(store.dirty.cfg)return;
  const lost=o.run?null:readShadow('cfg'),lostG=o.gym?null:readShadow('gym'),lostB=o.blk?null:readShadow('blk');
  if(o.run)saveShadow('cfg',shRun(c.run));else if(lost)c.run=sRunCfg(lost);
  if(o.gym)saveShadow('gym',shGym(c.gym));else if(lostG)c.gym=sGymCfg(lostG,new Set(c.exercises.map(e=>e.id)));
  if(o.blk)saveShadow('blk',shBlk(c.blk));else if(lostB)c.blk=sBlk(lostB);
  if(JSON.stringify(c)!==JSON.stringify(state.cfg)){state.cfg=c;state.ver++;softRender()}
  if(lost||lostG||lostB){markDirty('cfg');backToast()}
}
/* devuelve si hay que volver a pintar */
function readWeek(k,j){
  if(skip(k,j))return false;
  const o=parseDoc(j),v=verOf(o);
  if(v>WEEK_V){tooNew();return false}
  gotDoc(k,j,v<WEEK_V);
  if(store.dirty[k])return false;
  const w=sanitizeWeek(o);store.bad[k]=!w;if(!w)return false;
  setBase(k,w);
  const back=v<WEEK_V?reattach(k,w,v):0;
  if(v>1){saveShadow(k,shWeek(w));saveShadow(k+'.x',shRows(w))}
  const ch=JSON.stringify(w)!==JSON.stringify(state.weeks[k]);
  if(ch){state.weeks[k]=w;state.ver++}
  if(back){markDirty(k);backToast()}
  return ch;
}
function startCloud(db,uid){
  store.mode='cloud';store.db=db;store.uid=uid;
  store.appRef=db.doc('data/users/'+uid+'/app');
  store.weeksRef=store.appRef.collection('weeks');
  slowT=setTimeout(()=>{if(!store.booted)retryScreen('No consigo descargar tus datos. Si es la primera vez que entras en este dispositivo, hace falta conexión a internet.')},12000);
  const fb=!!store.fb;
  const onErr=e=>{if(fb&&e&&e.code==='permission-denied'){fbDenied();return}toast('Sin conexión con el almacenamiento')};
  const listen=(ref,fn)=>fb?ref.onSnapshot({includeMetadataChanges:true},fn,onErr):ref.onSnapshot(fn,onErr);
  /* se empieza cuando ya han llegado la configuración y las semanas: editar una semana que aún no se ha leído la sobrescribiría */
  const ready=()=>{if(!store.booted&&!store.newer&&state.cfg&&store.seen){clearTimeout(slowT);boot()}};
  const synced=()=>{if(store.srv.cfg&&store.srv.weeks){prepare();maybeOfferMerge()}};
  store.unsub.push(listen(store.appRef,snap=>{
    const server=fb&&!snap.metadata.fromCache;
    if(server&&!snap.metadata.hasPendingWrites){store.lastSync=store.lastSync||Date.now();refreshAcct()}
    if(snap.exists)readCfg(rawText(snap.data()));
    else if(!snap.metadata.fromCache&&!state.cfg){
      /* cuenta nueva: si este navegador tenía datos de antes, se suben a la cuenta */
      const L=fb?readLocalData():null;store.mergeAsked=true;
      if(L){state.cfg=L.cfg;state.weeks=Object.assign({},L.weeks,state.weeks);markDirty('cfg');Object.keys(L.weeks).forEach(k=>markDirty(k));
        toast('Subiendo a tu cuenta los datos de este navegador…');flushAll();
        store.fs.waitForPendingWrites().then(()=>{clearLocal();toast('Datos subidos a tu cuenta y borrados del navegador')},()=>{})}
      else{state.cfg=defaultCfg();markDirty('cfg')}
    }
    ready();
    if(server){store.srv.cfg=true;synced()}
  }));
  store.unsub.push(listen(store.weeksRef,snap=>{
    let ch=false;
    snap.docs.forEach(d=>{if(WK_RE.test(d.id)&&readWeek(d.id,rawText(d.data())))ch=true});
    store.seen=true;
    if(ch)softRender();
    ready();
    if(fb&&!snap.metadata.fromCache){store.srv.weeks=true;synced()}
  }));
}
/* datos de antes de iniciar sesión, guardados solo en este navegador */
function localInfo(){const L=store.fb?readLocalData():null;if(!L)return null;return {L:L,n:Object.keys(L.weeks).filter(k=>weekHasData(L.weeks[k])).length}}
function maybeOfferMerge(){
  if(store.mergeAsked||!store.srv.cfg||!store.srv.weeks||!state.cfg)return;
  store.mergeAsked=true;
  const li=localInfo();if(!li)return;
  if(!li.n){clearLocal();return}
  let skip=false;try{skip=localStorage.getItem(LS_KEY+'.skip')===store.uid}catch(e){}
  if(skip||ui.sheet)return;
  openSheet({t:'confirm',title:'Datos en este navegador',text:'Este navegador guarda '+li.n+' semana'+(li.n>1?'s':'')+' con datos de antes de iniciar sesión. ¿Las subo a tu cuenta? Se añaden a lo que ya tienes; si una semana está en los dos sitios, se conserva la de tu cuenta.',actions:[
    {l:'Subir a mi cuenta',fn:()=>{closeSheet();mergeLocal(li.L)}},
    {l:'Ahora no (puedes hacerlo en Ajustes)',alt:1,fn:()=>{try{localStorage.setItem(LS_KEY+'.skip',store.uid)}catch(e){}closeSheet()}}]});
}
function mergeLocal(L){
  const c=state.cfg,def=defaultCfg(),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const have=new Set(c.exercises.map(e=>e.id));
  L.cfg.exercises.forEach(e=>{if(!have.has(e.id)){c.exercises.push(e);have.add(e.id)}});
  TRAIN.forEach(t=>{if(same(c.routines[t],def.routines[t])&&!same(L.cfg.routines[t],def.routines[t]))c.routines[t]=L.cfg.routines[t].filter(id=>have.has(id))});
  if(same(c.landmarks,def.landmarks))c.landmarks=L.cfg.landmarks;
  if(same(c.rts,def.rts))c.rts=L.cfg.rts;
  if(same(c.defaultWeek,def.defaultWeek))c.defaultWeek=L.cfg.defaultWeek;
  if(same(c.run,def.run))c.run=L.cfg.run;
  if(same(c.gym,def.gym))c.gym=L.cfg.gym;
  if(same(c.blk,def.blk))c.blk=L.cfg.blk;
  markDirty('cfg');
  let add=0,kept=0;
  Object.keys(L.weeks).forEach(k=>{const lw=L.weeks[k];if(!weekHasData(lw))return;
    if(weekHasData(state.weeks[k])){kept++;return}
    state.weeks[k]=lw;markDirty(k);add++});
  render();flushAll();
  toast('Subiendo '+add+' semana'+(add===1?'':'s')+'…');
  store.fs.waitForPendingWrites().then(()=>{
    if(kept){try{localStorage.setItem(LS_KEY+'.skip',store.uid)}catch(e){}
      toast(add+' subidas. '+kept+' ya existían en tu cuenta: la copia del navegador se conserva (Ajustes).')}
    else{clearLocal();toast('Listo: '+add+' semana'+(add===1?'':'s')+' subida'+(add===1?'':'s')+' y copia del navegador borrada.')}
    if(ui.tab==='biblioteca')softRender();
  },()=>{});
}

