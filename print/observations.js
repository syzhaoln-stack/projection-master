// Keep only measured numbers and a small vocabulary. Never trust a read-back
// record's markup, cached fit assessment or computed deviations.
import {clearances,dimensions} from '../assembly/dimensions.js';
import {devices,materials} from './profiles.js';
import {specimenLog,feelOptions} from './fit.js';

const key=dia=>'mechanical:fit:'+dia+':v2';
const signature=c=>[c.device,c.surface,c.material,c.nozzle,c.layer,c.plate,c.temp,c.walls,
  c.fill,c.speed,c.brim,c.spin,c.support,c.threshold,c.plateOnly].join('|');
export const referenceIndex=(dia,gap)=>clearances.includes(gap)?clearances.indexOf(gap):dia===6?1:2;
export function referenceText(dia,gap){
  const d=dimensions(dia===6?'hinge':'pulley',gap);
  return (dia===6?'合页':'滑轮')+' Ø'+d.bore.toFixed(2)+' · 单边 '+d.gap.toFixed(2)+' mm';
}
export function observations(record,dia){
  const clean=(n,max)=>Number.isFinite(n)&&n>0&&n<=max?n:null;
  const measurements=[0,1,2].map(i=>clean(record?.measuredMm?.[i],9999));
  const t=record?.trial?.diameter===dia?record?.trial:null;
  const trial={axis:clean(t?.actualPin,20),holes:[],feel:[]};
  for(let i=0;i<4;i++){
    const row=t?.slots?.[i];
    trial.holes[i]=clean(row?.measured,20);
    trial.feel[i]=feelOptions.includes(row?.feel)?row.feel:'';
  }
  return {trial,measurements};
}
function stored(dia){
  try{return JSON.parse(localStorage.getItem(key(dia)));}catch{return null;}
}
export function loadTrial(dia,cfg){
  const r=stored(dia);
  return observations(r?.signature===signature(cfg)?r:null,dia).trial;
}
export function saveTrial(dia,cfg,data){
  const {axis,holes,feel}=data;
  const trial=specimenLog(dia,axis,holes,feel);
  const empty=!trial.actualPin&&!trial.slots.some(q=>q.measured||q.feel);
  try{
    if(empty){
      if(stored(dia)?.signature===signature(cfg))localStorage.removeItem(key(dia));
    }else{
      localStorage.setItem(key(dia),JSON.stringify({
        signature:signature(cfg),device:cfg.device,material:cfg.material,layer:cfg.layer,trial
      }));
    }
    return true;
  }catch{return false;}
}
export function fitResult(dia,gap){
  const rec=stored(dia);
  if(!rec||!Object.hasOwn(devices,rec.device)||!Object.hasOwn(materials,rec.material)||!Number.isFinite(rec.layer))return '';
  const data=observations(rec,dia).trial;
  const row=specimenLog(dia,data.axis,data.holes,data.feel).slots[referenceIndex(dia,gap)];
  if(row.radial==null&&!row.feel)return '';
  const source=devices[rec.device].name+' · '+materials[rec.material].name+' · '+rec.layer.toFixed(2)+' mm';
  const warning=row.radial!=null&&row.radial<=0||['无法插入','偏紧'].includes(row.feel);
  return source+' 上次试配　'+[row.radial==null?'':'实测单边 '+row.radial.toFixed(3)+' mm',row.feel].filter(Boolean).join(' · ')+
    (warning?'。有干涉风险，请复查孔轴偏差。':'。')+(dia===8?'仅对照竖孔。':'');
}
export function renderTrial(root,s){
  const $=q=>root.querySelector(q),t=s.trial;
  const value=el=>el.checkValidity()?el.valueAsNumber:null;
  t.axis=value($('[data-test-axis]'));
  for(let i=0;i<4;i++){
    t.holes[i]=value($('[data-hole="'+i+'"]'));
    t.feel[i]=$('[data-feel="'+i+'"]').value;
  }
  const log=specimenLog(s.part.specimen,t.axis,t.holes,t.feel);
  const delta=n=>'偏差 '+(n>0?'+':'')+n.toFixed(2)+' mm';
  $('[data-axis-delta]').textContent=log.actualPin?delta(log.actualPin-log.diameter):'';
  log.slots.forEach((q,i)=>{
    const el=$('[data-gap="'+i+'"]');
    el.textContent=q.radial==null?'待实测':q.radial.toFixed(3)+' mm';
    el.classList.toggle('waiting',q.radial==null);
    el.classList.toggle('tight',q.radial!=null&&q.radial<=0);
    $('[data-hole-delta="'+i+'"]').textContent=q.measured?delta(q.measured-q.diameter):'';
  });
  const ok=saveTrial(log.diameter,s.cfg,t);
  $('[data-trial-status]').textContent=root.querySelector('.fit-record input:invalid,[data-test-axis]:invalid')
    ?'请输入 0.01 到 20 mm 的实际读数，保留两位小数。'
    :ok?'本机按轴径保留最近一组记录。更换工艺后请重新测量。':'仅本页临时保留，请下载 CSV。';
}
