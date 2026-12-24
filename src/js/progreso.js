/* ============================ vista: progreso ============================ */
function periods(){
  const ks=weeksWithData();if(!ks.length)return [];
  const list=[];for(let k=ks[0];k<=ks[ks.length-1];k=addDays(k,7))list.push(k);
  if(ui.prog.view==='sem')return list.map(k=>({label:fShort(k),sub:'Sem '+isoWeek(k),a:aggWeek(k),k:k}));
  const by={};list.forEach(k=>{if(aggWeek(k).sets>0)(by[k.slice(0,7)]=by[k.slice(0,7)]||[]).push(k)});
  return Object.keys(by).sort().map(m=>({label:fD(m+'-01',{month:'short',year:'2-digit'}).replace('.',''),sub:by[m].length+' sem.',a:avgAgg(by[m].map(aggWeek)),k:m}));
}
function niceMax(v){if(v<=0)return 4;const p=Math.pow(10,Math.floor(Math.log10(v))),n=v/p;return (n<=1?1:n<=2?2:n<=2.5?2.5:n<=5?5:10)*p}
const kfmt=v=>v>=1000?(v/1000).toLocaleString('es-ES',{maximumFractionDigits:v>=10000?0:1})+'k':String(Math.round(v*10)/10).replace('.',',');
function lineChart(labels,series){
  const W=340,H=200,L=38,R=14,T=12,B=26,n=labels.length;
  let mx=0;series.forEach(s=>s.v.forEach(x=>{if(x>mx)mx=x}));mx=niceMax(mx*1.05);
  const X=i=>n===1?L+(W-L-R)/2:L+i*(W-L-R)/(n-1),Y=v=>T+(1-v/mx)*(H-T-B);
  let g='';
  for(let i=0;i<=4;i++){const v=mx*i/4,y=Y(v);g+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+y+'" y2="'+y+'" style="stroke:var(--line)" stroke-width="1"/><text x="'+(L-6)+'" y="'+(y+4)+'" text-anchor="end" font-size="10" style="fill:var(--muted)" font-family="Barlow,sans-serif">'+kfmt(v)+'</text>'}
  const step=Math.ceil(n/6);
  labels.forEach((l,i)=>{if(i%step===0||i===n-1)g+='<text x="'+X(i)+'" y="'+(H-8)+'" text-anchor="middle" font-size="10" style="fill:var(--muted)" font-family="Barlow,sans-serif">'+esc(l)+'</text>'});
  series.forEach(s=>{
    const pts=s.v.map((v,i)=>X(i)+','+Y(v)).join(' ');
    g+='<polyline points="'+pts+'" fill="none" style="stroke:'+s.c+'" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>';
    s.v.forEach((v,i)=>{const last=i===n-1;g+='<circle cx="'+X(i)+'" cy="'+Y(v)+'" r="'+(last?4.2:2.4)+'" style="fill:'+(last?s.c:'var(--surface)')+';stroke:'+s.c+'" stroke-width="1.6"/>'});
  });
  return '<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Gráfico de progresión">'+g+'</svg>';
}
function viewProgreso(){
  const P=ui.prog,all=periods();
  if(!all.length)return '<div class="card empty"><b>Aún no hay series</b>Escribe series, kg y reps en la pestaña Semana. Aquí verás tonelaje, repeticiones, series y esfuerzo por grupo muscular, semana a semana y mes a mes.</div>';
  const shown=all.slice(-P.range),M=METRICS[P.metric];
  const fmt=P.metric==='ton'||P.metric==='reps'||P.metric==='st'?(P.metric==='st'?f1:f0):(P.view==='mes'?f1:f0);
  const vis=GROUPS.filter(g=>!P.hidden[g]);
  const chart=lineChart(shown.map(p=>p.label),vis.map(g=>({c:gcol(g),v:shown.map(p=>mval(p.a,g,P.metric))})));
  const last=all[all.length-1];
  const list=shown.slice().reverse().map(p=>{
    const i=all.indexOf(p),prev=i>0?all[i-1]:null,t=mval(p.a,'_t',P.metric);
    return '<div class="card per"><div class="perh"><b>'+esc(p.label)+' <span class="muted" style="font:500 12px Barlow,sans-serif;text-transform:none;letter-spacing:0">'+esc(p.sub)+'</span></b>'+(prev?delta(t,mval(prev.a,'_t',P.metric)):'')+'<span class="tot">'+fmt(t)+'</span></div>'
      +'<div class="pg">'+GROUPS.map(g=>'<div><i class="dot" style="--c:'+gcol(g)+'"></i>'+g.slice(0,4)+'.<b>'+fmt(mval(p.a,g,P.metric))+'</b></div>').join('')+'</div>'
      +'<div class="note" style="margin:8px 0 0">RPE '+(rpeAvg(p.a)?f1(rpeAvg(p.a)):'–')+' · RIR '+(rirAvg(p.a)?f1(rirAvg(p.a)):'–')+' · Stress '+f1(p.a.st)+' · '+f1(p.a.days)+' días</div></div>';
  }).join('');
  return '<div class="seg" role="group"><button data-act="pview" data-v="sem" aria-pressed="'+(P.view==='sem')+'">Semanas</button><button data-act="pview" data-v="mes" aria-pressed="'+(P.view==='mes')+'">Meses (media/sem.)</button></div>'
    +'<div class="seg" style="margin-top:8px" role="group">'+Object.keys(METRICS).map(k=>'<button data-act="pmetric" data-v="'+k+'" aria-pressed="'+(P.metric===k)+'">'+METRICS[k].n+'</button>').join('')+'</div>'
    +'<div class="card chart" style="margin-top:12px">'+chart+'<div class="gchips">'+GROUPS.map(g=>'<button class="chip" style="--c:'+gcol(g)+'" data-act="ghide" data-g="'+g+'" aria-pressed="'+(!P.hidden[g])+'"><i class="dot" style="--c:'+gcol(g)+'"></i>'+g+'</button>').join('')+'</div>'
    +'<div class="chips" style="padding:0 10px 12px"><span class="muted" style="font-size:12px;align-self:center">Mostrar</span>'+[6,12,26,99].map(r=>'<button class="chip" data-act="prange" data-v="'+r+'" aria-pressed="'+(P.range===r)+'">'+(r===99?'Todo':r+(P.view==='sem'?' sem.':' meses'))+'</button>').join('')+'</div></div>'
    +'<div class="sec">Series por grupo · '+esc(last.label)+'</div><div class="card">'+zoneBars(last.a)+'</div>'
    +'<div class="sec">'+M.n+(M.u?' ('+M.u+')':'')+' por periodo</div>'+list
    +strengthSection()+hyroxSection(all);
}
/* 1RM estimado (Epley) */
const epley=(kg,reps)=>+kg*(1+(+reps)/30);
function strengthSection(){
  const by={};
  Object.keys(state.weeks).forEach(k=>state.weeks[k].days.forEach((d,i)=>gymsOf(d).forEach(b=>{
    if(!b.rows)return;
    b.rows.forEach(r=>{const e=exOf(r.ex);if(!e||e.kind==='dist')return;
      r.s.forEach(t=>{if(!(+t.kg>0)||!(+t.reps>=1&&+t.reps<=12))return;(by[e.id]=by[e.id]||[]).push({date:addDays(k,i),e1:epley(t.kg,t.reps)})})});
  })));
  const rows=Object.keys(by).map(id=>{const a=by[id].sort((x,y)=>x.date<y.date?-1:1);
    const first=a[0].e1,best=Math.max.apply(null,a.map(x=>x.e1));return {e:exOf(id),n:a.length,best:best,first:first}})
    .filter(x=>x.e&&x.n>=1).sort((a,b)=>b.n-a.n).slice(0,8);
  if(!rows.length)return '';
  return '<div class="sec">Fuerza · 1RM estimado</div><div class="card">'+rows.map(x=>'<div class="row2"><i class="dot" style="--c:'+gcol(x.e.group)+'"></i><div class="l"><b>'+esc(x.e.name)+'</b><span>'+x.n+' registros</span></div>'+(x.n>1?delta(x.best,x.first):'')+'<div class="r">'+f1(x.best)+' kg</div></div>').join('')+'</div><div class="note">Epley: kg × (1 + reps/30), solo series de 1 a 12 reps.</div>';
}
function hyroxSection(all){
  const dist={};let tot=0;
  Object.keys(state.weeks).forEach(k=>state.weeks[k].days.forEach(d=>gymsOf(d).forEach(b=>{
    if(!b.rows)return;
    b.rows.forEach(r=>{const e=exOf(r.ex);if(!e||e.kind!=='dist')return;
      r.s.forEach(t=>{if(!setValid(t,e))return;
        const x=dist[e.id]=dist[e.id]||{e:e,m:0,t:0,best:0};
        x.m+=nz(t.dist);x.t+=nz(t.time);tot+=nz(t.dist);
        if(nz(t.dist)>0&&nz(t.time)>0){const pace=nz(t.time)/nz(t.dist)*1000;if(!x.best||pace<x.best)x.best=pace}});
    });
  })));
  const rows=Object.keys(dist).map(k=>dist[k]).sort((a,b)=>b.m-a.m);
  if(!rows.length)return '';
  const wk=all.slice(-4).reverse().map(p=>'<div class="row2"><div class="l"><b>'+esc(p.label)+'</b><span>'+esc(p.sub)+'</span></div><div class="r">'+f1(p.a.dist/1000)+' km</div><div class="r" style="min-width:64px">'+(p.a.time?fTime(p.a.time):'–')+'</div></div>').join('');
  return '<div class="sec">Hyrox · distancia y ritmo</div><div class="card">'+wk+'</div><div class="card" style="margin-top:8px">'+rows.map(x=>'<div class="row2"><i class="dot" style="--c:'+gcol(x.e.group)+'"></i><div class="l"><b>'+esc(x.e.name)+'</b><span>'+f1(x.m/1000)+' km acumulados'+(x.t?' · '+fTime(x.t):'')+'</span></div><div class="r">'+(x.best?fTime(x.best)+'<span class="muted" style="font-size:12px"> /km</span>':'–')+'</div></div>').join('')+'</div><div class="note">Mejor ritmo = menor tiempo por kilómetro en una serie. Los periodos suman o promedian según la vista elegida.</div>';
}

