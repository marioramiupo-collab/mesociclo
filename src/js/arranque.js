/* exportar */
async function exportCsv(){
  const rows=[['fecha','semana','dia','tipo','ejercicio','grupo','serie','kg','reps','rpe','rir','metros','tiempo_s','hecho','tonelaje_kg']];
  Object.keys(state.weeks).sort().forEach(k=>state.weeks[k].days.forEach((d,i)=>gymsOf(d).forEach(b=>{
    dayRows(b).forEach(r=>{const e=exOf(r.ex);r.s.forEach((t,j)=>{if(!setValid(t,e))return;
      rows.push([addDays(k,i),isoWeek(k),DOWN[i],b.type,e?e.name:'',e?e.group:'',j+1,t.kg,t.reps,t.rpe,t.rir,t.dist,t.time,t.done?1:0,e&&e.kind!=='dist'?Math.round(nz(t.kg)*nz(t.reps)*10)/10:0])})});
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
/* Admite las copias de siempre (v 1) y las nuevas (v 2). Restaurar dos veces la misma copia da el mismo resultado. */
function importJsonText(txt){
  let d=null;try{d=JSON.parse(txt)}catch(e){}
  if(!d||typeof d!=='object'||d.app!=='mesociclo'||!d.weeks||typeof d.weeks!=='object'){toast('El archivo no es una copia de Mesociclo');return}
  if(verOf(d)>COPY_V||verOf(d.cfg)>CFG_V||Object.keys(d.weeks).some(k=>verOf(d.weeks[k])>WEEK_V)){toast('Esta copia es de una versión más nueva de la app. Recarga la página y vuelve a probar.');return}
  const c=sanitizeCfg(d.cfg);if(!c){toast('El archivo no es una copia de Mesociclo');return}
  const ws=sanitizeWeeks(d.weeks),ks=Object.keys(ws),n=ks.length;
  /* carreras que hay ahora en esas semanas y que la copia no trae */
  const miss=[];ks.forEach(k=>{const w=state.weeks[k];if(w)w.days.forEach((x,i)=>{const have=new Set((ws[k].days[i].ses||[]).map(s=>s.id));runsOf(x).forEach(s=>{if(!have.has(s.id))miss.push([k,i,s])})})});
  const go=keep=>{
    const run=state.cfg.run;state.cfg=c;if(!d.cfg.run)c.run=run; /* una copia antigua no lleva zonas ni plantillas: se quedan las de ahora */
    markDirty('cfg');ks.forEach(k=>{state.weeks[k]=ws[k];markDirty(k)});
    if(keep)miss.forEach(m=>mutSes(m[0],m[1],l=>{l.push(m[2])}));
    closeSheet();toast('Copia restaurada');render()};
  const m=miss.length,cs=m===1?'1 carrera':m+' carreras';
  openSheet({t:'confirm',title:'Restaurar copia',text:'Se sustituyen el catálogo, las rutinas y los ajustes, y las '+n+' semanas de la copia. Las semanas que no estén en la copia se conservan.'+(m?' En esas semanas tienes '+cs+' que la copia no incluye.':''),actions:(m
    ?[{l:'Restaurar y conservar '+(m===1?'la carrera':'las carreras'),fn:()=>go(true)},{l:'Restaurar y borrar '+(m===1?'esa carrera':'esas '+cs),danger:1,fn:()=>go(false)}]
    :[{l:'Restaurar',danger:1,fn:()=>go(false)}]).concat([{l:'Cancelar',alt:1,fn:closeSheet}])});
}

/* arranque: abrir la app no escribe nada; las migraciones se hacen al leer (validacion.js) */
function boot(){
  store.booted=true;
  const h=(location.hash||'').slice(1);if(TABS.some(t=>t[0]===h))ui.tab=h;
  render();restoreDraft();
  /* la copia previa se hace al llegar los datos del servidor (startCloud) o, sin conexión, con lo que haya aquí */
  if(store.mode==='local')prepare();else setTimeout(prepare,3000);
}
