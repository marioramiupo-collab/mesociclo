/* ============================ bloques: progresión de carrera y gimnasio ============================ */
/* s = {k: lunes de la semana base, n: semanas, gym y run: como en cfg.blk, plan: partir de lo programado}.
   Todo se calcula sobre la semana base, que no cambia: así los redondeos no se acumulan. */
const blockTargets=s=>{const a=[];for(let w=1;w<s.n;w++)a.push(addDays(s.k,7*w));return a};
const isRest=(x,w)=>x.des.indexOf(w+1)>-1; /* ¿es de descarga la semana w (la base es la 0)? */
/* Cuántas veces se han aplicado los incrementos al llegar a una semana. La descarga se hace desde el nivel de la semana
   anterior y, después, se sigue subiendo desde ahí. */
function blockLevel(w,des){let l=0;for(let i=1;i<=w;i++)if(des.indexOf(i+1)<0)l++;return l}
const less=(n,pct)=>Math.max(1,Math.ceil(n*(1-nz(pct)/100)-1e-9)); /* n menos un %, hacia arriba y al menos 1 */

/* medidas de carrera con las que se puede entrenar: 100 m o 1 min en lo largo, 10 m, 10 s o 1 s en lo corto */
function roundRun(v,by){const q=by==='time'?(v>=600?60:v>=60?10:1):v>=1000?100:10;return Math.max(q,Math.round(v/q)*q)}
/* Sube una carrera al nivel L; des = semana de descarga. Cambian lo continuo y las repeticiones. El calentamiento, la vuelta
   a la calma, las recuperaciones y los objetivos de FC o RPE se quedan como están. */
function growRun(s,R,L,des){
  const x=R.t[s.tipo]||{},cut=des?1-nz(R.dv)/100:1,up=k=>1+nz(x[k])/100*L;
  const size=(p,f)=>{if(f!==1&&has(p.val))p.val=Math.min(MAX[p.by],roundRun(+p.val*f,p.by))};
  const pace=p=>{if(p.ob==='pace'&&nz(x.rit)&&L)['a','b'].forEach(k=>{if(has(p[k]))p[k]=Math.max(1,Math.round(+p[k]-x.rit*L))})};
  s.plan.forEach(b=>{
    if(b.t==='con'){size(b.p,up('vol')*cut);pace(b.p)}
    else if(b.t==='rep'){
      const n=Math.min(500,+b.n+nz(x.rep)*Math.floor(L/(nz(x.cada)||1))),one=n<2; /* con una sola repetición, la descarga la acorta */
      b.n=des&&!one?less(n,R.dv):n;size(b.p,up('tam')*(one?cut:1));pace(b.p);
    }
  });
}
function blockWeek(base,w,s){
  const G=s.gym,R=s.run,L=blockLevel(w,G.des),des=isRest(G,w);
  const kg=(1+nz(G.kg)/100*L)*(des?1-nz(G.dk)/100:1),more=nz(G.ser)*Math.floor(L/(nz(G.cada)||1));
  const fresh=g=>dayRows(g).map(r=>freshRow(r,s.plan)),rowsOf=g=>fresh(g).map(c=>{
    if(kg!==1)c.s.forEach(t=>{if(has(t.kg)&&+t.kg>0)t.kg=Math.round(+t.kg*kg*2)/2});
    for(let q=0;q<more&&c.s.length<MAXSETS;q++)c.s.push(clone(c.s[c.s.length-1]));
    if(des)c.s=c.s.slice(0,less(c.s.length,G.ds));
    return c});
  return {days:base.days.map(d=>{
    const o=dupDay(d,rowsOf);
    runsOf(o).forEach(r=>growRun(r,R,blockLevel(w,R.des),isRest(R,w)));
    /* la duración prevista del gimnasio cambia en la misma proporción que sus series, si no se pide otra cosa */
    (o.ses||[]).forEach((q,i)=>{
      if(!G.dur||q.k!=='gym'||!has(q.time))return;
      const g=gymBox(d,d.ses[i].id),a=gymTotals({type:g.type,rows:fresh(g)},false).sets,b=gymTotals(gymBox(o,q.id),false).sets;
      if(a&&b&&a!==b)q.time=Math.max(60,Math.round(q.time*b/a/60)*60)});
    return o})};
}
function createBlock(s){
  const base=clone(getWeek(s.k)),gym=base.days.some(d=>gymsOf(d).length),run=base.days.some(d=>runsOf(d).length);
  for(let w=0;w<s.n;w++){
    const k=addDays(s.k,7*w);
    if(w===0)ensureWeek(k);else{state.weeks[k]=blockWeek(base,w,s);dropLive(k)}
    state.weeks[k].blk=(w+1)+'/'+s.n+(gym&&isRest(s.gym,w)||run&&isRest(s.run,w)?' D':'');
    markDirty(k);
  }
}
/* tipos de carrera de una semana y qué se puede subir en cada uno: lo continuo (con), las repeticiones (rep) y el ritmo */
function runKinds(w){
  const o=[];
  w.days.forEach((d,i)=>runsOf(d).forEach(s=>{
    let x=o.find(q=>q.t===s.tipo);if(!x)o.push(x={t:s.tipo,l:[]});x.l.push({i:i,s:s});
    s.plan.forEach(b=>{if(b.t!=='con'&&b.t!=='rep')return;x[b.t]=1;if(b.p.ob==='pace'&&has(b.p.a))x.pace=1})}));
  return o.sort((a,b)=>RUNK.indexOf(a.t)-RUNK.indexOf(b.t));
}
