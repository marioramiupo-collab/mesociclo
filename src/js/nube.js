/* ============================ persistencia ============================ */
const SVT={saving:'Guardando…',err:'Sin guardar',saved:'Guardado ✓',offline:'Sin conexión'};
function setSv(s){store.sv=s;const e=document.getElementById('sv');if(e){e.className='sv'+(s==='err'?' err':s==='offline'?' off':'');e.textContent=SVT[s]||''}refreshAcct()}
function markDirty(kind){
  state.ver++;store.dirty[kind]=true;
  clearTimeout(store.timers[kind]);
  if(store.mode==='cloud'&&store.sv!=='err')setSv('saving');
  store.timers[kind]=setTimeout(()=>flush(kind),350);
}
function flushAll(){Object.keys(store.dirty).forEach(k=>{if(store.timers[k]){clearTimeout(store.timers[k]);flush(k)}})}
window.addEventListener('pagehide',flushAll);
let lastDay=iso(new Date());
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){flushAll();return}
  /* si la app se queda abierta y cambia el día, «hoy» se actualiza al volver */
  const t=iso(new Date());
  if(t!==lastDay){const od=parse(lastDay),oldWk=mondayKey(od),oldDi=(od.getDay()+6)%7;lastDay=t;
    if(ui.wk===oldWk&&ui.di===oldDi){ui.wk=mondayKey(new Date());ui.di=todayIdx()}
    if(state.cfg)softRender()}
});
function flush(kind){
  store.timers[kind]=null;
  if(store.mode==='local'){saveLocal();delete store.dirty[kind];return}
  if(store.mode!=='cloud')return;
  if(store.fb){fbWrite(kind);return}
  store.queue=store.queue.then(async()=>{
    try{
      if(kind==='cfg')await store.appRef.set({cfg:clone(state.cfg),updated:Date.now()});
      else await store.weeksRef.doc(kind).set(clone(state.weeks[kind]));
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
  const data=kind==='cfg'?state.cfg:state.weeks[kind];if(!data)return;
  const ref=kind==='cfg'?store.appRef:store.weeksRef.doc(kind);
  let p;try{p=ref.set({j:JSON.stringify(data),updated:Date.now()})}catch(e){p=Promise.reject(e)}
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
function saveLocal(){try{localStorage.setItem(LS_KEY,JSON.stringify({cfg:state.cfg,weeks:state.weeks}))}catch(e){}}
function readLocalData(){
  let d=null;try{d=JSON.parse(localStorage.getItem(LS_KEY)||'null')}catch(e){}
  if(!d||typeof d!=='object')return null;
  const c=sanitizeCfg(d.cfg);return c?{cfg:c,weeks:sanitizeWeeks(d.weeks)}:null;
}
function clearLocal(){try{localStorage.removeItem(LS_KEY);localStorage.removeItem(LS_KEY+'.skip')}catch(e){}}
function loadLocal(){
  try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()}catch(e){}
  const L=readLocalData();
  if(L){state.cfg=L.cfg;state.weeks=L.weeks}
  else{state.cfg=defaultCfg();saveLocal()}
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
function isStandalone(){try{return navigator.standalone===true||matchMedia('(display-mode: standalone)').matches}catch(e){return false}}
function bareScreen(html){$('#top').innerHTML='';$('#tabs .tabs-in').innerHTML='';$('#main').innerHTML=html}
function fbLogin(msg){
  bareScreen('<div class="loading" style="padding:70px 8px"><b>Mesociclo</b>Tus entrenamientos, privados en tu cuenta de Google.'
    +'<div style="margin-top:24px"><button class="btn block" id="fbgo">Entrar con Google</button></div>'
    +'<div id="fbmsg" role="alert" style="margin-top:14px;font-size:13px;color:var(--danger)"></div>'
    +'<p class="note" style="margin-top:18px">Entra siempre con la misma cuenta: así tu progreso aparece en cualquier móvil u ordenador.'
    +(isStandalone()?' Si la ventana de Google no llega a abrirse, abre esta web en Safari o Chrome e inicia sesión allí.':'')+'</p></div>');
  if(msg)$('#fbmsg').textContent=msg;
  $('#fbgo').onclick=fbSignIn;
}
async function fbSignIn(){
  const b=$('#fbgo'),m=$('#fbmsg');
  if(b){b.disabled=true;b.textContent='Abriendo Google…'}if(m)m.textContent='';
  const p=new firebase.auth.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});
  try{await firebase.auth().signInWithPopup(p)}
  catch(e){
    const c=(e&&e.code)||'';
    if(b){b.disabled=false;b.textContent='Entrar con Google'}
    if(c==='auth/popup-closed-by-user'||c==='auth/cancelled-popup-request'||c==='auth/user-cancelled')return;
    if(m)m.textContent=AUTH_MSG[c]||('No se pudo iniciar sesión ('+(c||'error desconocido')+'). Vuelve a intentarlo.');
  }
}
async function initFirebase(){
  if(!window.firebase||!firebase.auth||!firebase.firestore){bareScreen('<div class="loading"><b>Mesociclo</b>No se pudo cargar el inicio de sesión. Recarga la página.</div>');return}
  firebase.initializeApp(window.FB_CFG);
  const auth=firebase.auth(),fs=firebase.firestore();
  if(window.FB_EMU){auth.useEmulator(window.FB_EMU.auth,{disableWarnings:true});fs.useEmulator(window.FB_EMU.host,window.FB_EMU.port)} /* solo en pruebas locales */
  try{await fs.enablePersistence({synchronizeTabs:true})}catch(e){store.noPersist=true}
  store.fs=fs;
  let started=false;
  auth.onAuthStateChanged(u=>{
    if(store.loggingOut)return;
    if(!u){if(started){location.reload();return}fbLogin();return}
    if(started)return;started=true;
    store.fb=u;
    bareScreen('<div class="loading"><b>Mesociclo</b>Cargando tu plan…</div>');
    startCloud(fs,u.uid);
  },()=>fbLogin('No se pudo comprobar la sesión. Recarga la página.'));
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
function readDoc(raw,san){try{return san(raw&&typeof raw.j==='string'?JSON.parse(raw.j):raw)}catch(e){return null}}
function startCloud(db,uid){
  store.mode='cloud';store.db=db;store.uid=uid;
  store.appRef=db.doc('data/users/'+uid+'/app');
  store.weeksRef=store.appRef.collection('weeks');
  slowT=setTimeout(()=>{if(state.cfg)return;
    bareScreen('<div class="loading" style="padding:60px 8px"><b>Mesociclo</b>No consigo descargar tus datos. Si es la primera vez que entras en este dispositivo, hace falta conexión a internet.<div style="margin-top:22px"><button class="btn alt block" id="rl">Reintentar</button></div></div>');
    $('#rl').onclick=()=>location.reload()},12000);
  const fb=!!store.fb;
  const onErr=e=>{if(fb&&e&&e.code==='permission-denied'){fbDenied();return}toast('Sin conexión con el almacenamiento')};
  const listen=(ref,fn)=>fb?ref.onSnapshot({includeMetadataChanges:true},fn,onErr):ref.onSnapshot(fn,onErr);
  store.unsub.push(listen(store.appRef,snap=>{
    const server=fb&&!snap.metadata.fromCache;
    if(server&&!snap.metadata.hasPendingWrites){store.lastSync=store.lastSync||Date.now();refreshAcct()}
    if(snap.exists){
      clearTimeout(slowT);
      const c=readDoc(snap.data(),d=>sanitizeCfg(d&&Array.isArray(d.exercises)?d:d&&d.cfg));
      if(!c){if(!state.cfg)bareScreen('<div class="loading"><b>Mesociclo</b>No se pueden leer los datos de tu cuenta. Avísame y lo revisamos: no se ha borrado nada.</div>');return}
      if(!store.dirty.cfg&&JSON.stringify(c)!==JSON.stringify(state.cfg)){
        const first=!state.cfg;state.cfg=c;state.ver++;
        if(first)boot();else{if(migrate(state.cfg))markDirty('cfg');softRender()}
      }
    }else if(!snap.metadata.fromCache&&!state.cfg){
      clearTimeout(slowT);
      /* cuenta nueva: si este navegador tenía datos de antes, se suben a la cuenta */
      const L=fb?readLocalData():null;store.mergeAsked=true;
      if(L){state.cfg=L.cfg;state.weeks=Object.assign({},L.weeks,state.weeks);markDirty('cfg');Object.keys(L.weeks).forEach(k=>markDirty(k));boot();
        toast('Subiendo a tu cuenta los datos de este navegador…');flushAll();
        store.fs.waitForPendingWrites().then(()=>{clearLocal();toast('Datos subidos a tu cuenta y borrados del navegador')},()=>{})}
      else{state.cfg=defaultCfg();markDirty('cfg');boot()}
    }
    if(server){store.srv.cfg=true;maybeOfferMerge()}
  }));
  store.unsub.push(listen(store.weeksRef,snap=>{
    let ch=false;
    snap.docs.forEach(d=>{
      if(!WK_RE.test(d.id)||store.dirty[d.id])return;
      const v=readDoc(d.data(),sanitizeWeek);if(!v)return;
      if(JSON.stringify(v)!==JSON.stringify(state.weeks[d.id])){state.weeks[d.id]=v;ch=true}
    });
    if(ch){state.ver++;if(state.cfg)softRender()}
    if(fb&&!snap.metadata.fromCache){store.srv.weeks=true;maybeOfferMerge()}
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
  migrate(c);markDirty('cfg');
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

