/* ============================ vista: biblioteca ============================ */
function viewBiblioteca(){
  const t=ui.exTab;
  const seg='<div class="seg" role="group">'+[['cat','Ejercicios'],['rut','Rutinas'],['car','Carreras'],['aju','Ajustes']].map(x=>'<button data-act="extab" data-v="'+x[0]+'" aria-pressed="'+(t===x[0])+'">'+x[1]+'</button>').join('')+'</div>';
  return seg+'<div style="margin-top:12px">'+(t==='cat'?viewCat():t==='rut'?viewRut():t==='car'?viewCar():viewAju())+'</div>';
}
function viewCat(){
  const q=ui.q.toLowerCase(),ft=ui.fType;
  const list=state.cfg.exercises.filter(e=>(!q||e.name.toLowerCase().indexOf(q)>-1)&&(ft==='Todos'||showEx(e,ft)&&ft!=='Full Body'&&(e.types||[]).indexOf(ft)>-1||ft==='Full Body'));
  return '<input class="search" id="q" placeholder="Buscar ejercicio" value="'+esc(ui.q)+'" aria-label="Buscar ejercicio">'
    +'<div class="chips" style="margin:10px 0">'+['Todos'].concat(TRAIN).map(x=>'<button class="chip" data-act="ftype" data-v="'+x+'" aria-pressed="'+(ft===x)+'">'+x+'</button>').join('')+'</div>'
    +'<div class="card" id="exlist">'+exListHtml(list)+'</div>'
    +'<div style="margin-top:12px"><button class="btn block" data-act="newex">'+ic('plus')+'Nuevo ejercicio</button></div>'
    +'<div class="note">El tipo decide en qué desplegables aparece cada ejercicio. Un ejercicio sin tipo aparece en todos; Full Body los ve todos.</div>';
}
function exListHtml(list){
  if(!list.length)return '<div class="empty"><b>Sin resultados</b>Prueba con otra búsqueda o crea el ejercicio.</div>';
  return list.map(e=>'<button class="li" data-act="editex" data-id="'+esc(e.id)+'"><i class="dot" style="--c:'+gcol(e.group)+'"></i><div class="l"><b>'+esc(e.name)+'</b><span>'+esc(e.group)+' · '+((e.types&&e.types.length)?esc(e.types.join(', ')):'todos los tipos')+(e.kind==='dist'?' · distancia/tiempo'+(e.load?' + carga':''):'')+(nz(gymEx(e.id).rest)?' · descanso '+fDur(gymEx(e.id).rest):'')+'</span></div>'+ic('r')+'</button>').join('');
}
function viewRut(){
  return TRAIN.map(t=>{
    const ids=(state.cfg.routines[t]||[]).filter(exOf);
    return '<div class="sec"><i class="dot" style="--c:'+tcol(t)+'"></i>'+t+' · '+ids.length+'</div><div class="card">'
      +ids.map((id,i)=>{const e=exOf(id);return '<div class="li" style="cursor:default"><i class="dot" style="--c:'+gcol(e.group)+'"></i><div class="l"><b>'+esc(e.name)+'</b><span>'+esc(e.group)+'</span></div><div class="ar">'
        +'<button class="ib" style="width:34px;height:34px" data-act="rmove" data-t="'+t+'" data-i="'+i+'" data-d="-1" aria-label="Subir"'+(i===0?' disabled':'')+'>'+ic('up')+'</button>'
        +'<button class="ib" style="width:34px;height:34px" data-act="rmove" data-t="'+t+'" data-i="'+i+'" data-d="1" aria-label="Bajar"'+(i===ids.length-1?' disabled':'')+'>'+ic('dn')+'</button>'
        +'<button class="ib" style="width:34px;height:34px" data-act="rdel" data-t="'+t+'" data-i="'+i+'" aria-label="Quitar de la rutina">'+ic('x')+'</button></div></div>'}).join('')
      +(ids.length?'':'<div class="empty">Rutina vacía</div>')
      +'<div style="padding:10px"><button class="btn alt block" data-act="radd" data-t="'+t+'">'+ic('plus')+'Añadir a '+t+'</button></div></div>';
  }).join('')+'<div class="note">Los días sin datos se actualizan solos cuando cambias una rutina. En días con datos usa «Sincronizar con la rutina» (menú ⋯ del día).</div>';
}
function localCard(){
  const li=localInfo();if(!li)return '';
  return '<div class="sec">Datos antiguos de este navegador</div><div class="card" style="padding:12px"><div class="note" style="margin:0 0 10px">Este navegador guarda '+li.n+' semana'+(li.n===1?'':'s')+' con datos de antes de iniciar sesión. No están en tu cuenta.</div>'
    +'<button class="btn block" data-act="lmerge">Subir a mi cuenta</button>'
    +'<button class="btn alt block" style="margin-top:8px" data-act="lexport">'+ic('dl')+'Descargar copia (JSON)</button>'
    +'<button class="btn alt block dtext" style="margin-top:8px" data-act="ldel">Borrar del navegador</button></div>';
}
function viewAju(){
  const c=state.cfg;setTimeout(fillCopies,0);
  const lm=GROUPS.map(g=>{const v=c.landmarks[g]||[8,14,20];return '<div class="set"><div style="display:flex;align-items:center;gap:6px;font-weight:600"><i class="dot" style="--c:'+gcol(g)+'"></i>'+g+'</div>'+[0,1,2].map(i=>'<input data-lm="'+g+'" data-i="'+i+'" inputmode="numeric" value="'+esc(v[i])+'" aria-label="'+g+' '+['MEV','MAV','MRV'][i]+'">').join('')+'</div>'}).join('');
  const rts=c.rts.map((x,i)=>'<div class="set" style="grid-template-columns:1fr 80px 80px"><div>Tramo '+(i+1)+'</div><input data-rts="'+i+'" data-j="0" inputmode="decimal" value="'+fIn(x[0])+'" aria-label="RPE desde"><input data-rts="'+i+'" data-j="1" inputmode="decimal" value="'+fIn(x[1])+'" aria-label="Puntos"></div>').join('');
  const dw=c.defaultWeek.map((t,i)=>'<div class="li" style="cursor:default"><div class="l"><b>'+DOWN[i]+'</b></div><button class="typebtn" style="--tc:'+tcol(t)+'" data-act="dwset" data-i="'+i+'">'+esc(t)+ic('dn')+'</button></div>').join('');
  return '<div class="sec">Hitos de volumen (series/semana)</div><div class="card" style="padding:6px 0"><div class="set"><div></div><div class="h">MEV</div><div class="h">MAV</div><div class="h">MRV</div></div>'+lm+'</div>'
    +'<div class="note">MEV = mínimo efectivo · MAV = zona adaptativa · MRV = máximo recuperable. Valores orientativos.</div>'
    +'<div class="sec">Stress Index (puntos por serie según RPE)</div><div class="card" style="padding:6px 0"><div class="set" style="grid-template-columns:1fr 80px 80px"><div></div><div class="h">RPE desde</div><div class="h">Puntos</div></div>'+rts+'</div>'
    +trainCfg()+zonesCard()
    +'<div class="sec">Plantilla para semanas nuevas (opcional)</div><div class="card">'+dw+'</div>'
    +'<div class="note">Por defecto todos los días empiezan libres y eliges el tipo en cada semana. Aquí puedes dejar una plantilla si quieres que las semanas nuevas ya vengan con días asignados.</div>'
    +appCard()
    +(store.fb?'<div class="sec">Cuenta</div><div class="card" style="padding:12px"><div style="font-size:14px;word-break:break-all"><b>'+esc(store.fb.email||'')+'</b> <span class="muted">· Google</span></div>'
      +'<div class="note" id="acctsync" role="status" style="margin:6px 0 8px">'+esc(syncText())+'</div>'
      +'<div class="note" style="margin:0 0 12px">¿Móvil nuevo? Abre esta web, pulsa «Entrar con Google» con esta misma cuenta y tendrás todo tu progreso.</div>'
      +'<button class="btn alt block" data-act="logout">Cerrar sesión</button></div>'+localCard():'')
    +'<div class="sec">Datos</div><div class="card" style="padding:12px"><button class="btn block" data-act="exportjson">'+ic('dl')+'Copia de seguridad (JSON)</button>'
    +'<button class="btn alt block" style="margin-top:8px" data-act="importjson">Restaurar copia de seguridad</button>'
    +'<button class="btn alt block" style="margin-top:8px" data-act="export">Exportar series a CSV</button>'
    +'<button class="btn alt block" style="margin-top:8px" data-act="exportruns">Exportar carreras a CSV</button>'
    +'<input type="file" id="imp" accept=".json,application/json" hidden>'
    +'<div class="note">'+(store.fb?'Tus datos se guardan en tu cuenta de Google, son privados y se sincronizan entre tus dispositivos. Borrar la caché del navegador no los elimina. Haz una copia de seguridad de vez en cuando.':store.mode==='cloud'?'Tus datos se guardan en tu cuenta de Claude. Haz una copia de seguridad de vez en cuando.':'Los datos se guardan solo en este navegador de este móvil. Haz copias de seguridad con frecuencia: si borras los datos del navegador, se pierden.')+'</div><div id="bkc"></div></div>';
}

