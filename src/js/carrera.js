/* ============================ carrera: cálculo y textos ============================ */
/* Unidades guardadas: metros, segundos, segundos por km y pulsaciones por minuto.
   Nada de lo que se calcula aquí se guarda: siempre sale de los bloques o de lo registrado. */
const blankStep=()=>({by:'dist',val:'',ob:'pace',a:'',b:'',est:''});
const blankBlock=t=>t==='rep'?{t:'rep',n:1,p:blankStep(),r:blankStep(),rf:false}:{t:t,p:blankStep()};
const stepBlank=p=>!has(p.val)&&!has(p.a)&&!has(p.b)&&!has(p.est);
const blockBlank=b=>stepBlank(b.p)&&(b.t!=='rep'||!b.r||stepBlank(b.r));
/* los bloques sin rellenar no cuentan en el editor ni se guardan */
const filled=plan=>plan.filter(b=>!blockBlank(b));
const RUN0={rodaje:['con'],larga:['con'],umbral:['cal','rep','vc'],intervalos:['cal','rep','vc'],cuestas:['cal','rep','vc'],competicion:['con'],libre:['con']};
const blankRun=tipo=>({k:'run',mom:'',tipo:tipo,nom:'',rpe:'',plan:RUN0[tipo].map(blankBlock),real:null});

/* Ritmo con el que se calcula un tramo: el objetivo (la media si es un rango) o el estimado. 0 = no se sabe. */
const stepPace=p=>p.ob==='pace'&&nz(p.a)>0?(nz(p.b)>0?(+p.a+ +p.b)/2:+p.a):nz(p.est);
function stepCalc(p){
  const v=nz(p.val),q=stepPace(p);
  if(!(v>0))return {d:0,t:0,dOk:false,tOk:false};
  return p.by==='time'?{d:q?v/q*1000:0,t:v,dOk:!!q,tOk:true}:{d:v,t:v/1000*q,dOk:true,tOk:!!q};
}
/* Un bloque: n veces el trabajo y n-1 la recuperación (n si se cuenta también la última) */
function blockSteps(b){ /* [[tramo, veces]] */
  const n=b.t==='rep'?Math.max(1,nz(b.n)):1,l=[[b.p,n]],k=b.rf?n:n-1;
  if(b.t==='rep'&&b.r&&k)l.push([b.r,k]);
  return l;
}
function blockCalc(b){
  const o={d:0,t:0,dOk:true,tOk:true};
  blockSteps(b).forEach(x=>{const c=stepCalc(x[0]);o.d+=c.d*x[1];o.t+=c.t*x[1];o.dOk=o.dOk&&c.dOk;o.tOk=o.tOk&&c.tOk});
  return o;
}
/* Una sesión. Si a un bloque le falta un dato, el total queda marcado como incompleto en vez de inventarlo. */
function planCalc(plan){
  const o={d:0,t:0,dOk:plan.length>0,tOk:plan.length>0,miss:0,pace:0};
  plan.forEach(b=>{const c=blockCalc(b);o.d+=c.d;o.t+=c.t;o.dOk=o.dOk&&c.dOk;o.tOk=o.tOk&&c.tOk;if(!c.dOk||!c.tOk)o.miss++});
  o.ok=o.dOk&&o.tOk;
  if(o.ok&&o.d>0)o.pace=o.t/o.d*1000;
  return o;
}
/* Carga de una sesión = RPE de la sesión × minutos */
const loadOf=(rpe,s)=>has(rpe)&&+rpe>0&&s>0?+rpe*s/60:0;
/* Lo que aporta una carrera a los totales: lo programado o lo hecho. null = no cuenta. */
function runStats(s,done){
  if(done){if(!s.real)return null;const d=nz(s.real.dist),t=nz(s.real.time);return {d:d,t:t,ok:d>0&&t>0}}
  if(!s.plan.length)return s.real?null:{d:0,t:0,ok:false};
  const c=planCalc(s.plan);return {d:c.d,t:c.t,ok:c.ok};
}
/* zona a la que pertenece un valor de ritmo o de FC, si has definido alguna */
const zoneFor=(k,v)=>!(v>0)?null:state.cfg.run.zones[k].find(z=>has(z.a)&&has(z.b)&&v>=Math.min(z.a,z.b)&&v<=Math.max(z.a,z.b))||null;

const fPace=v=>{const t=Math.round(v);return Math.floor(t/60)+':'+pad(t%60)};
const fDist=m=>m>=1000?f2(m/1000)+' km':f0(m)+' m';
/* duración de un tramo en palabras: 45 s · 1:30 min · 10 min · 1 h 30 min */
function fSpan(s){
  s=Math.round(nz(s));
  if(s<60)return s+' s';
  if(s<3600)return s%60?fDur(s)+' min':s/60+' min';
  const m=Math.floor(s%3600/60),q=s%60;return Math.floor(s/3600)+' h'+(m?' '+m+' min':'')+(q?' '+q+' s':'');
}
function objText(p){
  if(!p.ob||!has(p.a))return '';
  const f=p.ob==='pace'?fPace:fIn,r=f(p.a)+(has(p.b)?'–'+f(p.b):'');
  return p.ob==='pace'?'a '+r+' /km':p.ob==='hr'?'a '+r+' ppm':'a RPE '+r;
}
const stepQty=p=>!has(p.val)?'sin medida':p.by==='time'?fSpan(p.val):fDist(+p.val);
const stepText=p=>stepQty(p)+(objText(p)?' '+objText(p):'');
const workText=b=>(b.t==='rep'?b.n+' × ':'')+stepText(b.p);
const recText=b=>b.t==='rep'&&b.r&&!stepBlank(b.r)&&(+b.n>1||b.rf)?stepText(b.r)+(b.rf&&+b.n>1?' (también tras la última)':''):'';
const blockText=b=>workText(b)+(recText(b)?' · rec. '+recText(b):'');
/* nombre de una carrera: el tuyo o, si no lo has puesto, sus repeticiones o su tipo */
function runName(s){
  if(s.nom)return s.nom;
  const r=s.plan.filter(b=>b.t==='rep'&&has(b.p.val));
  return r.length?r.map(b=>b.n+' × '+stepQty(b.p)).join(' + '):RUNS[s.tipo][0];
}
/* totales con «≥» cuando falta algún dato */
const totD=c=>c.d>0?(c.dOk?'':'≥ ')+f2(c.d/1000):'–';
const totT=c=>c.t>0?(c.tOk?'':'≥ ')+fDur(c.t):'–';
function missText(c){
  if(!c.miss)return '';
  const n=c.miss===1?'1 bloque':c.miss+' bloques';
  return 'Total incompleto: a '+n+' le'+(c.miss===1?'':'s')+' falta la medida o el ritmo. Con un ritmo estimado se puede calcular.';
}

