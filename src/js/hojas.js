/* ============================ hojas inferiores ============================ */
function openSheet(s){const e=$('.sheet');if(e&&ui.sheet&&ui.sheet!==s)ui.sheet.y=e.scrollTop;ui.sheet=s;renderSheet()} /* y: para volver a la misma altura */
function closeSheet(){ui.sheet=null;renderSheet()}
function renderSheet(){
  const r=$('#sheetroot'),s=ui.sheet,old=r.querySelector('.sheet'),top=old&&r.dataset.t===(s&&s.t)?old.scrollTop:s&&s.y||0;
  document.body.classList.toggle('lock',!!s||T.open);
  if(!s){r.innerHTML='';return}
  let h='';
  const head=(t)=>'<h2><span>'+esc(t)+'</span><button class="ib" data-sa="close" aria-label="Cerrar">'+ic('x')+'</button></h2>';
  if(SHEETS[s.t]){
    h=SHEETS[s.t](s,head);
  }else if(s.t==='type'){
    h=head('Tipo de día')+'<div class="list">'+TYPES.map(t=>'<button class="opt" data-sa="settype" data-v="'+t+'"><span class="sw" style="--tc:'+tcol(t)+'"></span>'+t+'</button>').join('')+'</div>';
  }else if(s.t==='dwtype'){
    h=head('Tipo para '+DOWN[s.i])+'<div class="list">'+TYPES.map(t=>'<button class="opt" data-sa="dwtype" data-v="'+t+'"><span class="sw" style="--tc:'+tcol(t)+'"></span>'+t+'</button>').join('')+'</div>';
  }else if(s.t==='confirm'){
    h=head(s.title)+'<p class="muted" style="margin:0 0 12px">'+esc(s.text)+'</p><div class="list">'+s.actions.map((a,i)=>'<button class="opt'+(a.danger?' danger':'')+'" data-sa="act" data-i="'+i+'">'+esc(a.l)+'</button>').join('')+'</div>';
  }else if(s.t==='daymenu'){
    const d=getWeek(s.wk).days[s.di],S=sesById(d,s.sid);if(!S){closeSheet();return}
    h=S.k==='run'?head('Opciones de la carrera')+sesOpts(s)
      :head('Opciones del día')+'<div class="list">'+(addDays(s.wk,s.di)===iso(new Date())||isLive(s.wk,s.di,s.sid)?'':'<button class="opt" data-sa="strain">Entrenar ahora<small>Se registra en el '+esc(fD(addDays(s.wk,s.di),{weekday:'long',day:'numeric'}).replace(',',''))+'</small></button>')+'<button class="opt" data-sa="sync">Sincronizar con la rutina<small>Añade los ejercicios de la rutina que falten</small></button><button class="opt" data-sa="resetday">Restablecer desde la rutina<small>Borra los datos de '+(sesOf(d).length>1?'esta sesión':'este día')+'</small></button><button class="opt" data-sa="doneall">Marcar todo como hecho</button></div>'+sesOpts(s);
  }else if(s.t==='rowmenu'){
    h=head('Ejercicio')+'<div class="list"><button class="opt" data-sa="hist">Ver historial</button>'+rowOpts(s)+'<button class="opt" data-sa="rup">Subir</button><button class="opt" data-sa="rdn">Bajar</button><button class="opt danger" data-sa="rrm">Quitar de este día</button></div>';
  }else if(s.t==='wmenu'){
    h=head('Semana '+isoWeek(s.k)+' · '+fShort(s.k))+'<div class="list"><button class="opt" data-sa="wopen">Abrir semana</button><button class="opt" data-sa="wcopy">Copiar semana anterior…</button><button class="opt" data-sa="wblock">Crear bloque desde aquí…</button><button class="opt danger" data-sa="wreset">Restablecer semana<small>Vuelve a la semana tipo y borra sus datos</small></button></div>';
  }else if(s.t==='block'){
    const tg=blockTargets(s),over=tg.filter(k=>weekHasData(getWeek(k))).length;
    const ch=(sa,v,cur,l)=>'<button class="chip" data-sa="'+sa+'" data-v="'+v+'" aria-pressed="'+(String(cur)===String(v))+'">'+l+'</button>';
    h=head('Crear bloque')
      +'<p class="muted" style="margin:0 0 8px">Semana base (semana 1 del bloque): <b style="color:var(--ink)">'+fShort(s.k)+' – '+fShort(addDays(s.k,6))+'</b>. Rellena en ella kg y reps como objetivo.</p>'
      +'<div class="chips">'+ch('bk',-1,'x','‹ Semana anterior')+ch('bk',1,'x','Semana siguiente ›')+'</div>'
      +'<label class="l8">Semanas del bloque</label><div class="chips">'+[3,4,5,6,8].map(n=>ch('bn',n,s.n,n)).join('')+'</div>'
      +'<label class="l8">Carga por semana</label><div class="chips">'+[[0,'Sin cambio'],[2.5,'+2,5 %'],[5,'+5 %']].map(x=>ch('bp',x[0],s.pct,x[1])).join('')+'</div>'
      +'<label class="l8">Series</label><div class="chips">'+[['none','Sin cambio'],['w2','+1 cada 2 semanas'],['w','+1 cada semana']].map(x=>ch('bs',x[0],s.ser,x[1])).join('')+'</div>'
      +'<label class="l8">Descarga</label><div class="chips">'+[[0,'Sin descarga'],[1,'Última semana de descarga']].map(x=>ch('bd',x[0],s.deload?1:0,x[1])).join('')+'</div>'
      +'<div class="note">Se rellenarán '+tg.length+' semanas ('+fShort(tg[0])+' – '+fShort(addDays(tg[tg.length-1],6))+').'+(s.deload&&s.n>=3?' La última lleva −40 % de series y −10 % de carga.':'')+(getWeek(s.k).days.some(d=>runsOf(d).length)?' Las carreras se copian sin cambios a todas las semanas.':'')+(over?' <b style="color:var(--danger)">'+over+' de ellas ya tienen datos y se sustituirán.</b>':'')+'</div>'+fromPlan(s,s.k)
      +'<div class="actions"><button class="btn alt" data-sa="close">Cancelar</button><button class="btn" data-sa="bgo">'+(over?'Crear y sustituir':'Crear bloque')+'</button></div>';
  }else if(s.t==='setmenu'){
    h=head('Serie '+(s.j+1))+'<div class="list">'+planOpts(s)+'<button class="opt" data-sa="sdup">Duplicar serie</button><button class="opt danger" data-sa="sdel">Eliminar serie</button></div>';
  }else if(s.t==='hist'){
    const e=exOf(s.id),hs=history(s.id).slice(0,12);
    h=head(e?e.name:'Historial')+(hs.length?'<div class="list">'+hs.map(x=>'<div class="row2"><div class="l"><b>'+esc(fD(x.date,{weekday:'short',day:'numeric',month:'short'}))+'</b><span>'+esc(fmtSet(x.r,e))+(x.r.nota?'<br>Nota: '+esc(x.r.nota):'')+'</span></div></div>').join('')+'</div>':'<div class="empty"><b>Sin historial</b>Aún no hay series registradas de este ejercicio.</div>');
  }else if(s.t==='copy'){
    h=head('Copiar semana anterior')+'<p class="muted" style="margin:0 0 12px">Copia tipos de día, ejercicios, series, kg, reps y RPE'+(getWeek(s.p).days.some(d=>runsOf(d).length)?', y las carreras programadas,':'')+' de la semana del '+fShort(s.p)+' a la del '+fShort(s.k)+'. Sustituye lo que haya.</p>'
      +'<div class="chips" id="cp">'+[0,2.5,5].map(p=>'<button class="chip" data-sa="cpp" data-v="'+p+'" aria-pressed="'+((s.pct||0)===p)+'">'+(p?'+'+String(p).replace('.',',')+' % carga':'Misma carga')+'</button>').join('')+'</div>'+fromPlan(s,s.p)
      +'<div class="actions"><button class="btn alt" data-sa="close">Cancelar</button><button class="btn" data-sa="docopy">Copiar</button></div>';
  }else if(s.t==='picker'){
    h=head(s.mode==='rut'?'Añadir a '+s.type:'Añadir ejercicio')+'<input class="search" id="pq" placeholder="Buscar" aria-label="Buscar ejercicio" value="'+esc(s.q||'')+'">'
      +'<div class="chips" style="margin:10px 0"><button class="chip" data-sa="pall" aria-pressed="'+(!s.all)+'">Solo '+s.type+'</button><button class="chip" data-sa="pall" data-v="1" aria-pressed="'+(!!s.all)+'">Todos</button></div>'
      +'<div class="list" id="plist">'+pickerList(s)+'</div><div class="actions"><button class="btn alt" data-sa="newfrompick">'+ic('plus')+'Crear nuevo</button><button class="btn" data-sa="close">Hecho</button></div>';
  }else if(s.t==='exedit'){
    const e=s.draft;
    h=head(s.id?'Editar ejercicio':'Nuevo ejercicio')+'<label class="l8" for="en">Nombre</label><input class="fld" id="en" value="'+esc(e.name)+'" autocomplete="off">'
      +'<label class="l8" for="eg">Grupo muscular</label><select class="fld" id="eg">'+GROUPS.map(g=>'<option'+(e.group===g?' selected':'')+'>'+g+'</option>').join('')+'</select>'
      +'<label class="l8">Medición</label><div class="seg" role="group"><button data-sa="ekind" data-v="fuerza" aria-pressed="'+(e.kind!=='dist')+'">Fuerza (kg × reps)</button><button data-sa="ekind" data-v="dist" aria-pressed="'+(e.kind==='dist')+'">Distancia / tiempo</button></div>'
      +'<div class="note">Distancia/tiempo cuenta como series y esfuerzo, pero no suma kilos ni repeticiones (ergómetros, carrera, trineos).</div>'
      +(e.kind==='dist'?'<label class="l8">Carga</label><div class="seg" role="group"><button data-sa="eload" data-v="0" aria-pressed="'+(!e.load)+'">Sin carga</button><button data-sa="eload" data-v="1" aria-pressed="'+(!!e.load)+'">Con carga (kg)</button></div><div class="note">SkiErg, remo, bici o carrera: sin carga. Trineo, farmers o sandbag: con carga.</div>':'')
      +(e.kind==='dist'?'<label class="l8">Progresión carrera</label><div class="seg" role="group"><button data-sa="erun" data-v="0" aria-pressed="'+(!e.run)+'">No cuenta</button><button data-sa="erun" data-v="1" aria-pressed="'+(!!e.run)+'">Cuenta como carrera</button></div>':'')
      +'<label class="l8">Aparece en los tipos</label><div class="chips">'+TRAIN.filter(t=>t!=='Full Body').map(t=>'<button class="chip" data-sa="etype" data-v="'+t+'" aria-pressed="'+(e.types.indexOf(t)>-1)+'">'+t+'</button>').join('')+'</div>'
      +'<div class="note">Sin ningún tipo marcado aparece en todos.</div>'
      +'<label class="l8">Al entrenar</label><div class="box">'+exFields(Object.assign({},gymEx(s.id),e.g)).replace('class="l8"','class="l8" style="margin-top:0"')+'</div>'
      +'<div class="actions"><button class="btn alt" data-sa="'+(s.back?'ebackcancel':'close')+'">Cancelar</button><button class="btn" data-sa="esave">Guardar</button></div>'
      +(s.id?'<div class="actions"><button class="btn danger" data-sa="edel">'+(s.confirmDel?'Confirmar eliminación':'Eliminar ejercicio')+'</button></div>'
        +(s.confirmDel?'<div class="note" style="color:var(--danger)">'+(()=>{const n=usageOf(s.id);return n?'Tiene '+n+' registro'+(n===1?'':'s')+' en tus semanas: dejarán de contar en el volumen y el historial.':'No tiene registros en tus semanas.'})()+'</div>':''):'');
  }
  r.innerHTML='<div class="back" data-sa="close"></div><div class="sheet" role="dialog" aria-modal="true">'+h+'</div>';
  r.dataset.t=s.t;if(top)r.querySelector('.sheet').scrollTop=top;
  const pq=$('#pq');if(pq&&s.focusQ){pq.focus()}
}
/* de qué se parte al copiar una semana o crear un bloque. Solo se pregunta si lo programado y lo hecho no coinciden */
function fromPlan(s,k){
  if(!weekDiff(k))return '';
  const c=(v,l)=>'<button class="chip" data-sa="cpfrom" data-v="'+v+'" aria-pressed="'+(!!s.plan===!!+v)+'">'+l+'</button>';
  return '<label class="l8">Partir de</label><div class="chips">'+c(0,'Lo hecho')+c(1,'Lo programado')+'</div><div class="note">En esa semana hiciste algunas series con otros valores.</div>';
}
/* serie con lo programado aparte: deshacer el cambio o darlo por bueno */
function planOpts(s){
  const g=gymBox(getWeek(s.wk).days[s.di],s.sid),r=g&&dayRows(g)[s.i],t=r&&r.s[s.j];if(!t||!planDiff({s:[t]}))return '';
  return '<button class="opt" data-sa="splan"><span class="g">Volver a lo programado<small>'+esc(setTxt(t.p,exOf(r.ex)))+'</small></span></button><button class="opt" data-sa="sasplan"><span class="g">Dar por programado lo que hay<small>'+esc(setTxt(t,exOf(r.ex)))+'</small></span></button>';
}
function pickerList(s){
  const q=(s.q||'').toLowerCase();
  const inDay=new Set();
  if(s.mode==='day'){const g=gymBox(getWeek(s.wk).days[s.di],s.sid);if(g)dayRows(g).forEach(r=>inDay.add(r.ex))}
  else (state.cfg.routines[s.type]||[]).forEach(id=>inDay.add(id));
  const l=state.cfg.exercises.filter(e=>(s.all||showEx(e,s.type))&&(!q||e.name.toLowerCase().indexOf(q)>-1));
  if(!l.length)return '<div class="empty"><b>Sin resultados</b>Crea el ejercicio con «Crear nuevo».</div>';
  return l.map(e=>'<button class="opt" data-sa="pick" data-id="'+esc(e.id)+'"><i class="dot" style="--c:'+gcol(e.group)+'"></i><span style="flex:1;min-width:0;overflow-wrap:anywhere">'+esc(e.name)+'<small>'+esc(e.group)+'</small></span>'+(inDay.has(e.id)?'<span style="color:var(--hl)">'+ic('chk').replace('<svg','<svg width="18" height="18"')+'</span>':'')+'</button>').join('');
}
function addToCtx(s,id){
  if(s.mode==='day')mutDay(s.wk,s.di,d=>d.rows.push(blankRow(id)),s.sid);
  else{const r=state.cfg.routines[s.type]=state.cfg.routines[s.type]||[];r.push(id);markDirty('cfg')}
}

