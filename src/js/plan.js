/* ============================ vista: plan ============================ */
function dayAgg(d){
  const done=state.cfg.mode==='done';let n=0;
  gymsOf(d).forEach(b=>dayRows(b).forEach(r=>{const x=rowStats(r,done);if(x)n+=x.sets}));
  return n;
}
/* km (o minutos, si no se saben) de carrera de un día */
function dayRun(d){
  let m=0,t=0;runsOf(d).forEach(s=>{const x=runStats(s,state.cfg.mode==='done');if(x){m+=x.d;t+=x.t}});
  return m>0?f1(m/1000)+' km':t>0?f0(t/60)+' min':'';
}
/* números bajo cada día: series de gimnasio y carrera. two = algún día de la semana tiene las dos cosas: entonces todos
   llevan las dos líneas, para que las series queden a la misma altura y la carrera también */
function dayNums(d,two){
  const n=dayAgg(d),run=dayRun(d);
  return (n||!run||two?'<span class="cs">'+(n?f0(n):'&nbsp;')+'</span>':'')+(run||two?'<span class="cs km">'+(run||'&nbsp;')+'</span>':'');
}
function viewPlan(){
  const m=ui.month||ui.wk.slice(0,7);ui.month=m;
  const P=ui.plan,today=iso(new Date());
  const first=parse(m+'-01'),lastD=new Date(first.getFullYear(),first.getMonth()+1,0);
  const cal=[];for(let k=mondayKey(first);k<=iso(lastD);k=addDays(k,7))cal.push(k);
  const head='<div class="cw"><span></span>'+DOW.map(x=>'<b class="ch">'+x+'</b>').join('')+'</div>';
  const grid=cal.map(k=>{const w=getWeek(k),two=w.days.some(x=>dayAgg(x)&&dayRun(x));
    return '<div class="cw"><button class="wl" data-act="wmenu" data-k="'+k+'" aria-label="Opciones de la semana '+isoWeek(k)+'">S'+isoWeek(k)+(w.blk?'<small>'+esc(w.blk)+'</small>':'')+'</button>'
      +w.days.map((x,i)=>{const dt=addDays(k,i),out=dt.slice(0,7)!==m,sel=P.src&&P.src.k===k&&P.src.i===i;
        return '<button class="cc'+(out?' out':'')+(dt===today?' today':'')+(sel?' sel':'')+'" data-act="cday" data-k="'+k+'" data-i="'+i+'" aria-label="'+DOWN[i]+' '+parse(dt).getDate()+', '+esc(dayLabel(x))+'"><span class="cd">'+parse(dt).getDate()+'</span>'+dayStrip(x)+dayNums(x,two)+'</button>'}).join('')+'</div>'}).join('');
  const mode='<div class="seg" role="group" aria-label="Modo del calendario">'+[['open','Abrir día'],['paint','Pintar tipo'],['copy','Copiar día']].map(x=>'<button data-act="pmode" data-v="'+x[0]+'" aria-pressed="'+(P.mode===x[0])+'">'+x[1]+'</button>').join('')+'</div>';
  const sub=P.mode==='paint'
    ?'<div class="chips" style="margin:10px 0 4px">'+TYPES.map(t=>'<button class="chip" data-act="pbrush" data-v="'+t+'" aria-pressed="'+(P.brush===t)+'"><i class="dot" style="--c:'+tcol(t)+'"></i>'+t+'</button>').join('')+'</div><div class="note">Toca los días del calendario para asignarles ese tipo de gimnasio. Las carreras del día no cambian.</div>'
    :P.mode==='copy'
    ?'<div class="note" style="margin:10px 2px 4px">'+(P.src?'Origen: <b>'+DOWN[P.src.i]+' '+parse(addDays(P.src.k,P.src.i)).getDate()+'</b>. Toca los días de destino (el origen otra vez para cancelar).':'Toca el día que quieres copiar.')+'</div>'
    :'<div class="note" style="margin:10px 2px 4px">Toca un día para editar sus ejercicios y series. Toca el número de semana (a la izquierda) para copiarla, restablecerla o crear un bloque.</div>';
  const wks=monthWeeks(m);
  const cur=monthAgg(m),pm=(()=>{const d=parse(m+'-01');d.setMonth(d.getMonth()-1);return iso(d).slice(0,7)})(),prv=monthAgg(pm);
  const kp=(lab,v,pv,fmt)=>'<div class="kpi"><b>'+fmt(v)+'</b><span>'+lab+' / sem.</span><div style="margin-top:4px">'+delta(v,pv)+'</div></div>';
  const prog=cur.n?'<div class="card"><div class="kpis">'+kp('Tonelaje',cur.a.ton,prv.n?prv.a.ton:0,f0)+kp('Reps',cur.a.reps,prv.n?prv.a.reps:0,f0)+kp('Series',cur.a.sets,prv.n?prv.a.sets:0,f1)+'</div>'
    +'<div class="bars">'+wks.map(k=>{const a=aggWeek(k),mx=Math.max.apply(null,wks.map(x=>aggWeek(x).ton).concat([1]));
      return '<div class="br"><span>Sem '+isoWeek(k)+'</span><div class="b"><i style="width:'+(a.ton/mx*100)+'%"></i></div><span class="num" style="text-align:right">'+f0(a.ton)+'</span></div>'}).join('')+'</div>'
    +'<div class="note" style="padding:0 12px 12px">Medias semanales del mes ('+cur.n+' sem. con datos)'+(prv.n?' frente a '+fMonth(pm).toLowerCase()+'.':'.')+'</div></div>'
    :'<div class="card empty"><b>Aún sin volumen este mes</b>Programa series, kg y reps en cada semana y verás aquí la progresión.</div>';
  return mode+sub+'<div style="margin-top:10px">'+head+grid+'</div>'
    +'<div class="note" style="margin:2px 2px 0">El número bajo cada día son las series '+(state.cfg.mode==='done'?'hechas':'programadas')+(cal.some(k=>getWeek(k).days.some(d=>runsOf(d).length))?', y debajo los km de carrera':'')+'.</div>'
    +'<button class="btn block" style="margin-top:12px" data-act="newblock">'+ic('plus')+'Crear bloque con progresión</button>'
    +'<div class="sec">Progresión del mes</div>'+prog;
}
function planTap(k,i){
  const P=ui.plan;
  if(P.mode==='open'){ui.wk=k;ui.di=i;ui.sid=null;ui.tab='semana';try{location.hash='semana'}catch(e){}render();window.scrollTo(0,0)}
  else if(P.mode==='paint')setType(k,i,P.brush);
  else{
    if(!P.src){P.src={k:k,i:i};render();return}
    if(P.src.k===k&&P.src.i===i){P.src=null;render();return}
    copyDay(P.src,{k:k,i:i});
  }
}
function copyDay(src,dst){
  const w=ensureWeek(dst.k),t=w.days[dst.i];
  const go=()=>{w.days[dst.i]=dupDay(getWeek(src.k).days[src.i],g=>g.rows?undone(g.rows):null);dropLive(dst.k,dst.i);markDirty(dst.k);toast('Día copiado');render()};
  if(!dayHasData(t)){go();return}
  openSheet({t:'confirm',title:'Sustituir día',text:'El día de destino ya tiene datos. Se sustituirán por la copia.',actions:[{l:'Sustituir',danger:1,fn:()=>{closeSheet();go()}},{l:'Cancelar',alt:1,fn:closeSheet}]});
}
function blockTargets(s){const a=[];for(let w=1;w<s.n;w++)a.push(addDays(s.k,7*w));return a}
function blockWeek(base,w,s,deload){
  const eff=deload?w-1:w;
  const extra=s.ser==='w'?eff:s.ser==='w2'?Math.floor(eff/2):0;
  const rowsOf=g=>dayRows(g).map(r=>{
    const c=freshRow(r,s.plan);
    c.s.forEach(t=>{if(has(t.kg)&&+t.kg>0){let f=1+s.pct/100*eff;if(deload)f*=0.9;t.kg=Math.round(+t.kg*f*2)/2}});
    for(let q=0;q<extra;q++){c.s.push(clone(c.s[c.s.length-1]))}
    if(deload)c.s=c.s.slice(0,Math.max(1,Math.ceil(c.s.length*0.6)));
    return c});
  /* las carreras se copian tal cual: su progresión llega en la fase 3 */
  return {days:base.days.map(d=>dupDay(d,rowsOf))};
}
function createBlock(s){
  const base=clone(getWeek(s.k));
  for(let w=0;w<s.n;w++){
    const k=addDays(s.k,7*w),deload=!!s.deload&&w===s.n-1&&s.n>=3;
    if(w===0)ensureWeek(k);else{state.weeks[k]=blockWeek(base,w,s,deload);dropLive(k)}
    state.weeks[k].blk=(w+1)+'/'+s.n+(deload?' D':'');
    markDirty(k);
  }
}
function delta(c,p){
  if(!(p>0)||!(c>0))return '<span class="delta">—</span>';
  const v=(c/p-1)*100;return '<span class="delta '+(v>0.05?'up':v<-0.05?'dn':'')+'">'+(v>0?'+':'')+f1(v)+' %</span>';
}

