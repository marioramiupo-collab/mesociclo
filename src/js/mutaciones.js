/* ============================ mutaciones ============================ */
/* sid = sesión de gimnasio del día; sin sid, la principal. fn recibe el objeto que lleva type y rows. */
function mutDay(wk,di,fn,sid){const w=ensureWeek(wk),g=gymBox(w.days[di],sid);if(!g)return;if(!g.rows)g.rows=routineRows(g.type);fn(g,w);markDirty(wk)}
/* deja una sesión de gimnasio como recién puesta: con los ejercicios de la rutina, sin previsión y sin registro */
function clearGym(d,sid){const g=gymBox(d,sid),s=(d.ses||[]).find(x=>x.id===(sid||'g'));if(g)g.rows=null;if(s){delete s.real;delete s.rpe;delete s.time;setSes(d,d.ses)}}
function setType(wk,di,type,sid){
  const w=ensureWeek(wk),d=w.days[di],g=gymBox(d,sid);if(!g)return;
  if(type==='Descanso'&&(g!==d||(d.ses||[]).some(s=>s.id!=='g'))){askFree(wk,di,sid);return}
  const put=keep=>{g.type=type;if(!keep)clearGym(d,sid);setSes(d,sesOf(d));if(type==='Descanso')dropLive(wk,di);markDirty(wk);closeSheet();render()};
  const S=sesById(d,sid||'g');if(!rowsData(g.rows)&&!(S&&gymSet(S))){put(false);return}
  openSheet({t:'confirm',title:'Cambiar a '+type,text:'Este día ya tiene datos. ¿Qué hago con ellos?',actions:[
    {l:'Cambiar y borrar datos',danger:1,fn:()=>put(false)},
    {l:'Cambiar tipo y conservar mis filas',fn:()=>put(true)},
    {l:'Cancelar',alt:1,fn:closeSheet}]});
}
function syncDay(wk,di,sid){
  let added=0;
  mutDay(wk,di,d=>{const have=new Set(d.rows.map(r=>r.ex));routineRows(d.type).forEach(r=>{if(!have.has(r.ex)){d.rows.push(r);added++}})},sid);
  toast(added?('Añadidos '+added+' ejercicios de la rutina'):'Ya tiene todos los de la rutina');render();
}

/* ---------- sesiones ---------- */
const MAXSES=12;
/* cambia la lista de sesiones de un día y la deja ordenada por momento */
function mutSes(wk,di,fn){const d=ensureWeek(wk).days[di],l=sesOf(d).map(s=>s),r=fn(l,d);setSes(d,r||l);markDirty(wk)}
function addGym(wk,di,type){
  const d=ensureWeek(wk).days[di];
  if(sesOf(d).length>=MAXSES){toast('Ese día ya tiene '+MAXSES+' sesiones');return}
  if(d.type==='Descanso'&&!rowsData(d.rows)){d.type=type;d.rows=null;setSes(d,sesOf(d));ui.sid='g';markDirty(wk);return}
  const id=newId();mutSes(wk,di,l=>{l.push({id:id,k:'gym',mom:'',type:type,rows:null})});ui.sid=id;
}
function addRun(wk,di,run){ /* devuelve el id de la sesión nueva */
  if(sesOf(getWeek(wk).days[di]).length>=MAXSES){toast('Ese día ya tiene '+MAXSES+' sesiones');return null}
  const id=newId();mutSes(wk,di,l=>{l.push(Object.assign(clone(run),{id:id,k:'run'}))});return id;
}
const setMom=(wk,di,id,mom)=>mutSes(wk,di,l=>l.map(s=>s.id===id?Object.assign(s,{mom:mom}):s));
/* sube o baja una sesión entre las de su mismo momento */
function canMove(d,id,k){const l=sesOf(d),i=l.findIndex(s=>s.id===id),o=l[i+k];return i>-1&&!!o&&o.mom===l[i].mom}
const moveSes=(wk,di,id,k)=>mutSes(wk,di,l=>{const i=l.findIndex(s=>s.id===id),x=l[i];l[i]=l[i+k];l[i+k]=x});
function removeSes(wk,di,id){
  const d=ensureWeek(wk).days[di];if(isLive(wk,di,id))stopTrain();
  if(id==='g'){
    d.type='Descanso';d.rows=null;
    /* si queda otro gimnasio, pasa al sitio de siempre */
    const o=(d.ses||[]).find(s=>s.k==='gym'&&s.id!=='g');
    if(o){d.type=o.type;d.rows=o.rows;if(isLive(wk,di,o.id)){T.ses.sid='g';saveTr()}}
    setSes(d,(d.ses||[]).filter(s=>s.id!=='g').map(s=>s===o?Object.assign({id:'g',k:'gym',mom:o.mom},o.real?{real:o.real}:{},gymPrev(o)):s));
  }else setSes(d,sesOf(d).filter(s=>s.id!==id));
  ui.sid=null;markDirty(wk);
}
const sesHasData=(d,s)=>s.k==='run'?s.plan.length>0||!!s.real:gymSet(s)||rowsData(gymBox(d,s.id).rows);
function askRemove(wk,di,id){
  const d=getWeek(wk).days[di],s=sesById(d,id);if(!s)return;
  const go=()=>{removeSes(wk,di,id);closeSheet();toast('Sesión quitada');render()};
  if(!sesHasData(d,s)){go();return}
  openSheet({t:'confirm',title:'Quitar '+sesName(d,s),text:s.k==='run'&&s.real?'Se borran lo programado y lo que registraste de esta carrera.':'Se borran los datos de esta sesión.',actions:[
    {l:'Quitar sesión',danger:1,fn:go},{l:'Cancelar',alt:1,fn:closeSheet}]});
}
/* «Descanso» en un día con varias sesiones: se pregunta qué quitar */
function askFree(wk,di,sid){
  const d0=getWeek(wk).days[di],l=sesOf(d0),n=l.length,g=l.find(s=>s.id===(sid||'g'));
  const free=()=>{const d=ensureWeek(wk).days[di];d.type='Descanso';d.rows=null;delete d.ses;ui.sid=null;dropLive(wk,di);markDirty(wk);closeSheet();render()};
  openSheet({t:'confirm',title:'Poner descanso',text:n===1?'Este día tiene '+(l[0].k==='run'?'una carrera':'una sesión')+'. Si lo dejas libre, se borra con sus datos.':'Este día tiene '+n+' sesiones: '+l.map(s=>sesName(d0,s)).join(', ')+'.',actions:[].concat(
    g&&n>1?[{l:'Quitar solo '+sesName(d0,g),fn:()=>{removeSes(wk,di,g.id);closeSheet();render()}}]:[],
    [{l:'Dejar el día libre y borrar '+(n===1?'la sesión':'las '+n),danger:1,fn:free},{l:'Cancelar',alt:1,fn:closeSheet}])});
}

/* ---------- copias para volver a programar: nada sale marcado como hecho ni registrado ---------- */
/* duración y RPE previstos de una sesión de gimnasio, si los tiene */
const gymPrev=s=>{const o={};['rpe','time'].forEach(k=>{if(has(s[k]))o[k]=s[k]});return o};
/* rowsOf(objeto con type y rows) devuelve los ejercicios copiados, o null para usar la rutina */
function dupSes(s,rowsOf){
  if(s.id==='g')return Object.assign({id:'g',k:'gym',mom:s.mom},gymPrev(s));
  if(s.k==='gym')return Object.assign({id:newId(),k:'gym',mom:s.mom,type:s.type,rows:rowsOf(s)},gymPrev(s));
  return Object.assign(clone(s),{id:newId(),real:null});
}
function dupDay(d,rowsOf){
  const o={type:d.type,rows:d.type==='Descanso'?null:rowsOf(d)};
  if(d.ses)setSes(o,d.ses.map(s=>dupSes(s,rowsOf)));
  return o;
}
/* Un ejercicio listo para volver a programarlo: sin ✓ ni nota del día. Se parte de lo que se ve en las casillas (lo
   hecho, si ya se entrenó) o, con plan, de lo que estaba programado. La superserie se conserva. */
function freshRow(r,plan){
  const l=plan?planRow(r).s:r.s,o={ex:r.ex,s:(l.length?l:[blankSet()]).map(t=>{const c=blankSet();VAL.forEach(k=>{c[k]=t[k]});return c})};
  if(r.ss)o.ss=r.ss;
  return o;
}
const undone=rows=>rows.map(r=>freshRow(r));
/* ¿hay en esa semana algo programado distinto de lo hecho? Entonces se puede elegir de qué se parte */
const weekDiff=k=>getWeek(k).days.some(d=>gymsOf(d).some(g=>(g.rows||[]).some(r=>planDiff(r)||r.s.some(t=>t.p===null))));
function copyWeek(src,dst,pct,plan){
  const s=getWeek(src),rowsOf=g=>dayRows(g).map(r=>{
    const c=freshRow(r,plan);
    c.s.forEach(t=>{if(pct&&has(t.kg)&&+t.kg>0)t.kg=Math.round(+t.kg*(1+pct/100)*2)/2});
    return c});
  state.weeks[dst]={days:s.days.map(d=>dupDay(d,rowsOf))};dropLive(dst);markDirty(dst);
}
/* añade una copia de una sesión a otro día, detrás de lo que ya haya */
function copySes(src,id,dst){
  const sd=getWeek(src.k).days[src.i],s=sesById(sd,id);if(!s)return false;
  const d=ensureWeek(dst.k).days[dst.i];
  if(sesOf(d).length>=MAXSES){toast('Un día no puede tener más de '+MAXSES+' sesiones');return false}
  if(s.k==='run')mutSes(dst.k,dst.i,l=>{l.push(dupSes(s))});
  else{
    const g=gymBox(sd,id),rows=g.rows?undone(g.rows):null;
    if(d.type==='Descanso'&&!rowsData(d.rows)){d.type=g.type;d.rows=rows;setSes(d,[Object.assign({id:'g',k:'gym',mom:s.mom},gymPrev(s))].concat((d.ses||[]).filter(x=>x.id!=='g')));markDirty(dst.k)}
    else mutSes(dst.k,dst.i,l=>{l.push(Object.assign({id:newId(),k:'gym',mom:s.mom,type:g.type,rows:rows},gymPrev(s)))});
  }
  return true;
}

