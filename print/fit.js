// Shared drawing and lesson data for the two clearance specimens (mm).
// Each hole is defined by its radial clearance, not a diameter increment.
import {clearances} from '../assembly/dimensions.js';
export {clearances};
export const feelOptions=['','无法插入','偏紧','顺滑','偏松'];
export const testAxes=[6,8];
export const slots=diameter=>clearances.map((gap,i)=>({
  gap,diameter:+(diameter+gap*2).toFixed(2),dots:i+1,x:-22.5+15*i,y:2.6
}));
export const specimenName=dia=>'孔轴配合试样 · Ø'+dia;
export const noteFor=dia=>'轴径 '+dia+' mm，1 至 4 个凹点分别对应孔径 '+slots(dia).map(q=>q.diameter.toFixed(2)).join('、')+' mm。名义单边径向间隙分别是 0.20、0.30、0.35、0.40 mm。试板与销轴分开打印在同一盘。';
export function specimenLog(dia,actual,holes,fit){
 const valid=n=>typeof n==='number'&&Number.isFinite(n)&&n>0&&n<=20;
 const axis=valid(actual)?actual:null;
 return {
   pinDeviation:axis?+(axis-dia).toFixed(4):null,
   diameter:dia,actualPin:axis,
   slots:slots(dia).map((d,i)=>{
     const hole=valid(holes?.[i])?holes[i]:null;
     return {...d,measured:hole,holeDeviation:hole?+(hole-d.diameter).toFixed(4):null,radial:hole&&axis?+((hole-axis)/2).toFixed(4):null,feel:feelOptions.includes(fit?.[i])?fit[i]:''};
   })
 };
}
export function specimenCsv(record){
 const {trial:r,settings:c}=record;
 const rows=[['机型','示例耗材','喷嘴直径 mm','层高 mm','试孔凹点','名义单边间隙 mm','名义孔径 mm','实测孔径 mm',
 '孔偏差 mm','名义轴径 mm','实测轴径 mm','轴偏差 mm','实测单边间隙 mm','试插结果']];
 for(const d of r.slots)rows.push([record.device,record.material,c.nozzle,c.layer,d.dots,d.gap,d.diameter,d.measured,
 d.holeDeviation,r.diameter,r.actualPin,r.pinDeviation,d.radial,d.feel]);
 return '\uFEFF'+rows.map(row=>row.map(value=>String(value??'')).join(',')).join('\r\n');
}
