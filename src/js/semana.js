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
  return '<div class="prev">Anterior ('+fShort(h.date)+'): '+esc(fmtSet(h.r,exOf(exId)))+(h.r.nota?'<br>Nota: '+esc(h.r.nota):'')+'</div>';
}
/* bajo el nombre: notas y lo programado, si lo hecho es distinto */
function rowLines(r,e){
  const n=gymEx(r.ex).nota,x=r.s.filter(t=>t.p===null&&setValid(t,e)).length,l=(a,b)=>'<div class="prev"><b>'+a+'</b> '+esc(b)+'</div>';
  return (n?l('Nota fija:',n):'')+(r.nota?l('Nota:',r.nota):'')+(planDiff(r)?l('Programado:',setsTxt(planRow(r).s,e)+(x?' · y '+x+' sin programar':'')):'');
}
function inp(f,i,j,v,ph){return '<input data-f="'+f+'" data-i="'+i+'" data-j="'+j+'" inputmode="'+(f==='time'?'text':'decimal')+'" autocomplete="off" value="'+esc(f==='time'?fTime(v):fIn(v))+'" placeholder="'+(ph||'–')+'" aria-label="'+f+' serie '+(j+1)+'">'}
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
    +'<div class="exh"><div class="nm">'+esc(e?e.name:'(ejercicio eliminado)')+(e?'<div class="gt"><i class="dot" style="--c:'+gcol(e.group)+'"></i>'+esc(e.group)+(dist?' · distancia/tiempo':'')+(restOf(r.ex)?' · descanso '+fDur(restOf(r.ex)):'')+'</div>':'')+'</div>'
    +'<button class="chk" data-act="done" data-i="'+i+'" aria-pressed="'+all+'" aria-label="Marcar todas las series como hechas">'+ic('chk')+'</button>'
    +'<button class="ib" data-act="rowmenu" data-i="'+i+'" aria-label="Más opciones">'+ic('dots')+'</button></div>'
    +(e?prevLine(r.ex,date):'')+rowLines(r,e)
    +head+sets
    +'<button class="sm" style="width:100%;margin-top:4px" data-act="addset" data-i="'+i+'">+ Añadir serie</button></div>';
}
/* los ejercicios de una superserie van juntos dentro de un marco */
const rowCards=(rows,date)=>blocksOf(rows).map(b=>{const h=b.map(i=>rowCard(rows[i],i,date)).join('');return b.length<2?h:'<div class="ssg"><div class="trx">'+ic('link')+ssName(rows[b[0]])+'</div>'+h+'</div>'}).join('');
/* franja de color de un día: una sesión, como siempre; varias, un trozo para cada una (con su letra, si cabe) */
function dayStrip(d){
  const l=sesOf(d);
  if(l.length<2)return '<i style="--tc:'+(l.length?sesCol(d,l[0]):tcol('Descanso'))+'">'+(l.length?sesAbb(d,l[0]):TABB.Descanso)+'</i>';
  return '<i class="mix">'+l.map(s=>'<em style="--tc:'+sesCol(d,s)+'">'+sesAbb(d,s).slice(0,l.length===2?3:l.length<6?1:0)+'</em>').join('')+'</i>';
}
const dayLabel=d=>{const l=sesOf(d);return l.length?l.map(s=>(s.k==='run'?'Carrera, ':'')+sesName(d,s)).join(' y '):'Descanso'};
/* resumen de carrera de la semana: solo aparece si hay alguna sesión de carrera */
function runStrip(a){
  if(!a.runN)return '';
  return '<div class="card wsum"><div><b>'+(a.runD>0?f1(a.runD/1000):'–')+'</b><span>Km</span></div><div><b>'+(a.runT>0?fDur(a.runT):'–')+'</b><span>Tiempo</span></div><div><b>'+(a.runDT>0?fPace(a.runTT/a.runDT*1000):'–')+'</b><span>Ritmo /km</span></div><div><b>'+f0(a.runN)+'</b><span>Carrera'+(a.runN===1?'':'s')+'</span></div></div>'
    +(a.runD>a.runS?'<div class="note">Incluye '+f1((a.runD-a.runS)/1000)+' km de ejercicios marcados como carrera.</div>':'')
    +(a.runMiss?'<div class="note">'+(a.runMiss===1?'A 1 carrera le falta':'A '+a.runMiss+' carreras les falta')+' distancia, tiempo o ritmo: el total solo suma lo que se sabe.</div>':'');
}
const daySes=d=>'<div class="sesr" role="group" aria-label="Sesiones del día">'+sesOf(d).map(s=>'<button class="sesb" style="--tc:'+sesCol(d,s)+'" data-act="ses" data-v="'+esc(s.id)+'" aria-pressed="'+(curSes(d).id===s.id)+'"><small>'+(s.mom?MOM[s.mom]:s.k==='run'?'Carrera':'Gimnasio')+'</small>'+esc(sesName(d,s))+(s.real&&!isLive(ui.wk,ui.di,s.id)?ic('chk'):'')+'</button>').join('')
  +'<button class="sesb add" data-act="addses" aria-label="Añadir sesión">'+ic('plus')+'</button></div>';
function viewSemana(){
  const wk=ui.wk,w=getWeek(wk),di=ui.di,d=w.days[di],a=aggWeek(wk),today=iso(new Date()),S=curSes(d);
  const pills=w.days.map((x,i)=>{const dt=addDays(wk,i);
    return '<button class="dp'+(dt===today?' today':'')+'" data-act="day" data-i="'+i+'" aria-pressed="'+(i===di)+'" aria-label="'+DOWN[i]+' '+parse(dt).getDate()+', '+esc(dayLabel(x))+'"><b>'+DOW[i]+'</b><span>'+parse(dt).getDate()+'</span>'+dayStrip(x)+'</button>'}).join('');
  const more='<button class="btn alt block" style="margin-top:8px" data-act="addses">'+ic('plus')+'Añadir sesión</button>';
  let head,body;
  if(!S){
    head='<button class="typebtn" style="--tc:'+tcol('Descanso')+'" data-act="typeSheet">'+DOWN[di]+' · Descanso'+ic('dn')+'</button><div class="dstats" id="dstats"></div>';
    body='<div class="card rest"><div class="empty" style="padding:8px 8px 14px"><b>Día libre</b>Elige qué entrenas este día. Los ejercicios y las series se editan solo en esta semana.</div><div class="chips" style="justify-content:center">'+TRAIN.map(t=>'<button class="typebtn" style="--tc:'+tcol(t)+'" data-act="quicktype" data-v="'+t+'">'+t+'</button>').join('')
      +'<button class="typebtn" style="--tc:'+RCOL+'" data-act="addses" data-v="run">Carrera</button></div></div>';
  }else if(S.k==='run'){
    head='<button class="typebtn" style="--tc:'+RCOL+'" data-act="runedit">'+DOWN[di]+' · '+RUNS[S.tipo][0]+ic('edit')+'</button><div class="dstats"></div><button class="ib" data-act="daymenu" aria-label="Opciones de la sesión">'+ic('dots')+'</button>';
    body=runCard(S)+realCard(S)+more;
  }else{
    const g=gymBox(d,S.id),rows=dayRows(g),date=addDays(wk,di);
    head='<button class="typebtn" style="--tc:'+tcol(g.type)+'" data-act="typeSheet">'+DOWN[di]+' · '+esc(g.type)+ic('dn')+'</button><div class="dstats" id="dstats">'+dayStats(g)+'</div><button class="ib" data-act="daymenu" aria-label="Opciones del día">'+ic('dots')+'</button>';
    body=trainBtn(S,date)+rowCards(rows,date)
      +(rows.length?'':'<div class="card empty"><b>Sin ejercicios</b>Añade ejercicios o edita la rutina de '+esc(g.type)+' en Biblioteca.</div>')
      +'<div class="addrow"><button class="btn alt" style="flex:1" data-act="addEx">'+ic('plus')+'Añadir ejercicio</button></div>'+gymCard(S,g)+more;
  }
  return '<div class="card wsum" id="wsum">'+sumStrip(a)+'</div><div id="rsum">'+runStrip(a)+'</div>'
    +'<div class="days">'+pills+'</div>'
    +(sesOf(d).length>1?'<div id="dses">'+daySes(d)+'</div>':'')
    +'<div class="dayhead">'+head+'</div>'
    +body+'<div id="wks">'+weekSec(wk)+'</div>'
    +'<div class="sec">Volumen de la semana · series por grupo</div><div class="card" id="zbars">'+zoneBars(a)+'</div>'
    +'<div class="seg" style="margin-top:12px" role="group" aria-label="Qué contar"><button data-act="mode" data-m="planned" aria-pressed="'+(state.cfg.mode!=='done')+'">Contar programado</button><button data-act="mode" data-m="done" aria-pressed="'+(state.cfg.mode==='done')+'">Contar solo hecho</button></div>';
}
function dayStats(d){
  if(d.type==='Descanso')return '';
  let s=0,t=0,done=0,tot=0;dayRows(d).forEach(r=>{const x=rowStats(r,false,1);tot++;if(r.s.length&&r.s.every(q=>q.done))done++;if(x){s+=x.sets;t+=x.ton}});
  return f0(s)+' series · '+f0(t)+' kg · '+done+'/'+tot+' hechos';
}
function refreshLive(){
  if(ui.tab!=='semana')return;
  const a=aggWeek(ui.wk),w=getWeek(ui.wk);
  const s=$('#wsum');if(s)s.innerHTML=sumStrip(a);
  const rs=$('#rsum');if(rs)rs.innerHTML=runStrip(a);
  const z=$('#zbars');if(z)z.innerHTML=zoneBars(a);
  const k=$('#wks');if(k)k.innerHTML=weekSec(ui.wk);
  const day=w.days[ui.di],S=curSes(day),d=$('#dstats'),ds=$('#dses');if(ds)ds.innerHTML=daySes(day);if(d&&S&&S.k==='gym')d.innerHTML=dayStats(gymBox(day,S.id));
  if(S&&S.k==='gym')paintReal(S,gymBox(day,S.id));
}

