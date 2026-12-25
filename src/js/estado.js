/* ============================ datos por defecto (tu Excel) ============================ */
function defaultCfg(){
  const ex=[];let n=0;const id={};
  const add=(name,types,group,kind,load)=>{const e='e'+(++n);ex.push({id:e,name:name,types:types,group:group,kind:kind||'fuerza',load:kind==='dist'?!!load:true,run:kind==='dist'&&/carrera/i.test(name)});id[name]=e;return e};
  const pierna=[
    add('Power clean',['Pierna'],'Pierna'),
    add('SkiErg',['Pierna','Hyrox'],'Espalda','dist'),
    add('Lunges con peso',['Pierna'],'Pierna'),
    add('Peso muerto',['Pierna'],'Pierna'),
    add('Elevación de gemelo',['Pierna'],'Pierna'),
    add('Elevación de sóleo',['Pierna'],'Pierna'),
    add('Curl de isquios',['Pierna'],'Pierna')];
  const brazo=[
    add('Curl de bíceps con mancuerna',['Brazo','Torso'],'Bíceps'),
    add('Elevaciones laterales',['Brazo','Torso'],'Hombro'),
    add('Extensión de tríceps',['Brazo','Torso'],'Tríceps'),
    add('Elevaciones frontales',['Brazo','Torso'],'Hombro'),
    add('Curl de bíceps en polea',['Brazo','Torso'],'Bíceps'),
    add('Tríceps katana',['Brazo','Torso'],'Tríceps'),
    add('Curl martillo',['Brazo','Torso'],'Bíceps')];
  const torso=[
    add('Press banca',['Torso'],'Pectoral'),
    add('Remo máquina PM',['Torso'],'Espalda'),
    add('Dominadas lastradas',['Torso'],'Espalda'),
    add('Press inclinado',['Torso'],'Pectoral'),
    add('Cruces de poleas',['Torso'],'Pectoral'),
    add('Remo en polea',['Torso'],'Espalda'),
    add('Jalón al pecho',['Torso'],'Espalda')];
  const run=add('Carrera 1 km',['Hyrox'],'Pierna','dist');
  const sk=id['SkiErg'];
  const push=add('Sled Push',['Hyrox'],'Pierna','dist',true);
  const pull=add('Sled Pull',['Hyrox'],'Espalda','dist',true);
  const bbj=add('Burpee Broad Jumps',['Hyrox'],'Pierna','dist');
  const row=add('Remo ergómetro (RowErg)',['Hyrox'],'Espalda','dist');
  const farm=add('Farmers Carry',['Hyrox'],'Espalda','dist',true);
  const sand=add('Sandbag Lunges',['Hyrox'],'Pierna','dist',true);
  const wall=add('Wall Balls',['Hyrox'],'Pierna');
  add('BikeErg',['Hyrox'],'Pierna','dist');
  return {
    v:CFG_V,exercises:ex,
    routines:{Pierna:pierna.slice(),Brazo:brazo.slice(),Torso:torso.concat(brazo),'Full Body':pierna.concat(brazo,torso),
      Hyrox:[run,sk,run,push,run,pull,run,bbj,run,row,run,farm,run,sand,run,wall]},
    landmarks:{Pectoral:[8,14,22],Espalda:[8,16,25],'Bíceps':[8,16,26],'Tríceps':[6,12,18],Hombro:[8,16,26],Pierna:[8,14,20]},
    rts:[[0,0.5],[7,0.67],[8,0.8],[9,1],[10,1.33]],
    defaultWeek:['Descanso','Descanso','Descanso','Descanso','Descanso','Descanso','Descanso'],
    mode:'planned',
    /* carrera: las zonas empiezan vacías a propósito, solo valen las que escribas tú */
    run:{zones:{pace:[],hr:[]},tpl:[]},
    /* al entrenar: los descansos también empiezan vacíos */
    gym:{rest:'',son:true,vib:true,luz:false,esc:'rpe',ex:{}},
    blk:clone(BLK0)
  };
}

/* ============================ estado ============================ */
const state={cfg:null,weeks:{},ver:0,
  ui:{tab:'hoy',wk:mondayKey(new Date()),di:todayIdx(),sid:null,month:null,exTab:'cat',q:'',fType:'Todos',
      prog:{view:'sem',metric:'ton',range:12,hidden:{}},sheet:null}};
const ui=state.ui;
ui.plan={mode:'open',brush:'Pierna',src:null};
ui.prg={open:{run:true,vol:false,load:false},rm:'dist',vm:'ton',lm:'tot',range:12,hidden:{}};
/* raw: texto de cada documento tal como está guardado · old: cuáles siguen en el formato antiguo · bad: cuáles no se pueden leer
   base: contenido guardado de cada día y su hora, para saber cuáles cambian
   Con cuenta de Google (pendientes.js): held: lo apartado para subir · text: ese mismo registro, como está en el dispositivo
   at: hora con la que está guardado cada texto de raw · odd: documentos de los que ha llegado uno con una hora anterior
   late: textos de la cuenta que esperan a que se deje de escribir
   busy: documentos que se están subiendo · blind: guardados que van por la cola del SDK · waiting: quien espera a que esté todo subido
   kept: textos originales que ya están en una copia previa · safe: están todos (o no hace falta) y se puede escribir
   newer: hay datos de una versión más nueva */
const store={mode:'none',db:null,uid:null,appRef:null,weeksRef:null,timers:{},dirty:{},queue:Promise.resolve(),unsub:[],srv:{cfg:false,weeks:false},
  raw:{},old:{},bad:{},base:{},kept:{},seen:false,booted:false,safe:false,nocopy:false,newer:false,
  held:{},text:{},at:{},odd:{},late:{},busy:{},blind:0,waiting:[],redraw:false,tries:0,retry:0,offT:0};

const exOf=id=>state.cfg.exercises.find(e=>e.id===id);
const blankSet=()=>({kg:'',reps:'',rpe:'',rir:'',dist:'',time:'',done:false});
const blankRow=id=>({ex:id,s:[blankSet()]});
const setEmpty=t=>!has(t.kg)&&!has(t.reps)&&!has(t.rpe)&&!has(t.rir)&&!has(t.dist)&&!has(t.time)&&!t.done;
const isBlank=r=>r.s.every(setEmpty);
/* valores de una serie, sin el ✓ */
const VAL=['kg','reps','rpe','rir','dist','time'];
const setValid=(t,e)=>e&&e.kind==='dist'?(nz(t.dist)>0||nz(t.time)>0):nz(t.reps)>0;
function fixWeek(w){let ch=false;w.days.forEach(d=>{if(!d.rows)return;d.rows.forEach(r=>{if(Array.isArray(r.s))return;ch=true;
  const n=Math.max(1,Math.round(nz(r.sets)));r.s=[];
  for(let k=0;k<n;k++)r.s.push({kg:r.kg===undefined?'':r.kg,reps:r.reps===undefined?'':r.reps,rpe:r.rpe===undefined?'':r.rpe,rir:r.rir===undefined?'':r.rir,dist:r.dist===undefined?'':r.dist,time:r.time===undefined?'':r.time,done:!!r.done});
  ['sets','kg','reps','rpe','rir','dist','time','done'].forEach(k=>delete r[k])})});return ch}
const routineRows=t=>(state.cfg.routines[t]||[]).filter(exOf).map(blankRow);
const virtualWeek=()=>({days:state.cfg.defaultWeek.map(t=>({type:t,rows:null}))});
const getWeek=k=>state.weeks[k]||virtualWeek();
const ensureWeek=k=>{if(!state.weeks[k])state.weeks[k]=virtualWeek();return state.weeks[k]};
const dayRows=d=>d.rows||routineRows(d.type);

/* Sesiones de un día. La primera de gimnasio vive donde siempre, en day.type y day.rows; day.ses guarda el
   orden, el momento y las demás sesiones. La entrada «g» solo señala a type/rows, y un día sin ses se lee
   como hasta ahora: así las semanas antiguas no cambian y la versión anterior puede seguir leyendo el gimnasio. */
const newId=()=>'c'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const sesOf=d=>{const l=Array.isArray(d.ses)?d.ses:[];
  if(d.type==='Descanso')return l.filter(s=>s.id!=='g');
  return l.some(s=>s.id==='g')?l:[{id:'g',k:'gym',mom:''}].concat(l)};
const sesById=(d,id)=>sesOf(d).find(s=>s.id===id);
const runsOf=d=>(d.ses||[]).filter(s=>s.k==='run');
/* objetos con type y rows: el propio día para «g» y la sesión para un segundo gimnasio */
const gymBox=(d,id)=>!id||id==='g'?d:(d.ses||[]).find(s=>s.id===id&&s.k==='gym');
const gymsOf=d=>(d.type==='Descanso'?[]:[d]).concat((d.ses||[]).filter(s=>s.k==='gym'&&s.id!=='g'));
/* deja la lista ordenada por momento; si solo queda el gimnasio, sin hora, previsión ni registro, el día no necesita ses */
function setSes(d,l){
  l=l.map((s,i)=>[s,i]).sort((a,b)=>MOMR[a[0].mom]-MOMR[b[0].mom]||a[1]-b[1]).map(x=>x[0]);
  if(l.length&&!(l.length===1&&l[0].id==='g'&&!l[0].mom&&!gymSet(l[0])))d.ses=l;else delete d.ses;
}
const sesName=(d,s)=>s.k==='run'?RUNS[s.tipo][0]:s.id==='g'?d.type:s.type;
const sesCol=(d,s)=>s.k==='run'?RCOL:tcol(s.id==='g'?d.type:s.type);
const sesAbb=(d,s)=>s.k==='run'?RUNS[s.tipo][1]:TABB[s.id==='g'?d.type:s.type];
/* sesión elegida del día que se está viendo */
const curSes=d=>{const l=sesOf(d);return l.find(s=>s.id===ui.sid)||l[0]||null};
function pts(rpe){const t=state.cfg.rts.slice().sort((a,b)=>a[0]-b[0]);let p=t[0]?t[0][1]:0.5;t.forEach(x=>{if(rpe>=x[0])p=x[1]});return p}
const showEx=(e,type)=>type==='Full Body'||!e.types||!e.types.length||e.types.indexOf(type)>-1;

