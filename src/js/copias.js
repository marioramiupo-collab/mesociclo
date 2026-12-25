/* ============================ copia previa a la versión nueva ============================ */
/* Antes de escribir por primera vez, esta versión guarda en el dispositivo (IndexedDB) el texto original de todos
   los documentos. Mientras quede alguno en formato antiguo sin copiar, los cambios esperan. Se puede repetir:
   - si llega un documento antiguo que aún no estaba, se añade a la primera copia, que así acaba teniendo el
     original de todos aunque se empiece sin conexión y con los datos a medias;
   - si uno ya copiado vuelve a aparecer en formato antiguo con otro contenido (por ejemplo, después de volver a la
     versión anterior), se hace otra copia. Se conservan la primera y las dos últimas.
   Se borran al cerrar sesión, como el resto de la copia local. */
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
/* documentos en formato antiguo cuyo texto original todavía no está en ninguna copia */
const unkept=()=>store.nocopy?[]:Object.keys(store.old).filter(k=>store.old[k]&&store.kept[k]!==store.raw[k]);
async function keepCopy(rec,old){
  const l=await bkList(),a=l[0],miss=old.filter(k=>!l.some(b=>b.docs[k]===rec.docs[k]));
  if(!miss.length)return;
  if(a&&miss.every(k=>a.docs[k]===undefined)){miss.forEach(k=>{a.docs[k]=rec.docs[k]});await bkTx('readwrite',s=>s.put(a));return}
  await bkTx('readwrite',s=>s.put(rec));
  await bkDrop(l.slice(1,-1)).catch(()=>{});
}
function prepare(){
  if(store.safe||store.prep||store.denied||store.newer)return;
  const old=unkept();if(!old.length){goSafe();return}
  store.prep=true;
  const rec={id:store.uid+'.'+Date.now(),uid:store.uid,f:Date.now(),docs:Object.assign({},store.raw)};
  let asked=false;const fail=()=>{if(asked)return;asked=true;store.prep=false;if(pending())askCopy(rec)};
  const t=setTimeout(fail,6000);
  /* aunque tarde más de la cuenta, si al final se guarda ya no hace falta descargarla */
  keepCopy(rec,old).then(()=>{clearTimeout(t);Object.assign(store.kept,rec.docs);store.prep=false;prepare()},()=>{clearTimeout(t);fail()});
}
function goSafe(){
  store.safe=true;store.prep=false;clearTimeout(store.askT);
  if(ui.sheet&&ui.sheet.copy)closeSheet();
  Object.keys(store.dirty).forEach(k=>{if(!store.timers[k])flush(k)});
  pump();
}
const goOn=()=>{store.nocopy=true;goSafe()};
/* este navegador no deja guardar la copia: se pide descargarla, y se vuelve a pedir si se cierra sin responder */
function askCopy(rec){
  clearTimeout(store.askT);if(store.safe||store.denied)return;
  store.askT=setTimeout(()=>askCopy(rec),ui.sheet?1500:15000);if(ui.sheet)return;
  setSv('err');
  openSheet({t:'confirm',copy:true,title:'Copia antes de guardar',text:'Esta versión guarda los datos de otra forma y antes hace una copia de los que tienes, pero este navegador no lo permite. Descárgala para que pueda guardar los cambios. '+(store.fb?'Si cierras la app sin responder, se quedan en este dispositivo y te lo vuelvo a preguntar.':'Si cierras la app sin responder, los guardo igualmente para que no se pierdan.'),actions:[
    {l:'Descargar la copia y seguir',fn:()=>saveFile('mesociclo-copia-previa-'+iso(new Date())+'.json',copyText(rec),'application/json').then(r=>{if(r)goOn();else toast('No se pudo descargar')})},
    {l:'Seguir sin copia',alt:1,fn:goOn}]});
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
/* Una página antigua que siga abierta en otro dispositivo guarda la semana sin lo que no conoce: las sesiones, lo
   programado aparte, las notas, las superseries, la duración y el RPE del gimnasio y el tiempo por zona; y los ajustes,
   sin zonas, plantillas, descansos ni valores de los bloques. Lo último visto queda apuntado aquí y, si llega un documento
   en formato antiguo que lo ha perdido, se vuelve a poner. En cada semana, «k» lleva las sesiones y «k.x», lo de los ejercicios del gimnasio principal. */
const shKey=k=>'mesociclo.ses.'+store.uid+'.'+k;
function saveShadow(k,l){ // l: sesiones por día, o la configuración de carrera; null si no hay nada que apuntar
  try{const t=l&&JSON.stringify(l),K=shKey(k);if(!t)localStorage.removeItem(K);else if(localStorage.getItem(K)!==t)localStorage.setItem(K,t)}catch(e){}
}
function readShadow(k){try{return JSON.parse(localStorage.getItem(shKey(k))||'null')}catch(e){return null}}
const shWeek=w=>w.days.some(d=>d.ses)?w.days.map(d=>d.ses||0):null;
const shRun=r=>r.zones.pace.length||r.zones.hr.length||r.tpl.length?r:null;
const shGym=g=>JSON.stringify(g)!==JSON.stringify(defaultCfg().gym)?g:null;
const shBlk=b=>JSON.stringify(b)!==JSON.stringify(BLK0)?b:null;
/* por ejercicio: [id, nota, superserie, lo programado de cada serie (0 = igual que lo hecho, 1 = sin programar)] */
const rowX=r=>!!(r.nota||r.ss||r.s.some(t=>t.p!==undefined));
const shRow=r=>rowX(r)?[r.ex,r.nota||'',r.ss||0,r.s.map(t=>t.p===undefined?0:t.p||1)]:[r.ex];
const shRows=w=>w.days.some(d=>d.rows&&d.rows.some(rowX))?w.days.map(d=>d.rows&&d.rows.some(rowX)?d.rows.map(shRow):0):null;
function shadow(kind){
  if(kind==='cfg'){saveShadow('cfg',shRun(state.cfg.run));saveShadow('gym',shGym(state.cfg.gym));saveShadow('blk',shBlk(state.cfg.blk));return}
  const w=state.weeks[kind];saveShadow(kind,shWeek(w));saveShadow(kind+'.x',shRows(w));
}
/* vuelve a poner en unos ejercicios lo que les falta; se emparejan por ejercicio y orden de aparición */
function graft(rows,l){
  const by=new Map();l.forEach(a=>{if(Array.isArray(a)){if(!by.has(a[0]))by.set(a[0],[]);by.get(a[0]).push(a)}});
  rows.forEach(r=>{const a=(by.get(r.ex)||[]).shift();if(!a||a.length<4)return;
    if(!r.nota&&a[1])r.nota=a[1];if(!r.ss&&a[2])r.ss=a[2];
    if(Array.isArray(a[3]))a[3].forEach((p,j)=>{const t=r.s[j];if(p&&t&&t.p===undefined)t.p=p===1?null:p})});
  return sRows(rows);
}
/* Completa una semana en formato antiguo con lo que había antes. l: sesiones de cada día; x: lo de sus ejercicios.
   v: versión en la que está escrita. La 1 pierde las sesiones enteras; en la 2 están, y se completa lo que llegó después;
   a la 3 solo pueden faltarle la previsión del gimnasio y el tiempo por zona. Devuelve en cuántos días se ha recuperado algo. */
function regain(w,v,l,x){
  let n=0;
  w.days.forEach((d,i)=>{
    const a=dayTxt(d),old=Array.isArray(l)&&Array.isArray(l[i])?sSes(l[i],d.type!=='Descanso'):[];
    if(old.length)setSes(d,v<2?old:sesOf(d).map(s=>{
      const o=old.find(q=>q.id===s.id&&q.k===s.k);if(!o)return s;
      if(s.k==='run'){if(s.real&&!s.real.zt&&o.real&&o.real.zt)s.real.zt=o.real.zt;return s}
      if(v<3){if(o.real&&!s.real)s.real=o.real;if(o.rows&&s.rows)s.rows=graft(s.rows,o.rows.map(shRow))}
      return Object.assign(s,gymPrev(o),gymPrev(s))}));
    if(v<3&&d.rows&&Array.isArray(x)&&Array.isArray(x[i]))d.rows=graft(d.rows,x[i]);
    if(dayTxt(d)!==a)n++;
  });
  return n;
}
const reattach=(k,w,v)=>regain(w,v,readShadow(k),readShadow(k+'.x'));
/* Completa lo que se acaba de leer (x; o es el original y v, su versión) con lo que una versión antigua haya borrado al guardarlo, y
   apunta lo que trae. Devuelve si faltaba algo */
function recover(k,o,x,v){
  if(k!=='cfg'){
    const a=x.days.map(dayTxt),n=v<WEEK_V?reattach(k,x,v):0;
    if(n)x.days.forEach((d,i)=>{if(dayTxt(d)!==a[i])d.u=Date.now()});
    if(v>1){saveShadow(k,shWeek(x));saveShadow(k+'.x',shRows(x))}
    return n>0;
  }
  const r=o.run?null:readShadow('cfg'),g=o.gym?null:readShadow('gym'),b=o.blk?null:readShadow('blk');
  if(o.run)saveShadow('cfg',shRun(x.run));else if(r)x.run=sRunCfg(r);
  if(o.gym)saveShadow('gym',shGym(x.gym));else if(g)x.gym=sGymCfg(g,new Set(x.exercises.map(e=>e.id)));
  if(o.blk)saveShadow('blk',shBlk(x.blk));else if(b)x.blk=sBlk(b);
  return !!(r||g||b);
}
function backToast(){toast('He recuperado datos que una versión antigua de la app había borrado. Actualízala en tus otros dispositivos.')}

/* ============================ borrador del editor de carrera ============================ */
/* Si cambias de app a medias y el móvil cierra la página, al volver sigues donde estabas. */
const DR_KEY='mesociclo.borrador';
function keepDraft(){
  if(!store.booted)return; /* se cierra antes de haberlo leído */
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
  if(b.tpl!==undefined){ui.tab='biblioteca';goHash('biblioteca');ui.exTab='car';openRun({tpl:state.cfg.run.tpl.some(t=>t.id===b.tpl)?b.tpl:null,draft:r,changed:1})}
  else{
    if(!WK_RE.test(b.wk)||!(b.di>=0&&b.di<=6))return;
    ui.wk=b.wk;ui.di=b.di;ui.tab='semana';goHash('semana');
    openRun({wk:b.wk,di:b.di,id:sesById(getWeek(b.wk).days[b.di],b.id)?b.id:null,draft:r,changed:1});
  }
  toast('Sigues con lo que estabas editando');
}

/* al cerrar sesión no queda nada de la cuenta en el dispositivo */
function clearDevice(){
  clearTimeout(trT);T.ses=T.rest=null;T.open=false;saveTr();
  try{Object.keys(localStorage).forEach(k=>{if(k===IN_KEY||['mesociclo.ses.','mesociclo.pend.'].some(p=>k.indexOf(p+store.uid+'.')===0))localStorage.removeItem(k)})}catch(e){}
  dropDraft();
  return bkList().then(bkDrop).catch(()=>{});
}

