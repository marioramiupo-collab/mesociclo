/* ============================ entrenamiento en marcha y descanso ============================ */
/* Viven en este dispositivo (localStorage), no en la cuenta: qué sesión se está entrenando, por qué serie va y el
   descanso. Del descanso se guarda la hora de fin y no lo que queda: sigue siendo correcto aunque el móvil se bloquee
   o cierre la página. Lo que se registra (series, hora de inicio, duración) sí va a la semana, como siempre. */
const TR_KEY='mesociclo.entreno',TR_MAX=216e5,REST_MAX=36e5; /* tras 6 horas sin actividad se da por terminado; un descanso, una hora después de acabar */
/* ses: {wk,di,sid,ini: hora de inicio,prev: segundos que ya tenía si se ha retomado,i,j: serie elegida,n: cambios hechos,at: última actividad}
   rest: {ex,from,end: hora de fin (0 = sin cuenta atrás),rung: ya ha avisado} · open: pantalla abierta */
const T={ses:null,rest:null,open:false,mark:null};
function isLive(wk,di,sd){const s=T.ses;return !!s&&s.wk===wk&&s.di===di&&s.sid===(sd||'g')}
function saveTr(){
  try{if(T.ses||T.rest)localStorage.setItem(TR_KEY,JSON.stringify({uid:store.uid,ses:T.ses,rest:T.rest,open:T.open}));else localStorage.removeItem(TR_KEY)}catch(e){}
}
/* sesión que se está entrenando, con sus ejercicios; null si ya no existe */
function trBox(){
  const s=T.ses;if(!s||!state.cfg)return null;
  const d=getWeek(s.wk).days[s.di],S=sesById(d,s.sid),g=S&&S.k==='gym'?gymBox(d,s.sid):null;
  return g?{S:S,g:g,rows:dayRows(g),date:addDays(s.wk,s.di)}:null;
}
function loadTr(){
  let o=null;try{o=JSON.parse(localStorage.getItem(TR_KEY)||'null')}catch(e){}
  if(!o||o.uid!==store.uid)return;
  const s=o.ses,r=o.rest,num=v=>typeof v==='number'&&isFinite(v),now=Date.now();
  const int=v=>Math.max(0,Math.floor(nz(v)));
  if(s&&WK_RE.test(s.wk)&&Number.isInteger(s.di)&&s.di>=0&&s.di<=6&&num(s.ini)&&num(s.at)&&now-s.at<TR_MAX){
    T.ses={wk:s.wk,di:s.di,sid:String(s.sid),ini:s.ini,prev:int(s.prev),i:int(s.i),j:int(s.j),n:int(s.n),at:s.at};
    if(!trBox())T.ses=null;
  }
  if(r&&num(r.from)&&num(r.end)&&now-Math.max(r.from,r.end)<REST_MAX&&exOf(r.ex))T.rest={ex:r.ex,from:r.from,end:r.end,rung:!!r.rung};
  T.open=!!(T.ses&&o.open);saveTr();
}
/* Anota actividad en la sesión en marcha. v: se ha marcado (true) o desmarcado (false) una serie. Con ✓ se actualiza la
   duración: desde el inicio hasta la última serie hecha, más lo que ya tuviera. Sin ninguna serie hecha no hay duración. */
function trMark(v){
  const s=T.ses;if(!s)return;
  s.n++;s.at=Date.now();
  if(v)mutGymReal(s.wk,s.di,s.sid,r=>{if(!has(r.ini))r.ini=s.ini;r.time=trTime(s.at)});
  else if(v===false&&!s.prev){const b=trBox();if(b&&b.S.real&&!anyDone(b.rows))mutGymReal(s.wk,s.di,s.sid,r=>{r.ini=r.time=''})}
  saveTr();
}
const anyDone=rows=>rows.some(r=>r.s.some(t=>t.done));
const trTime=now=>T.ses.prev+minutes(now-T.ses.ini);
const minutes=ms=>Math.max(1,Math.round(ms/6e4))*60; /* la duración se guarda en segundos, en minutos enteros */
function startTrain(wk,di,sd){
  if(!isLive(wk,di,sd)){
    const d=getWeek(wk).days[di],S=sesById(d,sd),now=Date.now();if(!S||S.k!=='gym')return;
    const rows=dayRows(gymBox(d,sd)),x=steps(rows).find(q=>!rows[q.i].s[q.j].done)||{i:0,j:0},r=S.real||blankGym();
    /* al retomarla, el tiempo de ahora se suma al que ya tenía: no cuenta la pausa. Sin series hechas, una duración escrita
       a mano no es tiempo entrenado */
    T.ses={wk:wk,di:di,sid:sd,ini:now,prev:has(r.ini)||anyDone(rows)?nz(r.time):0,i:x.i,j:x.j,n:0,at:now};T.rest=null;
  }
  T.mark=null;T.open=true;saveTr();trClock();
}
function stopTrain(){T.ses=null;T.rest=null;T.open=false;T.mark=null;saveTr();soundOff();trClock()}
/* Al llegar cambios de otro dispositivo pueden entrar o salir ejercicios. liveAt apunta cuál es el que se está haciendo y liveTo
   lo vuelve a buscar, para que el ✓ no caiga en otro */
const nth=(rows,i)=>rows.slice(0,i).filter(r=>r.ex===rows[i].ex).length;
const liveAt=()=>{const b=trBox(),i=b&&T.ses.i;return b&&b.rows[i]?{ex:b.rows[i].ex,n:nth(b.rows,i)}:null};
function liveTo(p){
  const b=p&&trBox();if(!b)return;
  const i=b.rows.findIndex((r,j)=>r.ex===p.ex&&nth(b.rows,j)===p.n);if(i>-1&&i!==T.ses.i){T.ses.i=i;saveTr()}
}
/* la semana o el día que se estaba entrenando se han borrado o sustituido por otros */
function dropLive(wk,di){const s=T.ses;if(s&&s.wk===wk&&(di===undefined||s.di===di))stopTrain()}

/* ---------- descanso ---------- */
function startRest(id){const n=Date.now(),s=restOf(id);T.rest={ex:id,from:n,end:s?n+s*1000:0,rung:false};saveTr();trClock()}
function stopRest(){T.rest=null;saveTr();soundOff();trClock()}
/* se ha cambiado el descanso de un ejercicio: si está corriendo, se aplica también a ese */
function reRest(id){
  const r=T.rest,s=restOf(id);if(!r||r.ex!==id)return;
  r.end=s?r.from+s*1000:0;r.rung=!!r.end&&r.end<=Date.now();if(r.end&&!r.rung)soundOn();saveTr();trClock();
}
function moreRest(s){
  const r=T.rest,n=Date.now();if(!r||!r.end)return;
  r.end=Math.max(n,Math.max(n,r.end)+s*1000);r.rung=r.end<=n;saveTr();trClock();
}
/* k: down = cuenta atrás · over = terminado, tiempo de más · up = sin descanso puesto, tiempo desde la última serie */
function restNow(){
  const r=T.rest,n=Date.now();if(!r)return null;
  if(!r.end)return {k:'up',t:fDur(Math.max(0,Math.floor((n-r.from)/1000))),f:0};
  return r.end>n?{k:'down',t:fDur(Math.ceil((r.end-n)/1000)),f:(r.end-n)/(r.end-r.from)}:{k:'over',t:'+'+fDur(Math.floor((n-r.end)/1000)),f:0};
}
/* Un paso por segundo, justo cuando cambia la cifra. Con el móvil bloqueado el navegador lo detiene: al volver se
   recalcula con la hora de fin. Solo avisa si se da cuenta a tiempo; si no, se ve cuánto hace que terminó. */
let trT=null;
function trClock(){
  clearTimeout(trT);trT=null;if(!T.ses&&!T.rest){paintClock();return}
  const n=Date.now(),r=T.rest;
  if(T.ses&&n-T.ses.at>=TR_MAX){stopTrain();if(state.cfg)softRender();return}
  if(!T.ses&&r&&n-Math.max(r.from,r.end)>=REST_MAX){stopRest();return}
  if(r&&r.end&&!r.rung&&n>=r.end){r.rung=true;saveTr();if(n-r.end<5000)ring()}
  paintClock();
  const d=r?(r.end||r.from)-n:0;
  trT=setTimeout(trClock,!r?15000:d>0?d%1000+5:1005-(-d)%1000);
}

/* ---------- avisos: sonido, vibración y pantalla encendida ---------- */
/* El sonido se genera aquí mismo (la política de seguridad no permite archivos de audio). El navegador solo deja
   prepararlo con un toque: se hace al marcar la serie. En iPhone la web no puede vibrar. */
let ac=null;
function soundOn(){
  if(!state.cfg.gym.son)return;
  try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;ac=ac||new C();if(ac.state!=='running')ac.resume().catch(()=>{})}catch(e){}
}
const soundOff=()=>{if(ac&&ac.state==='running')ac.suspend().catch(()=>{})}; /* para no gastar batería */
function ring(){
  const g=state.cfg&&state.cfg.gym;if(!g)return;
  const u=navigator.userActivation; /* recién cargada la página, sin haberla tocado, el navegador no deja vibrar */
  if(g.vib&&(!u||u.hasBeenActive))try{if(navigator.vibrate)navigator.vibrate([250,120,250])}catch(e){}
  if(!g.son||!ac||ac.state!=='running')return;
  try{[880,880,1175].forEach((f,i)=>{
    const o=ac.createOscillator(),v=ac.createGain(),t=ac.currentTime+i*.22;o.frequency.value=f;
    v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(.5,t+.02);v.gain.exponentialRampToValueAtTime(.0001,t+.18);
    o.connect(v);v.connect(ac.destination);o.start(t);o.stop(t+.2)});
  setTimeout(()=>{if(!(T.rest&&T.rest.end>Date.now()))soundOff()},1500)}catch(e){}
}
let lamp=null,lampAsk=false;
function keepLit(){
  const on=T.open&&!!state.cfg&&state.cfg.gym.luz&&!document.hidden;
  if(on&&!lamp&&!lampAsk&&navigator.wakeLock){
    lampAsk=true;
    navigator.wakeLock.request('screen').then(l=>{lampAsk=false;lamp=l;l.addEventListener('release',()=>{if(lamp===l)lamp=null});keepLit()},()=>{lampAsk=false});
  }else if(!on&&lamp){const l=lamp;lamp=null;l.release().catch(()=>{})}
}
document.addEventListener('visibilitychange',()=>{keepLit();if(!document.hidden&&(T.ses||T.rest)){trClock();if(ac&&T.rest&&ac.state!=='running')ac.resume().catch(()=>{})}});
