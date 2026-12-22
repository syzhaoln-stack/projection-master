import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {strFromU8,unzlibSync} from 'three/addons/libs/fflate.module.js';
import {dimensions,fitNotice} from './dimensions.js';
import {models,meta,assemblyOrder} from './catalog.js';
import {prepareMesh,orient} from '../print/geometry.js';

function entry(id,g,pivot=[0,0,0]){
  g.computeBoundingBox();g.computeBoundingSphere();
  const center=g.boundingBox.getCenter(new T.Vector3());
  const dims=g.boundingBox.getSize(new T.Vector3()).toArray();
  if(!g.getAttribute('normal'))g.computeVertexNormals();
  return {...meta[id],g,dims,center,pivot:new T.Vector3(...pivot)};
}
function modelData(key,parts,mechanism){
  const config=models[key];
  const steps=assemblyOrder(key,mechanism);
  if(parts.size!==config.count)throw new Error('模型零件不完整。');
  for(const part of [config.base,...steps.map(s=>s.key)]){
    if(!parts.has(part)||!meta[part])throw new Error('缺少装配位置 '+part);
  }
  return {key,...config,steps,parts,mechanism,ids:[config.base,...steps.map(s=>s.key)]};
}
export function decodeSimple(key,bytes,gap){
  const fit=dimensions(key,gap);
  const raw=JSON.parse(strFromU8(unzlibSync(bytes)));
  const parts=new Map();
  for(const [id,part] of Object.entries(raw)){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(part.vertices,3));
    geometry.setIndex(part.triangles);
    // OCCT splits normals on analytic face boundaries.
    geometry.computeVertexNormals();
    parts.set(id,entry(id,geometry));
  }
  const data=modelData(key,parts,null);
  const moving=parts.get(key==='hinge'?'right_leaf':'axle');
  moving.tip=moving.tip.replace(/单边径向间隙 [\d.]+ mm/,'单边径向间隙 '+fit.gap.toFixed(2)+' mm');
  if(key==='hinge')data.limit='两片平展时为 0°，演示中最多向内折转 105°。销轴不会自动锁紧。先试打配合样件。';
  return {...data,fit,limit:fitNotice(fit)+data.limit};
}
export async function decodeVise(bytes,mechanism){
  const gltf=await new GLTFLoader().parseAsync(bytes,'');
  gltf.scene.updateMatrixWorld(true);
  const parts=new Map();
  for(const id of Object.values(mechanism.groups).flat()){
    const object=gltf.scene.getObjectByName('PART_'+id.toUpperCase());
    if(!object?.geometry)throw new Error('虎钳原始文件缺少 '+id);
    const origin=object.getWorldPosition(new T.Vector3()).multiplyScalar(1000);
    // Bake GLB transforms exactly once, then animate in Y-up millimetres.
    const g=object.geometry.clone().applyMatrix4(object.matrixWorld).scale(1000,1000,1000);
    parts.set(id,entry(id,g,origin.toArray()));
  }
  gltf.scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
  return modelData('vice',parts,mechanism);
}
async function local(path){
  const r=await fetch(path);
  if(!r.ok)throw new Error('本地模型文件缺失，请重新构建。');
  return r;
}
export async function fetchAssembly(key,gap){
  if(key==='vice'){
    const base='./assets/vice-lab/assets/';
    const [bytes,mechanism]=await Promise.all([
      local(base+'虎钳_assembled.glb').then(r=>r.arrayBuffer()),
      local(base+'mechanism.json').then(r=>r.json())
    ]);
    return decodeVise(bytes,mechanism);
  }
  if(key!=='hinge'&&key!=='pulley')throw new Error('未知装配体。');
  return decodeSimple(key,new Uint8Array(await (await local('./assembly/'+key+dimensions(key,gap).suffix+'.bin')).arrayBuffer()),gap);
}
export function printable(data,key){
  if(data.key==='vice')throw new Error('虎钳用于机构教学，请从合页或定滑轮选择可试制的零件。');
  const item=data.parts.get(key);
  const geometry=item.g.clone().rotateX(Math.PI/2);
  const mesh=prepareMesh(geometry.attributes.position.array,geometry.index?.array);
  geometry.dispose();
  const settings={
    left_leaf:['base','轴孔竖直，检查上轴套下缘和横向安装孔。页片直立，建议加 4 mm 底边并检查附着。'],
    right_leaf:['base','轴孔竖直，给中轴套下方留出支撑。检查横向安装孔和底边附着，先做试配。'],
    hinge_pin:['flip','销头朝下，检查细长轴的附着和弯曲。此摆放层间抗弯能力有限。'],
    clevis:['base','底座朝下，检查两侧耳板的横向孔顶。轴颈配合余量先试打确认。'],
    wheel:['back','让孔轴竖直，观察轮槽两侧悬垂和端面凹台，必要时补支撑。'],
    axle:['front','让较大的轴头朝下，核对轴尾槽台阶与层间强度。用于无载演示。'],
    stop_clip:['back','平放打印，检查 1.4 mm 片厚与槽宽。止动片无弹性锁紧。']
  };
  return {type:'assembly',part:{id:'assembly',assembly:data.key,gap:data.fit.gap,component:key,mesh,figure:data.title+' · 原创教具',
    name:item.name,defaultPose:settings[key][0],note:settings[key][1],
    dimensionStatus:'按毫米从装配坐标转换。'+settings[key][1]+' '+data.limit}};
}

// The position and the range of each component remain separate in a 3MF.
// Keep 14 mm between bounding boxes, leaving 6 mm after a pair of 4 mm brims.
export function tray(data){
  if(!['hinge','pulley'].includes(data.key))throw new Error('只有原创教具支持整套试制。');
  const layout=data.key==='hinge'
    ? [['left_leaf','right_leaf','hinge_pin']]
    : [['clevis','wheel'],['axle','stop_clip']];
  const rows=layout.map(ids=>ids.map(id=>{
    const {part}=printable(data,id);
    return {...part,mesh:orient(part.mesh,part.defaultPose)};
  }));
  const gap=14,verts=[],faces=[],items=[];
  let y=0;
  for(const row of rows){
    const width=row.reduce((s,p)=>s+p.mesh.size[0]+gap,-gap);
    const height=Math.max(...row.map(p=>p.mesh.size[1]));
    let x=-width/2;
    for(const p of row){
      const {v,t,size}=p.mesh,start=verts.length/3,offset=faces.length/3;
      const cx=x+size[0]/2,cy=y+height/2;
      for(let i=0;i<v.length;i+=3)verts.push(v[i]+cx,v[i+1]+cy,v[i+2]);
      for(const n of t)faces.push(n+start);
      items.push({id:p.component,name:p.name,size,pose:p.defaultPose,start,offset,
        vertices:v.length/3,faces:t.length/3,note:p.note});
      x+=size[0]+gap;
    }
    y+=height+gap;
  }
  const mesh=prepareMesh(verts,faces);
  if(!mesh.health.closed||mesh.health.shells!==items.length||mesh.v.length!==verts.length||
      mesh.t.length!==faces.length)throw new Error('排盘后网格有异常，请改用单件试制。');
  const tip='按原大分件摆放，各件外廓相距至少 14 mm。3MF 保留零件名和独立对象。请在目标切片器核对底边、支撑与可拆空间。';
  return {type:'assembly',part:{id:'assembly',assembly:data.key,gap:data.fit.gap,component:'tray',items,mesh,
    name:data.title+' · 整套试制',figure:items.length+' 件同盘 · 原创教具',
    defaultPose:'base',note:tip,dimensionStatus:tip+' '+data.limit}};
}
export async function fromKit(key,id='tray',gap){
  if(!['hinge','pulley'].includes(key))throw new Error('未知试制套件。');
  const data=await fetchAssembly(key,gap);
  if(!data.parts.has(id)&&id!=='tray')throw new Error('套件中没有此零件。');
  return id==='tray'?tray(data).part:printable(data,id).part;
}
