/* exportar */
async function exportCsv(){
  const rows=[['fecha','semana','dia','tipo','ejercicio','grupo','serie','kg','reps','rpe','rir','metros','tiempo_s','hecho','tonelaje_kg']];
  Object.keys(state.weeks).sort().forEach(k=>state.weeks[k].days.forEach((d,i)=>{
    if(d.type==='Descanso')return;
    dayRows(d).forEach(r=>{const e=exOf(r.ex);r.s.forEach((t,j)=>{if(!setValid(t,e))return;
      rows.push([addDays(k,i),isoWeek(k),DOWN[i],d.type,e?e.name:'',e?e.group:'',j+1,t.kg,t.reps,t.rpe,t.rir,t.dist,t.time,t.done?1:0,e&&e.kind!=='dist'?Math.round(nz(t.kg)*nz(t.reps)*10)/10:0])})});
  }));
  if(rows.length===1){toast('Aún no hay series que exportar');return}
  const cell=c=>{let v=String(c==null?'':c);if(typeof c==='string'&&/^[=+\-@\t\r]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"'};
  const csv='﻿'+rows.map(r=>r.map(cell).join(',')).join('\n');
  const r=await saveFile('mesociclo.csv',csv,'text/csv');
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
async function exportJson(){
  const r=await saveFile('mesociclo-copia-'+iso(new Date())+'.json',JSON.stringify({app:'mesociclo',v:1,cfg:state.cfg,weeks:state.weeks}),'application/json');
  if(r===true)toast('Copia guardada');else if(r===false)toast('No se pudo guardar la copia');
}
function importJsonText(txt){
  let d=null;try{d=JSON.parse(txt)}catch(e){}
  const c=d&&typeof d==='object'&&d.app==='mesociclo'?sanitizeCfg(d.cfg):null;
  if(!c||!d.weeks||typeof d.weeks!=='object'){toast('El archivo no es una copia de Mesociclo');return}
  const ws=sanitizeWeeks(d.weeks),n=Object.keys(ws).length;
  openSheet({t:'confirm',title:'Restaurar copia',text:'Se sustituyen el catálogo, las rutinas y los ajustes, y las '+n+' semanas de la copia. Las semanas que no estén en la copia se conservan.',actions:[
    {l:'Restaurar',danger:1,fn:()=>{
      state.cfg=c;migrate(state.cfg);markDirty('cfg');
      Object.keys(ws).forEach(k=>{state.weeks[k]=ws[k];markDirty(k)});
      closeSheet();toast('Copia restaurada');render()}},
    {l:'Cancelar',alt:1,fn:closeSheet}]});
}

/* arranque */
function migrate(c){
  let ch=false;
  c.exercises.forEach(e=>{if(e.load===undefined){e.load=e.kind==='dist'?/sled|farmers|sandbag/i.test(e.name):true;ch=true}});
  c.exercises.forEach(e=>{if(e.run===undefined){e.run=e.kind==='dist'&&/carrera|running|correr/i.test(e.name);ch=true}});
  if(c.v<3){if(JSON.stringify(c.defaultWeek)===JSON.stringify(['Pierna','Brazo','Descanso','Torso','Full Body','Descanso','Descanso']))c.defaultWeek=['Descanso','Descanso','Descanso','Descanso','Descanso','Descanso','Descanso'];c.v=3;ch=true}
  return ch;
}
function boot(){
  Object.keys(state.weeks).forEach(k=>{if(fixWeek(state.weeks[k]))markDirty(k)});
  if(migrate(state.cfg))markDirty('cfg');
  const h=(location.hash||'').slice(1);if(TABS.some(t=>t[0]===h))ui.tab=h;
  render();
}
