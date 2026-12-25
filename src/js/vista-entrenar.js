/* ============================ vista: entrenar ahora ============================ */
/* Pantalla completa pensada para una mano: arriba, la información; abajo, al alcance del pulgar, los valores de la serie,
   el descanso y el ✓. ACT: acciones de esta vista; act() mira aquí antes que en su propia lista. */
const ACT={};
const exName=id=>{const e=exOf(id);return e?e.name:'(ejercicio eliminado)'};
/* lo que se está haciendo: sesión, ejercicio, serie y valores que se proponen si está vacía */
function trCur(){
  const b=trBox(),s=T.ses;if(!b||!b.rows.length)return b;
  s.i=Math.min(Math.max(0,s.i),b.rows.length-1);const r=b.rows[s.i];
  s.j=Math.min(Math.max(0,s.j),r.s.length-1);const t=r.s[s.j];
  const last=lastRow(r.ex,b.date,b.rows.slice(0,s.i).filter(x=>x.ex===r.ex).length);
  return Object.assign(b,{r:r,t:t,e:exOf(r.ex),last:last,sug:t.done||['kg','reps','dist','time'].some(k=>has(t[k]))?null:suggest(r,s.j,last)});
}
const trVal=(c,k)=>has(c.t[k])?c.t[k]:c.sug&&has(c.sug.v[k])?c.sug.v[k]:'';
/* siguiente serie pendiente; null si la elegida es la última que queda */
const trNext=c=>{const s=T.ses,n=nextStep(c.rows,s.i,s.j);return n&&(n.i!==s.i||n.j!==s.j)?n:null};

/* ---------- pintar ---------- */
/* devuelve si la pantalla está a la vista */
function renderTrain(){
  const el=$('#train'),on=T.open&&!!T.ses&&!!state.cfg&&store.booted;
  let c=on?trCur():null;
  if(on&&!c){stopTrain();toast('Esa sesión ya no existe')}
  document.body.classList.toggle('training',!!c);document.body.classList.toggle('lock',!!c||!!ui.sheet);
  ['#app','#tabs'].forEach(q=>{const x=$(q);if(x)x.inert=!!c}); /* lo de detrás no se puede tocar ni leer */
  /* al volver a pintar el mismo ejercicio, cada parte sigue a la misma altura */
  const L=['.trb','.trhd'],k=c&&c.r?T.ses.i+'|'+c.r.ex:'',y=L.map(q=>{const o=$(q,el);return o&&el.dataset.k===k?o.scrollTop:0});
  el.innerHTML=c?trView(c):'';
  if(c){L.forEach((q,i)=>{const o=$(q,el);if(o&&y[i])o.scrollTop=y[i]});el.dataset.k=k;
    const p=$('.trs [aria-pressed=true]',el),z=p&&p.parentNode,q=p&&p.getBoundingClientRect();if(z)z.scrollLeft+=q.left-z.getBoundingClientRect().left-(z.clientWidth-q.width)/2} /* la serie elegida, a la vista */
  paintBar();paintClock();keepLit();
  return !!c;
}
/* quita la pantalla y la barra sin tocar el entrenamiento: inicio de sesión, errores… */
function blankTrain(){
  document.body.classList.remove('training','hasbar','lock');['#app','#tabs'].forEach(q=>{const x=$(q);if(x)x.inert=false});
  ['#train','#trbar'].forEach(q=>{const x=$(q);if(x)x.innerHTML=''});
}
/* tiempo de la sesión, con el mismo redondeo que la duración que se guarda, y series hechas */
function trInfo(){
  const s=T.ses,b=trBox();if(!s||!b)return '';
  let n=0,d=0;b.rows.forEach(r=>r.s.forEach(t=>{n++;if(t.done)d++}));
  return f0(Math.max(0,Math.round((s.prev+(Date.now()-s.ini)/1000)/60)))+' min · '+d+' de '+n+' series';
}
const trFields=e=>e&&e.kind==='dist'?[['dist','Metros',50],['time','Tiempo',1]].concat(e.load?[['kg','Kg',kgStep(e.id)]]:[]):[['kg','Kg',kgStep(e&&e.id)],['reps','Reps',1]];
const chipTxt=(t,e)=>e&&e.kind==='dist'?(nz(t.time)>0?fTime(t.time):nz(t.dist)>0?f0(t.dist)+' m':''):has(t.kg)||has(t.reps)?(nz(t.kg)?f2(t.kg)+'×':'')+(has(t.reps)?f0(t.reps):'–'):'';
function trPlan(c){
  const t=c.t,x=t.p===null?'':setTxt(t.p||t,c.e),l=c.last&&c.last.r.s[T.ses.j],a=x?'Programado <b>'+esc(x)+'</b>':'Sin programar';
  if(c.sug)return '<span>'+a+'. En gris, lo de '+(c.sug.now?'la serie anterior':'la última vez')+': se guarda al marcarla.</span>';
  return '<span>'+a+'</span>'+(l?'<span class="lst">Última vez <b>'+esc(setTxt(l,c.e))+'</b></span>':'');
}
function trView(c){
  const s=T.ses,rows=c.rows,r=c.r,e=c.e,t=c.t;
  const top='<div class="trt"><button class="ib" data-act="trmin" aria-label="Volver sin terminar">'+ic('dn')+'</button>'
    +'<button class="trn" data-act="trlist" aria-label="Ver los ejercicios de la sesión"><b>'+esc(c.g.type)+(c.date===iso(new Date())?'':' · '+esc(fShort(c.date)))+'</b><span id="trel">'+trInfo()+'</span></button>'
    +'<button class="sm" data-act="trend">Terminar</button></div>';
  if(!r)return '<div class="tr" role="region" aria-label="Entrenar ahora">'+top+'<div class="trb"><div class="card empty"><b>Sin ejercicios</b>Añade el primero para empezar.</div></div><div class="trf"><div class="trgo"><button class="btn trok" data-act="tradex">'+ic('plus')+'Añadir ejercicio</button></div></div></div>';
  const bl=blocksOf(rows),b=blockAt(rows,s.i),nx=trNext(c),g=gymEx(r.ex);
  const segs='<div class="trp" aria-hidden="true">'+bl.map(x=>'<span style="flex:'+x.length+'">'+x.map(i=>'<i'+(i===s.i?' class="on"':'')+'><b style="width:'+Math.round(rows[i].s.filter(q=>q.done).length/rows[i].s.length*100)+'%"></b></i>').join('')+'</span>').join('')+'</div>';
  const h=!c.last&&e&&history(r.ex).find(x=>x.date<c.date),old=c.last||(h?{date:h.date,r:h.r,no:1}:null);
  const note=(l,x)=>x?'<div class="trnt"><b>'+l+'</b> '+esc(x)+'</div>':'';
  const head=(b.length>1?'<div class="trx">'+ic('link')+ssName(r)+' · con '+b.filter(i=>i!==s.i).map(i=>esc(exName(rows[i].ex))).join(', ')+'</div>':'')
    +'<div class="trh"><h1>'+esc(exName(r.ex))+'</h1><button class="ib" data-act="trnota" aria-label="Notas y descanso">'+ic('note')+'</button><button class="ib" data-act="trmenu" aria-label="Más opciones">'+ic('dots')+'</button></div>'
    +'<div class="trg">'+(e?'<i class="dot" style="--c:'+gcol(e.group)+'"></i>'+esc(e.group)+' · ':'')+'ejercicio '+(s.i+1)+' de '+rows.length+'</div>'
    +(old?'<div class="tro">'+(old.no?'Anterior sin ✓':'Última vez')+', '+esc(fShort(old.date))+': '+esc(setsTxt(old.r.s,e))+'</div>':'')
    +(T.mark?'<div class="trk" role="status">'+ic('rec')+'<div><b>Récord personal'+(T.mark.ex===r.ex?'':' · '+esc(exName(T.mark.ex)))+'</b>'+esc(markCap(T.mark.l))+'</div></div>':'')
    +note('Fija:',g.nota)+note('Hoy:',r.nota)+note(old?fShort(old.date)+':':'',old&&old.r.nota);
  const strip='<div class="trs" role="group" aria-label="Series">'+r.s.map((q,j)=>'<button data-act="trset" data-j="'+j+'"'+(q.done?' class="done"':'')+' aria-pressed="'+(j===s.j)+'" aria-label="Serie '+(j+1)+(q.done?', hecha':'')+'"><b>'+(j+1)+(q.done?ic('chk'):'')+'</b><span>'+esc(chipTxt(q,e)||'–')+'</span></button>').join('')
    +'<button class="add" data-act="tradd" aria-label="Añadir una serie">'+ic('plus')+'</button></div>';
  const F=trFields(e),cell=f=>{const k=f[0],v=trVal(c,k),lab=f[1],st=f[2],sg=c.sug&&has(c.sug.v[k])?' sug':'',w=q=>q>0?'+'+f2(q):'−'+f2(-q);
    return '<div class="trc'+sg+'"><label>'+lab+'</label>'+(k==='time'?msBox(v,' data-tr="time"',lab):numBox(v,' data-tr="'+k+'"',lab,k==='kg'?'decimal':'numeric'))
      +'<div class="trpm">'+[-st,st].map(q=>'<button data-act="trstep" data-f="'+k+'" data-v="'+q+'" aria-label="'+(q<0?'Quitar ':'Añadir ')+f2(Math.abs(q))+' a '+lab.toLowerCase()+'">'+w(q)+(k==='time'?' s':'')+'</button>').join('')+'</div></div>'};
  const K=state.cfg.gym.esc,ops=K==='rir'?[0,1,2,3,4,5]:[6,7,7.5,8,8.5,9,9.5,10];
  const panel='<div class="trq"><div><h2>Serie '+(s.j+1)+' de '+r.s.length+'</h2>'+(t.done?'<button class="sm" data-act="trundo">Desmarcar</button>':'')+'<button class="ib" data-act="trsm" aria-label="Opciones de la serie">'+ic('dots')+'</button></div><div class="trpl" id="trpl">'+trPlan(c)+'</div></div>'
    +'<div class="trv" style="grid-template-columns:repeat('+F.length+',minmax(0,1fr))">'+F.map(cell).join('')+'</div>'
    +'<div class="trr"><div class="trc"><button class="trsc" data-act="tresc" aria-label="Anotar '+(K==='rir'?'RIR; cambiar a RPE':'RPE; cambiar a RIR')+'">'+K.toUpperCase()+ic('swap')+'</button>'+numBox(t[K],' data-tr="'+K+'"',K.toUpperCase())+'</div>'
      +'<div class="trops" style="grid-template-columns:repeat('+ops.length/2+',minmax(0,1fr))">'+ops.map(v=>'<button data-act="tropt" data-v="'+v+'" aria-pressed="'+(has(t[K])&&+t[K]===v)+'">'+f1(v)+'</button>').join('')+'</div></div>';
  const main=!t.done?'<button class="btn trok" data-act="trok">'+ic('chk')+'Serie hecha</button>'
    :nx?'<button class="btn alt trok" data-act="trgo">Siguiente serie'+ic('r')+'</button>':'<button class="btn trok" data-act="trend">Terminar sesión</button>';
  return '<div class="tr" role="region" aria-label="Entrenar ahora">'+top+segs
    +'<div class="trb"><div class="trhd">'+head+'</div><div>'+strip+panel+'</div></div>'
    +'<div class="trf"><div id="trrest">'+restStrip()+'</div><div class="trgo"><button class="ib" data-act="trex" data-v="-1" aria-label="Ejercicio anterior"'+(s.i?'':' disabled')+'>'+ic('l')+'</button>'+main
    +'<button class="ib" data-act="trex" data-v="1" aria-label="Ejercicio siguiente"'+(s.i<rows.length-1?'':' disabled')+'>'+ic('r')+'</button></div></div></div>';
}
/* con más de un récord en la misma serie, el primero en mayúscula y todos seguidos */
const markCap=l=>{const x=markLine(l);return x.charAt(0).toUpperCase()+x.slice(1)};

/* franja del descanso: siempre ocupa lo mismo, para que los botones no se muevan de sitio */
const REST={down:'Descanso',over:'Descanso terminado',up:'Desde la última serie'};
function restStrip(){
  const x=restNow(),b=(a,v,l,k)=>'<button class="'+(k||'sm')+'" data-act="'+a+'"'+(v?' data-v="'+v+'"':'')+(k==='ib'?' aria-label="Quitar el descanso">'+ic('x'):'>'+l)+'</button>';
  if(x)return '<div class="trz '+x.k+'"><i data-clkw style="width:'+(x.f*100).toFixed(1)+'%"></i><div class="g"><b data-clk role="timer">'+x.t+'</b><span>'+REST[x.k]+'</span></div>'
    +(x.k==='up'?b('trcfg','','Poner descanso')+b('trskip','','','ib'):x.k==='down'?b('trmore','-15','−15 s')+b('trmore','15','+15 s')+b('trskip','','Saltar'):b('trmore','15','+15 s')+b('trskip','','','ib'))+'</div>';
  const c=trCur();if(!c||!c.r)return '';
  const s=T.ses,n=trNext(c),q=restOf(c.r.ex),in1=n&&inRound(c.rows,s.i,s.j,n);
  return '<div class="trz idle"><div class="g"><span>'+(in1?'Sin descanso: después, '+esc(exName(c.rows[n.i].ex)):q?'Descanso de '+fDur(q)+' al marcarla':'Sin descanso puesto')+'</span></div>'+(in1?'':b('trcfg','',q?'Cambiar':'Poner'))+'</div>';
}
/* barra de encima de las pestañas: entrenamiento en marcha o descanso, cuando la pantalla está cerrada */
function barHtml(){
  const s=T.ses,x=restNow(),c=s&&trCur();if(T.open||!c&&!x)return '';
  const clk=x?'<b data-clk role="timer">'+x.t+'</b>':'';
  if(c)return '<button class="trbar'+(x?' '+x.k:'')+'" data-act="tropen">'+ic('play')+'<span class="g"><b>Entrenando · '+esc(c.g.type)+'</b><span>'+(c.r?esc(exName(c.r.ex))+' · serie '+(s.j+1)+' de '+c.r.s.length:'Sin ejercicios')+'</span></span>'+clk+'</button>';
  return '<div class="trbar '+x.k+'"><span class="g"><b>'+REST[x.k]+'</b><span>'+esc(exName(T.rest.ex))+'</span></span>'+clk+'<button class="sm" data-act="trmore" data-v="15">+15 s</button><button class="ib" data-act="trskip" aria-label="Quitar el descanso">'+ic('x')+'</button></div>';
}
function paintBar(){const b=$('#trbar'),h=state.cfg&&store.booted?barHtml():'';if(b)b.innerHTML=h;document.body.classList.toggle('hasbar',!!h)}
/* cada segundo solo cambian las cifras; si cambia de estado, la franja y la barra enteras */
let clkK='';
function paintClock(){
  const x=restNow(),k=x?x.k:'',i=$('#trel');
  if(i&&T.ses)i.textContent=trInfo();
  if(k!==clkK){clkK=k;const z=$('#trrest');if(z&&T.open)z.innerHTML=restStrip();paintBar();return}
  if(!x)return;
  document.querySelectorAll('[data-clk]').forEach(e=>{e.textContent=x.t});document.querySelectorAll('[data-clkw]').forEach(e=>{e.style.width=(x.f*100).toFixed(1)+'%'});
}

/* ---------- entrar y salir ---------- */
/* La pantalla tiene su propia dirección (#entrenar): el botón «atrás» del móvil la cierra en vez de salir de la app */
let trPush=false;
const goHash=h=>{try{if(location.hash!=='#'+h)location.hash=h}catch(e){}};
function showTrain(){
  const s=T.ses;if(!s)return;
  /* al cerrar se vuelve a Hoy, si se ha entrado desde ahí, o a su día en la semana */
  T.open=true;saveTr();if(ui.tab!=='hoy'||addDays(s.wk,s.di)!==iso(new Date()))ui.tab='semana';ui.wk=s.wk;ui.di=s.di;ui.sid=s.sid;
  if(location.hash!=='#entrenar'){
    /* «atrás» lleva a esa pantalla aunque la app se haya abierto por otra */
    if(location.hash!=='#'+ui.tab)try{window.history.replaceState(null,'','#'+ui.tab)}catch(e){}
    trPush=true;goHash('entrenar')}
  render();
}
/* cierra la pantalla. El entrenamiento sigue en marcha, salvo que se acabe de abrir y no se haya tocado nada */
function hideTrain(){
  if(T.ses&&!T.ses.n&&Date.now()-T.ses.ini<6e4)stopTrain();
  T.open=false;T.mark=null;saveTr();
  if(ui.tab==='hoy'&&addDays(ui.wk,ui.di)!==iso(new Date())){ui.tab='semana';goHash('semana')} /* se ha pasado la medianoche */
  if(location.hash==='#entrenar'){if(trPush)window.history.back();else goHash(ui.tab)}
  trPush=false;render();
}
/* al cambiar la dirección: con «atrás» o «adelante» */
function trHash(h){
  if(h==='entrenar'){if(T.ses&&!T.open)showTrain();return true}
  if(T.open){trPush=false;if(ui.sheet)closeSheet();hideTrain()}
  return false;
}
function askTrain(wk,di,sd){
  const s=T.ses,b=trBox(),go=()=>{closeSheet();startTrain(wk,di,sd);showTrain()};
  if(s&&b&&s.n&&!isLive(wk,di,sd)){
    openSheet({t:'confirm',title:'Ya estás entrenando',text:'Tienes en marcha '+b.g.type+', del '+fD(b.date,{weekday:'long',day:'numeric'})+'. Lo que has marcado ya está guardado.',actions:[
      {l:'Seguir con '+b.g.type,fn:()=>{closeSheet();showTrain()}},{l:'Dejarla así y empezar esta',fn:go},{l:'Cancelar',alt:1,fn:closeSheet}]});return}
  go();
}
/* botón de la semana: hoy, o en la sesión que esté en marcha. Otros días, en el menú ⋯ */
function trainBtn(S,date){
  const live=isLive(ui.wk,ui.di,S.id);if(!live&&date!==iso(new Date()))return '';
  return '<button class="btn block go'+(S.real&&!live?' alt':'')+'" data-act="train">'+ic('play')+(live?'Seguir entrenando':S.real?'Retomar la sesión':'Entrenar ahora')+'</button>';
}
ACT.train=()=>{const S=curSes(getWeek(ui.wk).days[ui.di]);if(S)askTrain(ui.wk,ui.di,S.id)};
SACT.strain=s=>askTrain(s.wk,s.di,s.sid);
ACT.tropen=showTrain;
ACT.trmin=hideTrain;

/* ---------- series ---------- */
/* cambia la serie elegida. Si estaba vacía, primero toma los valores propuestos: se guarda lo que se ve */
function trEdit(fn){
  const s=T.ses,c=trCur();if(!c||!c.r)return;
  editSet(s.wk,s.di,s.sid,s.i,s.j,t=>{if(c.sug)Object.assign(t,c.sug.v);fn(t)});
}
/* después de marcar una serie: descanso (salvo dentro de una ronda de superserie) */
function restAfter(wk,di,sd,i,j){
  const rows=dayRows(gymBox(getWeek(wk).days[di],sd)),n=nextStep(rows,i,j);
  if(n&&!inRound(rows,i,j,n)){if(restOf(rows[i].ex))soundOn();startRest(rows[i].ex)}else stopRest();
  return n;
}
const trPick=(i,j)=>{T.ses.i=i;T.ses.j=j;saveTr()};
/* primera serie sin hacer de un ejercicio, o la última */
const firstOf=r=>{const k=r.s.findIndex(t=>!t.done);return k<0?r.s.length-1:k};
ACT.trok=()=>{
  const s=T.ses,c=trCur();if(!c||!c.r||c.t.done)return;
  const ex=c.r.ex,i=s.i,j=s.j;
  trEdit(t=>{t.rpe=has(t.rpe)?clampRpe(t.rpe):''});
  const l=tickSet(s.wk,s.di,s.sid,i,j,true),n=restAfter(s.wk,s.di,s.sid,i,j),t=trBox().rows[i].s[j];
  T.mark=l.length?{ex:ex,l:l}:null;if(n)trPick(n.i,n.j);
  if(!setValid(t,exOf(ex)))toast(exOf(ex)&&exOf(ex).kind==='dist'?'Marcada sin distancia ni tiempo: no suma':'Marcada sin repeticiones: no suma volumen');
  render();
  /* si en una pantalla muy baja el aviso del récord no cabe, sale también arriba unos segundos */
  const h=$('.trhd'),k=l.length&&h&&$('.trk',h);if(k&&k.offsetTop+k.offsetHeight>h.offsetTop+h.clientHeight)toast('Récord personal: '+markLine(l),5000);
};
ACT.trundo=()=>{const s=T.ses;tickSet(s.wk,s.di,s.sid,s.i,s.j,false);T.mark=null;stopRest();render()};
ACT.trgo=()=>{const c=trCur(),n=c&&trNext(c);if(n)trPick(n.i,n.j);render()};
ACT.trset=d=>{trPick(T.ses.i,+d.j);render()};
ACT.trex=d=>{const c=trCur(),i=T.ses.i+ +d.v,r=c&&c.rows[i];if(r)trPick(i,firstOf(r));render()};
ACT.tradd=()=>{
  const s=T.ses;mutDay(s.wk,s.di,g=>{const q=g.rows[s.i].s;moreSet(s.wk,s.di,s.sid,q,q.length,q[q.length-1]);s.j=q.length-1},s.sid);
  trMark();render();
};
ACT.trsm=()=>{const s=T.ses;openSheet({t:'setmenu',wk:s.wk,di:s.di,sid:s.sid,i:s.i,j:s.j})};
ACT.trstep=d=>{const f=d.f;trEdit(t=>{const a=nz(t[f]),n=Math.round((a+ +d.v)*100)/100;t[f]=n===0||n<0&&a>=0?'':n});render()};
ACT.tropt=d=>{const k=state.cfg.gym.esc,v=+d.v;trEdit(t=>{t[k]=has(t[k])&&+t[k]===v?'':v});render()};
ACT.tresc=()=>{state.cfg.gym.esc=state.cfg.gym.esc==='rir'?'rpe':'rir';markDirty('cfg');render()};
/* al escribir se guarda sin volver a pintar las casillas; fin = al salir de la casilla */
function trInput(t,fin){
  const f=t.dataset.tr,c=trCur();if(!c||!c.r)return;
  let v=t.dataset.q?readMs(t):pNum(t.value);
  if(v!==null){if(fin&&has(v))v=f==='rpe'?clampRpe(v):f==='rir'?Math.min(10,Math.max(0,v)):v;trEdit(q=>{q[f]=v})}
  if(fin){const x=trVal(trCur(),f);if(t.dataset.q)showMs(t,x);else t.value=fIn(x)}
  const n=trCur(),p=$('#trpl'),b=$('.trs [aria-pressed=true] span');if(p)p.innerHTML=trPlan(n);if(b)b.textContent=chipTxt(n.t,n.e)||'–';
}

/* ---------- descanso ---------- */
ACT.trskip=()=>{stopRest();render()};
ACT.trmore=d=>{soundOn();moreRest(+d.v)};
ACT.trcfg=()=>{const c=trCur(),r=T.rest;if(r&&(!c||!c.r||r.ex!==c.r.ex))openSheet({t:'exgym',ex:r.ex});else trSheet('exgym')};

/* ---------- ejercicios de la sesión ---------- */
const trSheet=t=>{const s=T.ses,c=trCur();if(c&&c.r)openSheet({t:t,wk:s.wk,di:s.di,sid:s.sid,i:s.i,ex:c.r.ex})};
ACT.trnota=()=>trSheet('exgym');
ACT.trmenu=()=>trSheet('rowmenu');
ACT.trlist=()=>openSheet({t:'trlist'});
ACT.tradex=()=>{const s=T.ses,b=trBox();if(b)openSheet({t:'picker',mode:'day',wk:s.wk,di:s.di,sid:s.sid,type:b.g.type})};
SACT.tradex=ACT.tradex;
SHEETS.trlist=(s,head)=>{
  const c=trCur();if(!c)return head('Ejercicios');
  return head('Ejercicios')+'<div class="list">'+c.rows.map((r,i)=>{const n=r.s.filter(t=>t.done).length,e=exOf(r.ex);
      return '<button class="opt" data-sa="trpick" data-v="'+i+'"'+(i===T.ses.i?' aria-current="true"':'')+'><i class="dot" style="--c:'+(e?gcol(e.group):'var(--muted)')+'"></i><span class="g">'+esc(exName(r.ex))+'<small>'+n+' de '+r.s.length+' series'+(r.ss?' · '+ssName(r):'')+'</small></span>'+(n===r.s.length?'<span class="ok">'+ic('chk')+'</span>':'')+'</button>'}).join('')+'</div>'
    +'<div class="actions"><button class="btn alt" data-sa="tradex">'+ic('plus')+'Añadir ejercicio</button></div>';
};
SACT.trpick=(s,d)=>{const c=trCur(),r=c&&c.rows[+d.v];if(r)trPick(+d.v,firstOf(r));closeSheet();render()};
/* cambia la lista de ejercicios de una sesión. Si se está entrenando, el ejercicio elegido sigue siendo el mismo */
function mutRows(wk,di,sd,fn){
  mutDay(wk,di,g=>{
    const s=isLive(wk,di,sd)?T.ses:null,cur=s&&g.rows[s.i];
    fn(g.rows);fixSS(g.rows);
    if(cur){const k=g.rows.indexOf(cur);if(k>-1)s.i=k;else{s.i=Math.min(s.i,Math.max(0,g.rows.length-1));s.j=g.rows[s.i]?firstOf(g.rows[s.i]):0}}
  },sd);
  if(isLive(wk,di,sd))saveTr();
}
/* opciones del menú de un ejercicio: superserie, notas y descanso */
function rowOpts(s){
  const g=gymBox(getWeek(s.wk).days[s.di],s.sid),rows=g?dayRows(g):[],r=rows[s.i];if(!r)return '';
  const b=blockAt(rows,s.i),n=rows[b[b.length-1]+1],q=restOf(r.ex);
  return '<button class="opt" data-sa="exgym"><span class="g">Notas y descanso<small>'+(q?'Descanso de '+fDur(q):'Sin descanso puesto')+'</small></span></button>'
    +(n?'<button class="opt" data-sa="ssjoin"><span class="g">'+(b.length>1?'Añadir a la superserie':'Unir en superserie')+'<small>Con '+esc(exName(n.ex))+'</small></span></button>':'')
    +(r.ss?'<button class="opt" data-sa="ssleave">Sacar de la superserie</button>':'');
}
SACT.ssjoin=s=>{mutRows(s.wk,s.di,s.sid,l=>joinNext(l,s.i));closeSheet();render()};
SACT.ssleave=s=>{mutRows(s.wk,s.di,s.sid,l=>leaveSS(l,s.i));closeSheet();render()};
SACT.exgym=s=>{const g=gymBox(getWeek(s.wk).days[s.di],s.sid),r=g&&dayRows(g)[s.i];if(r)openSheet({t:'exgym',wk:s.wk,di:s.di,sid:s.sid,i:s.i,ex:r.ex})};

/* ---------- notas y descanso de un ejercicio ---------- */
/* Se guarda al escribir. La nota del día va con la sesión; la fija, el descanso y el salto de kg, con el ejercicio. */
function exFields(g){
  const d=nz(state.cfg.gym.rest);
  return '<label class="l8">Descanso entre series (min : s)</label>'+msBox(g.rest,' data-ge="rest"','Descanso entre series')
    +'<div class="note">'+(d?'Vacío: se usa el descanso por defecto, '+fDur(d)+'.':'Vacío: sin cuenta atrás, solo el tiempo desde la última serie.')+'</div>'
    +'<label class="l8">Salto de los botones de kg</label>'+numBox(g.paso,' data-ge="paso"','Salto de los botones de kg').replace('placeholder="–"','placeholder="2,5"')
    +'<label class="l8" for="gnota">Nota fija</label><textarea class="fld ta" id="gnota" data-ge="nota" rows="2" maxlength="500" placeholder="Sale siempre con este ejercicio: agarre, altura del banco…">'+esc(g.nota||'')+'</textarea>';
}
SHEETS.exgym=(s,head)=>{
  if(s.r0===undefined)s.r0=restOf(s.ex); /* para saber al cerrar si ha cambiado */
  const g=s.i===undefined?null:gymBox(getWeek(s.wk).days[s.di],s.sid),r=g&&dayRows(g)[s.i];
  return head(exName(s.ex))+(r?'<label class="l8" for="gdia" style="margin-top:0">Nota de este día</label><textarea class="fld ta" id="gdia" data-gn="1" rows="2" maxlength="1000">'+esc(r.nota||'')+'</textarea>':'')
    +exFields(gymEx(s.ex))+'<div class="actions"><button class="btn" data-sa="close">Hecho</button></div>';
};
function exInput(t,fin){
  const d=t.dataset,s=ui.sheet;if(!s)return;
  if(d.gn){mutDay(s.wk,s.di,g=>{const r=g.rows[s.i];if(!r||r.ex!==s.ex)return;if(t.value.trim())r.nota=t.value;else delete r.nota},s.sid);if(isLive(s.wk,s.di,s.sid))trMark();return}
  const f=d.ge,v=f==='nota'?t.value:d.q?readMs(t):pNum(t.value);
  if(v!==null){const o={};o[f]=v;if(s.t==='exedit')s.draft.g=Object.assign({},s.draft.g,o);else setGymEx(s.ex,o)}
  if(fin&&f!=='nota'){const x=(s.t==='exedit'?sGymEx(s.draft.g)||{}:gymEx(s.ex))[f];if(d.q)showMs(t,x);else t.value=fIn(x)}
}

/* ---------- terminar: duración y RPE ---------- */
/* programado frente a hecho. Lo añadido al entrenar no cuenta como programado. more: otras líneas para el final */
function gymCmp(g,more){
  const p=gymTotals(g,false),h=gymTotals(g,true),n=(v,f)=>v>0?f(v):'–',l=[['Series',n(p.sets,f0),n(h.sets,f0)]];
  if(p.reps||h.reps)l.push(['Reps',n(p.reps,f0),n(h.reps,f0)]);
  if(p.ton||h.ton)l.push(['Kg',n(p.ton,f0),n(h.ton,f0)]);
  if(p.dist||h.dist)l.push(['Metros',n(p.dist,f0),n(h.dist,f0)]);
  if(!more)l.push(['RPE medio',p.rpeN?f1(p.rpeW/p.rpeN):'–',h.rpeN?f1(h.rpeW/h.rpeN):'–']);
  return cmpTable(l.concat(more||[]));
}
const mins=r=>has(r.time)?Math.round(+r.time/60):'';
const gymLoad=r=>{const L=loadOf(r.rpe,nz(r.time));return 'Carga '+(L?f0(L):'–')+' <span>(RPE × minutos)</span>'};
const gymBoxes=r=>'<div class="rg"><div><label class="l8">Duración (min)</label>'+numBox(mins(r),' data-gr="time"','Duración en minutos','numeric')+'</div><div><label class="l8">RPE (1 a 10)</label>'+numBox(r.rpe,' data-gr="rpe"','RPE de la sesión')+'</div></div>';
ACT.trend=()=>{
  const s=T.ses,c=trCur();if(!c)return;const r=c.S.real||blankGym();
  openSheet({t:'trend',r:{ini:has(r.ini)?+r.ini:s.ini,time:has(r.time)?+r.time:trTime(Date.now()),rpe:r.rpe}});
};
SHEETS.trend=(s,head)=>{
  const c=trBox();if(!c)return head('Terminar sesión');
  let left=0,done=0;c.rows.forEach(r=>r.s.forEach(t=>{if(t.done)done++;else if(!setEmpty(t))left++}));
  const rec=done?sesRecords(c.g,c.date):[];
  return head('Terminar sesión')+(done?'<div style="margin-top:-6px">'+gymCmp(c.g)+'</div>':'<p class="muted" style="margin:0">No has marcado ninguna serie.</p>')
    +(left?'<div class="note">'+(left===1?'Queda 1 serie programada':'Quedan '+left+' series programadas')+' sin marcar.</div>':'')
    +rec.map(x=>'<div class="trk">'+ic('rec')+'<div><b>Récord · '+esc(x.e.name)+'</b>'+esc(markCap(x.l))+'</div></div>').join('')
    +gymBoxes(s.r)+'<div class="rpes" role="group" aria-label="RPE de la sesión">'+[1,2,3,4,5,6,7,8,9,10].map(v=>'<button data-sa="trrpe" data-v="'+v+'" aria-pressed="'+(+s.r.rpe===v)+'">'+v+'</button>').join('')+'</div>'
    +'<div class="note" id="gload">'+gymLoad(s.r)+'</div>'+prevText(c.S)
    +'<div class="actions"><button class="btn alt" data-sa="'+(done?'close':'trdrop')+'">'+(done?'Seguir':'No registrar')+'</button><button class="btn" data-sa="trsave">Guardar</button></div>';
};
/* lo previsto para la sesión, si se ha puesto algo */
function prevText(S){
  const p=effort(S,false),l=[p.t?f0(p.t/60)+' min':'',has(p.rpe)?'RPE '+fIn(p.rpe):'',p.load?'carga '+f0(p.load):''].filter(Boolean);
  return l.length?'<div class="note">Previsto: '+l.join(' · ')+'.</div>':'';
}
SACT.trrpe=(s,d)=>{s.r.rpe=+s.r.rpe===+d.v?'':+d.v;renderSheet()};
SACT.trdrop=()=>{closeSheet();stopTrain();hideTrain()};
SACT.trsave=s=>{
  const t=T.ses;if(!t){closeSheet();return}
  mutGymReal(t.wk,t.di,t.sid,r=>{Object.assign(r,s.r,{rpe:clampRpe(s.r.rpe)})});
  closeSheet();stopTrain();hideTrain();toast('Sesión guardada');
};
/* duración y RPE: en la hoja de terminar o, directamente, en la semana */
const gymVal=(f,v,fin)=>f==='rpe'?(fin?clampRpe(v):v!==''&&v>0?v:''):v!==''&&v>0?Math.min(1440,Math.round(v))*60:'';
function gymInput(t,fin){
  const f=t.dataset.gr,s=ui.sheet&&ui.sheet.t==='trend'?ui.sheet:null;let v=pNum(t.value);
  if(v!==null){
    v=gymVal(f,v,fin);
    if(s)s.r[f]=v;else{mutGymReal(ui.wk,ui.di,sid(),r=>{r[f]=v});refreshLive()}
  }
  const S=curSes(getWeek(ui.wk).days[ui.di]),r=s?s.r:S&&S.real||blankGym(),l=s&&$('#gload',$('.sheet'));
  if(l)l.innerHTML=gymLoad(r);
  if(s)document.querySelectorAll('.rpes button').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.v===+r.rpe));
  if(fin)t.value=f==='rpe'?fIn(r.rpe):fIn(mins(r));
}
/* duración y RPE previstos, en la semana */
function gymPlanInput(t,fin){
  const f=t.dataset.gp,v=pNum(t.value),id=sid();let S=null;
  mutSes(ui.wk,ui.di,l=>{S=l.find(x=>x.id===id);if(!S||S.k!=='gym'||v===null)return;const x=gymVal(f,v,fin);if(has(x))S[f]=x;else delete S[f]});
  refreshLive();if(fin&&S)t.value=f==='rpe'?fIn(S.rpe):fIn(mins(S));
}
/* en la semana, la comparación sale cuando hay algo que comparar */
const gymDone=(S,g)=>(S.real||(g.rows||[]).some(planDiff))&&gymTotals(g,true).sets?gymCmp(g):'';
/* tarjeta de la semana: duración y RPE de la sesión de gimnasio, previstos y hechos */
const gymLoads=S=>[false,true].map(h=>{const x=effort(S,h).load;return x?f0(x):'–'});
function gymCard(S,g){
  const r=S.real||blankGym(),L=gymLoads(S);
  return '<div class="sec">Duración y RPE</div><div class="card run"><div class="ge"><span></span><span>Programado</span><span>Hecho</span>'
    +'<span>Duración (min)</span>'+numBox(mins(S),' data-gp="time"','Duración prevista en minutos','numeric')+numBox(mins(r),' data-gr="time"','Duración en minutos','numeric')
    +'<span>RPE (1 a 10)</span>'+numBox(S.rpe,' data-gp="rpe"','RPE previsto de la sesión')+numBox(r.rpe,' data-gr="rpe"','RPE de la sesión')
    +'<span>Carga</span><b class="p" id="glp">'+L[0]+'</b><b id="glh">'+L[1]+'</b></div>'
    +'<div id="gini">'+gymIni(r)+'</div><div id="gcmp">'+gymDone(S,g)+'</div></div>';
}
const gymIni=r=>has(r.ini)?'<div class="note">Empezaste a las '+esc(new Date(r.ini).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'}))+'.</div>':'';
/* la pone al día sin tocar la casilla en la que se está escribiendo */
function paintReal(S,g){
  const m=$('#main'),r=S.real||blankGym(),put=(q,h)=>{const e=$(q,m);if(e)e.innerHTML=h};
  const L=gymLoads(S);put('#glp',L[0]);put('#glh',L[1]);put('#gini',gymIni(r));put('#gcmp',gymDone(S,g));
  m.querySelectorAll('[data-gr],[data-gp]').forEach(e=>{if(e===document.activeElement)return;const f=e.dataset.gr||e.dataset.gp,x=e.dataset.gr?r:S;e.value=fIn(f==='rpe'?x.rpe:mins(x))});
}

/* ---------- ajustes ---------- */
function trainCfg(){
  const g=state.cfg.gym,ch=(k,l)=>'<button class="chip" data-act="gymset" data-v="'+k+'" aria-pressed="'+g[k]+'">'+l+'</button>';
  return '<div class="sec">Al entrenar</div><div class="card zn"><div class="ln"><span class="g">Descanso por defecto (min : s)</span>'+msBox(g.rest,' data-gd="rest"','Descanso por defecto')+'</div>'
    +'<div class="note" style="margin:0 0 12px">Vacío: sin cuenta atrás. El de cada ejercicio se pone en Biblioteca › Ejercicios o mientras entrenas, y tiene prioridad.</div>'
    +'<div class="chips">'+ch('son','Sonido')+(navigator.vibrate?ch('vib','Vibración'):'')+ch('luz','Pantalla encendida')+'<button class="chip" data-act="gymtest">Probar aviso</button></div>'
    +'<div class="note" style="margin:10px 0 0">Con el móvil bloqueado, el aviso puede no sonar, pero el tiempo sigue siendo correcto. «Pantalla encendida» evita que se bloquee mientras entrenas y gasta más batería.</div></div>';
}
ACT.gymset=d=>{const g=state.cfg.gym;g[d.v]=!g[d.v];markDirty('cfg');render()};
ACT.gymtest=()=>{
  soundOn();if(!state.cfg.gym.son&&!(state.cfg.gym.vib&&navigator.vibrate)){toast('Activa el sonido o la vibración');return}
  /* el sonido tarda un instante en estar listo la primera vez */
  if(ac&&ac.state!=='running')ac.resume().then(ring,ring);else ring();
};
function restInput(t,fin){
  const v=readMs(t);if(v!==null){state.cfg.gym.rest=v===''?'':Math.min(3600,v);markDirty('cfg')}
  if(fin)showMs(t,state.cfg.gym.rest);
}
