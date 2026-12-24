/* ============================ vista: carrera ============================ */
/* Hojas y acciones de las sesiones y de la carrera. renderSheet y sheetAct miran aquí antes que en su propia lista. */
const SHEETS={},SACT={};
const kpi=(v,l)=>'<div><b>'+v+'</b><span>'+l+'</span></div>';
/* totales de lo programado; la carga solo sale si se conocen el RPE y toda la duración */
function runTotals(plan,rpe){
  const c=planCalc(plan),L=c.tOk?loadOf(rpe,c.t):0;
  return kpi(totD(c),'Km')+kpi(totT(c),'Tiempo')+kpi(c.pace?fPace(c.pace):'–','Ritmo /km')+kpi(L?f0(L):'–','Carga');
}
/* nombre de tu zona para el objetivo de un tramo, si has definido zonas */
function stepZone(p){
  if((p.ob!=='pace'&&p.ob!=='hr')||!has(p.a))return '';
  const z=zoneFor(p.ob,has(p.b)?(+p.a+ +p.b)/2:+p.a);return z&&z.n?'<em class="zt">'+esc(z.n)+'</em>':'';
}

/* ---------- sesión: programado ---------- */
const planBlock=b=>'<div class="blk"><b>'+BLK[b.t]+'</b><div>'+esc(workText(b))+stepZone(b.p)+(recText(b)?'<span>Recuperación: '+esc(recText(b))+stepZone(b.r)+'</span>':'')+'</div></div>';
function runCard(s){
  const c=planCalc(s.plan);
  return '<div class="card run"><div class="nm">'+esc(runName(s))+'<div class="gt"><i class="dot" style="--c:'+RCOL+'"></i>'+RUNS[s.tipo][0]+(s.mom?' · '+MOM[s.mom]:'')+(has(s.rpe)?' · RPE '+fIn(s.rpe):'')+'</div></div>'
    +(s.plan.length?'<div class="wsum in">'+runTotals(s.plan,s.rpe)+'</div>'+(c.miss?'<div class="note">'+missText(c)+'</div>':'')
      +s.plan.map(planBlock).join('')
      :'<div class="note">Sin bloques. Añádelos con «Editar sesión» o registra directamente lo que hagas.</div>')
    +'<button class="btn alt block" style="margin-top:10px" data-act="runedit">'+ic('edit')+'Editar sesión</button></div>';
}

/* ---------- sesión: realizado ---------- */
/* se guarda al escribir, como las series */
const blankReal=()=>({dist:'',time:'',hr:'',rpe:'',nota:''});
const msBox=(v,at,lab,h)=>{const x=has(v)?Math.round(+v):null,b=(q,n,ph)=>'<input class="nb"'+at+' data-q="'+q+'" inputmode="numeric" autocomplete="off" value="'+(x===null?'':n)+'" placeholder="'+ph+'" aria-label="'+lab+', '+(q==='h'?'horas':q==='m'?'minutos':'segundos')+'">';
  return '<span class="ms">'+(h?b('h',Math.floor(x/3600),'h')+'<b>:</b>':'')+b('m',h?pad(Math.floor(x%3600/60)):Math.floor(x/60),'min')+'<b>:</b>'+b('s',pad(x%60),'s')+'</span>'};
const numBox=(v,at,lab,mode,cls)=>'<input class="nb'+(cls?' '+cls:'')+'"'+at+' inputmode="'+(mode||'decimal')+'" autocomplete="off" value="'+fIn(v)+'" placeholder="–" aria-label="'+lab+'">';
function realUse(s){
  const c=planCalc(s.plan),r=s.real||blankReal();
  return c.ok&&!has(r.dist)&&!has(r.time)?'<button class="sm" data-act="realplan">Usar lo programado · '+fDist(c.d)+' en '+fDur(c.t)+'</button>':'';
}
/* tabla programado / hecho: [texto, programado, hecho], vacío si no se sabe */
const cmpTable=l=>'<div class="cmp"><span></span><span>Programado</span><span>Hecho</span>'+l.map(x=>'<span>'+x[0]+'</span><b class="p">'+(x[1]||'–')+'</b><b>'+(x[2]||'–')+'</b>').join('')+'</div>';
function realCmp(s){
  const r=s.real;if(!r)return '';
  const c=planCalc(s.plan),d=nz(r.dist),t=nz(r.time),pl=c.tOk?loadOf(s.rpe,c.t):0,dl=loadOf(r.rpe,t);
  const rows=[['Distancia',c.d>0?totD(c)+' km':'',d?f2(d/1000)+' km':''],['Tiempo',c.t>0?totT(c):'',t?fDur(t):''],
    ['Ritmo',c.pace?fPace(c.pace)+' /km':'',d&&t?fPace(t/d*1000)+' /km':''],['RPE',fIn(s.rpe),fIn(r.rpe)],['Carga',pl?f0(pl):'',dl?f0(dl):'']];
  return cmpTable(rows);
}
const realCard=s=>'<div class="sec">Realizado</div><div class="card run">'+realBody(s)+'</div>';
function realBody(s){
  const r=s.real||blankReal(),at=f=>' data-real="'+f+'"';
  return '<div id="ruse">'+realUse(s)+'</div>'
    +'<div class="rg"><div><label class="l8">Distancia (km)</label>'+numBox(has(r.dist)?+r.dist/1000:'',at('dist'),'Distancia en kilómetros')+'</div><div><label class="l8">Tiempo (h : min : s)</label>'+msBox(r.time,at('time'),'Tiempo',1)+'</div>'
    +'<div><label class="l8">FC media (ppm)</label>'+numBox(r.hr,at('hr'),'Frecuencia cardiaca media','numeric')+'</div><div><label class="l8">RPE (1 a 10)</label>'+numBox(r.rpe,at('rpe'),'RPE de la sesión')+'</div></div>'
    +zonesBody(s)
    +'<label class="l8" for="rnota">Notas</label><textarea class="fld ta" id="rnota" data-real="nota" rows="2" maxlength="2000">'+esc(r.nota)+'</textarea>'
    +'<div id="rcmp">'+realCmp(s)+'</div>';
}
/* Tiempo en cada zona, copiado del reloj. Al lado, lo programado. Sin zonas definidas no sale. */
function zoneRows(s){ /* tus zonas y las que ya no existen pero tienen tiempo apuntado */
  const Z=zoneList(),l=doneZones(s.real,Z),o=Z.map(z=>({q:z.q,n:z.n,id:z.ids[0]}));
  l.forEach(x=>{if(!o.some(z=>z.q===x.q))o.push({q:x.q,n:x.n,id:x.id})});
  return o.map(z=>{const x=l.find(y=>y.q===z.q);return Object.assign(z,{t:x?x.t:''})});
}
function zoneSum(s){
  const r=s.real,t=(r&&r.zt||[]).reduce((a,x)=>a+ +x.t,0);if(!t)return 'Opcional: cópialo de tu reloj';
  return 'Suma '+fDur(t)+(has(r.time)?' de '+fDur(r.time):'');
}
function zonesBody(s){
  const l=zoneRows(s);if(!l.length)return '';
  const on=ui.zt===undefined?l.some(z=>z.t):ui.zt,p=planZones(s.plan,zoneList()).t;
  return '<div class="bk tz"><button class="bkh" data-act="ztopen" aria-expanded="'+on+'"><div class="l"><b>Tiempo por zona</b><span id="zsum">'+zoneSum(s)+'</span></div>'+ic('dn')+'</button>'
    +(on?'<div class="bkb">'+l.map(z=>'<div class="ln"><span class="g">'+esc(z.n)+(p[z.q]?'<small>Programado '+fDur(p[z.q])+'</small>':'')+'</span>'+msBox(z.t,' data-zt="'+esc(z.id)+'"',esc(z.n),1)+'</div>').join('')+'</div>':'')+'</div>';
}
function ztInput(t,fin){
  const v=readMs(t),id=t.dataset.zt,w=realAt();if(v===null||!w.S)return;
  const z=zoneRows(w.S).find(x=>x.id===id);if(!z)return;
  const l=zoneRows(w.S).map(x=>({id:x.id,n:x.n,t:x.id===id?v:x.t})).filter(x=>has(x.t));
  const r=mutReal(x=>{x.zt=l}),e=$('#zsum');if(e)e.textContent=zoneSum({real:r});
  if(fin){const x=(r.zt||[]).find(q=>q.id===id);showMs(t,x?x.t:'')}
}
/* carrera que se está registrando: la de la hoja «Registrar» o la que se ve en la semana */
function realAt(){
  const u=ui.sheet&&ui.sheet.t==='reg'?ui.sheet:null,wk=u?u.wk:ui.wk,di=u?u.di:ui.di,d=getWeek(wk).days[di],S=u?sesById(d,u.sid):curSes(d);
  return {wk:wk,di:di,S:S&&S.k==='run'?S:null};
}
function mutReal(fn){
  const w=realAt();if(!w.S)return blankReal();
  let out=null;
  mutSes(w.wk,w.di,l=>{const s=l.find(x=>x.id===w.S.id),r=s.real||blankReal();fn(r,s);s.real=sReal(r);out=s});
  refreshLive();const c=$('#rcmp'),u=$('#ruse');if(c)c.innerHTML=realCmp(out);if(u)u.innerHTML=realUse(out);
  return out.real||blankReal();
}

/* ---------- lectura de casillas ---------- */
/* segundos de un grupo h : min : s. '' si está vacío y null si hay algo que no es un número */
function readMs(t){
  const l=[...t.closest('.ms').querySelectorAll('input')];if(l.every(x=>!x.value.trim()))return '';
  let v=0;for(const x of l){const n=pNum(x.value||'0');if(n===null||n<0)return null;v+=n*({h:3600,m:60,s:1})[x.dataset.q]}
  return Math.round(v)||'';
}
/* lo vuelve a escribir repartido: 75 s → 1:15 */
function showMs(t,v){
  const l=t.closest('.ms').querySelectorAll('input'),H=l.length===3;
  l.forEach(x=>{const q=x.dataset.q;x.value=!has(v)?'':q==='h'?Math.floor(v/3600):q==='s'?pad(v%60):H?pad(Math.floor(v%3600/60)):Math.floor(v/60)});
}
const clampRpe=v=>has(v)&&+v>0?Math.min(10,Math.max(1,+v)):'';
/* casillas con su propia forma de guardar: carrera (registro, editor y zonas), bloques y gimnasio. fin = al salir de la casilla, cuando se ordena lo escrito */
function runInput(t,fin){
  const d=t.dataset;
  if(d.real)realInput(t,fin);else if(d.zt)ztInput(t,fin);else if(d.bl)blockInput(t,fin);else if(d.gp)gymPlanInput(t,fin);else if(d.rs)stepInput(t,fin);else if(d.rf)fieldInput(t,fin);else if(d.zn)zoneInput(t,fin);
  else if(d.tr)trInput(t,fin);else if(d.gr)gymInput(t,fin);else if(d.ge||d.gn)exInput(t,fin);else if(d.gd)restInput(t,fin);else return false;
  return true;
}
function realInput(t,fin){
  const f=t.dataset.real;
  if(f==='nota'){mutReal(r=>{r.nota=t.value});return}
  let v=t.dataset.q?readMs(t):pNum(t.value);
  if(v!==null&&v!==''&&f==='dist')v=Math.round(v*1000);
  if(fin&&f==='rpe'&&v!==null)v=clampRpe(v);
  const r=v===null?((realAt().S||{}).real||blankReal()):mutReal(x=>{x[f]=v!==''&&v>0?v:''});
  if(fin&&r){if(t.dataset.q)showMs(t,r.time);else t.value=f==='dist'?(has(r.dist)?fIn(r.dist/1000):''):fIn(r[f])}
}

/* ---------- editor por bloques ---------- */
/* El borrador es una copia: nada se guarda hasta pulsar «Guardar». Mientras se edita, cada tramo lleva además
   la unidad que se ve (_u) y lo escrito antes de cambiar de medida o de objetivo. sPlan lo limpia al guardar. */
const runSig=r=>JSON.stringify([r.tipo,r.mom,sName(r.nom,60),sPos(r.rpe,MAX.rpe),sPlan(r.plan)]);
function prepStep(p,small){if(p&&!p._u)p._u=p.by==='time'?'t':has(p.val)?(+p.val>=1000&&+p.val%10===0?'km':'m'):small?'m':'km';return p}
function prepBlock(b){prepStep(b.p,b.t==='rep');if(b.r)prepStep(b.r,1);return b}
function openRun(o){ // {wk,di,id,draft} para una sesión; {tpl,draft} para una plantilla (tpl null = nueva)
  o.draft.plan.forEach(prepBlock);
  openSheet(Object.assign({t:'runedit',open:o.draft.plan.length===1||(!o.id&&!o.tpl&&!o.changed)?0:-1,orig:o.changed?'':runSig(o.draft)},o));
}
const SEG=(l,cur,sa,at)=>'<div class="seg" role="group">'+l.map(x=>'<button data-sa="'+sa+'" data-v="'+x[0]+'"'+at+' aria-pressed="'+(cur===x[0])+'">'+x[1]+'</button>').join('')+'</div>';
function stepEd(p,i,k){
  const at=' data-b="'+i+'" data-k="'+k+'"',f=n=>at+' data-rs="'+n+'"',rng=p.ob==='pace'?n=>msBox(p[n],f(n),n==='a'?'Ritmo':'Ritmo, hasta'):n=>numBox(p[n],f(n),(p.ob==='hr'?'Frecuencia cardiaca':'RPE')+(n==='a'?'':', hasta'),p.ob==='hr'?'numeric':'decimal');
  const zs=p.ob==='pace'||p.ob==='hr'?state.cfg.run.zones[p.ob]:[];
  return '<div class="ln">'+(p._u==='t'?msBox(p.val,f('val'),'Duración'):numBox(p._u==='km'&&has(p.val)?+p.val/1000:p.val,f('val'),'Distancia en '+(p._u==='km'?'kilómetros':'metros'),p._u==='km'?'decimal':'numeric','w'))
      +SEG([['m','Metros'],['km','Km'],['t','Tiempo']],p._u,'runit',at)+'</div>'
    +'<label class="l8">Objetivo</label>'+SEG([['pace','Ritmo'],['hr','FC'],['rpe','RPE'],['','Ninguno']],p.ob,'rob',at)
    +(p.ob?'<div class="ln">'+rng('a')+'<span>a</span>'+rng('b')+'<span>'+({pace:'/km',hr:'ppm',rpe:''})[p.ob]+'</span></div>':'')
    +(zs.some(z=>has(z.a)||has(z.b))?'<div class="chips" style="margin-top:8px">'+zs.map((z,j)=>has(z.a)||has(z.b)?'<button class="chip" data-sa="rzone" data-v="'+j+'"'+at+'>'+esc(z.n||'Zona '+(j+1))+'</button>':'').join('')+'</div>':'')
    +(p.ob!=='pace'?'<div class="ln"><span>Ritmo estimado</span>'+msBox(p.est,f('est'),'Ritmo estimado')+'<span>/km</span></div><div class="note">Opcional: solo sirve para calcular los totales.</div>':'<div class="note">El segundo ritmo es opcional: úsalo para un rango. El cálculo usa la media.</div>');
}
function blockEd(s,b,i){
  const o=s.open===i,n=s.draft.plan.length,at=' data-b="'+i+'"',bt=(sa,x,l,dis,ex)=>'<button class="'+(l?'sm':'ib')+'" data-sa="'+sa+'"'+at+(ex||'')+' aria-label="'+x+'"'+(dis?' disabled':'')+'>'+(l||ic(sa==='rbup'?'up':'dn'))+'</button>';
  let h='';
  if(o){
    h=b.t==='rep'
      ?'<div class="ln"><span class="g">Repeticiones</span>'+bt('rbn','Una menos','−',b.n<=1,' data-v="-1"')+numBox(b.n,at+' data-rs="n"','Repeticiones','numeric')+bt('rbn','Una más','+',0,' data-v="1"')+'</div>'
        +'<div class="ctitle">Trabajo</div>'+stepEd(b.p,i,'p')
        +'<div class="ctitle"><span class="g">Recuperación</span><button class="sm" data-sa="rbrec"'+at+'>'+(b.r?'Quitar':'Añadir')+'</button></div>'
        +(b.r?stepEd(b.r,i,'r')+'<button class="chip" style="margin-top:8px" data-sa="rbrf"'+at+' aria-pressed="'+b.rf+'">Contar también la última</button><div class="note" id="rrec">'+recNote(b)+'</div>':'')
      :stepEd(b.p,i,'p');
    h='<div class="bkb">'+h+'<div class="ln end">'+bt('rbup','Subir bloque','',i===0)+bt('rbdn','Bajar bloque','',i===n-1)+'<span class="g"></span>'+bt('rbdup','Duplicar bloque','Duplicar')+bt('rbdel','Quitar bloque','Quitar')+'</div></div>';
  }
  return '<div class="bk"><button class="bkh" data-sa="rbopen"'+at+' aria-expanded="'+o+'"><div class="l"><b>'+BLK[b.t]+'</b><span id="bk'+i+'">'+blockSum(b)+'</span></div>'+ic('dn')+'</button>'+h+'</div>';
}
const recNote=b=>{const k=b.rf?b.n:b.n-1;return (k===1?'Se cuenta 1 recuperación':k?'Se cuentan '+k+' recuperaciones':'No se cuenta ninguna recuperación')+(b.rf?'.':': tras la última repetición no hay.')};
const blockSum=b=>blockBlank(b)?'Sin rellenar':esc(blockText(b));
SHEETS.runedit=(s,head)=>{
  const r=s.draft,tpl=s.tpl!==undefined;
  return head(tpl?(s.tpl?'Editar plantilla':'Nueva plantilla'):s.id?'Editar carrera':'Nueva carrera')
    +'<div class="rg"><div><label class="l8" for="rt">Tipo</label><select class="fld" id="rt" data-rf="tipo">'+RUNK.map(k=>'<option value="'+k+'"'+(r.tipo===k?' selected':'')+'>'+RUNS[k][0]+'</option>').join('')+'</select></div>'
    +(tpl?'<div><label class="l8" for="rr">RPE previsto</label><input class="fld" id="rr" data-rf="rpe" inputmode="decimal" autocomplete="off" placeholder="Opcional" value="'+fIn(r.rpe)+'"></div></div>'
      :'<div><label class="l8" for="rm">Momento</label><select class="fld" id="rm" data-rf="mom">'+['','am','pm'].map(k=>'<option value="'+k+'"'+(r.mom===k?' selected':'')+'>'+MOM[k]+'</option>').join('')+'</select></div></div>')
    +'<label class="l8">Bloques</label>'+r.plan.map((b,i)=>blockEd(s,b,i)).join('')
    +'<div class="chips" style="margin-top:8px">'+Object.keys(BLK).map(k=>'<button class="chip" data-sa="rbadd" data-v="'+k+'">+ '+BLK[k]+'</button>').join('')+'</div>'
    +(tpl?'':'<label class="l8" for="rr">RPE previsto de la sesión</label><input class="fld" id="rr" data-rf="rpe" inputmode="decimal" autocomplete="off" placeholder="Opcional, de 1 a 10" value="'+fIn(r.rpe)+'">')
    +'<label class="l8" for="rn">Nombre</label><input class="fld" id="rn" data-rf="nom" maxlength="60" autocomplete="off" placeholder="'+esc(runName(Object.assign({},r,{nom:''})))+'" value="'+esc(r.nom)+'">'
    +(s.tpl?'<button class="btn alt block dtext" style="margin-top:14px" data-sa="tpldel">Eliminar plantilla</button>':'')
    +'<div class="rfoot"><div class="wsum in" id="rtot">'+runTotals(filled(r.plan),r.rpe)+'</div><div class="note" id="rmiss">'+missText(planCalc(filled(r.plan)))+'</div>'
    +'<div class="actions"><button class="btn alt" data-sa="close">Cancelar</button><button class="btn" data-sa="runsave">Guardar</button></div></div>';
};
/* totales y resumen del bloque mientras se escribe, sin volver a pintar las casillas */
function liveRun(s){
  const r=s.draft,o=r.plan[s.open],t=$('#rtot'),m=$('#rmiss'),b=$('#bk'+s.open),n=$('#rn'),c=$('#rrec'),q=$('[data-sa="rbn"][data-v="-1"]');
  const l=filled(r.plan);if(t)t.innerHTML=runTotals(l,r.rpe);if(m)m.textContent=missText(planCalc(l));
  if(b&&o)b.innerHTML=blockSum(o);if(c&&o)c.textContent=recNote(o);if(q&&o)q.disabled=o.n<=1;if(n)n.placeholder=runName(Object.assign({},r,{nom:''}));
}
const edSheet=()=>ui.sheet&&ui.sheet.t==='runedit'?ui.sheet:null;
function stepInput(t,fin){
  const s=edSheet(),d=t.dataset,b=s&&s.draft.plan[+d.b];if(!b)return;
  if(d.rs==='n'){const n=pNum(t.value);if(n>=1)b.n=Math.min(500,Math.round(n));if(fin)t.value=b.n;liveRun(s);return}
  const p=b[d.k],f=d.rs,km=f==='val'&&p._u==='km';let v=d.q?readMs(t):pNum(t.value);
  if(v!==null){if(v!=='')v=f==='val'?Math.round(km?v*1000:v):v;p[f]=v!==''&&v>0?v:''}
  if(fin){if(d.q)showMs(t,p[f]);else t.value=fIn(km&&has(p.val)?p.val/1000:p[f])}
  liveRun(s);
}
function fieldInput(t,fin){
  const s=edSheet(),f=t.dataset.rf;if(!s)return;const r=s.draft;
  if(f==='rpe'){const v=pNum(t.value);if(v!==null)r.rpe=fin?clampRpe(v):v!==''&&v>0?v:'';if(fin)t.value=fIn(r.rpe);liveRun(s);return}
  r[f]=t.value;
  /* con los bloques aún sin rellenar, el esqueleto se adapta al tipo elegido */
  if(f==='tipo'&&fin&&r.plan.every(blockBlank)){r.plan=RUN0[r.tipo].map(blankBlock).map(prepBlock);s.open=0;renderSheet()}else if(f==='tipo')liveRun(s);
}
const edBlock=(s,d)=>s.draft.plan[+d.b];
SACT.rbopen=(s,d)=>{s.open=s.open===+d.b?-1:+d.b;renderSheet()};
SACT.runit=(s,d)=>{
  const p=edBlock(s,d)[d.k],by=d.v==='t'?'time':'dist';
  if(by!==p.by){p['_'+p.by]=p.val;p.by=by;p.val=has(p['_'+by])?p['_'+by]:''}
  p._u=d.v;renderSheet();
};
SACT.rob=(s,d)=>{
  const p=edBlock(s,d)[d.k];if(p.ob===d.v)return;
  p['_o'+p.ob]=[p.a,p.b];p.ob=d.v;const o=p['_o'+d.v]||['',''];p.a=o[0];p.b=o[1];renderSheet();
};
SACT.rzone=(s,d)=>{const p=edBlock(s,d)[d.k],z=state.cfg.run.zones[p.ob][+d.v],l=[z.a,z.b].filter(has).map(Number).sort((a,b)=>a-b);p.a=l[0];p.b=l.length>1&&l[1]!==l[0]?l[1]:'';renderSheet()};
SACT.rbn=(s,d)=>{const b=edBlock(s,d);b.n=Math.min(500,Math.max(1,b.n+ +d.v));renderSheet()};
SACT.rbrec=(s,d)=>{const b=edBlock(s,d);if(b.r){b._r=b.r;b.r=null}else b.r=b._r||prepStep(blankStep(),1);renderSheet()};
SACT.rbrf=(s,d)=>{const b=edBlock(s,d);b.rf=!b.rf;renderSheet()};
const swapB=(s,i,k)=>{const l=s.draft.plan,j=i+k;if(j<0||j>=l.length)return;const x=l[i];l[i]=l[j];l[j]=x;s.open=j;renderSheet()};
SACT.rbup=(s,d)=>swapB(s,+d.b,-1);
SACT.rbdn=(s,d)=>swapB(s,+d.b,1);
SACT.rbdup=(s,d)=>{s.draft.plan.splice(+d.b+1,0,clone(edBlock(s,d)));s.open=+d.b+1;renderSheet()};
SACT.rbdel=(s,d)=>{s.draft.plan.splice(+d.b,1);s.open=-1;renderSheet()};
SACT.rbadd=(s,d)=>{
  const l=s.draft.plan,b=prepBlock(blankBlock(d.v));
  if(l.length>=60){toast('Una sesión no puede tener más de 60 bloques');return}
  /* el calentamiento va delante y lo demás, antes de la vuelta a la calma */
  const i=d.v==='cal'?0:d.v!=='vc'&&l.length&&l[l.length-1].t==='vc'?l.length-1:l.length;
  l.splice(i,0,b);s.open=i;renderSheet();
  const e=$('#bk'+i);if(e)e.closest('.bk').scrollIntoView({block:'nearest'});
};
SACT.runsave=s=>{
  const r=s.draft,o={tipo:r.tipo,nom:sName(r.nom,60),rpe:clampRpe(r.rpe),plan:filled(sPlan(r.plan))};
  if(s.tpl!==undefined){
    if(!o.plan.length){toast('Rellena al menos un bloque');return}
    if(!o.nom)o.nom=runName(o);
    const l=state.cfg.run.tpl,x=l.find(t=>t.id===s.tpl);
    if(x)Object.assign(x,o);else l.push(Object.assign({id:newId()},o));
    markDirty('cfg');closeSheet();render();toast('Plantilla guardada');return;
  }
  o.mom=r.mom;
  if(s.id&&sesById(getWeek(s.wk).days[s.di],s.id)){mutSes(s.wk,s.di,l=>{Object.assign(l.find(x=>x.id===s.id),o)});ui.sid=s.id}
  else{const id=addRun(s.wk,s.di,Object.assign(blankRun(r.tipo),o));if(!id)return;goSes(id,'Guardado');return}
  closeSheet();render();toast('Guardado');
};

/* ---------- sesiones: añadir, opciones y copia ---------- */
/* enseña una sesión recién añadida: en Hoy, su tarjeta; en Semana, el día desde arriba */
function goSes(id,msg){
  ui.sid=id;closeSheet();render();const e=ui.tab==='hoy'&&$('.hc[data-ses="'+id+'"]');
  if(e)e.scrollIntoView();else window.scrollTo(0,0);if(msg)toast(msg);
}
const tplSum=t=>{const c=planCalc(t.plan);return RUNS[t.tipo][0]+(c.d>0?' · '+totD(c)+' km':'')+(c.t>0?' · '+totT(c):'')};
SHEETS.addses=(s,head)=>{
  const T=state.cfg.run.tpl;
  return head(s.only==='run'?'Añadir carrera':'Añadir sesión')
    +'<label class="l8" style="margin-top:0">Carrera</label><div class="chips">'+RUNK.map(k=>'<button class="typebtn" style="--tc:'+RCOL+'" data-sa="newrun" data-v="'+k+'">'+RUNS[k][0]+'</button>').join('')+'</div>'
    +(T.length?'<label class="l8">Tus plantillas de carrera</label><div class="list">'+T.map(t=>'<button class="opt" data-sa="usetpl" data-v="'+esc(t.id)+'"><span class="sw" style="--tc:'+RCOL+'"></span><span class="g">'+esc(t.nom)+'<small>'+esc(tplSum(t))+'</small></span></button>').join('')+'</div>':'')
    +(s.only==='run'?'':'<label class="l8">Gimnasio</label><div class="chips">'+TRAIN.map(t=>'<button class="typebtn" style="--tc:'+tcol(t)+'" data-sa="newgym" data-v="'+t+'">'+t+'</button>').join('')+'</div>');
};
SACT.newrun=(s,d)=>openRun({wk:s.wk,di:s.di,id:null,draft:blankRun(d.v)});
SACT.usetpl=(s,d)=>{const t=state.cfg.run.tpl.find(x=>x.id===d.v);if(!t)return;
  const id=addRun(s.wk,s.di,Object.assign(blankRun(t.tipo),{nom:t.nom,rpe:t.rpe,plan:clone(t.plan)}));if(id)goSes(id,'Sesión añadida')};
SACT.newgym=(s,d)=>{addGym(s.wk,s.di,d.v);goSes(ui.sid)};
/* opciones comunes a cualquier sesión; se añaden a las que ya tenía el menú del día */
function sesOpts(s){
  const d=getWeek(s.wk).days[s.di],S=sesById(d,s.sid);if(!S)return '';
  const o=(sa,l,x)=>'<button class="opt'+(x==='danger'?' danger':'')+'" data-sa="'+sa+'">'+l+(x&&x!=='danger'?'<small>'+x+'</small>':'')+'</button>';
  return '<label class="l8">Momento del día</label>'+SEG([['am',MOM.am],['',MOM['']],['pm',MOM.pm]],S.mom,'smom','')
    +'<div class="list" style="margin-top:12px">'+(canMove(d,s.sid,-1)?o('sesup','Poner antes'):'')+(canMove(d,s.sid,1)?o('sesdn','Poner después'):'')
    +o('sescopy','Copiar a otros días…')+(S.k==='run'&&S.plan.length?o('sestpl','Guardar como plantilla','Aparecerá en Biblioteca › Carreras'):'')
    +o('sesadd','Añadir otra sesión…')+o('sesdel','Quitar esta sesión','danger')+'</div>';
}
SACT.smom=(s,d)=>{setMom(s.wk,s.di,s.sid,d.v);ui.sid=s.sid;renderSheet();refreshUnderSheet()};
SACT.sesup=s=>{moveSes(s.wk,s.di,s.sid,-1);ui.sid=s.sid;closeSheet();render()};
SACT.sesdn=s=>{moveSes(s.wk,s.di,s.sid,1);ui.sid=s.sid;closeSheet();render()};
SACT.sesadd=s=>openSheet({t:'addses',wk:s.wk,di:s.di});
SACT.sesdel=s=>askRemove(s.wk,s.di,s.sid);
SACT.sestpl=s=>{
  const S=sesById(getWeek(s.wk).days[s.di],s.sid),l=state.cfg.run.tpl,b=runName(S);let n=b,i=1;
  while(l.some(t=>t.nom===n))n=b.slice(0,54)+' ('+(++i)+')';
  l.push({id:newId(),nom:n,tipo:S.tipo,rpe:S.rpe,plan:clone(S.plan)});markDirty('cfg');closeSheet();toast('Plantilla guardada: '+n);
};
SACT.sescopy=s=>openSheet({t:'sescopy',src:{k:s.wk,i:s.di},id:s.sid,k:s.wk,sel:{}});
SHEETS.sescopy=(s,head)=>{
  const d=getWeek(s.src.k).days[s.src.i],S=sesById(d,s.id),w=getWeek(s.k),n=Object.keys(s.sel).length;
  return head('Copiar '+(S?(S.k==='run'?runName(S):sesName(d,S)):'sesión'))
    +'<div class="ln"><button class="ib" data-sa="cpwk" data-v="-1" aria-label="Semana anterior">'+ic('l')+'</button><b class="g" style="text-align:center">Semana '+isoWeek(s.k)+' · '+fShort(s.k)+' – '+fShort(addDays(s.k,6))+'</b><button class="ib" data-sa="cpwk" data-v="1" aria-label="Semana siguiente">'+ic('r')+'</button></div>'
    +'<div class="days">'+w.days.map((x,i)=>'<button class="dp" data-sa="cpday" data-v="'+i+'" aria-pressed="'+!!s.sel[s.k+'|'+i]+'" aria-label="'+DOWN[i]+' '+parse(addDays(s.k,i)).getDate()+', '+esc(dayLabel(x))+'"><b>'+DOW[i]+'</b><span>'+parse(addDays(s.k,i)).getDate()+'</span>'+dayStrip(x)+'</button>').join('')+'</div>'
    +'<div class="note">'+(n?n+(n===1?' día elegido':' días elegidos')+'. ':'Toca los días de destino; puedes cambiar de semana. ')+'Se añade a lo que ya tengan y sale sin marcar como hecha.</div>'
    +'<div class="actions"><button class="btn alt" data-sa="close">Cancelar</button><button class="btn" data-sa="cpgo"'+(n?'':' disabled')+'>Copiar</button></div>';
};
SACT.cpwk=(s,d)=>{s.k=addDays(s.k,7*(+d.v));renderSheet()};
SACT.cpday=(s,d)=>{const k=s.k+'|'+d.v;if(s.sel[k])delete s.sel[k];else s.sel[k]=1;renderSheet()};
SACT.cpgo=s=>{
  let n=0;Object.keys(s.sel).sort().forEach(x=>{const p=x.split('|');if(copySes(s.src,s.id,{k:p[0],i:+p[1]}))n++});
  closeSheet();render();if(n)toast(n===1?'Sesión copiada':'Sesión copiada en '+n+' días');
};

/* ---------- biblioteca: plantillas ---------- */
function viewCar(){
  const T=state.cfg.run.tpl;
  return '<div class="card">'+(T.length?T.map(t=>'<button class="li" data-act="edittpl" data-id="'+esc(t.id)+'"><i class="dot" style="--c:'+RCOL+'"></i><div class="l"><b>'+esc(t.nom)+'</b><span>'+esc(tplSum(t))+'</span></div>'+ic('r')+'</button>').join('')
      :'<div class="empty"><b>Sin plantillas</b>Crea una aquí o guarda como plantilla una carrera desde su menú ⋯.</div>')+'</div>'
    +'<div style="margin-top:12px"><button class="btn block" data-act="newtpl">'+ic('plus')+'Nueva plantilla</button></div>'
    +'<div class="note">Para usar una plantilla: Semana › Añadir sesión. Si la cambias, las sesiones ya programadas no se tocan.</div>';
}
SACT.tpldel=s=>openSheet({t:'confirm',back:s,title:'Eliminar plantilla',text:'Las sesiones que ya creaste con ella no cambian.',actions:[
  {l:'Eliminar',danger:1,fn:()=>{state.cfg.run.tpl=state.cfg.run.tpl.filter(t=>t.id!==s.tpl);markDirty('cfg');closeSheet();render();toast('Plantilla eliminada')}},{l:'Cancelar',alt:1,fn:()=>openSheet(s)}]});

/* ---------- ajustes: zonas ---------- */
/* Vacías hasta que las rellenes: la app no propone ningún valor. */
const ZK={pace:'Ritmo (min/km)',hr:'Frecuencia cardiaca (ppm)'};
function zonesCard(){
  return '<div class="sec">Zonas de carrera</div>'+Object.keys(ZK).map(k=>{
    const l=state.cfg.run.zones[k],at=(i,f)=>' data-zn="'+k+'" data-i="'+i+'" data-f="'+f+'"';
    const box=(z,i,f,lab)=>k==='pace'?msBox(z[f],at(i,f),lab):numBox(z[f],at(i,f),lab,'numeric');
    return '<div class="card zn"><div class="ctitle" style="margin-top:0">'+ZK[k]+'</div>'
      +l.map((z,i)=>'<div class="ln"><input class="nb nm" maxlength="20" autocomplete="off" placeholder="Nombre" value="'+esc(z.n)+'" aria-label="Nombre de la zona '+(i+1)+'"'+at(i,'n')+'>'+box(z,i,'a','Zona '+(i+1)+', desde')+'<span>–</span>'+box(z,i,'b','Zona '+(i+1)+', hasta')+'<button class="ib" data-act="zdel" data-v="'+k+'" data-i="'+i+'" aria-label="Quitar zona '+(i+1)+'">'+ic('x')+'</button></div>').join('')
      +(l.length?'':'<div class="note" style="margin:0 0 8px">Sin zonas.</div>')
      +(l.length<12?'<button class="btn alt block" data-act="zadd" data-v="'+k+'">'+ic('plus')+'Añadir zona</button>':'')+'</div>'}).join('')
    +'<div class="note">Escribe tus propios valores. Son opcionales: sin zonas, las carreras funcionan con ritmo y RPE. Al programar un bloque podrás elegirlas como objetivo; si luego cambias una zona, lo ya programado no se toca. En el resumen de la semana, una zona de ritmo y otra de FC con el mismo nombre cuentan como la misma.</div>';
}
function zoneInput(t,fin){
  const d=t.dataset,k=d.zn,z=state.cfg.run.zones[k][+d.i];if(!z)return;
  if(d.f==='n')z.n=sName(t.value,20);
  else{
    const v=d.q?readMs(t):pNum(t.value);if(v!==null)z[d.f]=sPos(v,MAX[k]);
    if(fin){if(d.q)showMs(t,z[d.f]);else t.value=fIn(z[d.f])}
  }
  markDirty('cfg');
}

/* ---------- exportar ---------- */
async function exportRuns(){
  const rows=[['fecha','semana','dia','momento','tipo','nombre','programado','prog_metros','prog_tiempo_s','prog_ritmo_s_km','prog_completo','prog_rpe','prog_carga','hecho','metros','tiempo_s','ritmo_s_km','fc_media','rpe','carga','notas','prog_zonas_s','zonas_s']];
  const r0=v=>v>0?Math.round(v):'',Z=zoneList(),zs=l=>l.filter(x=>x.t>0).map(x=>x.n+': '+Math.round(x.t)).join(' | ');
  Object.keys(state.weeks).sort().forEach(k=>state.weeks[k].days.forEach((d,i)=>runsOf(d).forEach(s=>{
    const c=planCalc(s.plan),r=s.real||blankReal(),D=nz(r.dist),T=nz(r.time);
    rows.push([addDays(k,i),isoWeek(k),DOWN[i],s.mom?MOM[s.mom]:'',RUNS[s.tipo][0],runName(s),s.plan.map(blockText).join(' + '),r0(c.d),r0(c.t),r0(c.pace),s.plan.length?(c.ok?1:0):'',s.rpe,c.tOk?r0(loadOf(s.rpe,c.t)):'',
      s.real?1:0,D||'',T||'',D&&T?r0(T/D*1000):'',r.hr,r.rpe,r0(loadOf(r.rpe,T)),r.nota,
      (z=>zs(Z.map(x=>({n:x.n,t:z[x.q]}))))(planZones(s.plan,Z).t),zs(doneZones(r,Z))]);
  })));
  if(rows.length===1){toast('Aún no hay carreras que exportar');return}
  saveCsv('mesociclo-carreras.csv',rows);
}

