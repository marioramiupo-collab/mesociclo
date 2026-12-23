/* ============================ mutaciones ============================ */
function mutDay(wk,di,fn){const w=ensureWeek(wk),d=w.days[di];if(!d.rows)d.rows=routineRows(d.type);fn(d,w);markDirty(wk)}
function setType(wk,di,type){
  const w=ensureWeek(wk),d=w.days[di];
  const data=d.rows&&d.rows.some(r=>!isBlank(r));
  if(!data){d.type=type;d.rows=null;markDirty(wk);render();return}
  openSheet({t:'confirm',title:'Cambiar a '+type,text:'Este día ya tiene datos. ¿Qué hago con ellos?',actions:[
    {l:'Cambiar y borrar datos',danger:1,fn:()=>{d.type=type;d.rows=null;markDirty(wk);closeSheet();render()}},
    {l:'Cambiar tipo y conservar mis filas',fn:()=>{d.type=type;markDirty(wk);closeSheet();render()}},
    {l:'Cancelar',alt:1,fn:closeSheet}]});
}
function syncDay(wk,di){
  let added=0;
  mutDay(wk,di,d=>{const have=new Set(d.rows.map(r=>r.ex));routineRows(d.type).forEach(r=>{if(!have.has(r.ex)){d.rows.push(r);added++}})});
  toast(added?('Añadidos '+added+' ejercicios de la rutina'):'Ya tiene todos los de la rutina');render();
}
function copyWeek(src,dst,pct){
  const s=getWeek(src),w={days:s.days.map(d=>({type:d.type,rows:d.type==='Descanso'?null:dayRows(d).map(r=>{
    const c=clone(r);
    c.s.forEach(t=>{t.done=false;if(pct&&has(t.kg)&&+t.kg>0)t.kg=Math.round(+t.kg*(1+pct/100)*2)/2});
    return c})}))};
  state.weeks[dst]=w;markDirty(dst);
}

