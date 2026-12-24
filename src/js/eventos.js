/* ============================ eventos ============================ */
document.addEventListener('click',e=>{
  const tb=e.target.closest('[data-tab]');if(tb){setTab(tb.dataset.tab);return}
  const sa=e.target.closest('[data-sa]');
  if(sa&&ui.sheet){if(e.target.closest('.back')&&!e.target.closest('.sheet')||sa.dataset.sa!=='close'||true)sheetAct(sa,e);return}
  const a=e.target.closest('[data-act]');if(!a||!state.cfg)return;
  act(a);
});
/* sesión que se está viendo en Semana */
const sid=()=>{const s=curSes(getWeek(ui.wk).days[ui.di]);return s?s.id:null};
function act(a){
  const d=a.dataset,wk=ui.wk;
  if(ACT[d.act]){ACT[d.act](d,a);return}
  switch(d.act){
    case 'wprev':ui.wk=addDays(ui.wk,-7);ui.sid=null;render();break;
    case 'wnext':ui.wk=addDays(ui.wk,7);ui.sid=null;render();break;
    case 'today':ui.wk=mondayKey(new Date());ui.di=todayIdx();ui.sid=null;render();break;
    case 'day':ui.di=+d.i;ui.sid=null;render();break;
    case 'ses':ui.sid=d.v;render();break;
    case 'addses':openSheet({t:'addses',wk:wk,di:ui.di,only:d.v||''});break;
    case 'runedit':{const s=curSes(getWeek(wk).days[ui.di]);if(s&&s.k==='run')openRun({wk:wk,di:ui.di,id:s.id,draft:clone(s)});break}
    case 'realplan':mutReal((r,s)=>{const c=planCalc(s.plan);r.dist=Math.round(c.d);r.time=Math.round(c.t)});render();break;
    case 'newtpl':openRun({tpl:null,draft:blankRun('rodaje')});break;
    case 'edittpl':{const t=state.cfg.run.tpl.find(x=>x.id===d.id);if(t)openRun({tpl:t.id,draft:Object.assign({mom:''},clone(t))});break}
    case 'zadd':state.cfg.run.zones[d.v].push({n:'',a:'',b:''});markDirty('cfg');render();break;
    case 'zdel':state.cfg.run.zones[d.v].splice(+d.i,1);markDirty('cfg');render();break;
    case 'exportruns':exportRuns();break;
    case 'bkget':getCopy(+d.i);break;
    case 'quicktype':setType(wk,ui.di,d.v);break;
    case 'typeSheet':openSheet({t:'type',wk:wk,di:ui.di,sid:sid()});break;
    case 'daymenu':openSheet({t:'daymenu',wk:wk,di:ui.di,sid:sid()});break;
    case 'addEx':openSheet({t:'picker',mode:'day',wk:wk,di:ui.di,sid:sid(),type:gymBox(getWeek(wk).days[ui.di],sid()).type});break;
    case 'rowmenu':openSheet({t:'rowmenu',wk:wk,di:ui.di,sid:sid(),i:+d.i});break;
    case 'done':{const i=+d.i,live=isLive(wk,ui.di,sid());let v;mutDay(wk,ui.di,x=>{const r=x.rows[i];v=!r.s.every(t=>t.done);r.s.forEach(t=>tick(t,v,live))},sid());if(live)trMark(v);render();break}
    case 'sdone':{const i=+d.i,j=+d.j,q=sid(),v=a.getAttribute('aria-pressed')!=='true',l=tickSet(wk,ui.di,q,i,j,v),r=dayRows(gymBox(getWeek(wk).days[ui.di],q))[i],all=r.s.every(t=>t.done);
      a.setAttribute('aria-pressed',v);a.closest('.sr').classList.toggle('done',v);
      const c=a.closest('.ex');c.classList.toggle('done',all);c.querySelector('.exh .chk').setAttribute('aria-pressed',all);refreshLive();
      /* el descanso también cuenta al marcar desde aquí, si es hoy y el ejercicio tiene uno puesto */
      if(v&&(isLive(wk,ui.di,q)||addDays(wk,ui.di)===iso(new Date())&&restOf(r.ex)))restAfter(wk,ui.di,q,i,j);
      if(l.length)toast('Récord personal: '+markLine(l),5000);break}
    case 'addset':{const i=+d.i;mutDay(wk,ui.di,x=>{const q=x.rows[i].s;moreSet(wk,ui.di,sid(),q,q.length,q[q.length-1])},sid());render();break}
    case 'setmenu':openSheet({t:'setmenu',wk:wk,di:ui.di,sid:sid(),i:+d.i,j:+d.j});break;
    case 'mode':state.cfg.mode=d.m;markDirty('cfg');render();break;
    case 'mprev':case 'mnext':{const m=ui.month||ui.wk.slice(0,7),x=parse(m+'-01');x.setMonth(x.getMonth()+(d.act==='mnext'?1:-1));ui.month=iso(x).slice(0,7);render();break}
    case 'pmode':ui.plan.mode=d.v;ui.plan.src=null;render();break;
    case 'pbrush':ui.plan.brush=d.v;render();break;
    case 'cday':planTap(d.k,+d.i);break;
    case 'wmenu':openSheet({t:'wmenu',k:d.k});break;
    case 'newblock':{const m=ui.month||ui.wk.slice(0,7);const k=ui.wk.slice(0,7)===m?ui.wk:(monthWeeks(m)[0]||ui.wk);openSheet({t:'block',k:k,n:4,pct:2.5,ser:'w2',deload:1});break}
    case 'openwk':ui.wk=d.k;ui.sid=null;ui.di=Math.min(ui.di,6);ui.tab='semana';try{location.hash='semana'}catch(x){}render();window.scrollTo(0,0);break;
    case 'copy':openSheet({t:'copy',k:d.k,p:d.p,pct:0});break;
    case 'pgtoggle':ui.prg.open[d.v]=!ui.prg.open[d.v];render();break;
    case 'pgrm':ui.prg.rm=d.v;render();break;
    case 'pgvm':ui.prg.vm=d.v;render();break;
    case 'pgrange':ui.prg.range=+d.v;render();break;
    case 'pghide':ui.prg.hidden[d.g]=!ui.prg.hidden[d.g];render();break;
    case 'pview':ui.prog.view=d.v;render();break;
    case 'pmetric':ui.prog.metric=d.v;render();break;
    case 'prange':ui.prog.range=+d.v;render();break;
    case 'ghide':ui.prog.hidden[d.g]=!ui.prog.hidden[d.g];render();break;
    case 'extab':ui.exTab=d.v;render();break;
    case 'ftype':ui.fType=d.v;render();break;
    case 'newex':openSheet({t:'exedit',id:null,draft:{name:'',group:'Pectoral',kind:'fuerza',types:[]}});break;
    case 'editex':{const e=exOf(d.id);openSheet({t:'exedit',id:e.id,draft:clone(e)});break}
    case 'rmove':{const r=state.cfg.routines[d.t],i=+d.i,j=i+(+d.d);if(j<0||j>=r.length)break;const x=r[i];r[i]=r[j];r[j]=x;markDirty('cfg');render();break}
    case 'rdel':state.cfg.routines[d.t].splice(+d.i,1);markDirty('cfg');render();break;
    case 'radd':openSheet({t:'picker',mode:'rut',type:d.t});break;
    case 'dwset':openSheet({t:'dwtype',i:+d.i});break;
    case 'export':exportCsv();break;
    case 'exportjson':exportJson();break;
    case 'logout':fbLogout();break;
    case 'lmerge':{const li=localInfo();if(li)mergeLocal(li.L);break}
    case 'lexport':{const li=localInfo();if(li)saveFile('mesociclo-navegador-'+iso(new Date())+'.json',copyJson(li.L.cfg,li.L.weeks),'application/json').then(r=>{if(r===true)toast('Copia descargada')});break}
    case 'ldel':openSheet({t:'confirm',title:'Borrar del navegador',text:'Se borran los datos antiguos guardados solo en este navegador. Lo que está en tu cuenta no se toca. No se puede deshacer.',actions:[{l:'Borrar',danger:1,fn:()=>{clearLocal();closeSheet();toast('Borrado del navegador');render()}},{l:'Cancelar',alt:1,fn:closeSheet}]});break;
    case 'importjson':{const f=$('#imp');if(f)f.click();break}
  }
}
function sheetAct(el,ev){
  const s=ui.sheet,d=el.dataset;
  if(d.sa==='close'){
    if(el.classList.contains('back')&&ev.target!==el)return;
    if(s.t==='confirm'&&s.back){openSheet(s.back);return}
    if(s.t==='runedit'&&runSig(s.draft)!==s.orig){openSheet({t:'confirm',back:s,title:'Descartar cambios',text:'Hay cambios sin guardar en esta carrera.',actions:[{l:'Seguir editando',fn:()=>openSheet(s)},{l:'Descartar los cambios',danger:1,fn:closeSheet}]});return}
    closeSheet();if(s.t==='exgym'){if(restOf(s.ex)!==s.r0)reRest(s.ex);render()}return}
  if(SACT[d.sa]){SACT[d.sa](s,d);return}
  switch(d.sa){
    case 'settype':closeSheet();setType(s.wk,s.di,d.v,s.sid);break;
    case 'dwtype':state.cfg.defaultWeek[s.i]=d.v;markDirty('cfg');closeSheet();render();break;
    case 'act':s.actions[+d.i].fn();break;
    case 'sync':closeSheet();syncDay(s.wk,s.di,s.sid);break;
    case 'resetday':{const x=ensureWeek(s.wk).days[s.di];if(gymBox(x,s.sid)){clearGym(x,s.sid);markDirty(s.wk)}closeSheet();render();break}
    case 'doneall':{const live=isLive(s.wk,s.di,s.sid);mutDay(s.wk,s.di,x=>x.rows.forEach(r=>r.s.forEach(t=>tick(t,true,live))),s.sid);if(live)trMark(true);closeSheet();render();break}
    case 'hist':{const r=dayRows(gymBox(getWeek(s.wk).days[s.di],s.sid))[s.i];openSheet({t:'hist',id:r.ex});break}
    case 'rup':case 'rdn':mutRows(s.wk,s.di,s.sid,l=>moveRow(l,s.i,d.sa==='rup'?-1:1));closeSheet();render();break;
    case 'wopen':ui.wk=s.k;ui.sid=null;ui.tab='semana';try{location.hash='semana'}catch(x){}closeSheet();render();window.scrollTo(0,0);break;
    case 'wcopy':openSheet({t:'copy',k:s.k,p:addDays(s.k,-7),pct:0});break;
    case 'wblock':openSheet({t:'block',k:s.k,n:4,pct:2.5,ser:'w2',deload:1});break;
    case 'wreset':{const k=s.k;openSheet({t:'confirm',title:'Restablecer semana',text:'Se borran los datos de esta semana'+(getWeek(k).days.some(x=>runsOf(x).length)?', también las carreras,':'')+' y vuelve a la semana tipo.',actions:[{l:'Restablecer',danger:1,fn:()=>{state.weeks[k]=virtualWeek();dropLive(k);markDirty(k);closeSheet();render()}},{l:'Cancelar',alt:1,fn:closeSheet}]});break}
    case 'bn':s.n=+d.v;renderSheet();break;
    case 'bp':s.pct=+d.v;renderSheet();break;
    case 'bs':s.ser=d.v;renderSheet();break;
    case 'bd':s.deload=+d.v;renderSheet();break;
    case 'bk':s.k=addDays(s.k,7*(+d.v));renderSheet();break;
    case 'bgo':createBlock(s);closeSheet();toast('Bloque creado');render();break;
    case 'sdup':mutDay(s.wk,s.di,x=>{const q=x.rows[s.i].s,l=q[s.j],n=moreSet(s.wk,s.di,s.sid,q,s.j+1,l);n.rpe=l.rpe;n.rir=l.rir},s.sid);closeSheet();render();break;
    case 'splan':mutDay(s.wk,s.di,x=>{const t=x.rows[s.i].s[s.j];if(t.p){Object.assign(t,{kg:'',reps:'',rpe:'',rir:'',dist:'',time:''},t.p);settle(t)}},s.sid);closeSheet();render();break;
    case 'sasplan':mutDay(s.wk,s.di,x=>{const t=x.rows[s.i].s[s.j];delete t.p;seen.delete(t)},s.sid);closeSheet();render();break;
    case 'cpfrom':s.plan=!!+d.v;renderSheet();break;
    case 'sdel':mutDay(s.wk,s.di,x=>{const q=x.rows[s.i].s;q.splice(s.j,1);if(!q.length)q.push(blankSet())},s.sid);closeSheet();render();break;
    case 'dup':mutRows(s.wk,s.di,s.sid,l=>l.splice(s.i+1,0,freshRow(l[s.i])));closeSheet();render();break;
    case 'rrm':mutRows(s.wk,s.di,s.sid,l=>l.splice(s.i,1));closeSheet();render();break;
    case 'cpp':s.pct=+d.v;renderSheet();break;
    case 'docopy':copyWeek(s.p,s.k,s.pct||0,s.plan);closeSheet();toast('Semana copiada');render();break;
    case 'pall':s.all=!!d.v;renderSheet();break;
    case 'pick':addToCtx(s,d.id);toast('Añadido');$('#plist').innerHTML=pickerList(s);if(ui.tab==='semana'||ui.tab==='biblioteca')refreshUnderSheet();break;
    case 'newfrompick':openSheet({t:'exedit',id:null,back:s,draft:{name:'',group:'Pectoral',kind:'fuerza',types:s.type&&TRAIN.indexOf(s.type)>-1&&s.type!=='Full Body'?[s.type]:[]}});break;
    case 'ekind':s.draft.kind=d.v;if(d.v==='dist')s.draft.load=false;keepName(s);renderSheet();break;
    case 'erun':keepName(s);s.draft.run=d.v==='1';renderSheet();break;
    case 'eload':keepName(s);s.draft.load=d.v==='1';renderSheet();break;
    case 'etype':{keepName(s);const i=s.draft.types.indexOf(d.v);if(i>-1)s.draft.types.splice(i,1);else s.draft.types.push(d.v);renderSheet();break}
    case 'ebackcancel':openSheet(s.back);break;
    case 'esave':saveEx(s);break;
    case 'edel':if(!s.confirmDel){keepName(s);s.confirmDel=true;renderSheet()}else delEx(s);break;
  }
}
function keepName(s){const n=$('#en'),g=$('#eg');if(n)s.draft.name=n.value;if(g)s.draft.group=g.value}
function refreshUnderSheet(){ // actualiza lo que hay detrás de la hoja sin cerrarla
  const m=$('#main');const keep=window.scrollY;
  if(ui.tab==='semana'||ui.tab==='biblioteca'){render();window.scrollTo(0,keep)}
}
function saveEx(s){
  keepName(s);const dr=s.draft,name=(dr.name||'').trim();
  if(!name){toast('Escribe un nombre');return}
  if(state.cfg.exercises.some(e=>e.name.toLowerCase()===name.toLowerCase()&&e.id!==s.id)){toast('Ya existe un ejercicio con ese nombre');return}
  if(s.id&&dr.g)setGymEx(s.id,dr.g);
  if(s.id){const e=exOf(s.id);e.name=name;e.group=dr.group;e.kind=dr.kind;e.load=dr.kind==='dist'?!!dr.load:true;e.run=dr.kind==='dist'?!!dr.run:false;e.types=dr.types.slice()}
  else{const id='e'+Date.now().toString(36);state.cfg.exercises.push({id:id,name:name,group:dr.group,kind:dr.kind,load:dr.kind==='dist'?!!dr.load:true,run:dr.kind==='dist'?!!dr.run:false,types:dr.types.slice()});if(dr.g)setGymEx(id,dr.g);
    if(s.back){const b=s.back;addToCtx(b,id);toast('Creado y añadido');markDirty('cfg');openSheet(b);render();return}}
  markDirty('cfg');closeSheet();render();toast('Guardado');
}
function usageOf(id){let n=0;Object.keys(state.weeks).forEach(k=>state.weeks[k].days.forEach(d=>gymsOf(d).forEach(b=>{if(b.rows)b.rows.forEach(r=>{if(r.ex===id&&!isBlank(r))n++})})));return n}
function delEx(s){
  const id=s.id;state.cfg.exercises=state.cfg.exercises.filter(e=>e.id!==id);delete state.cfg.gym.ex[id];
  Object.keys(state.cfg.routines).forEach(t=>state.cfg.routines[t]=state.cfg.routines[t].filter(x=>x!==id));
  markDirty('cfg');closeSheet();render();toast('Ejercicio eliminado');
}

/* campos numéricos */
document.addEventListener('input',e=>{
  const t=e.target;
  if(runInput(t,false))return;
  if(t.matches('.sr input')){
    const f=t.dataset.f,i=+t.dataset.i,j=+t.dataset.j;if(f==='time')return;
    const raw=t.value.trim().replace(',','.');const v=raw===''?'':Number(raw);
    if(raw!==''&&!isFinite(v))return;
    editSet(ui.wk,ui.di,sid(),i,j,q=>{q[f]=v});refreshLive();
  }else if(t.id==='q'){ui.q=t.value;$('#exlist').innerHTML=exListHtml(state.cfg.exercises.filter(x=>(!ui.q||x.name.toLowerCase().indexOf(ui.q.toLowerCase())>-1)&&(ui.fType==='Todos'||ui.fType==='Full Body'||(x.types||[]).indexOf(ui.fType)>-1)))}
  else if(t.id==='pq'&&ui.sheet){ui.sheet.q=t.value;$('#plist').innerHTML=pickerList(ui.sheet)}
});
document.addEventListener('change',e=>{
  const t=e.target;
  if(runInput(t,true))return;
  if(t.id==='imp'){const f=t.files&&t.files[0];if(f&&f.size>8e6){toast('El archivo es demasiado grande');t.value='';return}if(f){const r=new FileReader();r.onload=()=>importJsonText(String(r.result));r.readAsText(f)}t.value='';return}
  if(t.matches('.sr input')){
    const f=t.dataset.f,i=+t.dataset.i,j=+t.dataset.j;
    editSet(ui.wk,ui.di,sid(),i,j,q=>{
      let v=q[f];
      if(f==='time'){v=pTime(t.value);q[f]=v;t.value=fTime(v)}
      else if(f==='rpe'&&has(v)){v=Math.min(10,Math.max(1,+v));q[f]=v;t.value=fIn(v)}
      else if(f==='rir'&&has(v)){v=Math.min(10,Math.max(0,+v));q[f]=v;t.value=fIn(v)}
    });refreshLive();
  }else if(t.dataset.lm){
    const v=state.cfg.landmarks[t.dataset.lm]||[8,14,20];const i=+t.dataset.i,n=pNum(t.value);if(n!==null)v[i]=Math.min(999,Math.max(0,Math.round(+n)));t.value=v[i];state.cfg.landmarks[t.dataset.lm]=v;markDirty('cfg');
  }else if(t.dataset.rts!==undefined){
    const r=state.cfg.rts[+t.dataset.rts];r[+t.dataset.j]=+t.value.replace(',','.')||0;markDirty('cfg');
  }
});

