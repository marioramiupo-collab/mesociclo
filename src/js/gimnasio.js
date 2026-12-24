/* ============================ gimnasio: programado y hecho, superseries, descansos y récords ============================ */
/* Una serie guarda en kg, reps… lo último que se ha escrito. Mientras no se cambie al entrenar, eso es a la vez lo
   programado y lo hecho. Cuando cambia, lo programado pasa a t.p, solo con los valores que tenía. t.p = null: la serie
   no estaba programada. Así la versión anterior sigue leyendo lo hecho donde siempre. */
const valTxt=t=>VAL.map(k=>t[k]).join('|');
const planOf=t=>{const p={};VAL.forEach(k=>{if(has(t[k]))p[k]=+t[k]});return Object.keys(p).length?p:null}; /* null si está vacía */
/* Para «programado» en los totales: donde no programaste nada, cuenta lo registrado, como hasta ahora */
const planVals=t=>t.p?Object.assign({},t,t.p):t;
/* solo lo programado: sin las series añadidas al entrenar ni los valores que no habías puesto */
const planRow=r=>({ex:r.ex,s:r.s.filter(t=>t.p!==null).map(t=>t.p?Object.assign(blankSet(),t.p):t)});
/* ¿algo de lo programado es distinto de lo que hay ahora? */
const planDiff=r=>r.s.some(t=>t.p&&Object.keys(t.p).some(k=>t.p[k]!==t[k]));
/* una serie en palabras (82,5 kg × 5 @8 · 50 m en 1:15 con 100 kg), sin los huecos que falten; y varias, juntando las iguales */
function setTxt(t,e){
  const p=[],kg=nz(t.kg)!==0;
  if(e&&e.kind==='dist'){if(nz(t.dist)>0)p.push(f0(t.dist)+' m');if(nz(t.time)>0)p.push((p.length?'en ':'')+fTime(t.time));if(e.load&&kg)p.push((p.length?'con ':'')+f2(t.kg)+' kg')}
  else if(kg||has(t.reps))p.push((kg?f2(t.kg)+' kg':'')+(kg&&has(t.reps)?' × ':'')+(has(t.reps)?f0(t.reps)+(kg?'':' reps'):''));
  if(has(t.rpe))p.push((p.length?'@':'RPE ')+f1(t.rpe));if(has(t.rir))p.push('RIR '+f1(t.rir));
  return p.join(' ');
}
function setsTxt(l,e){
  const o=[];l.map(t=>setTxt(t,e)).filter(Boolean).forEach(x=>{const z=o[o.length-1];if(z&&z.x===x)z.n++;else o.push({x:x,n:1})});
  return o.map(z=>(z.n>1?z.n+' × ':'')+z.x).join(' · ');
}
/* totales de una sesión de gimnasio, con lo programado en sentido estricto */
function gymTotals(g,done){
  const o={sets:0,reps:0,ton:0,dist:0,time:0,rpeW:0,rpeN:0,runD:0,runT:0,runDT:0,runTT:0};
  dayRows(g).forEach(r=>{const x=rowStats(done?r:planRow(r),done,1);if(x)Object.keys(o).forEach(k=>{o[k]+=x[k]})});
  return o;
}

/* Lo que había en una serie sin ✓ la primera vez que se toca. Si en la misma visita acaba hecha con otros valores, eso
   era lo programado. Pasadas 3 horas se olvida: cambiar por la mañana lo que toca por la tarde es programar. */
const seen=new WeakMap(),VISIT=108e5;
const seenOf=t=>{const s=seen.get(t);return s&&Date.now()-s.at<VISIT?s:null};
function peek(t,p){if(!t.done&&t.p===undefined&&!seenOf(t))seen.set(t,{p:p===undefined?planOf(t):p,at:Date.now()})}
/* Una serie hecha guarda siempre lo programado, aunque coincida: así, corregirla otro día no lo cambia */
function settle(t){
  const s=seenOf(t);
  if(t.p===undefined&&t.done&&s&&s.p)t.p=Object.assign({},s.p);
  if(t.p&&!t.done&&VAL.every(k=>has(t.p[k])?t.p[k]===t[k]:!has(t[k])))delete t.p; /* vuelve a ser lo programado */
}
/* cambia los valores de una serie. Con el entrenamiento en marcha, todo lo que se cambia es lo hecho */
function editSet(wk,di,sd,i,j,fn){
  mutDay(wk,di,d=>{
    const r=d.rows[i],t=r&&r.s[j];if(!t)return;
    const b=planOf(t),a=valTxt(t);
    peek(t);fn(t,r);
    if(valTxt(t)===a)return;
    if(t.p===undefined&&isLive(wk,di,sd))t.p=b;
    settle(t);
  },sd);
  if(isLive(wk,di,sd))trMark();
}
/* live: con el entrenamiento en marcha, lo que hay en la serie antes de marcarla es lo programado */
function tick(t,v,live){peek(t);if(live&&v&&!t.done&&t.p===undefined)t.p=planOf(t);t.done=v;settle(t)}
/* una serie más, con los valores de otra. Añadida al entrenar no estaba programada; en la semana, es como hasta ahora:
   cuenta como programada, pero si la cambias enseguida, lo copiado no era un plan */
function moreSet(wk,di,sd,q,at,l){
  const n=blankSet();if(l)['kg','reps','dist','time'].forEach(k=>{n[k]=l[k]});
  if(isLive(wk,di,sd))n.p=null;else peek(n,null);
  q.splice(at,0,n);return n;
}
/* marca o desmarca una serie; devuelve los récords que supone */
function tickSet(wk,di,sd,i,j,v){
  let out=[];const live=isLive(wk,di,sd);
  mutDay(wk,di,d=>{const r=d.rows[i],t=r&&r.s[j];if(!t)return;tick(t,v,live);if(v)out=records(r.ex,t,addDays(wk,di))},sd);
  if(live)trMark(v);
  return out;
}

/* ---------- superseries ---------- */
/* Forman superserie los ejercicios seguidos con el mismo ss. blocksOf devuelve los índices, juntos los de cada una. */
function blocksOf(rows){
  const o=[];
  rows.forEach((r,i)=>{if(r.ss&&i&&rows[i-1].ss===r.ss)o[o.length-1].push(i);else o.push([i])});
  return o;
}
const blockAt=(rows,i)=>blocksOf(rows).find(b=>b.indexOf(i)>-1)||[i];
/* numera las superseries por orden y quita la marca al ejercicio que se ha quedado solo */
function fixSS(rows){let n=0;blocksOf(rows).forEach(b=>{if(b.length>1)n++;b.forEach(i=>{if(b.length>1)rows[i].ss=n;else delete rows[i].ss})});return rows}
/* une un ejercicio (o su superserie) con lo que viene detrás */
function joinNext(rows,i){
  const b=blockAt(rows,i),n=b[b.length-1]+1;if(!rows[n])return;
  b.concat(blockAt(rows,n)).forEach(k=>{rows[k].ss=99});fixSS(rows);
}
/* saca un ejercicio de su superserie; si estaba en medio, pasa detrás para no partirla */
function leaveSS(rows,i){
  const b=blockAt(rows,i),z=b[b.length-1],r=rows[i];delete r.ss;
  if(i!==b[0]&&i!==z){rows.splice(i,1);rows.splice(z,0,r)}
  fixSS(rows);
}
/* sube o baja un ejercicio: dentro de su superserie, de uno en uno; en el borde se mueve la superserie entera */
function moveRow(rows,i,k){
  const j=i+k;if(j<0||j>=rows.length)return;
  const a=blockAt(rows,i),b=blockAt(rows,j);
  if(a.indexOf(j)>-1){const t=rows[i];rows[i]=rows[j];rows[j]=t;return}
  const x=k<0?b.concat(a):a.concat(b),y=(k<0?a.concat(b):b.concat(a)).map(n=>rows[n]);
  x.forEach((n,q)=>{rows[n]=y[q]});fixSS(rows);
}
const SSN='ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const ssName=r=>r.ss?'Superserie '+(SSN[r.ss-1]||r.ss):'';

/* ---------- orden de las series y descansos ---------- */
/* ejercicio a ejercicio; en una superserie, una serie de cada uno por ronda */
function steps(rows){
  const o=[];
  blocksOf(rows).forEach(b=>{const n=Math.max.apply(null,b.map(i=>rows[i].s.length));
    for(let j=0;j<n;j++)b.forEach(i=>{if(j<rows[i].s.length)o.push({i:i,j:j})})});
  return o;
}
/* serie que toca después de una: la que falte de su ronda, la siguiente pendiente o la primera que se haya saltado */
function nextStep(rows,i,j){
  const l=steps(rows),k=l.findIndex(x=>x.i===i&&x.j===j),b=blockAt(rows,i),todo=x=>!rows[x.i].s[x.j].done;
  return l.find(x=>x.j===j&&x.i!==i&&b.indexOf(x.i)>-1&&todo(x))||l.slice(k+1).find(todo)||l.find(todo)||null;
}
/* Dentro de una ronda de superserie no se descansa; al acabarla, el descanso es el del último ejercicio hecho. */
const inRound=(rows,i,j,nx)=>!!nx&&nx.j===j&&nx.i!==i&&blockAt(rows,i).indexOf(nx.i)>-1;
/* ajustes de un ejercicio para entrenar: descanso (s), salto de los botones de kg y nota fija */
const gymEx=id=>state.cfg.gym.ex[id]||{};
const restOf=id=>nz(gymEx(id).rest)||nz(state.cfg.gym.rest); /* 0 = sin cuenta atrás */
const kgStep=id=>nz(gymEx(id).paso)||2.5;
function setGymEx(id,o){
  const x=sGymEx(Object.assign({},gymEx(id),o));
  if(x)state.cfg.gym.ex[id]=x;else delete state.cfg.gym.ex[id];
  markDirty('cfg');
}

/* ---------- la última vez ---------- */
/* Lo que hiciste (con ✓) de un ejercicio el último día antes de una fecha. occ: si ese día sale varias veces, cuál. */
function lastRow(exId,date,occ){
  const e=exOf(exId);let D='',l=[];
  if(e)Object.keys(state.weeks).forEach(k=>{if(k<date)state.weeks[k].days.forEach((d,i)=>{
    const dt=addDays(k,i);if(dt>=date||dt<D)return;
    gymsOf(d).forEach(b=>(b.rows||[]).forEach(r=>{
      const s=r.ex===exId?r.s.filter(t=>t.done&&setValid(t,e)):[];if(!s.length)return;
      if(dt>D){D=dt;l=[]}l.push({ex:exId,s:s,nota:r.nota||''})}));
  })});
  return l.length?{date:D,r:l[Math.min(occ||0,l.length-1)]}:null;
}
/* Lo que se propone en una serie sin peso, reps, distancia ni tiempo: lo de la serie anterior de hoy (now) o, si es la primera, lo de la última vez */
function suggest(r,j,last){
  const e=exOf(r.ex);let t=null,now=true;
  for(let k=j-1;k>=0&&!t;k--)if(setValid(r.s[k],e))t=r.s[k];
  if(!t&&last){t=last.r.s[Math.min(j,last.r.s.length-1)];now=false}
  return t?{v:{kg:t.kg,reps:t.reps,dist:t.dist,time:t.time},now:now}:null;
}

/* ---------- récords ---------- */
/* Solo series con ✓. Se calculan siempre, no se guardan. Sin nada anterior con lo que comparar no hay récord. */
function doneSets(exId,date,skip){ /* hasta ese día, incluido, sin contar la serie skip */
  const e=exOf(exId),o=[];
  if(e)Object.keys(state.weeks).forEach(k=>{if(k<=date)state.weeks[k].days.forEach((d,i)=>{if(addDays(k,i)>date)return;
    gymsOf(d).forEach(b=>(b.rows||[]).forEach(r=>{if(r.ex===exId)r.s.forEach(t=>{if(t!==skip&&t.done&&setValid(t,e))o.push(t)})}))})});
  return o;
}
/* l: series con las que se compara. Devuelve {k: qué se ha mejorado, v: marca nueva, old: la de antes, at: con qué} */
function recordsVs(e,t,l){
  const out=[],mx=a=>Math.max.apply(null,a),kg=nz(t.kg),reps=nz(t.reps);
  const add=(k,v,old,at)=>{out.push({k:k,v:v,old:old,at:at})};
  if(e.kind==='dist'){
    const D=nz(t.dist),T=nz(t.time),same=l.filter(x=>nz(x.dist)===D&&nz(x.time)>0&&(!e.load||nz(x.kg)===kg));
    if(e.load&&D>0&&kg>0){const q=l.filter(x=>nz(x.dist)>=D&&nz(x.kg)>0),b=q.length?mx(q.map(x=>+x.kg)):0;if(b&&kg>b)add('kgd',kg,b,D)}
    if(D>0&&T>0&&same.length){const b=Math.min.apply(null,same.map(x=>+x.time));if(T<b)add('time',T,b,D)}
    return out;
  }
  /* sin peso, o con ayuda (kg negativos): solo repeticiones, con lo mismo */
  if(!(kg>0)){const q=l.filter(x=>nz(x.kg)===kg),b=q.length?mx(q.map(x=>+x.reps)):0;if(b&&reps>b)add('reps',reps,b,kg);return out}
  const w=l.filter(x=>nz(x.kg)>0);if(!w.length)return out;
  const mk=mx(w.map(x=>+x.kg)),q=w.filter(x=>+x.reps<=12),at=w.filter(x=>+x.kg>=kg);
  if(kg>mk)add('kg',kg,mk);
  if(reps<=12&&q.length){const v=epley(kg,reps),b=mx(q.map(x=>epley(x.kg,x.reps)));if(v>b+1e-9)add('rm',v,b)}
  if(at.length){const b=mx(at.map(x=>+x.reps));if(reps>b)add('reps',reps,b,kg)}
  return out;
}
function records(exId,t,date){const e=exOf(exId);return e&&t.done&&setValid(t,e)?recordsVs(e,t,doneSets(exId,date,t)):[]}
const markText=r=>(r.k==='kg'?'más peso: '+f2(r.v)+' kg (antes '+f2(r.old)+')'
  :r.k==='kgd'?'más peso en '+f0(r.at)+' m: '+f2(r.v)+' kg (antes '+f2(r.old)+')'
  :r.k==='rm'?'1RM estimado: '+f1(r.v)+' kg (antes '+f1(r.old)+')'
  :r.k==='time'?'mejor tiempo en '+f0(r.at)+' m: '+fTime(r.v)+' (antes '+fTime(r.old)+')'
  :'más reps'+(r.at?' con '+f2(r.at)+' kg':'')+': '+f0(r.v)+' (antes '+f0(r.old)+')').replace(/(\d|antes) /g,'$1\u00a0'); /* sin cortar «99 kg» en dos líneas */
const markLine=l=>l.map(markText).join(' · ');
/* récords de una sesión frente a los días anteriores: el mejor de cada clase por ejercicio */
function sesRecords(g,date){
  const by=new Map();
  (g.rows||[]).forEach(r=>{const e=exOf(r.ex);if(!e)return;
    if(!by.has(r.ex))by.set(r.ex,{e:e,l:doneSets(r.ex,addDays(date,-1)),best:{}});
    const x=by.get(r.ex);if(!x.l.length)return;
    r.s.forEach(t=>{if(t.done&&setValid(t,e))recordsVs(e,t,x.l).forEach(q=>{const b=x.best[q.k];if(!b||(q.k==='time'?q.v<b.v:q.v>b.v))x.best[q.k]=q})})});
  return [...by.values()].map(x=>({e:x.e,l:Object.keys(x.best).map(k=>x.best[k])})).filter(x=>x.l.length);
}

/* ---------- duración y RPE de la sesión ---------- */
const blankGym=()=>({ini:'',time:'',rpe:''});
/* cambia el registro de una sesión de gimnasio: cuándo empezó (ms), duración (s) y RPE */
function mutGymReal(wk,di,sd,fn){
  let out=null;
  mutSes(wk,di,l=>{const s=l.find(x=>x.id===sd);if(!s||s.k!=='gym')return;
    const r=Object.assign(blankGym(),s.real);fn(r);const q=sGymReal(r);if(q)s.real=q;else delete s.real;out=s});
  return out&&out.real||blankGym();
}
