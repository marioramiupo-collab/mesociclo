/* ============================ cambios pendientes de subir ============================ */
/* Con cuenta de Google, cada cambio se aparta en el dispositivo (localStorage) en cuanto se hace, junto con el texto de la cuenta del
   que parte, y se sube cuando hay conexión. Nunca se escribe a ciegas: dentro de una transacción se lee lo que hay en la cuenta y,
   si otro dispositivo lo ha cambiado mientras tanto, se junta con lo de aquí (mezcla.js) antes de guardarlo.
   store.held[k]: j = lo de aquí · b = el texto de la cuenta del que parte, null si no había ninguno · t = la hora («updated») con la que
   está guardado b · a = los que se han intentado subir desde b: si aparece alguno en la cuenta, es que llegó aunque no volviera la
   respuesta · at = cuándo se editó.
   Está pendiente mientras j y b no sean iguales. Después sigue apartado hasta que la cuenta devuelve ese texto: la copia sin
   conexión de Firestore puede ser anterior, y al abrir se vería lo de antes. */
const PEND=()=>'mesociclo.pend.'+store.uid+'.';
const isCfg=k=>k==='cfg',maxV=k=>isCfg(k)?CFG_V:WEEK_V;
const refOf=k=>isCfg(k)?store.appRef:store.weeksRef.doc(k);
const waits=k=>{const h=store.held[k];return !!h&&h.j!==h.b};
const pending=()=>store.blind>0||Object.keys(store.held).some(waits)||Object.keys(store.dirty).length>0;
const openDoc=(k,j)=>{const o=parseDoc(j);return isCfg(k)?cfgOf(o):o};
const cleanDoc=(k,j)=>isCfg(k)?sanitizeCfg(openDoc(k,j)):sanitizeWeek(openDoc(k,j));
const textOf=(k,x)=>JSON.stringify(isCfg(k)?x:Object.assign({v:WEEK_V},x));
/* lo que se ve, escrito como se guardaría */
const seenText=k=>{const x=isCfg(k)?state.cfg:state.weeks[k];return x?textOf(k,isCfg(k)?sanitizeCfg(x):sanitizeWeek(x)):''};
/* junta dos versiones de un documento, l y r, que salen del mismo texto a (null si no había). w, at y t: ver mezcla.js */
const mixDoc=(k,a,l,r,w,at,t)=>{const x=j=>typeof j==='string'?cleanDoc(k,j):null,m=(t||[]).map(x);return isCfg(k)?mixCfg(x(a),l,r,w,m):mixWeek(x(a),l,r,at,m)};
/* hora con la que está guardado en la cuenta el texto del que se parte. Cada guardado lleva una mayor que la del anterior, así que un
   texto con una hora menor es que llega tarde */
const timeOf=k=>{const h=store.held[k];return (h?h.t:store.at[k])||0};
/* guarda en el dispositivo lo apartado de un documento, o lo borra. false si no cabe o el navegador no deja */
function keepHeld(k){
  const h=store.held[k],s=h?JSON.stringify(h):null;
  try{if(s)localStorage.setItem(PEND()+k,s);else localStorage.removeItem(PEND()+k);store.text[k]=s;return true}catch(e){return false}
}
/* aparta lo que se ve ahora. false si no se puede guardar en el dispositivo */
function hold(k){
  if(!fresh(k))return false;
  const h=store.held[k],b=h?h.b:store.raw[k]===undefined?null:store.raw[k],j=docText(k);
  if(j!==(h?h.j:b)){
    store.held[k]={j:j,b:b,t:timeOf(k),a:h?h.a:[],at:Date.now()};
    if(!keepHeld(k)){delete store.held[k];keepHeld(k);return false}
    shadow(k);
  }
  delete store.dirty[k];return true;
}
/* Lo apartado lo comparten todas las ventanas que tengan abierta la app: antes de usarlo se mira si otra lo ha cambiado. Como todas
   escriben a partir de lo último que hay, basta con tomarlo; lo que aquí esté todavía sin apartar se junta con ello.
   false si lo ha escrito una versión más nueva */
function fresh(k){
  let s=null;try{s=localStorage.getItem(PEND()+k)}catch(e){}
  if(s===(store.text[k]||null))return true;
  const h=store.held[k],o=parseDoc(s),str=v=>typeof v==='string'?v:null,j=o&&str(o.j);
  if(j&&verOf(openDoc(k,j))>maxV(k)){tooNew(true);return false}
  const x=j?cleanDoc(k,j):null;
  if(!x){ /* otra ventana lo ha subido y ya lo ha visto en la cuenta: está guardado con una hora mayor que la de b */
    store.text[k]=s;if(h){store.raw[k]=h.j;store.at[k]=h.t+(waits(k)?1:0);store.old[k]=false;delete store.held[k]}
    return true}
  let m=x;
  if(textOf(k,x)!==seenText(k)){
    leave();
    if(store.dirty[k])m=mixDoc(k,h?h.j:store.raw[k],cleanDoc(k,docText(k)),x,true);
  }
  const R=h?undefined:store.raw[k],at=store.at[k]||0;
  store.text[k]=s;store.held[k]={j:j,b:str(o.b),t:+o.t||0,a:(Array.isArray(o.a)?o.a:[]).filter(str),at:+o.at||0};
  if(str(o.b)!==null){store.raw[k]=o.b;store.at[k]=+o.t||0;store.old[k]=verOf(openDoc(k,o.b))<maxV(k)}
  putDoc(k,m);
  if(R!==undefined&&at>store.held[k].t)take(k,R,at,true); /* aquí ya se conocía algo más nuevo de la cuenta */
  return true;
}
/* todo lo apartado: al abrir es lo que quedó sin subir y es lo que se ve */
function loadHeld(){
  let l=[];const p=PEND();
  try{l=Object.keys(localStorage).filter(k=>k.indexOf(p)===0).map(k=>k.slice(p.length)).filter(k=>isCfg(k)||WK_RE.test(k))}catch(e){}
  new Set(l.concat(Object.keys(store.held))).forEach(fresh);
}
/* cambia lo que se ve por x. Se vuelve a pintar con draw(), una sola vez aunque lleguen muchos documentos */
function putDoc(k,x){
  if(!isCfg(k))setBase(k,x);
  if(textOf(k,x)===seenText(k))return;
  const p=liveAt();
  if(isCfg(k))state.cfg=x;else state.weeks[k]=x;
  state.ver++;store.redraw=true;liveTo(p);
}
function draw(){if(store.redraw){store.redraw=false;softRender()}}
/* antes de cambiar lo que se ve: se da por terminada la casilla en la que se escribe y se cierra la hoja de un ejercicio o una
   serie, que se reconocen por su sitio en la lista y podrían ser ya otros */
function leave(){
  if(!store.booted)return;
  if(typing())document.activeElement.blur();
  if(ui.sheet&&ui.sheet.i!==undefined)closeSheet();
}

/* ---------- lo que hay en la cuenta ---------- */
/* En la cuenta está ahora el texto R (null si no hay nada), escrito en el momento at. Lo de aquí pasa a partir de él: si trae cambios
   de otro dispositivo, se juntan. Devuelve false si de momento no se puede; con now no se espera a que se deje de escribir */
function take(k,R,at,now){
  if(store.fb&&store.dirty[k]?!hold(k):!fresh(k))return false;
  const h=store.held[k],n=store.late[k];if(n&&!(at<n[1]))delete store.late[k];
  if(R===null){if(h&&h.b!==null){h.b=null;h.t=0;keepHeld(k)}return true}
  if(R===(h?h.b:store.raw[k])||h&&(R===h.j||h.a.indexOf(R)>-1)){based(k,R,at);return true}
  /* con una hoja abierta o escribiendo, espera: interrumpiría, y el toque siguiente podría caer en otro ejercicio */
  if(!now&&store.booted&&(typing()||ui.sheet)){store.late[k]=[R,at];return false}
  const o=openDoc(k,R),v=verOf(o);if(v>maxV(k)){tooNew();return false}
  const x=isCfg(k)?sanitizeCfg(o):sanitizeWeek(o);store.bad[k]=!x;
  if(!x&&isCfg(k)){if(!state.cfg)noCfg();return false}
  gotDoc(k,R,v<maxV(k));store.at[k]=at||0;if(!x||store.dirty[k])return false;
  const back=recover(k,o,x,v);
  if(!h){putDoc(k,x);if(back){markDirty(k);backToast()}return true}
  const l=cleanDoc(k,h.j),m=mixDoc(k,h.b,l,x,h.at>=(at||0),at,h.a),t=textOf(k,m),tx=textOf(k,x);
  /* si no queda nada de aquí que la cuenta no tenga ya, no hay nada que subir */
  h.b=R;h.t=at||0;h.a=[];h.j=t===tx&&!back&&v===maxV(k)?R:t;
  const kept=keepHeld(k);putDoc(k,m);shadow(k);
  if(!kept){delete store.held[k];keepHeld(k);markDirty(k)}
  if(back)backToast();else if(t!==tx&&t!==textOf(k,l))joinToast();
  return true;
}
/* lo de aquí ya lleva todo lo que hay en R: a partir de ahora se cuenta desde ahí */
function based(k,R,at){
  const h=store.held[k];store.at[k]=at||0;if(store.raw[k]!==R){store.raw[k]=R;store.old[k]=false}
  if(h&&(h.b!==R||h.t!==store.at[k])){h.b=R;h.t=store.at[k];h.a=[];keepHeld(k)}
}
function joinToast(){
  if(Date.now()-(store.joined||0)<8000)return;store.joined=Date.now();
  toast('He juntado los cambios de este dispositivo con los que había en tu cuenta',4000);
}
/* Aviso de Firestore: texto de un documento. cache: sale de la copia del dispositivo, que puede ser anterior a lo que ya se sabe.
   Si llega tarde no se le hace caso: enseguida llegará el bueno. Pero también puede haberlo guardado una versión antigua de la app en un
   aparato con la hora mal, y entonces no llega otro: a los pocos segundos se pregunta a la cuenta (ask) */
function got(k,R,at,cache){
  if(!fresh(k))return;
  if(at<timeOf(k)){if(!cache&&!store.odd[k])store.odd[k]=setTimeout(()=>ask(k),4000);return}
  clearTimeout(store.odd[k]);store.odd[k]=0;
  if(take(k,R,at)&&!cache&&store.held[k]&&!waits(k)){delete store.held[k];keepHeld(k)}
}
function ask(k){if(store.busy[k]||navigator.onLine===false)store.odd[k]=setTimeout(()=>ask(k),4000);else{store.odd[k]=0;send(k)}}
/* lo que llegó mientras se escribía o había una hoja abierta */
function later(){
  const l=store.late,n=Object.keys(l);if(!n.length||typing()||ui.sheet)return;
  store.late={};n.forEach(k=>got(k,l[k][0],l[k][1]));
  draw();showSync();pump();
}

/* ---------- subir ---------- */
const STOP={};
/* si la clave de acceso caduca justo entre leer y guardar y no se puede renovar, el SDK no contesta nunca */
const inTime=(p,ms)=>{let t;const end=new Promise((ok,ko)=>{t=setTimeout(()=>ko({code:'deadline-exceeded'}),ms)});return Promise.race([p,end]).finally(()=>clearTimeout(t))};
/* Sube lo pendiente: cada documento de uno en uno y, como mucho, cuatro a la vez. slow: el navegador dice que no hay conexión, pero
   puede equivocarse, así que de vez en cuando se prueba igualmente */
function pump(slow){
  clearTimeout(store.retry);store.retry=0;
  if(!store.fb||!store.safe||store.denied||store.newer||store.loggingOut)return;
  const l=Object.keys(store.held).filter(k=>waits(k)&&!store.busy[k]&&!store.bad[k]&&!store.late[k]);if(!l.length)return;
  if(navigator.onLine===false&&!slow){store.retry=setTimeout(()=>pump(true),60000);return}
  l.slice(0,Math.max(0,4-Object.keys(store.busy).length)).forEach(send);
}
async function send(k){
  let out=null,t=0,fail=null;store.busy[k]=1;
  try{
    /* lo que una versión anterior dejara en la cola del SDK se sube antes: si no, iría a ciegas detrás de esto */
    await store.fs.waitForPendingWrites();
    await store.fb.getIdToken(); /* si ha caducado se renueva antes, por lo mismo */
    await inTime(store.fs.runTransaction(async tx=>{
      fresh(k);const v=timeOf(k),s=await tx.get(refOf(k)),d=s.exists?s.data():null;t=d&&+d.updated||0;
      fresh(k);if(timeOf(k)>Math.max(v,t))throw {code:'aborted'}; /* mientras llegaba se ha sabido de algo más nuevo: se lee otra vez */
      if(!take(k,d?rawText(d):null,t)||!waits(k)||!store.safe)throw STOP;
      const h=store.held[k];out=h.j;t=Math.max(Date.now(),t+1);
      if(h.a.indexOf(out)<0){h.a=h.a.slice(-3).concat(out);keepHeld(k)}
      tx.set(refOf(k),{j:out,updated:t});
    }),200000);
    fresh(k);if(timeOf(k)<t)based(k,out,t);
  }catch(e){if(e!==STOP)fail=e||{}}
  delete store.busy[k];if(store.denied||store.loggingOut)return;
  draw();if(!store.safe)prepare();
  if(fail)again(k,fail);
  else{store.lastSync=Date.now();store.tries=0;clearTimeout(store.offT);store.offT=0;if(store.sv!=='saved')setSv('saving');pump()}
  showSync();
}
/* no se ha podido subir: sigue apartado y se vuelve a intentar, cada vez más despacio */
function again(k,e){
  if(e.code==='permission-denied'){lastTry(k);return}
  if(gone(e))return;
  if(['unavailable','deadline-exceeded','aborted','cancelled','failed-precondition','auth/network-request-failed'].indexOf(e.code)<0)failed();
  if(store.retry)return; /* ya lo ha pedido otro documento */
  store.tries=Math.min(5,store.tries+1);store.retry=setTimeout(pump,1500*Math.pow(2,store.tries));
}
function failed(){
  setSv('err');
  if(!store.errToast){store.errToast=1;toast('No se pudo guardar. Reintentando…');setTimeout(()=>{store.errToast=0},8000)}
}
/* si la cuenta deja escribir un documento pero no leerlo suelto, se guarda como hacía la versión anterior */
function lastTry(k){
  const h=store.held[k];if(!h)return;
  const t=Math.max(Date.now(),h.t+1);
  store.busy[k]=1;refOf(k).set({j:h.j,updated:t}).then(()=>{delete store.busy[k];got(k,h.j,t);showSync();pump()},
    e=>{delete store.busy[k];if(e&&e.code==='permission-denied')fbDenied();else{again(k,e||{});showSync()}});
}
/* estado que se enseña arriba, y aviso a quien espera a que esté todo subido */
function showSync(){
  if(!store.fb||store.denied||store.loggingOut)return;
  if(pending()){
    if(store.newer)setSv('err');
    else if(store.sv!=='err')setSv(navigator.onLine===false||store.sv==='offline'?'offline':'saving');
    if(!store.offT)store.offT=setTimeout(()=>{store.offT=0;if(pending()&&store.sv==='saving'&&!Object.keys(store.late).length)setSv('offline')},3000);
    return;
  }
  clearTimeout(store.offT);store.offT=0;if(store.sv!=='saved')setSv('saved');
  const l=store.waiting;store.waiting=[];
  if(l.length)store.fs.waitForPendingWrites().then(()=>l.forEach(f=>f()),()=>{});
}
const whenSaved=()=>new Promise(ok=>{store.waiting.push(ok);store.tries=0;pump();showSync()});
/* vuelve la conexión, se vuelve a la app u otra ventana ha cambiado algo */
function wake(){
  if(!store.fb||!store.booted||store.loggingOut)return;
  checkIn();loadHeld();draw();store.tries=0;
  if(store.sv==='offline'&&navigator.onLine!==false)setSv('saving');
  showSync();pump();
}
window.addEventListener('online',wake);
window.addEventListener('offline',showSync);
/* otra ventana ha apartado algo: ya lo sube ella. Solo si se cierra antes de hacerlo se sube desde aquí */
window.addEventListener('storage',e=>{
  if(!store.fb||!store.booted||store.loggingOut||e.key&&e.key.indexOf(PEND())!==0)return;
  loadHeld();draw();showSync();if(!store.retry)store.retry=setTimeout(pump,5000);
});
