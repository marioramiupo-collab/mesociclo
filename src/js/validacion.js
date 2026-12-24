/* ============================ validación de datos ============================ */
/* Todo lo que entra (nube, navegador o copia importada) pasa por aquí: tipos y valores
   conocidos, números de verdad y textos acotados. Evita que un archivo manipulado
   inyecte código en la página o rompa la app.
   Ojo: solo se conserva lo que se nombra aquí. Un campo nuevo que no se añada se pierde al guardar. */
const ID_RE=/^[A-Za-z0-9_-]{1,40}$/,WK_RE=/^\d{4}-\d{2}-\d{2}$/;
/* Versiones del modelo. Un documento sin «v» es de la versión 1. */
const CFG_V=6,WEEK_V=4,COPY_V=4;
const verOf=o=>o&&typeof o==='object'&&typeof o.v==='number'&&isFinite(o.v)?o.v:1;
const sNum=v=>{if(v===''||v==null||typeof v==='boolean'||typeof v==='object')return '';const n=+v;return isFinite(n)?n:''};
const cNum=(v,lo,hi,d)=>{const n=+v;return isFinite(n)&&v!==''&&v!=null?Math.min(hi,Math.max(lo,n)):d};
const sPos=(v,hi)=>{const n=sNum(v);return n===''||n<=0?'':Math.min(hi,n)}; /* positivo o vacío */
const sName=(v,n)=>String(v==null?'':v).replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,n);
const sText=(v,n)=>(typeof v==='string'?v:'').replace(/\r\n?/g,'\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g,' ').slice(0,n); /* conserva los saltos de línea */

/* ---------- carrera ---------- */
const MAX={dist:1e7,time:1e6,pace:36000,hr:300,rpe:10};
/* un tramo: distancia (m) o tiempo (s), con objetivo de ritmo (s/km), FC (ppm) o RPE, de a hasta b;
   est es el ritmo estimado, solo para calcular cuando el objetivo no es de ritmo */
function sStep(p){
  p=p&&typeof p==='object'?p:{};
  const ob=['pace','hr','rpe'].indexOf(p.ob)>-1?p.ob:'';
  let a=ob?sPos(p.a,MAX[ob]):'',b=ob?sPos(p.b,MAX[ob]):'';
  if(a===''){a=b;b=''}
  if(b!==''&&b<a){const x=a;a=b;b=x}
  if(b===a)b='';
  const by=p.by==='time'?'time':'dist';
  return {by:by,val:sPos(p.val,MAX[by]),ob:ob,a:a,b:b,est:ob==='pace'?'':sPos(p.est,MAX.pace)};
}
function sBlock(b){
  if(b.t==='rep')return {t:'rep',n:Math.round(cNum(b.n,1,500,1)),p:sStep(b.p),r:b.r&&typeof b.r==='object'?sStep(b.r):null,rf:!!b.rf};
  return {t:b.t==='cal'||b.t==='vc'?b.t:'con',p:sStep(b.p)};
}
const sPlan=l=>(Array.isArray(l)?l:[]).filter(b=>b&&typeof b==='object').slice(0,60).map(sBlock);
/* tiempo por zona copiado del reloj: [{id, n, t}]. El id lo une a tu zona aunque le cambies el nombre; el nombre queda
   apuntado por si la quitas */
const ZID=/^[hp][A-Za-z0-9_-]{1,30}$/;
function sZt(l){
  const seen=new Set(),o=[];
  (Array.isArray(l)?l:[]).slice(0,40).forEach(z=>{
    if(!z||typeof z!=='object')return;
    const id=String(z.id==null?'':z.id),t=sPos(z.t,MAX.time);if(!ZID.test(id)||seen.has(id)||t==='')return;
    seen.add(id);o.push({id:id,n:sName(z.n,20),t:t})});
  return o;
}
function sReal(r){
  if(!r||typeof r!=='object')return null;
  const o={dist:sPos(r.dist,MAX.dist),time:sPos(r.time,MAX.time),hr:sPos(r.hr,MAX.hr),rpe:sPos(r.rpe,MAX.rpe),nota:sText(r.nota,2000)},z=sZt(r.zt);
  if(z.length)o.zt=z;
  return o.dist===''&&o.time===''&&o.hr===''&&o.rpe===''&&!o.nota.trim()&&!z.length?null:o;
}
const sTipo=t=>RUNK.indexOf(t)>-1?t:'libre';
/* zonas: se guardan tal como se escriben; al usarlas se ordenan los límites. Cada una tiene su id: h… las de FC y p… las
   de ritmo. A las que se crearon sin él les toca siempre el mismo, según su orden */
function sZones(l,mx,pre){
  const used=new Set(),o=(Array.isArray(l)?l:[]).filter(z=>z&&typeof z==='object').slice(0,12).map(z=>{
    const id=typeof z.id==='string'&&ZID.test(z.id)&&z.id[0]===pre&&!used.has(z.id)?z.id:'';if(id)used.add(id);
    return {id:id,n:sName(z.n,20),a:sPos(z.a,mx),b:sPos(z.b,mx)}});
  o.forEach((z,i)=>{if(z.id)return;let k=i+1;while(used.has(pre+k))k++;z.id=pre+k;used.add(z.id)});
  return o;
}
function sRunCfg(r){
  r=r&&typeof r==='object'?r:{};
  const z=r.zones&&typeof r.zones==='object'?r.zones:{},seen=new Set(),tpl=[];
  (Array.isArray(r.tpl)?r.tpl:[]).slice(0,300).forEach(t=>{
    if(!t||typeof t!=='object')return;
    const id=String(t.id==null?'':t.id);if(!ID_RE.test(id)||seen.has(id))return;seen.add(id);
    tpl.push({id:id,nom:sName(t.nom,60)||'Plantilla',tipo:sTipo(t.tipo),rpe:sPos(t.rpe,MAX.rpe),plan:sPlan(t.plan)});
  });
  return {zones:{pace:sZones(z.pace,MAX.pace,'p'),hr:sZones(z.hr,MAX.hr,'h')},tpl:tpl};
}

/* ---------- bloques ---------- */
/* Los últimos valores con los que se creó un bloque, para no volver a escribirlos. n: semanas · des: semanas de descarga.
   Gimnasio: kg (% más por semana), ser (series más) cada (semanas), dur (la duración prevista sigue a las series) y, en
   descarga, ds y dk (% menos de series y de kg).
   Carrera: t, por tipo: vol (% más de lo continuo), rep (repeticiones más) cada (semanas), tam (% más en cada repetición) y
   rit (s/km más rápido); en descarga, dv (% menos). Los del gimnasio son los que ya usaba la app. Los de carrera nacen
   vacíos a propósito: no se propone ninguna progresión. */
const BLK_MIN=2,BLK_MAX=16,BLK0={n:4,gym:{kg:2.5,ser:1,cada:2,dur:true,des:[4],ds:40,dk:10},run:{t:{},des:[],dv:''}};
const RINC={vol:100,rep:50,tam:100,rit:120};
const sWks=l=>[...new Set((Array.isArray(l)?l:[]).slice(0,99).map(x=>Math.round(cNum(x,0,99,0))))].filter(x=>x>1&&x<=BLK_MAX).sort((a,b)=>a-b);
const sInt=(v,hi)=>{const n=sPos(v,hi);return n===''?'':Math.max(1,Math.round(n))}; /* entero positivo o vacío */
function sRunInc(x){ /* lo que sube un tipo de carrera; null si nada */
  if(!x||typeof x!=='object')return null;
  const o={};Object.keys(RINC).forEach(k=>{const v=(k==='rep'?sInt:sPos)(x[k],RINC[k]);if(v!==''){o[k]=v;if(k==='rep')o.cada=sInt(x.cada,12)||1}});
  return Object.keys(o).length?o:null;
}
function sBlk(b){
  b=b&&typeof b==='object'?b:{};const d=clone(BLK0),g=b.gym,r=b.run,t={};
  if(r&&typeof r==='object'&&r.t&&typeof r.t==='object')RUNK.forEach(k=>{const x=sRunInc(r.t[k]);if(x)t[k]=x});
  return {n:Math.round(cNum(b.n,BLK_MIN,BLK_MAX,d.n)),
    gym:g&&typeof g==='object'?{kg:sPos(g.kg,100),ser:sInt(g.ser,20),cada:sInt(g.cada,12)||1,dur:g.dur!==false,des:sWks(g.des),ds:sPos(g.ds,100),dk:sPos(g.dk,100)}:d.gym,
    run:r&&typeof r==='object'?{t:t,des:sWks(r.des),dv:sPos(r.dv,100)}:d.run};
}

/* ---------- gimnasio ---------- */
/* ajustes de un ejercicio para entrenar; null si no hay ninguno */
function sGymEx(x){
  if(!x||typeof x!=='object')return null;
  const o={},r=Math.round(sPos(x.rest,3600)||0),p=sPos(x.paso,100),n=sText(x.nota,500);
  if(r)o.rest=r;if(p!=='')o.paso=p;if(n.trim())o.nota=n;
  return Object.keys(o).length?o:null;
}
function sGymCfg(g,have){ /* have: ejercicios que existen */
  g=g&&typeof g==='object'?g:{};
  const ex={},l=g.ex&&typeof g.ex==='object'?g.ex:{};
  Object.keys(l).forEach(id=>{const x=have.has(id)&&id!=='__proto__'?sGymEx(l[id]):null;if(x)ex[id]=x});
  return {rest:Math.round(sPos(g.rest,3600)||0)||'',son:g.son!==false,vib:g.vib!==false,luz:g.luz===true,esc:g.esc==='rir'?'rir':'rpe',ex:ex};
}
/* registro de una sesión de gimnasio: cuándo empezó (ms), duración (s) y RPE. La hora de inicio sola no es un registro */
function sGymReal(r){
  if(!r||typeof r!=='object')return null;
  const o={ini:sPos(r.ini,9e15),time:sPos(r.time,MAX.time),rpe:sPos(r.rpe,MAX.rpe)};
  return o.time===''&&o.rpe===''?null:o;
}

/* ---------- configuración ---------- */
function sanitizeCfg(c){
  if(!c||typeof c!=='object'||!Array.isArray(c.exercises))return null;
  const def=defaultCfg(),seen=new Set(),ex=[];
  c.exercises.forEach(e=>{
    if(!e||typeof e!=='object')return;
    const id=String(e.id==null?'':e.id);if(!ID_RE.test(id)||seen.has(id))return;seen.add(id);
    const o={id:id,name:sName(e.name,80)||'Ejercicio',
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
  return migrateCfg({v:verOf(c),exercises:ex,routines:routines,landmarks:landmarks,rts:rts,defaultWeek:dw,mode:c.mode==='done'?'done':'planned',run:sRunCfg(c.run),gym:sGymCfg(c.gym,seen),blk:sBlk(c.blk)});
}
/* Migraciones. Se hacen al leer y en memoria: abrir la app no escribe nada, y un documento pasa a la
   versión nueva cuando lo editas. Cada paso se puede repetir y da siempre el mismo resultado.
   Semana 1 → 2: no hay nada que convertir; day.ses y day.u solo aparecen al usarlos.
   Semana 2 → 3: tampoco; lo programado aparte (p), la nota, la superserie (ss) y el registro del gimnasio (real)
   solo aparecen al usarlos.
   Semana 3 → 4: tampoco; la duración y el RPE previstos del gimnasio (time y rpe) y el tiempo por zona de una carrera
   (real.zt) solo aparecen al usarlos.
   Configuración 3 → 4: run (zonas y plantillas de carrera) nace vacío en sRunCfg.
   Configuración 4 → 5: gym (descansos y ajustes para entrenar) nace sin descansos en sGymCfg.
   Configuración 5 → 6: cada zona gana un id (sZones) y nace blk, los valores para crear bloques (sBlk). */
function migrateCfg(c){
  c.exercises.forEach(e=>{
    if(e.load===undefined)e.load=e.kind==='dist'?/sled|farmers|sandbag/i.test(e.name):true;
    if(e.run===undefined)e.run=e.kind==='dist'&&/carrera|running|correr/i.test(e.name)});
  if(c.v<3&&JSON.stringify(c.defaultWeek)===JSON.stringify(['Pierna','Brazo','Descanso','Torso','Full Body','Descanso','Descanso']))
    c.defaultWeek=['Descanso','Descanso','Descanso','Descanso','Descanso','Descanso','Descanso'];
  if(c.v<CFG_V)c.v=CFG_V;
  return c;
}

/* ---------- semanas ---------- */
const MAXSETS=60; /* series por ejercicio */
function sSet(t){
  t=t&&typeof t==='object'?t:{};
  const o={kg:sNum(t.kg),reps:sNum(t.reps),rpe:sNum(t.rpe),rir:sNum(t.rir),dist:sNum(t.dist),time:sNum(t.time),done:!!t.done};
  if(t.p===null)o.p=null; /* no estaba programada */
  else if(t.p&&typeof t.p==='object'&&!Array.isArray(t.p)){const p={};VAL.forEach(k=>{const n=sNum(t.p[k]);if(n!=='')p[k]=n});o.p=Object.keys(p).length?p:null}
  return o;
}
const sRows=l=>!Array.isArray(l)?null:fixSS(l.filter(r=>r&&typeof r==='object'&&typeof r.ex==='string'&&ID_RE.test(r.ex)).slice(0,80).map(r=>{
  const x={ex:r.ex};
  if(Array.isArray(r.s))x.s=r.s.slice(0,MAXSETS).map(sSet);
  else{['sets','kg','reps','rpe','rir','dist','time'].forEach(k=>{if(r[k]!==undefined)x[k]=sNum(r[k])});if(r.done!==undefined)x.done=!!r.done}
  const n=sText(r.nota,1000),g=Math.round(cNum(r.ss,0,99,0));
  if(n.trim())x.nota=n;if(g)x.ss=g;
  return x}));
function sSes(l,main){
  const seen=new Set(),out=[];
  (Array.isArray(l)?l:[]).slice(0,20).forEach(s=>{
    if(!s||typeof s!=='object')return;
    const id=String(s.id==null?'':s.id);if(!ID_RE.test(id)||seen.has(id))return;
    const mom=s.mom==='am'||s.mom==='pm'?s.mom:'';
    let o=null;
    if(s.k==='run'&&id!=='g')o={id:id,k:'run',mom:mom,tipo:sTipo(s.tipo),nom:sName(s.nom,60),rpe:sPos(s.rpe,MAX.rpe),plan:sPlan(s.plan),real:sReal(s.real)};
    else if(s.k==='gym'&&id==='g')o=main?{id:'g',k:'gym',mom:mom}:null;
    else if(s.k==='gym'&&TRAIN.indexOf(s.type)>-1)o={id:id,k:'gym',mom:mom,type:s.type,rows:sRows(s.rows)};
    if(o&&o.k==='gym'){
      const q=sGymReal(s.real),r=sPos(s.rpe,MAX.rpe),t=sPos(s.time,MAX.time);
      if(q)o.real=q;if(r!=='')o.rpe=r;if(t!=='')o.time=t; /* RPE y duración (s) previstos */
    }
    if(o){seen.add(id);out.push(o)}
  });
  if(main&&out.length&&!seen.has('g'))out.unshift({id:'g',k:'gym',mom:''});
  return out;
}
function sanitizeWeek(w){
  if(!w||typeof w!=='object'||!Array.isArray(w.days)||w.days.length!==7)return null;
  const o={days:w.days.map(d=>{
    d=d&&typeof d==='object'?d:{};
    const x={type:TYPES.indexOf(d.type)>-1?d.type:'Descanso',rows:sRows(d.rows)};
    const u=sPos(d.u,9e15);if(u!=='')x.u=u;
    setSes(x,sSes(d.ses,x.type!=='Descanso'));
    return x})};
  if(typeof w.blk==='string'&&w.blk)o.blk=w.blk.slice(0,12);
  fixWeek(o);
  return o;
}
function sanitizeWeeks(ws){const o={};if(ws&&typeof ws==='object')Object.keys(ws).forEach(k=>{if(!WK_RE.test(k))return;const w=sanitizeWeek(ws[k]);if(w)o[k]=w});return o}
const rowsData=l=>Array.isArray(l)&&l.some(r=>Array.isArray(r.s)&&!isBlank(r));
const gymSet=s=>!!s.real||has(s.rpe)||has(s.time); /* sesión de gimnasio con algo previsto o registrado, aparte de sus ejercicios */
const dayHasData=d=>rowsData(d.rows)||(d.ses||[]).some(s=>s.k==='run'||gymSet(s)||rowsData(s.rows));
const weekHasData=w=>!!w&&Array.isArray(w.days)&&w.days.some(dayHasData);

