/* exportar */
async function exportCsv(){
  const rows=[['fecha','semana','dia','tipo','ejercicio','grupo','serie','kg','reps','rpe','rir','metros','tiempo_s','hecho','tonelaje_kg',
    'prog_kg','prog_reps','prog_rpe','prog_rir','prog_metros','prog_tiempo_s','superserie','nota','sesion_min','sesion_rpe','prog_sesion_min','prog_sesion_rpe']];
  Object.keys(state.weeks).sort().forEach(k=>state.weeks[k].days.forEach((d,i)=>gymsOf(d).forEach(b=>{
    const S=(d.ses||[]).find(s=>b===d?s.id==='g':s===b)||{},q=S.real||blankGym();
    dayRows(b).forEach(r=>{const e=exOf(r.ex);r.s.forEach((t,j)=>{if(!setValid(t,e))return;const p=t.p===null?blankSet():Object.assign(blankSet(),t.p||t);
      rows.push([addDays(k,i),isoWeek(k),DOWN[i],b.type,e?e.name:'',e?e.group:'',j+1,t.kg,t.reps,t.rpe,t.rir,t.dist,t.time,t.done?1:0,e&&e.kind!=='dist'?Math.round(nz(t.kg)*nz(t.reps)*10)/10:0,
        p.kg,p.reps,p.rpe,p.rir,p.dist,p.time,ssName(r).slice(-1),r.nota||'',mins(q),q.rpe,mins(S),has(S.rpe)?S.rpe:''])})});
  })));
  if(rows.length===1){toast('Aún no hay series que exportar');return}
  saveCsv('mesociclo.csv',rows);
}
async function saveCsv(name,rows){
  const cell=c=>{let v=String(c==null?'':c);if(typeof c==='string'&&/^[=+\-@\t\r]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"'};
  const csv='﻿'+rows.map(r=>r.map(cell).join(',')).join('\n');
  const r=await saveFile(name,csv,'text/csv');
  if(r===true)toast('Exportado');else if(r===false)toast('No se pudo exportar');
}
async function saveFile(filename,data,mime){
  try{
    const dl=window.claude&&window.claude.use?await window.claude.use('downloads'):null;
    if(dl){await dl.save({filename:filename,data:data});return true}
  }catch(e){if(e&&e.code==='declined')return null}
  try{
    const b=new Blob([data],{type:mime}),u=URL.createObjectURL(b),a=document.createElement('a');
    a.href=u;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);return true;
  }catch(e){return false}
}
const copyJson=(cfg,weeks)=>JSON.stringify({app:'mesociclo',v:COPY_V,cfg:cfg,weeks:allWeeks(weeks)});
async function exportJson(){
  const r=await saveFile('mesociclo-copia-'+iso(new Date())+'.json',copyJson(state.cfg,state.weeks),'application/json');
  if(r===true)toast('Copia guardada');else if(r===false)toast('No se pudo guardar la copia');
}
/* Admite las copias de siempre (v 1) y las de cada versión posterior. Restaurar dos veces la misma copia da el mismo resultado. */
function importJsonText(txt){
  let d=null;try{d=JSON.parse(txt)}catch(e){}
  if(!d||typeof d!=='object'||d.app!=='mesociclo'||!d.weeks||typeof d.weeks!=='object'){toast('El archivo no es una copia de Mesociclo');return}
  if(verOf(d)>COPY_V||verOf(d.cfg)>CFG_V||Object.keys(d.weeks).some(k=>verOf(d.weeks[k])>WEEK_V)){toast('Esta copia es de una versión más nueva de la app. Recarga la página y vuelve a probar.');return}
  const c=sanitizeCfg(d.cfg);if(!c){toast('El archivo no es una copia de Mesociclo');return}
  const ws=sanitizeWeeks(d.weeks),ks=Object.keys(ws),n=ks.length;
  /* lo que hay ahora en esas semanas y la copia no trae: carreras, y lo que su formato no podía guardar (otro gimnasio el
     mismo día, notas, superseries, duración, lo programado aparte, tiempo por zona) */
  const miss=[],v=k=>verOf(d.weeks[k]);
  ks.forEach(k=>{const w=state.weeks[k];if(w)w.days.forEach((x,i)=>{const have=new Set((ws[k].days[i].ses||[]).map(s=>s.id));(x.ses||[]).forEach(s=>{if(!have.has(s.id)&&(s.k==='run'||s.id!=='g'&&v(k)<2))miss.push([k,i,s])})})});
  const fill=(k,w)=>{const a=state.weeks[k];return a&&v(k)<WEEK_V?regain(w,Math.max(2,v(k)),shWeek(a),shRows(a)):0},more=ks.some(k=>fill(k,clone(ws[k])));
  const go=keep=>{
    /* los ajustes que una copia antigua no lleva (zonas, plantillas, descansos, bloques) se quedan como están */
    const now=state.cfg;state.cfg=c;if(!d.cfg.run)c.run=now.run;if(!d.cfg.gym)c.gym=sGymCfg(now.gym,new Set(c.exercises.map(e=>e.id)));if(!d.cfg.blk)c.blk=now.blk;
    markDirty('cfg');ks.forEach(k=>{if(keep)fill(k,ws[k]);state.weeks[k]=ws[k];dropLive(k);markDirty(k)});
    if(keep)miss.forEach(m=>mutSes(m[0],m[1],l=>{l.push(m[2])}));
    closeSheet();toast('Copia restaurada');render()};
  const m=miss.length,r=miss.every(x=>x[2].k==='run'),cs=(m===1?'1 ':m+' ')+(r?'carrera':m===1?'sesión':'sesione')+(m===1?'':'s'),
    lack=(m?[cs]:[]).concat(more?['notas, superseries, duración, RPE, valores programados o tiempo por zona']:[]).join(' y ');
  openSheet({t:'confirm',title:'Restaurar copia',text:'Se sustituyen el catálogo, las rutinas y los ajustes, y las '+n+' semanas de la copia. Las semanas que no estén en la copia se conservan.'+(lack?' En esas semanas tienes '+lack+' que la copia no incluye.':''),actions:(lack
    ?[{l:'Restaurar y conservar '+(more||!r?'lo que falta en la copia':m===1?'la carrera':'las carreras'),fn:()=>go(true)},{l:'Restaurar y borrar'+(more||!r?'lo':m===1?' esa carrera':' esas '+cs),danger:1,fn:()=>go(false)}]
    :[{l:'Restaurar',danger:1,fn:()=>go(false)}]).concat([{l:'Cancelar',alt:1,fn:closeSheet}])});
}

/* arranque: abrir la app no escribe nada; las migraciones se hacen al leer (validacion.js) */
function boot(){
  store.booted=true;
  const h=(location.hash||'').slice(1);if(TABS.some(t=>t[0]===h))ui.tab=h;
  loadTr();if(T.open)showTrain();else{if(h==='entrenar')try{window.history.replaceState(null,'','#hoy')}catch(e){}render()}
  trClock();restoreDraft();
  /* la copia previa se hace al llegar los datos del servidor (startCloud) o, sin conexión, con lo que haya aquí */
  if(store.mode==='local')prepare();else setTimeout(prepare,3000);
}
