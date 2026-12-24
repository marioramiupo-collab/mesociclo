/* ============================ vista: crear un bloque ============================ */
/* La hoja trabaja sobre una copia de cfg.blk (los últimos valores usados) y enseña cómo queda cada semana antes de crear
   nada. Los números se escriben y todo lo demás se recalcula al momento. */
function openBlock(k){const b=clone(state.cfg.blk);openSheet({t:'block',k:k,n:b.n,gym:b.gym,run:b.run,open:''})}
/* límites de cada casilla: máximo y si es un número entero */
const BLIM={kg:[100],ser:[20,1],cada:[12,1],ds:[100],dk:[100],dv:[100],vol:[RINC.vol],rep:[RINC.rep,1],tam:[RINC.tam],rit:[RINC.rit]};
const blBox=(p,v,lab)=>numBox(v,' data-bl="'+p+'"',lab,BLIM[p.split('.').pop()][1]?'numeric':'decimal');
/* una línea: texto, signo, casilla, unidad */
const blLine=(l,sg,box,u)=>'<div class="ln bl"><span class="g">'+l+'</span><span>'+sg+'</span>'+box+'<span class="u">'+u+'</span></div>';
const listY=l=>l.length<2?l.join(''):l.slice(0,-1).join(', ')+' y '+l[l.length-1];
const desText=l=>l.length?'descarga en la'+(l.length>1?'s':'')+' '+listY(l):'';
const everyText=n=>nz(n)>1?'cada '+n+' semanas':'por semana';
function gymBlk(G){
  const o=[nz(G.kg)?'+'+f2(G.kg)+' % de kg por semana':'',nz(G.ser)?'+'+G.ser+(+G.ser===1?' serie ':' series ')+everyText(G.cada):'',desText(G.des)].filter(Boolean).join(' · ');
  return o||'Sin cambios: se copia igual';
}
/* qué sube en un tipo de carrera, contando solo lo que tiene esa semana */
function kindBlk(x,k){
  if(!x)return '';
  return [k.con&&nz(x.vol)?'+'+f2(x.vol)+' %':'',k.rep&&nz(x.rep)?'+'+x.rep+' rep. '+everyText(x.cada):'',k.rep&&nz(x.tam)?'+'+f2(x.tam)+' % cada una':'',k.pace&&nz(x.rit)?'−'+f0(x.rit)+' s/km':''].filter(Boolean).join(', ');
}
function runBlk(R,kinds){
  const o=kinds.map(k=>{const t=kindBlk(R.t[k.t],k);return t?RUNS[k.t][0]+' '+t:''}).concat(R.des.length?desText(R.des):'').filter(Boolean).join(' · ');
  return o||'Sin cambios: se copia igual';
}
const desPick=(s,k)=>{const x=s[k],l=[];for(let i=2;i<=s.n;i++)l.push('<button class="chip" data-sa="bdes" data-v="'+k+'|'+i+'" aria-pressed="'+(x.des.indexOf(i)>-1)+'">'+i+'</button>');
  return '<div class="ctitle">Semanas de descarga</div><div class="chips">'+l.join('')+'</div>'};
const NODES='<div class="note">Sin semanas de descarga.</div>';
const noCut=(k,on)=>'<div class="note" id="nc'+k+'"'+(on?'':' hidden')+'>Escribe cuánto baja: si no, esa semana repite el nivel de la anterior.</div>';
/* lo principal de cada carrera de un tipo, semana a semana */
function kindLines(s,k){
  const x=s.run.t[k.t];if(!kindBlk(x,k)&&!(s.run.des.length&&nz(s.run.dv)&&(k.con||k.rep)))return '';
  return k.l.map(q=>{const l=[];
    for(let w=0;w<s.n;w++){const c=clone(q.s);growRun(c,s.run,blockLevel(w,s.run.des),isRest(s.run,w));
      l.push('<span><b>'+(w+1)+'.ª</b> '+esc(c.plan.filter(b=>b.t==='con'||b.t==='rep').map(workText).join(' + '))+(w<s.n-1?' ·':'')+'</span>')}
    return (k.l.length>1?DOWN[q.i]+': ':'')+l.join(' ')}).join('<br>');
}
function blPreview(s){
  const base=getWeek(s.k),l=[];for(let w=0;w<s.n;w++)l.push(sumWeek(blockWeek(base,w,s)).P);
  const some=f=>l.some(f),run=some(p=>p.km||p.kmMiss||p.t),gym=some(p=>p.sets),load=some(p=>p.run+p.gym);
  if(!run&&!gym)return '<div class="note">La semana base no tiene series ni carreras con medida. Rellénala antes de crear el bloque.</div>';
  const C=[run?['Km',p=>sumVal(p.km,p.kmMiss,v=>f1(v/1000)),'run']:0,gym?['Series',p=>sumVal(p.sets,0,f0),'gym']:0,gym?['Kg',p=>sumVal(p.ton,0,f0),'gym']:0,load?['Carga',p=>sumVal(p.run+p.gym,p.runMiss+p.gymMiss,f0),'']:0].filter(Boolean);
  return '<div class="pv" style="grid-template-columns:auto repeat('+C.length+',minmax(min-content,1fr))"><span>Semana</span>'+C.map(c=>'<span>'+c[0]+'</span>').join('')
    +l.map((p,w)=>'<span class="w"><b>'+(w+1)+'</b> '+esc(fShort(addDays(s.k,7*w)))+'</span>'+C.map(c=>'<b'+(c[2]&&isRest(s[c[2]],w)?' class="d"':'')+'>'+c[1](p)+'</b>').join('')).join('')+'</div>'
    +(s.gym.des.length&&gym||s.run.des.length&&run?'<div class="note">En color, la descarga.</div>':'');
}
/* semanas que se van a sustituir y cuáles tienen ya algo entrenado */
function blOver(s){
  const o=blockTargets(s).filter(k=>weekHasData(getWeek(k)));
  return {n:o.length,done:o.filter(k=>getWeek(k).days.some(d=>sesOf(d).some(x=>sesDone(d,x)))).length};
}
SHEETS.block=(s,head)=>{
  const w=getWeek(s.k),kinds=runKinds(w),hasGym=w.days.some(d=>gymsOf(d).length),G=s.gym,R=s.run,o=blOver(s),tg=blockTargets(s);
  const acc=(k,l,sum,body,on)=>'<div class="bk '+k+'">'+(on?'<button class="bkh" data-sa="bopen" data-v="'+k+'" aria-expanded="'+(s.open===k)+'"><div class="l"><b>'+l+'</b><span id="bs'+k+'">'+sum+'</span></div>'+ic('dn')+'</button>'+(s.open===k?'<div class="bkb">'+body()+'</div>':'')
    :'<div class="bkh"><div class="l"><b>'+l+'</b><span>'+sum+'</span></div></div>')+'</div>';
  const gym=()=>blLine('Kg, cada semana','+',blBox('gym.kg',G.kg,'Kilos: tanto por ciento más cada semana'),'%')+'<div class="note">Se redondean a 0,5 kg.</div>'
    +'<div class="ln bl"><span class="g">Series por ejercicio</span><span>+</span>'+blBox('gym.ser',G.ser,'Series más por ejercicio')+'<span>cada</span>'+blBox('gym.cada',G.cada,'Cada cuántas semanas se añaden series')+'<span class="u">sem.</span></div>'
    +desPick(s,'gym')+(G.des.length?blLine('Series','−',blBox('gym.ds',G.ds,'Descarga: tanto por ciento menos de series'),'%')+blLine('Kg','−',blBox('gym.dk',G.dk,'Descarga: tanto por ciento menos de kilos'),'%')+noCut('gym',!nz(G.ds)&&!nz(G.dk)):NODES)
    +(w.days.some(d=>(d.ses||[]).some(x=>x.k==='gym'&&has(x.time)))?'<div class="ctitle">Duración prevista</div><div class="chips"><button class="chip" data-sa="bdur" aria-pressed="'+G.dur+'">Sigue a las series</button></div><div class="note">'+(G.dur?'Cambia en la misma proporción que las series.':'Se queda como en la semana base.')+'</div>':'');
  const run=()=>kinds.map(k=>{const x=R.t[k.t]||{},p='run.t.'+k.t+'.',n=RUNS[k.t][0];
      return '<div class="ctitle">'+n+(k.l.length>1?' · '+k.l.length+' sesiones':'')+'</div>'
        +(k.con?blLine('Distancia o tiempo, cada semana','+',blBox(p+'vol',x.vol,n+': tanto por ciento más de distancia o tiempo'),'%'):'')
        +(k.rep?'<div class="ln bl"><span class="g">Repeticiones</span><span>+</span>'+blBox(p+'rep',x.rep,n+': repeticiones más')+'<span>cada</span>'+blBox(p+'cada',has(x.cada)?x.cada:1,n+': cada cuántas semanas se añaden repeticiones')+'<span class="u">sem.</span></div>'
          +blLine('Medida de cada repetición','+',blBox(p+'tam',x.tam,n+': tanto por ciento más en cada repetición'),'%'):'')
        +(k.pace?blLine('Ritmo, cada semana','−',blBox(p+'rit',x.rit,n+': segundos por kilómetro más rápido cada semana'),'s/km'):'')
        +(k.con||k.rep?'':'<div class="note">Sin bloques que subir: se copia igual.</div>')+'<div class="note kl" id="kl-'+k.t+'">'+kindLines(s,k)+'</div>'}).join('')
    +desPick(s,'run')+(R.des.length?blLine('Distancia, tiempo y repeticiones','−',blBox('run.dv',R.dv,'Descarga: tanto por ciento menos de distancia, tiempo y repeticiones'),'%')+noCut('run',!nz(R.dv)):NODES)
    +'<div class="note">El calentamiento, la vuelta a la calma, las recuperaciones y los objetivos de FC o RPE no cambian. Las distancias se redondean a 100 m y los tiempos, a 1 min; en lo corto se afina más.</div>';
  return head('Crear bloque')
    +'<label class="l8" style="margin-top:0">Semana base</label><div class="ln" style="margin-top:0"><button class="ib" data-sa="bk" data-v="-1" aria-label="Semana anterior">'+ic('l')+'</button><b class="g" style="text-align:center">Semana '+isoWeek(s.k)+' · '+esc(fShort(s.k))+' – '+esc(fShort(addDays(s.k,6)))+'</b><button class="ib" data-sa="bk" data-v="1" aria-label="Semana siguiente">'+ic('r')+'</button></div>'
    +'<div class="note">Es la semana 1 del bloque y no cambia. Las demás se calculan a partir de ella.</div>'
    +'<div class="ln"><span class="g">Semanas del bloque</span><button class="sm" data-sa="bn" data-v="-1" aria-label="Una semana menos"'+(s.n<=BLK_MIN?' disabled':'')+'>−</button><b class="bn">'+s.n+'</b><button class="sm" data-sa="bn" data-v="1" aria-label="Una semana más"'+(s.n>=BLK_MAX?' disabled':'')+'>+</button></div>'
    +'<div class="blks">'+acc('gym','Gimnasio',hasGym?esc(gymBlk(G)):'La semana base no tiene.',gym,hasGym)+acc('run','Carrera',kinds.length?esc(runBlk(R,kinds)):'La semana base no tiene.',run,kinds.length>0)+'</div>'
    +fromPlan(s,s.k)
    +'<label class="l8">Así queda</label><div id="bpv">'+blPreview(s)+'</div>'
    +'<div class="note">Los incrementos se aplican sobre la semana base. La descarga parte del nivel de la semana anterior y después se sigue subiendo desde ahí.</div>'
    +'<div class="note">Se rellenar'+(tg.length===1?'á 1 semana ('+esc(fShort(tg[0]))+').':'án '+tg.length+' semanas ('+esc(fShort(tg[0]))+' – '+esc(fShort(addDays(tg[tg.length-1],6)))+').')+(o.n?' <b style="color:var(--danger)">'+(o.n===1?'1 ya tiene datos y se sustituirá':o.n+' ya tienen datos y se sustituirán')+(o.done?', '+(o.done===1?'1':o.done)+' con entrenamientos hechos':'')+'.</b>':'')+'</div>'
    +'<div class="actions"><button class="btn alt" data-sa="close">Cancelar</button><button class="btn" data-sa="bgo">'+(o.n?'Crear y sustituir':'Crear bloque')+'</button></div>';
};
/* al escribir solo se rehacen los textos y las cuentas, no las casillas */
function liveBlock(s){
  const kinds=runKinds(getWeek(s.k)),put=(q,h)=>{const e=$(q);if(e)e.innerHTML=h};
  if(s.open==='gym')put('#bsgym',esc(gymBlk(s.gym)));if(s.open==='run'){put('#bsrun',esc(runBlk(s.run,kinds)));kinds.forEach(k=>put('#kl-'+k.t,kindLines(s,k)))}
  [['gym',!nz(s.gym.ds)&&!nz(s.gym.dk)],['run',!nz(s.run.dv)]].forEach(x=>{const e=$('#nc'+x[0]);if(e)e.hidden=!x[1]});
  put('#bpv',blPreview(s));
}
function blockInput(t,fin){
  const s=ui.sheet;if(!s||s.t!=='block')return;
  const p=t.dataset.bl.split('.'),f=p.pop(),q=BLIM[f];let o=s;p.forEach(k=>{o=o[k]||(o[k]={})});
  const v=pNum(t.value);if(v!==null)o[f]=(q[1]?sInt:sPos)(v,q[0]);
  if(fin){if(f==='cada'&&!has(o[f]))o[f]=1;t.value=fIn(o[f])}
  liveBlock(s);
}
SACT.bopen=(s,d)=>{s.open=s.open===d.v?'':d.v;renderSheet()};
SACT.bk=(s,d)=>{s.k=addDays(s.k,7*(+d.v));renderSheet()};
/* al alargar o acortar el bloque, una descarga que estaba en la última semana sigue en la última */
SACT.bn=(s,d)=>{
  const a=s.n,n=Math.min(BLK_MAX,Math.max(BLK_MIN,a+ +d.v));s.n=n;
  [s.gym,s.run].forEach(x=>{const last=x.des.indexOf(a)>-1;x.des=sWks(x.des.filter(w=>w<=n&&w!==a).concat(last?n:[]))});renderSheet();
};
SACT.bdes=(s,d)=>{const p=d.v.split('|'),x=s[p[0]],w=+p[1];x.des=sWks(x.des.indexOf(w)>-1?x.des.filter(q=>q!==w):x.des.concat(w));renderSheet()};
SACT.bdur=s=>{s.gym.dur=!s.gym.dur;renderSheet()};
SACT.bgo=s=>{
  const o=blOver(s),go=()=>{
    createBlock(s);const b=sBlk(s);if(JSON.stringify(b)!==JSON.stringify(state.cfg.blk)){state.cfg.blk=b;markDirty('cfg')}
    closeSheet();toast('Bloque creado');render()};
  if(!o.done){go();return}
  openSheet({t:'confirm',back:s,title:'Hay semanas ya entrenadas',text:(o.done===1?'Una de las semanas que se van a sustituir tiene':o.done+' de las semanas que se van a sustituir tienen')+' entrenamientos hechos. Si sigues, se borran.',actions:[
    {l:'Crear el bloque y borrarlos',danger:1,fn:go},{l:'Volver',fn:()=>openSheet(s)}]});
};
