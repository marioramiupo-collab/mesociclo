/* ============================ interfaz: base ============================ */
let toastT=null;
function toast(m,ms){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),ms||2200)}
let pendingRender=false;
function softRender(){
  const a=document.activeElement;
  if(a&&/INPUT|SELECT|TEXTAREA/.test(a.tagName)){pendingRender=true;return}
  render();
}
document.addEventListener('focusout',()=>{if(pendingRender){pendingRender=false;setTimeout(()=>{const a=document.activeElement;if(!a||!/INPUT|SELECT|TEXTAREA/.test(a.tagName))render()},50)}});
/* al entrar en una casilla se selecciona lo que tiene. Solo si sigue activa: en Safari, select() le devolvería el foco */
document.addEventListener('focusin',e=>{const t=e.target;if(t.matches&&t.matches('.sr input,input.nb'))setTimeout(()=>{try{if(document.activeElement===t)t.select()}catch(x){}},0)});

const TABS=[['semana','Semana','cal'],['plan','Plan','grid'],['progreso','Progreso','chart'],['progresiones','Progresiones','trend'],['biblioteca','Biblioteca','lib']];
function renderTabs(){
  $('#tabs .tabs-in').innerHTML=TABS.map(t=>'<button class="tab" data-tab="'+t[0]+'"'+(ui.tab===t[0]?' aria-current="page"':'')+'>'+ic(t[2])+'<span>'+t[1]+'</span></button>').join('');
}
function setTab(t){ui.tab=t;try{if(location.hash!=='#'+t)location.hash=t}catch(e){}render();window.scrollTo(0,0)}
window.addEventListener('hashchange',()=>{const h=(location.hash||'').slice(1);if(state.cfg&&trHash(h))return;if(TABS.some(t=>t[0]===h)&&h!==ui.tab&&state.cfg){ui.tab=h;render()}});

function render(){
  if(!state.cfg||!store.booted)return;
  if(T.open&&renderTrain())return; /* esa pantalla tapa las demás: se pintan al cerrarla */
  renderTabs();renderTop();
  const m=$('#main');
  m.innerHTML=ui.tab==='semana'?viewSemana():ui.tab==='plan'?viewPlan():ui.tab==='progreso'?viewProgreso():ui.tab==='progresiones'?viewProgresiones():viewBiblioteca();
  renderTrain();
}
function renderTop(){
  const t=$('#top');
  if(ui.tab==='semana'){
    const a=aggWeek(ui.wk);
    t.innerHTML='<h1>Semana '+isoWeek(ui.wk)+'<small>'+fD(ui.wk,{day:'numeric',month:'long'})+' – '+fD(addDays(ui.wk,6),{day:'numeric',month:'long'})+'</small></h1>'
      +(ui.wk!==mondayKey(new Date())?'<button class="pill" data-act="today">Hoy</button>':'')
      +'<button class="ib" data-act="wprev" aria-label="Semana anterior">'+ic('l')+'</button><button class="ib" data-act="wnext" aria-label="Semana siguiente">'+ic('r')+'</button>';
  }else if(ui.tab==='plan'){
    const m=ui.month||ui.wk.slice(0,7);
    t.innerHTML='<h1>Plan<small>'+fMonth(m)+'</small></h1><button class="ib" data-act="mprev" aria-label="Mes anterior">'+ic('l')+'</button><button class="ib" data-act="mnext" aria-label="Mes siguiente">'+ic('r')+'</button>';
  }else if(ui.tab==='progreso')t.innerHTML='<h1>Progreso<small>Volumen por grupo muscular</small></h1>';
  else if(ui.tab==='progresiones')t.innerHTML='<h1>Progresiones<small>Programado frente a completado</small></h1>';
  else t.innerHTML='<h1>Biblioteca<small>Ejercicios, rutinas y ajustes</small></h1>';
  const h1=t.querySelector('h1');if(h1&&store.mode==='cloud'){h1.insertAdjacentHTML('afterend','<span id="sv" class="sv"></span>');setSv(store.sv||'saved')}
}

