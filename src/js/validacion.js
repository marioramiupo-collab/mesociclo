/* ============================ validación de datos ============================ */
/* Todo lo que entra (nube, navegador o copia importada) pasa por aquí: tipos y valores
   conocidos, números de verdad y textos acotados. Evita que un archivo manipulado
   inyecte código en la página o rompa la app. */
const ID_RE=/^[A-Za-z0-9_-]{1,40}$/,WK_RE=/^\d{4}-\d{2}-\d{2}$/;
const sNum=v=>{if(v===''||v==null||typeof v==='boolean'||typeof v==='object')return '';const n=+v;return isFinite(n)?n:''};
const cNum=(v,lo,hi,d)=>{const n=+v;return isFinite(n)&&v!==''&&v!=null?Math.min(hi,Math.max(lo,n)):d};
function sanitizeCfg(c){
  if(!c||typeof c!=='object'||!Array.isArray(c.exercises))return null;
  const def=defaultCfg(),seen=new Set(),ex=[];
  c.exercises.forEach(e=>{
    if(!e||typeof e!=='object')return;
    const id=String(e.id==null?'':e.id);if(!ID_RE.test(id)||seen.has(id))return;seen.add(id);
    const o={id:id,name:String(e.name==null?'':e.name).replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,80)||'Ejercicio',
      types:Array.isArray(e.types)?e.types.filter((t,i,arr)=>TRAIN.indexOf(t)>-1&&t!=='Full Body'&&arr.indexOf(t)===i):[],
      group:GROUPS.indexOf(e.group)>-1?e.group:'Pierna',kind:e.kind==='dist'?'dist':'fuerza'};
    if(e.load!==undefined)o.load=!!e.load;
    if(e.run!==undefined)o.run=!!e.run;
    ex.push(o);
  });
  const routines={};
  TRAIN.forEach(t=>{const r=c.routines&&c.routines[t];routines[t]=(Array.isArray(r)?r:def.routines[t]).filter(id=>typeof id==='string'&&seen.has(id)).slice(0,300)});
  const landmarks={};
  GROUPS.forEach(g=>{const v=c.landmarks&&c.landmarks[g];landmarks[g]=Array.isArray(v)&&v.length===3?v.map(x=>Math.round(cNum(x,0,999,0))):def.landmarks[g].slice()});
  const rts=Array.isArray(c.rts)&&c.rts.some(Array.isArray)?c.rts.filter(Array.isArray).slice(0,20).map(x=>[cNum(x[0],0,10,0),cNum(x[1],0,100,0)]):def.rts;
  const dw=Array.isArray(c.defaultWeek)&&c.defaultWeek.length===7?c.defaultWeek.map(t=>TYPES.indexOf(t)>-1?t:'Descanso'):def.defaultWeek;
  return {v:typeof c.v==='number'&&isFinite(c.v)?c.v:1,exercises:ex,routines:routines,landmarks:landmarks,rts:rts,defaultWeek:dw,mode:c.mode==='done'?'done':'planned'};
}
const sSet=t=>{t=t&&typeof t==='object'?t:{};return {kg:sNum(t.kg),reps:sNum(t.reps),rpe:sNum(t.rpe),rir:sNum(t.rir),dist:sNum(t.dist),time:sNum(t.time),done:!!t.done}};
function sanitizeWeek(w){
  if(!w||typeof w!=='object'||!Array.isArray(w.days)||w.days.length!==7)return null;
  const o={days:w.days.map(d=>{
    d=d&&typeof d==='object'?d:{};
    const type=TYPES.indexOf(d.type)>-1?d.type:'Descanso';
    let rows=null;
    if(Array.isArray(d.rows))rows=d.rows.filter(r=>r&&typeof r==='object'&&typeof r.ex==='string'&&ID_RE.test(r.ex)).slice(0,80).map(r=>{
      const x={ex:r.ex};
      if(Array.isArray(r.s))x.s=r.s.slice(0,60).map(sSet);
      else{['sets','kg','reps','rpe','rir','dist','time'].forEach(k=>{if(r[k]!==undefined)x[k]=sNum(r[k])});if(r.done!==undefined)x.done=!!r.done}
      return x});
    return {type:type,rows:rows}})};
  if(typeof w.blk==='string'&&w.blk)o.blk=w.blk.slice(0,12);
  fixWeek(o);
  return o;
}
function sanitizeWeeks(ws){const o={};if(ws&&typeof ws==='object')Object.keys(ws).forEach(k=>{if(!WK_RE.test(k))return;const w=sanitizeWeek(ws[k]);if(w)o[k]=w});return o}
const weekHasData=w=>!!w&&Array.isArray(w.days)&&w.days.some(d=>d.rows&&d.rows.some(r=>Array.isArray(r.s)&&!isBlank(r)));

