/* ============================ juntar los cambios de dos dispositivos ============================ */
/* Se comparan tres versiones de lo mismo: a, la que había antes de separarse; l, la de aquí, y r, la de la cuenta. Lo que solo ha
   cambiado una de las dos se queda como lo dejó esa. Si las dos han cambiado lo mismo de forma distinta:
   - lo que una ha quitado y la otra ha cambiado se queda;
   - una serie hecha gana a una sin hacer, y la que tiene más datos, a la que tiene menos;
   - de una nota se guardan los dos textos;
   - dos gimnasios de distinto tipo, los dos con datos, quedan como dos sesiones del día;
   - en lo demás vale lo último que se editó (w: true si es lo de aquí).
   El resultado es el mismo se mire desde el dispositivo que se mire. Aquí no se lee ni se guarda nada. */
const nil=v=>v===undefined||v===null||v==='';
const same=(x,y)=>nil(x)?nil(y):JSON.stringify(x)===JSON.stringify(y);
const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
/* esto se toma entero: con trozos de dos planes saldría uno que nadie ha escrito */
const WHOLE=['plan','zt','des','types'];
function mix(a,l,r,w,k){
  if(same(l,r)||same(a,r))return l;
  if(same(a,l))return r;
  if(nil(l)||nil(r))return nil(l)?r:l;
  if(k==='nota')return mixText(a,l,r,w);
  if(WHOLE.indexOf(k)<0){
    if(isObj(l)&&isObj(r))return mixObj(a,l,r,w);
    if(Array.isArray(l)&&Array.isArray(r)){
      if(l.concat(r).every(x=>isObj(x)&&x.id))return mixList(a,l,r,w,x=>x.id,mixObj);
      if(l.length===r.length)return l.map((x,i)=>mix(Array.isArray(a)?a[i]:undefined,x,r[i],w));
    }
  }
  return w?l:r;
}
function mixObj(a,l,r,w){
  const o={};
  new Set(Object.keys(l).concat(Object.keys(r))).forEach(k=>{const v=mix(isObj(a)?a[k]:undefined,l[k],r[k],w,k);if(v!==undefined)o[k]=v});
  return o;
}
/* por líneas: así, si las dos parten de la misma nota, lo que no han tocado sale una sola vez */
function mixText(a,l,r,w){
  if(l.indexOf(r)>-1)return l;if(r.indexOf(l)>-1)return r;
  const s=t=>String(t||'').split('\n');
  return mixList(s(a),s(l),s(r),w,x=>x,x=>x).join('\n');
}

/* Listas en las que cada cosa se reconoce por una clave, f (si se repite, por el orden en que aparece). item: cómo se junta lo que
   está en las dos. El orden es el de la que lo haya cambiado, y lo que solo está en la otra se pone detrás de lo que tenía delante */
function keyed(l,f){
  const n=new Map(),m=new Map();
  (Array.isArray(l)?l:[]).forEach(x=>{const k=f(x),i=(n.get(k)||0)+1;n.set(k,i);m.set(k+'#'+i,x)});
  return m;
}
function mixList(a,l,r,w,f,item){
  const A=keyed(a,f),L=keyed(l,f),R=keyed(r,f),out=new Map();
  new Set([...L.keys(),...R.keys()]).forEach(k=>{
    const x=A.get(k),y=L.get(k),z=R.get(k);
    if(L.has(k)&&R.has(k))out.set(k,same(y,z)||same(x,z)?y:same(x,y)?z:item(x,y,z,w));
    else{const q=L.has(k)?y:z;if(!A.has(k)||!same(x,q))out.set(k,q)}});
  const order=M=>[...M.keys()].filter(k=>A.has(k)&&L.has(k)&&R.has(k)).join(' '),ml=order(L)!==order(A),mr=order(R)!==order(A);
  const [P,S]=(ml===mr?w:ml)?[L,R]:[R,L],o=[...P.keys()].filter(k=>out.has(k));let prev=-1;
  S.forEach((x,k)=>{if(!out.has(k))return;const i=o.indexOf(k);if(i>-1)prev=i;else o.splice(++prev,0,k)});
  return o.map(k=>out.get(k));
}

/* Puede que algo que se intentó subir desde aquí, t, llegara a la cuenta sin que volviera la respuesta. Lo que r tiene igual que t no es
   un cambio de otro dispositivo: sale de ahí. Devuelve de qué se parte de verdad: a, y en lo que coinciden, t */
function since(a,t,r){
  if(same(t,r))return t;
  if(isObj(t)&&isObj(r)&&t.done===undefined){ /* las series, enteras */
    const o=Object.assign({},isObj(a)?a:{});
    new Set(Object.keys(o).concat(Object.keys(r))).forEach(k=>{const v=since(o[k],t[k],r[k]);if(v===undefined)delete o[k];else o[k]=v});return o}
  if(!Array.isArray(t)||!Array.isArray(r))return a;
  const f=x=>typeof x==='string'?x:isObj(x)&&(x.id||x.ex)||'',A=keyed(a,f),T=keyed(t,f),R=keyed(r,f),o=[];
  const first=[...T.keys()].join(' ')===[...R.keys()].join(' ')?R:A;
  new Set([...first.keys(),...A.keys(),...R.keys()]).forEach(k=>{const v=T.has(k)===R.has(k)?since(A.get(k),T.get(k),R.get(k)):A.get(k);if(v!==undefined)o.push(v)});
  return o;
}

/* ---------- gimnasio ---------- */
/* ¿x tiene todo lo que tiene y? */
const fuller=(x,y)=>VAL.every(k=>nil(y[k])||x[k]===y[k]);
const mixSet=(a,l,r,w)=>l.done!==r.done?(l.done?l:r):fuller(l,r)?l:fuller(r,l)?r:w?l:r;
/* las series no tienen clave: se emparejan por su número */
function mixSets(a,l,r,w){
  const o=[];a=a||[];
  for(let i=0;i<Math.max(l.length,r.length);i++){const x=a[i],y=l[i],z=r[i];
    if(y&&z)o.push(same(y,z)||same(x,z)?y:same(x,y)?z:mixSet(x,y,z,w));
    else if(!same(x,y||z))o.push(y||z)}
  return o.length?o:[blankSet()];
}
function mixRow(a,l,r,w){
  a=a||{};const o={ex:l.ex,s:mixSets(a.s,l.s,r.s,w)},n=mix(a.nota,l.nota,r.nota,w,'nota'),g=mix(a.ss,l.ss,r.ss,w);
  if(!nil(n))o.nota=n;if(!nil(g))o.ss=g;
  return o;
}
/* una sesión. more: donde se deja el gimnasio que no cabe en la misma */
function mixSes(a,l,r,w,more){
  const bare=s=>{const c=Object.assign({},s);delete c.type;delete c.rows;return c},o=mixObj(a&&bare(a),bare(l),bare(r),w);
  if(l.k!==r.k)return w?l:r;
  if(l.k==='run')return o;
  /* el tipo y los ejercicios van juntos. Sin ejercicios (null) son los de la rutina, sin datos */
  const box=s=>s&&[s.type,s.rows],put=s=>Object.assign(o,{type:s.type,rows:s.rows}),rows=s=>s.rows||routineRows(s.type);
  if(same(box(l),box(r))||same(box(a),box(r)))return put(l);
  if(same(box(a),box(l)))return put(r);
  if(l.type===r.type)return put({type:l.type,rows:mixList(a&&a.type===l.type?rows(a):[],rows(l),rows(r),w,x=>x.ex,mixRow)});
  const n=s=>(s.rows||[]).reduce((t,x)=>x.s.reduce((u,q)=>u+(q.done?1000:setEmpty(q)?0:1),t),0),d=n(l)-n(r),win=(d?d>0:w)?l:r,lose=win===l?r:l;
  if(rowsData(lose.rows)||gymSet(lose)||(lose.rows||[]).some(x=>x.nota))more.push(Object.assign({},lose,{id:'m'+hash(JSON.stringify(bare(lose))+JSON.stringify(lose.rows))}));
  return win;
}
/* el mismo texto da siempre el mismo número: así, dos dispositivos que juntan lo mismo no crean dos sesiones */
const hash=t=>{let h=2166136261;for(let i=0;i<t.length;i++)h=Math.imul(h^t.charCodeAt(i),16777619);return (h>>>0).toString(36)};

/* ---------- día, semana y configuración ---------- */
function mixDay(a,l,r){
  const A=dayTxt(a),L=dayTxt(l),R=dayTxt(r),u=Math.max(l.u||0,r.u||0),end=d=>{if(u)d.u=u;return d};
  if(L===R||A===R)return end(Object.assign({},l));
  if(A===L)return end(Object.assign({},r));
  const w=(l.u||0)!==(r.u||0)?(l.u||0)>(r.u||0):L>R,more=[];
  /* la sesión «g», con sus ejercicios, como las demás */
  const full=d=>sesOf(d).map(s=>s.id==='g'?Object.assign({},s,{type:d.type,rows:d.rows}):s);
  const l2=mixList(full(a),full(l),full(r),w,s=>s.id,(x,y,z)=>mixSes(x,y,z,w,more)).concat(more),g=l2.find(s=>s.id==='g');
  const d={type:g?g.type:'Descanso',rows:g?g.rows:null};
  setSes(d,l2.map(s=>{if(s!==g)return s;const c=Object.assign({},s);delete c.type;delete c.rows;return c}));
  return end(d);
}
/* at: cuándo se escribió r. Una versión antigua de la app no anota la hora de cada día: vale la de todo el documento */
/* t: lo que se ha intentado subir desde aquí y no se sabe si llegó */
function mixWeek(a,l,r,at,t){
  const b=sanitizeWeek((t||[]).reduce((x,y)=>since(x,y,r),a||virtualWeek())),last=w=>Math.max(...w.days.map(d=>d.u||0));
  r={days:r.days.map((d,i)=>!d.u&&at&&dayTxt(d)!==dayTxt(b.days[i])?Object.assign({},d,{u:at}):d),blk:r.blk};
  const o={days:l.days.map((d,i)=>mixDay(b.days[i],d,r.days[i]))},n=mix(b.blk,l.blk,r.blk,last(l)!==last(r)?last(l)>last(r):String(l.blk)>String(r.blk));
  if(!nil(n))o.blk=n;
  return sanitizeWeek(o);
}
function mixCfg(a,l,r,w,t){
  const b=sanitizeCfg((t||[]).reduce((x,y)=>since(x,y,r),a||defaultCfg())),o=mixObj(b,l,r,w);o.routines={};
  TRAIN.forEach(t=>{o.routines[t]=mixList(b.routines[t],l.routines[t],r.routines[t],w,x=>x,(x,y)=>y)});
  o.v=CFG_V;return sanitizeCfg(o);
}
