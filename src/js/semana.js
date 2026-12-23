/* ============================ vista: semana ============================ */
function sumStrip(a){
  return '<div><b>'+f0(a.sets)+'</b><span>Series</span></div><div><b>'+f0(a.ton)+'</b><span>Kg tonelaje</span></div><div><b>'+f0(a.reps)+'</b><span>Reps</span></div><div><b>'+(rpeAvg(a)?f1(rpeAvg(a)):'–')+'</b><span>RPE medio</span></div>';
}
function zoneOf(sets,lm){
  if(sets<=0)return {k:'—',c:'var(--muted)'};
  if(sets<lm[0])return {k:'Bajo MEV',c:'var(--z-low)'};
  if(sets<=lm[1])return {k:'MEV–MAV',c:'var(--z-mid)'};
  if(sets<=lm[2])return {k:'MAV–MRV',c:'var(--z-high)'};
  return {k:'Sobre MRV',c:'var(--z-over)'};
}
function zoneBars(a){
  const rows=GROUPS.map(g=>{
    const s=a.groups[g].sets,lm=state.cfg.landmarks[g]||[8,14,20],z=zoneOf(s,lm);
    const mx=Math.max(lm[2]*1.2,s*1.05),p=v=>(v/mx*100).toFixed(2)+'%';
    return '<div class="zr"><div class="gn"><i class="dot" style="--c:'+gcol(g)+'"></i>'+g+'</div>'
      +'<div class="track"><div class="band" style="left:'+p(lm[0])+';width:'+(((lm[1]-lm[0])/mx)*100).toFixed(2)+'%;background:var(--z-mid);opacity:.22"></div>'
      +'<div class="band" style="left:'+p(lm[1])+';width:'+(((lm[2]-lm[1])/mx)*100).toFixed(2)+'%;background:var(--z-high);opacity:.22"></div>'
      +'<div class="band" style="left:'+p(lm[2])+';right:0;background:var(--z-over);opacity:.2"></div>'
      +(s>0?'<div class="fill" style="width:'+p(s)+';--zc:'+z.c+'"></div>':'')
      +'<div class="mk" style="left:'+p(lm[0])+'"></div><div class="mk" style="left:'+p(lm[1])+'"></div><div class="mk" style="left:'+p(lm[2])+'"></div></div>'
      +'<div class="zv" style="--zc:'+z.c+'"><b>'+f0(s)+'</b> <em>'+z.k+'</em></div></div>';
  }).join('');
  return '<div class="zb">'+rows+'</div><div class="legend"><span><i style="--c:var(--z-mid)"></i>MEV–MAV</span><span><i style="--c:var(--z-high)"></i>MAV–MRV</span><span><i style="--c:var(--z-over)"></i>sobre MRV</span><span>Líneas: MEV · MAV · MRV</span></div>';
}
function prevLine(exId,date){
  const h=history(exId).find(x=>x.date<date);
  if(!h)return '';
  return '<div class="prev">Anterior ('+fShort(h.date)+'): '+esc(fmtSet(h.r,exOf(exId)))+'</div>';
}
function inp(f,i,j,v,ph){return '<input data-f="'+f+'" data-i="'+i+'" data-j="'+j+'" inputmode="'+(f==='time'?'text':'decimal')+'" autocomplete="off" value="'+esc(f==='time'?fTime(v):(has(v)?v:''))+'" placeholder="'+(ph||'–')+'" aria-label="'+f+' serie '+(j+1)+'">'}
function rowCard(r,i,date){
  const e=exOf(r.ex),dist=e&&e.kind==='dist';
  const cols=dist?[['dist','Metros'],['time','Tiempo']].concat(e.load?[['kg','Kg']]:[]).concat([['rpe','RPE']]):[['kg','Kg'],['reps','Reps'],['rpe','RPE'],['rir','RIR']];
  const grid='grid-template-columns:34px repeat('+cols.length+',minmax(0,1fr)) 38px';
  const all=r.s.length>0&&r.s.every(t=>t.done);
  const head='<div class="sh" style="'+grid+'"><span>Serie</span>'+cols.map(c=>'<span>'+c[1]+'</span>').join('')+'<span></span></div>';
  const sets=r.s.map((t,j)=>'<div class="sr'+(t.done?' done':'')+'" style="'+grid+'"><button class="sn" data-act="setmenu" data-i="'+i+'" data-j="'+j+'" aria-label="Opciones de la serie '+(j+1)+'">'+(j+1)+'</button>'
    +cols.map(c=>inp(c[0],i,j,t[c[0]])).join('')
    +'<button class="chk" data-act="sdone" data-i="'+i+'" data-j="'+j+'" aria-pressed="'+(!!t.done)+'" aria-label="Serie hecha">'+ic('chk')+'</button></div>').join('');
  return '<div class="card ex'+(all?' done':'')+'" data-i="'+i+'">'
    +'<div class="exh"><div class="nm">'+esc(e?e.name:'(ejercicio eliminado)')+(e?'<div class="gt"><i class="dot" style="--c:'+gcol(e.group)+'"></i>'+esc(e.group)+(dist?' · distancia/tiempo':'')+'</div>':'')+'</div>'
    +'<button class="chk" data-act="done" data-i="'+i+'" aria-pressed="'+all+'" aria-label="Marcar todas las series como hechas">'+ic('chk')+'</button>'
    +'<button class="ib" data-act="rowmenu" data-i="'+i+'" aria-label="Más opciones">'+ic('dots')+'</button></div>'
    +(e?prevLine(r.ex,date):'')
    +head+sets
    +'<button class="sm" style="width:100%;margin-top:4px" data-act="addset" data-i="'+i+'">+ Añadir serie</button></div>';
}
function viewSemana(){
  const wk=ui.wk,w=getWeek(wk),di=ui.di,d=w.days[di],a=aggWeek(wk),today=iso(new Date());
  const pills=w.days.map((x,i)=>{const dt=addDays(wk,i);
    return '<button class="dp'+(dt===today?' today':'')+'" data-act="day" data-i="'+i+'" aria-pressed="'+(i===di)+'" aria-label="'+DOWN[i]+' '+parse(dt).getDate()+', '+esc(x.type)+'"><b>'+DOW[i]+'</b><span>'+parse(dt).getDate()+'</span><i style="--tc:'+tcol(x.type)+'">'+(TABB[x.type]||'—')+'</i></button>'}).join('');
  let body;
  if(d.type==='Descanso'){
    body='<div class="card rest"><div class="empty" style="padding:8px 8px 14px"><b>Día libre</b>Elige qué entrenas este día. Los ejercicios y las series se editan solo en esta semana.</div><div class="chips" style="justify-content:center">'+TRAIN.map(t=>'<button class="typebtn" style="--tc:'+tcol(t)+'" data-act="quicktype" data-v="'+t+'">'+t+'</button>').join('')+'</div></div>';
  }else{
    const rows=dayRows(d),date=addDays(wk,di);
    body=rows.map((r,i)=>rowCard(r,i,date)).join('')
      +(rows.length?'':'<div class="card empty"><b>Sin ejercicios</b>Añade ejercicios o edita la rutina de '+esc(d.type)+' en Biblioteca.</div>')
      +'<div class="addrow"><button class="btn alt" style="flex:1" data-act="addEx">'+ic('plus')+'Añadir ejercicio</button></div>';
  }
  return '<div class="card wsum" id="wsum">'+sumStrip(a)+'</div>'
    +'<div class="days">'+pills+'</div>'
    +'<div class="dayhead"><button class="typebtn" style="--tc:'+tcol(d.type)+'" data-act="typeSheet">'+DOWN[di]+' · '+esc(d.type)+ic('dn')+'</button><div class="dstats" id="dstats">'+dayStats(d)+'</div>'
    +(d.type==='Descanso'?'':'<button class="ib" data-act="daymenu" aria-label="Opciones del día">'+ic('dots')+'</button>')+'</div>'
    +body
    +'<div class="sec">Volumen de la semana · series por grupo</div><div class="card" id="zbars">'+zoneBars(a)+'</div>'
    +'<div class="seg" style="margin-top:12px" role="group" aria-label="Qué contar"><button data-act="mode" data-m="planned" aria-pressed="'+(state.cfg.mode!=='done')+'">Contar programado</button><button data-act="mode" data-m="done" aria-pressed="'+(state.cfg.mode==='done')+'">Contar solo hecho</button></div>';
}
function dayStats(d){
  if(d.type==='Descanso')return '';
  let s=0,t=0,done=0,tot=0;dayRows(d).forEach(r=>{const x=rowStats(r);tot++;if(r.s.length&&r.s.every(q=>q.done))done++;if(x){s+=x.sets;t+=x.ton}});
  return f0(s)+' series · '+f0(t)+' kg · '+done+'/'+tot+' hechos';
}
function refreshLive(){
  if(ui.tab!=='semana')return;
  const a=aggWeek(ui.wk),w=getWeek(ui.wk);
  const s=$('#wsum');if(s)s.innerHTML=sumStrip(a);
  const z=$('#zbars');if(z)z.innerHTML=zoneBars(a);
  const d=$('#dstats');if(d)d.innerHTML=dayStats(w.days[ui.di]);
}

