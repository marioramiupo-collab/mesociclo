/* ============================ copia previa a la versión nueva ============================ */
/* Antes de escribir por primera vez, esta versión guarda en el dispositivo (IndexedDB) el texto original de todos
   los documentos. Mientras no esté guardado, los cambios esperan. Se puede repetir: solo se hace otra copia si hay
   documentos en formato antiguo que no estén ya en ninguna, por ejemplo después de volver a la versión anterior.
   Se conservan la primera y las dos últimas. Se borran al cerrar sesión, como el resto de la copia local. */
const BK_DB='mesociclo-copias';
const bkTx=(mode,fn)=>new Promise((ok,ko)=>{
  const o=indexedDB.open(BK_DB,1);
  o.onupgradeneeded=()=>{o.result.createObjectStore('copias',{keyPath:'id'})};
  o.onerror=()=>ko(o.error);
  o.onsuccess=()=>{
    const db=o.result,t=db.transaction('copias',mode);let r=null;
    t.oncomplete=()=>{db.close();ok(r&&r.result)};
    t.onerror=t.onabort=()=>{db.close();ko(t.error||new Error('copias'))};
    r=fn(t.objectStore('copias'));
  };
});
/* copias de esta cuenta, de la más antigua a la más nueva */
const bkList=()=>bkTx('readonly',s=>s.getAll()).then(l=>l.filter(b=>b.uid===store.uid).sort((a,b)=>a.f-b.f));
const bkDrop=l=>l.length?bkTx('readwrite',s=>{l.forEach(b=>s.delete(b.id))}):Promise.resolve();
/* las copias se descargan con el mismo formato que «Copia de seguridad» y se restauran igual */
function copyText(b){
  const weeks={};Object.keys(b.docs).forEach(k=>{if(k!=='cfg')weeks[k]=parseDoc(b.docs[k])});
  return JSON.stringify({app:'mesociclo',v:COPY_V,cfg:cfgOf(parseDoc(b.docs.cfg)),weeks:weeks});
}
function prepare(){
  if(store.safe||store.prep)return;
  const old=Object.keys(store.old).filter(k=>store.old[k]);
  if(!old.length){store.safe=true;return}
  store.prep=true;
  const rec={id:store.uid+'.'+Date.now(),uid:store.uid,f:Date.now(),docs:Object.assign({},store.raw)};
  const work=bkList().then(l=>old.every(k=>l.some(b=>b.docs[k]===rec.docs[k]))?null
    :bkTx('readwrite',s=>s.put(rec)).then(()=>bkDrop(l.slice(1,-1)).catch(()=>{})));
  Promise.race([work,new Promise((ok,ko)=>setTimeout(()=>ko(new Error('tiempo')),6000))])
    .then(goSafe,()=>{store.prep=false;askCopy(rec)});
}
function goSafe(){store.safe=true;store.prep=false;Object.keys(store.dirty).forEach(k=>{if(!store.timers[k])flush(k)})}
/* este navegador no deja guardar la copia: se pide descargarla */
function askCopy(rec){
  if(store.safe||store.denied)return;
  if(ui.sheet){clearTimeout(store.askT);store.askT=setTimeout(()=>askCopy(rec),1500);return}
  openSheet({t:'confirm',title:'Copia antes de guardar',text:'Esta versión guarda los datos de otra forma y antes hace una copia de los que tienes, pero este navegador no lo permite. Descárgala para seguir. Hasta entonces no se guardan los cambios.',actions:[
    {l:'Descargar la copia y seguir',fn:()=>saveFile('mesociclo-copia-previa-'+iso(new Date())+'.json',copyText(rec),'application/json').then(r=>{if(r){closeSheet();goSafe()}else toast('No se pudo descargar')})},
    {l:'Seguir sin copia',alt:1,fn:()=>{closeSheet();goSafe()}}]});
}
/* tarjeta de Ajustes: se rellena después de pintar, porque leer las copias tarda un momento */
function fillCopies(){
  bkList().then(l=>{
    const e=$('#bkc');if(!e||!l.length)return;store.bkl=l;
    e.innerHTML='<div class="note" style="margin-top:14px">Copia hecha en este dispositivo antes de que la versión nueva guardara nada. Se borra al cerrar sesión.</div>'
      +l.map((b,i)=>'<button class="btn alt block" style="margin-top:8px" data-act="bkget" data-i="'+i+'">'+ic('dl')+'Copia previa · '+esc(new Date(b.f).toLocaleDateString('es-ES',{day:'numeric',month:'short',year:'numeric'}))+'</button>').join('');
  }).catch(()=>{});
}
function getCopy(i){const b=(store.bkl||[])[i];if(b)saveFile('mesociclo-copia-previa-'+iso(new Date(b.f))+'.json',copyText(b),'application/json').then(r=>toast(r?'Copia descargada':'No se pudo descargar'))}

/* ============================ sesiones borradas por una versión antigua ============================ */
/* Una página antigua que siga abierta en otro dispositivo guarda la semana sin las sesiones nuevas (y los ajustes
   sin zonas ni plantillas), porque no las conoce. La última lista vista queda apuntada aquí, y si llega un documento
   en formato antiguo que las ha perdido, se vuelven a poner. */
const shKey=k=>'mesociclo.ses.'+store.uid+'.'+k;
function saveShadow(k,l){ // l: sesiones por día, o la configuración de carrera; null si no hay nada que apuntar
  try{const t=l&&JSON.stringify(l),K=shKey(k);if(!t)localStorage.removeItem(K);else if(localStorage.getItem(K)!==t)localStorage.setItem(K,t)}catch(e){}
}
function readShadow(k){try{return JSON.parse(localStorage.getItem(shKey(k))||'null')}catch(e){return null}}
const shWeek=w=>w.days.some(d=>d.ses)?w.days.map(d=>d.ses||0):null;
const shRun=r=>r.zones.pace.length||r.zones.hr.length||r.tpl.length?r:null;
/* devuelve en cuántos días se han vuelto a poner sesiones */
function reattach(k,w){
  const l=readShadow(k);let n=0;
  if(Array.isArray(l))w.days.forEach((d,i)=>{if(Array.isArray(l[i])){setSes(d,sSes(l[i],d.type!=='Descanso'));if(d.ses)n++}});
  return n;
}
function backToast(){toast('He recuperado datos de carrera que una versión antigua de la app había borrado. Recárgala en tus otros dispositivos.')}

/* ============================ borrador del editor de carrera ============================ */
/* Si cambias de app a medias y el móvil cierra la página, al volver sigues donde estabas. */
const DR_KEY='mesociclo.borrador';
function keepDraft(){
  const u=ui.sheet,s=u&&u.t==='confirm'&&u.back||u; /* también si está preguntando si descartar */
  try{
    if(s&&s.t==='runedit'&&runSig(s.draft)!==s.orig)localStorage.setItem(DR_KEY,JSON.stringify({uid:store.uid,at:Date.now(),wk:s.wk,di:s.di,id:s.id,tpl:s.tpl,draft:s.draft}));
    else localStorage.removeItem(DR_KEY);
  }catch(e){}
}
function dropDraft(){try{localStorage.removeItem(DR_KEY)}catch(e){}}
function restoreDraft(){
  let b=null;try{b=JSON.parse(localStorage.getItem(DR_KEY)||'null')}catch(e){}
  dropDraft();
  if(!b||b.uid!==store.uid||!(Date.now()-b.at<432e5)||!b.draft)return; /* 12 horas */
  const r=sSes([Object.assign({},b.draft,{id:'x',k:'run'})],false)[0];
  if(b.tpl!==undefined){ui.tab='biblioteca';ui.exTab='car';openRun({tpl:state.cfg.run.tpl.some(t=>t.id===b.tpl)?b.tpl:null,draft:r,changed:1})}
  else{
    if(!WK_RE.test(b.wk)||!(b.di>=0&&b.di<=6))return;
    ui.wk=b.wk;ui.di=b.di;ui.tab='semana';
    openRun({wk:b.wk,di:b.di,id:sesById(getWeek(b.wk).days[b.di],b.id)?b.id:null,draft:r,changed:1});
  }
  toast('Sigues con lo que estabas editando');
}

/* al cerrar sesión no queda nada de la cuenta en el dispositivo */
function clearDevice(){
  try{Object.keys(localStorage).forEach(k=>{if(k.indexOf('mesociclo.ses.'+store.uid+'.')===0)localStorage.removeItem(k)})}catch(e){}
  dropDraft();
  return bkList().then(bkDrop).catch(()=>{});
}

