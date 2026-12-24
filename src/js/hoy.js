/* ============================ vista: hoy ============================ */
/* Pantalla inicial. render() pone ui.wk y ui.di en el día de hoy, así que aquí valen las mismas acciones que en Semana.
   Cada tarjeta lleva el id de su sesión en data-ses, y act() la elige antes de hacer nada. */
function goToday(){const w=mondayKey(new Date()),i=todayIdx();if(ui.wk!==w||ui.di!==i){ui.wk=w;ui.di=i;ui.sid=null}}
/* un ejercicio: nombre y lo programado; mientras se entrena, cuántas series llevas */
function hoyRow(r,live){
  const e=exOf(r.ex),n=r.s.filter(t=>t.done).length,all=n===r.s.length;
  return '<div class="hr"><span class="g">'+(r.ss?'<em>'+esc(SSN[r.ss-1]||r.ss)+'</em>':'')+esc(exName(r.ex))+'</span><b>'+(n&&(live||!all)?n+' de '+r.s.length+(all?ic('chk'):''):esc(setsTxt(planRow(r).s,e)))+'</b></div>';
}
/* programado y hecho de una sesión de gimnasio, con su duración y su carga */
function hoyGym(S,g){
  const p=effort(S,false),h=effort(S,true),t=v=>v?f0(v/60)+' min':'';
  return gymCmp(g,[['Duración',t(p.t),t(h.t)],['RPE',fIn(p.rpe),fIn(h.rpe)],['Carga',p.load?f0(p.load):'',h.load?f0(h.load):'']]);
}
/* una rutina larga se corta para no empujar el botón fuera de la pantalla */
const MORE=10,cutList=(l,s,what)=>l.length<=MORE||ui.more===s.id?l.join(''):l.slice(0,MORE-1).join('')+'<button class="hr hm" data-act="hmore">Ver los '+l.length+' '+what+ic('dn')+'</button>';
ACT.hmore=()=>{ui.more=sid();render()};
function hoyCard(d,s){
  const run=s.k==='run',g=run?null:gymBox(d,s.id),rows=run?[]:dayRows(g),live=!run&&isLive(ui.wk,ui.di,s.id);
  const done=!live&&(!!s.real||!run&&rows.length>0&&rows.every(r=>r.s.every(t=>t.done)));
  const name=run?runName(s):g.type,kind=[s.mom?MOM[s.mom]:'',run?'Carrera':'Gimnasio',run&&name!==RUNS[s.tipo][0]?RUNS[s.tipo][0]:'',!done&&has(s.rpe)?'RPE '+fIn(s.rpe):''].filter(Boolean).join(' · ');
  let body,go;
  if(run){
    const c=planCalc(s.plan);
    body=done?realCmp(s):s.plan.length?'<div class="wsum in">'+runTotals(s.plan,s.rpe)+'</div>'+(c.miss?'<div class="note">'+missText(c)+'</div>':'')+cutList(s.plan.map(planBlock),s,'bloques'):'<div class="note">Sin bloques: registra directamente lo que hagas.</div>';
    go='<button class="btn go'+(done?' alt':'')+'" data-act="reg">'+(done?'Cambiar el registro':ic('chk')+'Registrar')+'</button><button class="btn alt go" data-act="runedit">Editar</button>';
  }else{
    const p=effort(s,false),n=gymTotals(g,false).sets;
    body=done?hoyGym(s,g):'<div class="wsum in">'+kpi(rows.length,rows.length===1?'Ejercicio':'Ejercicios')+kpi(n?f0(n):'–','Series')+kpi(p.t?f0(p.t/60):'–','Minutos')+kpi(p.load?f0(p.load):'–','Carga')+'</div>'+cutList(rows.map(r=>hoyRow(r,live)),s,'ejercicios');
    go='<button class="btn go'+(done?' alt':'')+'" data-act="train">'+(done?'Retomar':ic('play')+(live?'Seguir entrenando':'Entrenar ahora'))+'</button><button class="btn alt go" data-act="hedit">Editar</button>';
  }
  return '<section class="card run hc" style="--tc:'+sesCol(d,s)+'" data-ses="'+esc(s.id)+'"><div class="hch"><div class="g"><div class="gt">'+esc(kind)+'</div><h2>'+esc(name)+'</h2></div>'
    +(done?'<span class="hok">'+ic('chk')+'Hecha</span>':'')+'<button class="ib" data-act="daymenu" aria-label="Opciones de la sesión">'+ic('dots')+'</button></div>'+body+'<div class="hgo">'+go+'</div></section>';
}
/* primer día con sesiones después de hoy, hasta dos semanas */
function nextDay(){
  const t=iso(new Date());
  for(let n=1;n<=14;n++){const x=addDays(t,n),k=mondayKey(parse(x)),i=(parse(x).getDay()+6)%7,d=getWeek(k).days[i];if(sesOf(d).length)return {n:n,date:x,k:k,i:i,d:d}}
  return null;
}
function sesLine(d,s){
  if(s.k!=='run')return gymBox(d,s.id).type;
  const c=planCalc(s.plan);return runName(s)+(c.d>0?', '+totD(c)+' km':'');
}
function nextCard(){
  const x=nextDay();if(!x)return '';
  const w=x.n===1?'Mañana':fD(x.date,{weekday:'long',day:'numeric',month:x.n>6?'long':undefined}).replace(',','');
  return '<button class="card li hn" data-act="hnext" data-k="'+x.k+'" data-i="'+x.i+'"><span class="l"><span>Próxima sesión · '+esc(w)+'</span><b>'+sesOf(x.d).map(s=>esc(sesLine(x.d,s))).join(' <span>y</span> ')+'</b></span>'+ic('r')+'</button>';
}
function viewHoy(){
  const d=getWeek(ui.wk).days[ui.di],l=sesOf(d);
  return '<div class="hoy">'+(l.length?l.map(s=>hoyCard(d,s)).join(''):'<div class="card empty"><b>Día libre</b>Hoy no tienes nada programado.</div>')
    +'<button class="btn alt block" data-act="addses">'+ic('plus')+'Añadir sesión</button>'+nextCard()+'</div>'
    +'<div class="sec">Esta semana</div>'+(weekCard(ui.wk)||'<div class="card empty">Todavía no hay sesiones esta semana.</div>');
}
ACT.hedit=()=>setTab('semana');
ACT.hnext=d=>{ui.wk=d.k;ui.di=+d.i;ui.sid=null;setTab('semana')};

/* ---------- registrar una carrera desde Hoy ---------- */
ACT.reg=()=>openSheet({t:'reg',wk:ui.wk,di:ui.di,sid:sid()});
SHEETS.reg=(s,head)=>{
  const S=sesById(getWeek(s.wk).days[s.di],s.sid);if(!S)return head('Registrar carrera');
  return head(runName(S))+realBody(S)+'<div class="actions"><button class="btn" data-sa="close">Hecho</button></div>';
};

/* ---------- resumen de una semana: programado y hecho ---------- */
/* v: valor · miss: a cuántas sesiones les falta */
const sumVal=(v,miss,f)=>v>0?(miss?'≥ ':'')+f(v):miss?'<small>sin dato</small>':'–';
const sumRow=(l,p,h,f,o)=>{ /* p y h: [valor, a cuántas les falta]. Sin saber todo lo programado no hay barra: engañaría */
  const w=p[0]>0?Math.min(100,h[0]/p[0]*100):0;
  return '<div class="wr'+(o?' '+o:'')+'"><span>'+l+'</span><b class="p">'+sumVal(p[0],p[1],f)+'</b><b>'+sumVal(h[0],h[1],f)+'</b>'+(p[0]>0&&!p[1]&&!p[2]?'<i><u style="width:'+w.toFixed(1)+'%"></u></i>':'')+'</div>'};
/* p y h: sesiones programadas y hechas a las que les falta algo para tener carga */
const lackText=(p,h)=>{
  if(!p&&!h)return '';
  const w=(n,t)=>t+(n===1?'':'s'),n=p||h;
  return 'Falta el RPE o la duración en '+n+' '+(n===1?'sesión':'sesiones')+' '+(p?w(p,'programada')+(h?' y '+h+' '+w(h,'hecha'):''):w(h,'hecha'))+'. '};
/* '' si en la semana no hay ninguna sesión */
function weekCard(k){
  const x=weekSum(k),P=x.P,D=x.D,km=v=>f1(v/1000);if(!P.n&&!D.n)return '';
  const run=P.km||D.km||P.t||D.t||P.runMiss||D.runMiss,gym=P.sets||D.sets||P.gym||D.gym||P.gymMiss||D.gymMiss;
  const L=o=>[o.run+o.gym,o.runMiss+o.gymMiss],lp=L(P)[1],ld=L(D)[1];
  const zs=x.zones.map(z=>sumRow(esc(z.n),[P.z[z.q]||0,0,P.tMiss],[D.z[z.q]||0,0],fDur,'sub')).join('');
  return '<div class="card wsm"><div class="wr wh"><span></span><span>Programado</span><span>Hecho</span></div>'
    +sumRow('Sesiones',[P.n,0],[D.n,0],f0)
    +(run?sumRow('Km de carrera',[P.km,P.kmMiss],[D.km,D.kmMiss],km):'')
    +(gym?sumRow('Series',[P.sets,0],[D.sets,0],f0):'')
    +sumRow('Carga'+(run&&gym?'':run?' de carrera':' de gimnasio'),L(P),L(D),f0)+(run&&gym?sumRow('Carrera',[P.run,P.runMiss],[D.run,D.runMiss],f0,'sub')+sumRow('Gimnasio',[P.gym,P.gymMiss],[D.gym,D.gymMiss],f0,'sub'):'')
    +(run?sumRow('Tiempo de carrera',[P.t,P.tMiss],[D.t,D.tMiss],fDur)+(x.any?zs+(zs&&(P.zn||D.zn)?sumRow('Sin zona',[P.zn,0,P.tMiss],[D.zn,0],fDur,'sub'):''):''):'')
    +'<div class="note">Carga = RPE de la sesión × minutos. '+lackText(lp,ld)
      +(!run?'':!x.any?'Para ver el tiempo por zona, escribe tus zonas en Biblioteca › Ajustes.':zs?'':'Tiempo por zona: sin dato.')+'</div></div>';
}
const weekSec=k=>{const h=weekCard(k);return h?'<div class="sec">Resumen de la semana</div><div id="wkc">'+h+'</div>':''};
