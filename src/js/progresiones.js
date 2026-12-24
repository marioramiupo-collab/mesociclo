/* ============================ vista: progresiones ============================ */
function lineChart2(labels,series,o){
  const W=340,H=190,L=46,R=14,T=12,B=26,n=labels.length,lo=o.lo,hi=o.hi;
  const X=i=>n===1?L+(W-L-R)/2:L+i*(W-L-R)/(n-1),Y=v=>T+(1-(v-lo)/(hi-lo))*(H-T-B);
  let g='';
  for(let i=0;i<=4;i++){const v=lo+(hi-lo)*i/4,y=Y(v);g+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+y+'" y2="'+y+'" style="stroke:var(--line)" stroke-width="1"/><text x="'+(L-6)+'" y="'+(y+4)+'" text-anchor="end" font-size="10" style="fill:var(--muted)" font-family="Barlow,sans-serif">'+o.fmt(v)+'</text>'}
  const step=Math.ceil(n/6);
  labels.forEach((l,i)=>{if(i%step===0||i===n-1)g+='<text x="'+X(i)+'" y="'+(H-8)+'" text-anchor="middle" font-size="10" style="fill:var(--muted)" font-family="Barlow,sans-serif">'+esc(l)+'</text>'});
  let any=false;
  series.forEach(s=>{
    let seg=[];
    const flush=()=>{if(seg.length>1)g+='<polyline points="'+seg.join(' ')+'" fill="none" style="stroke:'+s.c+'" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>';seg=[]};
    s.v.forEach((v,i)=>{if(v==null){flush();return}any=true;seg.push(X(i)+','+Y(v))});flush();
    s.v.forEach((v,i)=>{if(v==null)return;const last=i===n-1;g+='<circle cx="'+X(i)+'" cy="'+Y(v)+'" r="'+(last?4.2:2.6)+'" style="fill:'+(last?s.c:'var(--surface)')+';stroke:'+s.c+'" stroke-width="1.6"/>'});
  });
  if(!any)g+='<text x="'+(W/2)+'" y="'+(H/2)+'" text-anchor="middle" font-size="12" style="fill:var(--muted)" font-family="Barlow,sans-serif">Sin datos</text>';
  return '<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(o.label||'Gráfico')+'">'+g+'</svg>';
}
function scaleOf(arrs,pace){
  const v=[];arrs.forEach(s=>s.forEach(x=>x.v.forEach(y=>{if(y!=null)v.push(y)})));
  if(!v.length)return {lo:0,hi:4};
  if(pace){const mn=Math.min.apply(null,v),mx=Math.max.apply(null,v),lo=Math.max(0,Math.floor(mn*0.9/10)*10),hi=Math.ceil(mx*1.1/10)*10;return {lo:lo,hi:hi>lo?hi:lo+60}}
  return {lo:0,hi:niceMax(Math.max.apply(null,v)*1.05/4)*4};
}
function progWeeks(){
  const any=a=>a.sets>0||a.runN>0,load=k=>{const x=weekSum(k);return x.P.gym+x.D.gym>0},ks=Object.keys(state.weeks).filter(k=>any(aggW(k,false))||any(aggW(k,true))||load(k)).sort();
  if(!ks.length)return [];
  const out=[];for(let k=ks[0];k<=ks[ks.length-1];k=addDays(k,7))out.push(k);
  return out.slice(-ui.prg.range);
}
function accordion(key,title,inner){
  const o=ui.prg.open[key];
  return '<div class="card acc"><button class="acch" data-act="pgtoggle" data-v="'+key+'" aria-expanded="'+(!!o)+'"><b>'+title+'</b>'+ic('dn')+'</button>'+(o?'<div class="accb">'+inner+'</div>':'')+'</div>';
}
function pctChip(c,p){
  if(!(p>0))return '<span class="delta">—</span>';
  const v=c/p*100;return '<span class="delta '+(v>=95?'up':v<70?'dn':'')+'">'+Math.round(v)+' %</span>';
}
function cumplRow(label,p,c,fmt,nochip){
  return '<div class="row2"><div class="l"><b>'+esc(label)+'</b><span>Programado '+fmt(p)+' · Completado '+fmt(c)+'</span></div>'+(nochip?'':pctChip(c,p))+'</div>';
}
function viewProgresiones(){
  const G=ui.prg,wks=progWeeks();
  if(!wks.length)return '<div class="card empty"><b>Aún no hay datos</b>Programa series o carreras en la pestaña Semana (eso es lo programado). Marca las series con ✓ y registra las carreras al hacerlas (eso es lo completado). Aquí verás las dos cosas semana a semana.</div>';
  const labels=wks.map(k=>fShort(k));
  const rangeChips='<div class="chips" style="margin-bottom:12px"><span class="muted" style="font-size:12px;align-self:center">Mostrar</span>'+[6,12,26,99].map(r=>'<button class="chip" data-act="pgrange" data-v="'+r+'" aria-pressed="'+(G.range===r)+'">'+(r===99?'Todo':r+' sem.')+'</button>').join('')+'</div>';
  /* carrera */
  const rmet={dist:['Distancia',a=>a.runD>0?a.runD/1000:0,v=>f1(v)+' km',v=>f1(v)],time:['Tiempo',a=>a.runT/60,v=>f0(v)+' min',v=>f0(v)],pace:['Ritmo',a=>a.runDT>0?a.runTT/a.runDT*1000:null,v=>v==null?'—':fPace(v)+' /km',fPace]}[G.rm];
  const runP=wks.map(k=>rmet[1](aggW(k,false))),runC=wks.map(k=>rmet[1](aggW(k,true)));
  const sc=scaleOf([[{v:runP}],[{v:runC}]],G.rm==='pace');
  const rc=(vals,col,lab)=>'<div class="card chart">'+lineChart2(labels,[{c:col,v:G.rm==='pace'?vals:vals.map(x=>x||0)}],{lo:sc.lo,hi:sc.hi,fmt:rmet[3],label:lab})+'</div>';
  const runInner='<div class="seg" role="group">'+[['dist','Distancia'],['time','Tiempo'],['pace','Ritmo']].map(x=>'<button data-act="pgrm" data-v="'+x[0]+'" aria-pressed="'+(G.rm===x[0])+'">'+x[1]+'</button>').join('')+'</div>'
    +'<div class="ctitle"><i style="--c:var(--z-high)"></i>Programado</div>'+rc(runP,'var(--z-high)','Carrera programada')
    +'<div class="ctitle"><i style="--c:var(--hl)"></i>Completado</div>'+rc(runC,'var(--hl)','Carrera completada')
    +'<div class="ctitle">Cumplimiento semanal</div><div class="card" style="box-shadow:none">'+wks.map((k,i)=>({k:k,i:i})).reverse().map(x=>cumplRow('Sem '+isoWeek(x.k)+' · '+labels[x.i],runP[x.i]||0,runC[x.i]||0,v=>rmet[2](G.rm==='pace'?(v||null):v),G.rm==='pace')).join('')+'</div>'
    +'<div class="note">Cuentan las sesiones de carrera y los ejercicios marcados como «carrera» (por defecto, Carrera 1 km). Se marcan en Biblioteca → editar ejercicio. El ritmo usa solo las sesiones y series con distancia y tiempo.</div>';
  /* volumen */
  const vm={ton:['Tonelaje',f0,'kg'],reps:['Reps',f0,''],sets:['Series',f0,'']};const vk=G.vm,vf=vm[vk][1];
  const vis=GROUPS.filter(g=>!G.hidden[g]);
  const mk=done=>vis.map(g=>({c:gcol(g),v:wks.map(k=>aggW(k,done).groups[g][vk])}));
  const sP=mk(false),sC=mk(true),sc2=scaleOf([sP,sC],false);
  const vc=(ser,lab)=>'<div class="card chart">'+lineChart2(labels,ser,{lo:sc2.lo,hi:sc2.hi,fmt:kfmt,label:lab})+'</div>';
  const totP=wks.map(k=>aggW(k,false)[vk]),totC=wks.map(k=>aggW(k,true)[vk]);
  const volInner='<div class="seg" role="group">'+Object.keys(vm).map(x=>'<button data-act="pgvm" data-v="'+x+'" aria-pressed="'+(vk===x)+'">'+vm[x][0]+'</button>').join('')+'</div>'
    +'<div class="gchips" style="padding:10px 0 0">'+GROUPS.map(g=>'<button class="chip" style="--c:'+gcol(g)+'" data-act="pghide" data-g="'+g+'" aria-pressed="'+(!G.hidden[g])+'"><i class="dot" style="--c:'+gcol(g)+'"></i>'+g+'</button>').join('')+'</div>'
    +'<div class="ctitle">Programado</div>'+vc(sP,'Volumen programado por grupo')
    +'<div class="ctitle">Ejecutado</div>'+vc(sC,'Volumen ejecutado por grupo')
    +'<div class="ctitle">Cumplimiento semanal · total</div><div class="card" style="box-shadow:none">'+wks.map((k,i)=>({k:k,i:i})).reverse().map(x=>cumplRow('Sem '+isoWeek(x.k)+' · '+labels[x.i],totP[x.i],totC[x.i],v=>vf(v)+(vm[vk][2]?' '+vm[vk][2]:''))).join('')+'</div>'
    +'<div class="note">Programado = todas las series con datos. Ejecutado = solo las series marcadas con ✓.</div>';
  return rangeChips+accordion('run','Progresión carrera',runInner)+accordion('vol','Volumen por grupo muscular',volInner)+accordion('load','Carga semanal',G.open.load?loadInner(wks,labels):'');
}
/* carga de cada semana: total, carrera o gimnasio. Donde no se sabe nada y, en lo completado, en las semanas que aún no han
   llegado (next), la línea se corta en vez de bajar a 0 */
function loadInner(wks,labels){
  const now=mondayKey(new Date()),m=ui.prg.lm,K=m==='tot'?['run','gym']:[m],val=(k,o)=>{const x=weekSum(k)[o],sum=q=>K.reduce((a,i)=>a+x[i+q],0),v=sum(''),n=sum('Miss');return {v:v,miss:n,next:o==='D'&&k>now&&!v&&!n}};
  const P=wks.map(k=>val(k,'P')),D=wks.map(k=>val(k,'D')),line=l=>[{v:l.map(x=>x.v||(x.miss||x.next?null:0))}],sc=scaleOf([line(P),line(D)],false),tx=x=>sumVal(x.v,x.miss,f0);
  const ch=(l,c,lab)=>'<div class="card chart">'+lineChart2(labels,[{c:c,v:line(l)[0].v}],{lo:sc.lo,hi:sc.hi,fmt:kfmt,label:lab})+'</div>';
  return '<div class="seg" role="group">'+[['tot','Total'],['run','Carrera'],['gym','Gimnasio']].map(x=>'<button data-act="pglm" data-v="'+x[0]+'" aria-pressed="'+(m===x[0])+'">'+x[1]+'</button>').join('')+'</div>'
    +'<div class="ctitle"><i style="--c:var(--z-high)"></i>Programada</div>'+ch(P,'var(--z-high)','Carga programada')
    +'<div class="ctitle"><i style="--c:var(--hl)"></i>Completada</div>'+ch(D,'var(--hl)','Carga completada')
    +'<div class="ctitle">Cumplimiento semanal</div><div class="card" style="box-shadow:none">'+wks.map((k,i)=>({k:k,i:i})).reverse().map(x=>'<div class="row2"><div class="l"><b>Sem '+isoWeek(x.k)+' · '+esc(labels[x.i])+'</b><span>Programada '+tx(P[x.i])+(D[x.i].next?'':' · Completada '+tx(D[x.i]))+'</span></div>'+(P[x.i].miss||D[x.i].miss||D[x.i].next?'':pctChip(D[x.i].v,P[x.i].v))+'</div>').join('')+'</div>'
    +'<div class="note">Carga = RPE de la sesión × minutos. Con «≥», a alguna sesión le falta el RPE o la duración y solo se suma lo que se sabe.</div>';
}
ACT.pglm=d=>{ui.prg.lm=d.v;render()};

