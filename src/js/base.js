/* ============================ constantes ============================ */
const TYPES=['Pierna','Brazo','Torso','Full Body','Hyrox','Descanso'];
const TRAIN=['Pierna','Brazo','Torso','Full Body','Hyrox'];
const TCLS={Pierna:'pierna',Brazo:'brazo',Torso:'torso','Full Body':'fb',Hyrox:'hyrox',Descanso:'rest'};
const TABB={Pierna:'PIE',Brazo:'BRA',Torso:'TOR','Full Body':'FB',Hyrox:'HYR',Descanso:'—'};
const GROUPS=['Pectoral','Espalda','Bíceps','Tríceps','Hombro','Pierna'];
const GCLS={Pectoral:'pec',Espalda:'esp','Bíceps':'bic','Tríceps':'tri',Hombro:'hom',Pierna:'pie'};
const DOW=['L','M','X','J','V','S','D'];
const DOWN=['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'];
const METRICS={ton:{n:'Tonelaje',u:'kg'},reps:{n:'Reps',u:''},sets:{n:'Series',u:''},st:{n:'Stress',u:''}};
const LS_KEY='mesociclo.v1';
/* carrera: nombre y abreviatura de cada tipo, y tipos de bloque */
const RUNS={rodaje:['Rodaje suave','ROD'],larga:['Tirada larga','LAR'],umbral:['Umbral','UMB'],intervalos:['Intervalos','INT'],
  cuestas:['Cuestas','CUE'],competicion:['Competición','COM'],libre:['Libre','LIB']};
const RUNK=Object.keys(RUNS),RCOL='var(--t-run)';
const BLK={cal:'Calentamiento',con:'Continuo',rep:'Repeticiones',vc:'Vuelta a la calma'};
/* momento del día: nombre y orden */
const MOM={am:'Mañana','':'Sin hora',pm:'Tarde'},MOMR={am:0,'':1,pm:2};

/* ============================ utilidades ============================ */
const $=(s,el)=>(el||document).querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clone=o=>JSON.parse(JSON.stringify(o));
const pad=n=>String(n).padStart(2,'0');
const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const parse=s=>{const a=s.split('-').map(Number);return new Date(a[0],a[1]-1,a[2])};
const addDays=(k,n)=>{const d=parse(k);d.setDate(d.getDate()+n);return iso(d)};
const mondayKey=d=>{const x=new Date(d);x.setDate(x.getDate()-((x.getDay()+6)%7));return iso(x)};
const todayIdx=()=>(new Date().getDay()+6)%7;
const isoWeek=k=>{const d=parse(k);d.setDate(d.getDate()+3);const y=d.getFullYear();const j=new Date(y,0,4);return 1+Math.round(((d-j)/864e5-3+((j.getDay()+6)%7))/7)};
const fD=(k,o)=>parse(k).toLocaleDateString('es-ES',o);
const fShort=k=>fD(k,{day:'numeric',month:'short'}).replace('.','');
const fMonth=m=>{const d=parse(m+'-01');const s=d.toLocaleDateString('es-ES',{month:'long',year:'numeric'});return s.charAt(0).toUpperCase()+s.slice(1)};
const f0=v=>Math.round(v).toLocaleString('es-ES');
const f1=v=>(Math.round(v*10)/10).toLocaleString('es-ES',{minimumFractionDigits:0,maximumFractionDigits:1});
const f2=v=>(Math.round(v*100)/100).toLocaleString('es-ES',{minimumFractionDigits:0,maximumFractionDigits:2});
const has=v=>v!==''&&v!=null&&!isNaN(+v);
const nz=v=>has(v)?+v:0;
const fTime=s=>{s=Math.round(nz(s));if(!s)return'';return Math.floor(s/60)+':'+pad(s%60)};
/* 5:30 · 1:05:30 · 330 (segundos). Un tercer hueco vacío («1:05:») se ignora. */
const pTime=t=>{t=String(t).trim();if(!t)return'';if(t.indexOf(':')>-1){const p=t.split(':').slice(0,3);if(p.length===3&&!p[2].trim())p.pop();const v=p.reduce((s,x)=>s*60+(+x||0),0);return v>0?v:''}const v=+t.replace(',','.');return isFinite(v)&&v>0?Math.round(v):''};
/* con horas solo cuando hacen falta: 39:12 · 1:05:30 */
const fDur=s=>{s=Math.round(nz(s));const h=Math.floor(s/3600);return h?h+':'+pad(Math.floor(s%3600/60))+':'+pad(s%60):Math.floor(s/60)+':'+pad(s%60)};
/* casillas: se escribe y se lee con coma decimal; pNum da null si no es un número */
const fIn=v=>has(v)?String(+v).replace('.',','):'';
const pNum=s=>{const r=String(s).trim().replace(',','.');if(r==='')return'';const n=Number(r);return isFinite(n)?n:null};
const gcol=g=>'var(--g-'+(GCLS[g]||'pie')+')';
const tcol=t=>'var(--t-'+(TCLS[t]||'rest')+')';

/* ============================ iconos ============================ */
const IC={
  l:'<path d="M15 5l-7 7 7 7"/>',r:'<path d="M9 5l7 7-7 7"/>',plus:'<path d="M12 5v14M5 12h14"/>',
  chk:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',dots:'<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
  dn:'<path d="M6 9l6 6 6-6"/>',up:'<path d="M6 15l6-6 6 6"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4"/>',
  cal:'<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  grid:'<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  chart:'<path d="M4 19V5M4 19h16"/><path d="M8 15l4-5 3 3 4-6"/>',
  lib:'<path d="M5 6h14M5 12h14M5 18h9"/>',
  trend:'<path d="M4 17l5-6 4 4 7-9"/><path d="M15 6h5v5"/>',
  dl:'<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
  edit:'<path d="M5 19l1-4L16 5l3 3L9 18z"/>',
  play:'<path d="M8 5.5l10 6.5-10 6.5z"/>',
  note:'<path d="M6 4h12v16H6zM9 8.5h6M9 12h6M9 15.5h3"/>',
  link:'<path d="M10 7H8a5 5 0 000 10h2M14 7h2a5 5 0 010 10h-2M8.5 12h7"/>',
  swap:'<path d="M5 9h13M15 6l3 3-3 3M19 15H6M9 12l-3 3 3 3"/>',
  rec:'<circle cx="12" cy="9" r="5"/><path d="M8.8 13.2L7.5 20l4.5-2.5L16.5 20l-1.3-6.8"/>'
};
const ic=n=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+IC[n]+'</svg>';

