/* ============================ carga, tiempo por zona y resumen de la semana ============================ */
/* Carga = RPE de la sesión × minutos. Nada de esto se guarda: sale siempre de lo programado y de lo registrado. Donde
   falta un dato no se estima: se cuenta como que falta y se dice. */

/* una sesión está hecha si tiene registro o, en gimnasio, alguna serie con ✓ */
const sesDone=(d,s)=>!!s.real||s.k!=='run'&&anyDone(gymBox(d,s.id).rows||[]);
/* duración (s), RPE y carga de una sesión, previstos o hechos. t y load son 0 si no se saben */
function effort(s,done){
  const r=done?s.real||{}:s,c=!done&&s.k==='run'?planCalc(s.plan):null,t=c?(c.tOk?c.t:0):nz(r.time);
  return {t:t,rpe:has(r.rpe)?+r.rpe:'',load:loadOf(r.rpe,t)};
}

/* ---------- tiempo por zona ---------- */
/* Tus zonas, en orden. Una de FC y una de ritmo con el mismo nombre son la misma: así se puede programar por ritmo y
   copiar del reloj el tiempo por zonas de FC. Sin nombre, se llaman por su posición. */
function zoneList(){
  const o=[];
  ['hr','pace'].forEach(k=>state.cfg.run.zones[k].forEach((z,i)=>{
    if(!z.n&&!has(z.a)&&!has(z.b))return;
    const n=z.n||'Zona '+(i+1),q=n.toLowerCase();let r=o.find(x=>x.q===q);
    if(!r)o.push(r={q:q,n:n,ids:[]});r.ids.push(z.id);if(!r[k])r[k]=z}));
  return o;
}
/* zona de un tramo: la de su FC o la de su ritmo, objetivo o estimado (con un rango, la de su valor medio) */
function zoneOfStep(p,Z){
  const f=(k,v)=>{const z=zoneFor(k,v);return z?Z.find(r=>r.ids.indexOf(z.id)>-1):null};
  return p.ob==='hr'&&f('hr',has(p.b)?(+p.a+ +p.b)/2:nz(p.a))||f('pace',stepPace(p))||null;
}
/* tiempo programado en cada zona: {t: segundos por zona, none: sin zona} */
function planZones(plan,Z){
  const o={t:{},none:0};
  plan.forEach(b=>blockSteps(b).forEach(x=>{
    const t=stepCalc(x[0]).t*x[1],z=t>0?zoneOfStep(x[0],Z):null;
    if(z)o.t[z.q]=(o.t[z.q]||0)+t;else o.none+=t}));
  return o;
}
/* Tiempo registrado en cada zona: [{q, n, id, t}]. Se busca tu zona por su id y, si ya no existe, sale con el nombre que
   tenía: si hay otra que se llama igual, es la misma (q). */
function doneZones(r,Z){
  const o=[];
  (r&&r.zt||[]).forEach(x=>{
    const n=x.n||'Otra zona',z=Z.find(q=>q.ids.indexOf(x.id)>-1)||{q:n.toLowerCase(),n:n},y=o.find(q=>q.q===z.q);
    if(y)y.t+=+x.t;else o.push({q:z.q,n:z.n,id:x.id,t:+x.t})});
  return o;
}

/* ---------- resumen de una semana ---------- */
/* n: sesiones · km: metros · t: segundos corriendo · sets y ton: gimnasio · run y gym: carga · z: segundos por zona y zn sin
   zona. …Miss: a cuántas sesiones les falta ese dato */
const sideSum=()=>({n:0,km:0,kmMiss:0,t:0,tMiss:0,sets:0,ton:0,run:0,runMiss:0,gym:0,gymMiss:0,z:{},zn:0});
function sumWeek(w){
  const Z=zoneList(),P=sideSum(),D=sideSum(),names=Z.map(z=>({q:z.q,n:z.n}));
  const add=(o,k,v,ok)=>{o[k]+=v;if(!ok)o[k+'Miss']++};
  const load=(o,k,e)=>add(o,k,Math.round(e.load),e.load>0); /* redondeada: así el total es la suma de lo que se ve en cada sesión */
  const zone=(o,q,n,t)=>{if(!names.some(x=>x.q===q))names.push({q:q,n:n});o.z[q]=(o.z[q]||0)+t};
  w.days.forEach(d=>sesOf(d).forEach(s=>{
    const done=sesDone(d,s);
    if(s.k==='run'){
      if(s.plan.length||!done){ /* una carrera registrada sin plan no estaba programada */
        const c=planCalc(s.plan),z=planZones(s.plan,Z);
        P.n++;add(P,'km',c.d,c.dOk);add(P,'t',c.t,c.tOk);load(P,'run',effort(s,false));
        Object.keys(z.t).forEach(q=>zone(P,q,'',z.t[q]));P.zn+=z.none;
      }
      if(done){
        const r=s.real,t=nz(r.time),l=doneZones(r,Z);let sum=0;
        D.n++;add(D,'km',nz(r.dist),nz(r.dist)>0);add(D,'t',t,t>0);load(D,'run',effort(s,true));
        l.forEach(x=>{sum+=x.t;zone(D,x.q,x.n,x.t)});D.zn+=Math.max(0,t-sum);
      }
      return;
    }
    const g=gymBox(d,s.id),p=gymTotals(g,false),h=gymTotals(g,true);
    /* los ejercicios marcados como carrera suman sus km y su tiempo, sin zona */
    const put=(o,x,e)=>{o.n++;o.sets+=x.sets;o.ton+=x.ton;load(o,'gym',e);
      if(x.runD||x.runT){add(o,'km',x.runD,x.runT<=x.runTT);add(o,'t',x.runT,x.runD<=x.runDT);o.zn+=x.runT}};
    if(p.sets||has(s.rpe)||has(s.time)||!done)put(P,p,effort(s,false));
    if(done)put(D,h,effort(s,true));
  }));
  return {P:P,D:D,zones:names.filter(z=>P.z[z.q]||D.z[z.q]),any:Z.length>0};
}
let memoS={ver:-1,wk:{}};
function weekSum(k){
  if(memoS.ver!==state.ver)memoS={ver:state.ver,wk:{}};
  return memoS.wk[k]||(memoS.wk[k]=sumWeek(getWeek(k)));
}
