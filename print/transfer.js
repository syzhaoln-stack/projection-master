import {prepareMesh,POSES} from './geometry.js';
import {partFromSource,examples,getExample} from './files.js';
import {defaults,devices,materials,surfaces,nozzlePresets,supportNames,layerRange} from './profiles.js';
import {archiveEntries} from './archive.js';
import {strFromU8} from 'three/addons/libs/fflate.module.js';
import {noteFor,specimenName,testAxes} from './fit.js';
import {unzlibSync} from 'three/addons/libs/fflate.module.js';
import {getModelExtension} from '../model-import.js';

export async function meshKey(mesh){
 const data=new Float64Array(mesh.v.length+mesh.t.length);
 data.set(mesh.v);data.set(mesh.t,mesh.v.length);
 if(!globalThis.crypto?.subtle)return '';
 const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',data));
 return Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('');
}
function fromGeometry(geometry,name,extension,unit=1){
 if(!geometry?.attributes?.position)throw new Error('模型中没有三角面。');
 const meter=['glb','gltf'].includes(extension)&&!geometry.userData.printZUp;
 if(meter) geometry.rotateX(Math.PI/2);
 const unitChoice=['obj','stl'].includes(extension);
 const mesh=prepareMesh(geometry.attributes.position.array,geometry.index?.array,meter?1000:unit);
 return {id:'file',name,figure:extension.toUpperCase()+' 本地文件',mesh,unitChoice,
  dimensionStatus:unitChoice?'文件不含可靠单位，请核对外廓。默认每单位为 1 mm。':meter?'按 glTF 米制转换为毫米，Y 向上转为 Z 向上。':'文件尺寸统一为毫米，按 Z 向上展示。'};
}
export async function importPart(file){
 if(!file || file.size>32*1024*1024)throw new Error('请先将模型简化至 32 MB 以内。');
 const {parseModelData,extractGeometryFromParsed}=await import('../geometry-import.js');
 const ext=getModelExtension(file.name);
 const data=ext==='obj'?await file.text():await file.arrayBuffer();
 let geom,factor=1;
 if(ext==='3mf'){
   const {ThreeMFLoader}=await import('three/addons/loaders/3MFLoader.js');
   const models=archiveEntries(new Uint8Array(data)).filter(f=>/\.model$/i.test(f.name));
   if(models.length!==1)throw new Error('请使用含单个模型文件的基础 3MF，已切片的单盘请从“切片”载入。');
   const xml=strFromU8(models[0].read());
   const key=xml.match(/<model\b[^>]*\bunit=["'](\w+)["']/i)?.[1]?.toLowerCase()||'millimeter';
   factor={micron:.001,millimeter:1,centimeter:10,inch:25.4,foot:304.8,meter:1000}[key];
   if(!Number.isFinite(factor))throw new Error('无法识别 3MF 单位。');
   geom=extractGeometryFromParsed(new ThreeMFLoader().parse(data));
 }else geom=await parseModelData(data,ext);
 try{return fromGeometry(geom,file.name,ext,factor);}finally{geom?.dispose();}
}
async function trialPart(p,selection){
 // Use the same adaptation on both sides of a comparison, including
 // the printing allowance for the tangency in the textbook bracket.
 let source=selection.source;
 if(p.id==='textbook51'){
   const {auditLessonWithExactKernel}=await import('../replicad-kernel-client.js');
   source=await auditLessonWithExactKernel({...selection.payload,printCopy:true});
 }
 return partFromSource(p,source);
}
export async function acceptSelection(selection){
 if(selection.type==='kit'){
   const {fromKit}=await import('../assembly/parts.js');
   return fromKit(selection.key,selection.id,selection.gap);
 }
 if(selection.type==='specimen'){
   const dia=selection.diameter;
   if(!testAxes.includes(dia))throw new Error('试样轴径不在当前范围内。');
   const source=await fetch('./specimens/'+dia+'.bin');
   if(!source.ok)throw new Error('请更新教材资源后再试。');
   const {vertices,triangles,items}=JSON.parse(strFromU8(unzlibSync(new Uint8Array(await source.arrayBuffer()))));
   return {id:'fit'+dia,reference:selection.gap,items,specimen:dia,name:specimenName(dia),figure:'配合实验 · 直立销轴',
     dimensionStatus:noteFor(dia),note:'每个试孔按凹点数识别。保持原比例、轴线与平台垂直。',mesh:prepareMesh(vertices,triangles)};
 }
 if(selection.type==='example')return getExample(examples.some(p=>p.id===selection.id)?selection.id:'textbook51');
 if(selection.type==='compound'){
   const p=examples.find(item=>item.lessonId===selection.payload.lessonId);
   if(!p)throw new Error('该组合体尚无可试制的实体。');
   const current=await trialPart(p,selection);
   const before=selection.before?await trialPart(p,selection.before):null;
   const trial=selection.trial;
   const suffix=trial==='after'?'试切副本':trial==='before'?'切前原件':'当前步骤';
   return {...current,id:'modified',sourceId:p.id,trial,before,studyInk:selection.studyInk,
     name:p.name+' · '+suffix,parametersUsed:selection.payload};
 }
 if(selection.type==='geometry')return fromGeometry(selection.geometry,selection.name,selection.extension);
 if(selection.type==='assembly')return selection.part;
 throw new Error('不支持的几何来源。');
}
export function validateRecord(record,part){
 if(record?.format!=='mechanical-print-lab/1' || !record.settings || record.id!==part.id)throw new Error('请先载入生成此方案的原始零件。');
 if(!record.sourceKey||record.sourceKey!==part.key)throw new Error('原始网格与工艺单不一致，请使用同一版本的模型。');
 const raw=record.settings, c=structuredClone(defaults);
 if(Array.isArray(raw)||[raw.device,raw.material,raw.pose,raw.support].some(v=>typeof v!=='string')||typeof raw.plateOnly!=='boolean')throw new Error('方案结构无效。');
 if(!Object.hasOwn(devices,raw.device)||!Object.hasOwn(materials,raw.material)
    ||!Object.hasOwn(supportNames,raw.support)||!POSES.some(p=>p.id===raw.pose)||
    !devices[raw.device].nozzles.includes(raw.nozzle)||!nozzlePresets[raw.nozzle])throw new Error('设备、喷嘴或摆放参数无效。');
 if(raw.surface!==undefined){
   if(typeof raw.surface!=='string'||!Object.hasOwn(surfaces,raw.surface))throw new Error('打印板配置无效。');
   c.surface=raw.surface;
 }
 for(const k of ['device','material','pose','support','nozzle'])c[k]=raw[k];
 const ranges={fill:[0,100],layer:layerRange(c),scale:[.1,2000],brim:[0,20],temp:[150,350],plate:[0,150],
  speed:[5,250],price:[0,2000],walls:[1,10],spin:[0,3],threshold:[15,75]};
 for(const [k,[min,max]] of Object.entries(ranges)){
   if(!Number.isFinite(raw[k])||raw[k]<min||raw[k]>max||
     (!['scale','layer','brim'].includes(k)&&!Number.isInteger(raw[k])))throw new Error('方案内存在超出范围的参数。');
   const quant=k==='layer'?100:k==='scale'?10:k==='brim'?2:1;
   if(Math.abs(raw[k]*quant-Math.round(raw[k]*quant))>1e-6)throw new Error('参数精度不符。');
   c[k]=raw[k];
 }
 if(![1,10,25.4,1000].includes(raw.unit)||(!part.unitChoice&&raw.unit!==1))throw new Error('方案单位与原件不符。');
 c.unit=raw.unit;c.plateOnly=raw.plateOnly===true;
 if(part.items&&(c.pose!=='base'||c.scale!==100))throw new Error('多件排盘的方向与比例不符。');
 if(!Array.isArray(raw.marks)||raw.marks.length>100)throw new Error('支撑标记数量无效。');
 c.marks=raw.marks.map(({x,y,z,radius,add,face})=>{
   if(![x,y,z,radius,face].every(Number.isFinite)||!(radius>0&&radius<1e5) || !Number.isInteger(face)||face<0||face>=part.mesh.t.length/3)throw new Error('标记与模型表面不匹配。');
   return {x,y,z,radius,add:add===true,face};
 });
 return c;
}
