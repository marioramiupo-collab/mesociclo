/* ============================ cálculo de volumen ============================ */
function emptyAgg(){
  const g={};GROUPS.forEach(k=>g[k]={sets:0,reps:0,ton:0,st:0});
  return {groups:g,sets:0,reps:0,ton:0,st:0,rpeW:0,rpeN:0,rirW:0,rirN:0,dist:0,time:0,days:0,loose:0,runD:0,runT:0,runDT:0,runTT:0,runN:0,runMiss:0,runS:0};
}
/* onlyDone: solo lo hecho. Si no, lo programado; con now, lo que se ve ahora en las casillas */
function rowStats(r,onlyDone,now){
  const e=exOf(r.ex);if(!e)return null;
  const str=e.kind!=='dist';
  const o={g:e.group,sets:0,reps:0,ton:0,st:0,rpeW:0,rpeN:0,rirW:0,rirN:0,dist:0,time:0,runD:0,runT:0,runDT:0,runTT:0};
  r.s.forEach(q=>{
    if(onlyDone&&!q.done)return;
    const t=onlyDone||now?q:planVals(q);
    if(!setValid(t,e))return;
    o.sets++;
    if(str){o.reps+=nz(t.reps);o.ton+=nz(t.kg)*nz(t.reps)}else{o.dist+=nz(t.dist);o.time+=nz(t.time);if(e.run){o.runD+=nz(t.dist);o.runT+=nz(t.time);if(nz(t.dist)>0&&nz(t.time)>0){o.runDT+=nz(t.dist);o.runTT+=nz(t.time)}}}
    if(has(t.rpe)){o.st+=pts(+t.rpe);o.rpeW+=+t.rpe;o.rpeN++}
    if(has(t.rir)){o.rirW+=+t.rir;o.rirN++}
  });
  return o.sets?o:null;
}
let memo={ver:-1,wk:{}};
function aggWeek(k){return aggW(k,state.cfg.mode==='done')}
function aggW(k,done){
  if(memo.ver!==state.ver){memo={ver:state.ver,wk:{}}}
  const mk=k+(done?'d':'p');
  if(memo.wk[mk])return memo.wk[mk];
  const a=emptyAgg(),w=getWeek(k);
  w.days.forEach(d=>{
    let any=false;
    gymsOf(d).forEach(b=>dayRows(b).forEach(r=>{
      const x=rowStats(r,done);if(!x)return;
      any=true;a.sets+=x.sets;a.reps+=x.reps;a.ton+=x.ton;a.st+=x.st;a.dist+=x.dist;a.time+=x.time;
      a.rpeW+=x.rpeW;a.rpeN+=x.rpeN;a.rirW+=x.rirW;a.rirN+=x.rirN;a.runD+=x.runD;a.runT+=x.runT;a.runDT+=x.runDT;a.runTT+=x.runTT;
      const g=a.groups[x.g];
      if(g){g.sets+=x.sets;g.reps+=x.reps;g.ton+=x.ton;g.st+=x.st}else a.loose+=x.sets;
    }));
    /* las sesiones de carrera suman km y tiempo de carrera, nunca series ni kilos */
    runsOf(d).forEach(s=>{
      const x=runStats(s,done);if(!x)return;
      any=true;a.runN++;a.runS+=x.d;a.runD+=x.d;a.runT+=x.t;
      if(x.ok){a.runDT+=x.d;a.runTT+=x.t}else a.runMiss++;
    });
    if(any)a.days++;
  });
  memo.wk[mk]=a;return a;
}
const rpeAvg=a=>a.rpeN?a.rpeW/a.rpeN:0;
const rirAvg=a=>a.rirN?a.rirW/a.rirN:0;
function avgAgg(list){
  const n=list.length||1,a=emptyAgg();
  list.forEach(x=>{['sets','reps','ton','st','dist','time','rpeW','rpeN','rirW','rirN','days'].forEach(k=>a[k]+=x[k]);
    GROUPS.forEach(g=>['sets','reps','ton','st'].forEach(m=>a.groups[g][m]+=x.groups[g][m]))});
  ['sets','reps','ton','st','dist','time','days'].forEach(k=>a[k]/=n);
  GROUPS.forEach(g=>['sets','reps','ton','st'].forEach(m=>a.groups[g][m]/=n));
  return a;
}
const mval=(a,g,m)=>g==='_t'?a[m]:a.groups[g][m];
function weeksWithData(){return Object.keys(state.weeks).filter(k=>aggWeek(k).sets>0).sort()}
function monthWeeks(m){ // lunes cuyo mes es m
  const out=[];let d=parse(m+'-01');
  while(d.getDay()!==1)d.setDate(d.getDate()+1);
  while(iso(d).slice(0,7)===m){out.push(iso(d));d.setDate(d.getDate()+7)}
  return out;
}
function monthAgg(m){const ks=monthWeeks(m).filter(k=>aggWeek(k).sets>0);return {n:ks.length,a:avgAgg(ks.map(aggWeek))}}
function history(exId){
  const out=[],e=exOf(exId);
  Object.keys(state.weeks).forEach(k=>state.weeks[k].days.forEach((d,i)=>gymsOf(d).forEach(b=>{
    if(!b.rows)return;
    b.rows.forEach(r=>{if(r.ex===exId&&r.s&&r.s.some(t=>setValid(t,e)))out.push({date:addDays(k,i),r:r})});
  })));
  return out.sort((a,b)=>a.date<b.date?1:-1);
}
function fmtSet(r,e){
  const dist=e&&e.kind==='dist';
  const out=[];
  r.s.filter(t=>setValid(t,e)).map(t=>{
    if(dist){const p=[];if(nz(t.dist)>0)p.push(f0(t.dist)+' m');if(nz(t.time)>0)p.push(fTime(t.time));if(e.load&&nz(t.kg)>0)p.push(f1(t.kg)+' kg');return p.join(' ')}
    return f1(nz(t.kg))+' kg × '+f0(nz(t.reps))+(has(t.rpe)?' @'+f1(t.rpe):'');
  }).forEach(x=>{const l=out[out.length-1];if(l&&l.x===x)l.n++;else out.push({x:x,n:1})});
  return out.map(o=>(o.n>1?o.n+' × ':'')+o.x).join(' · ');
}

