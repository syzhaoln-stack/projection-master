import {strFromU8,unzlibSync} from 'three/addons/libs/fflate.module.js';
import {defaults,devices} from './profiles.js';
import cards from './cases.json' with {type:'json'};

export const caseTopics=[
  {label:'支撑方式',heading:'关掉支撑，能省下多少？',
   detail:'例 5-1 的孔轴水平，层高 0.20 mm。看孔顶和筒身下缘有多大跨度，再看两种支撑从哪里开始。',
   ids:['baseline','grid-tree','no-support'],names:['普通支撑','树状支撑','关闭支撑'],colors:['#326fe8','#00a38b','#8393ad'],
   answer:'普通改树状，本次少用 '+(cards.baseline.grams-cards['grid-tree'].grams).toFixed(2)+' g，但用时略长。关掉支撑后孔顶仍有下垂风险。'},
  {label:'层高',heading:'层高减小，用时和耗材怎样变？',
   detail:'同一个支座、同一个方向。固定 0.4 mm 喷嘴、普通支撑、3 圈外壁和 15% 填充，只改变层高。',
   ids:['layer12','baseline','layer28'],names:['0.12 mm','0.20 mm','0.28 mm'],colors:['#326fe8','#00a38b','#8393ad'],
   answer:'精细档的挤出高度更多，用时更长。支撑接口、顶底层和填充随层高重新计算，克数不一定成比例。'},
  {label:'合页与滑轮',heading:'哪一处支撑最难清理？',
   detail:'先对照同一套合页的普通和树状支撑，旋转查看轴套端面。再单独观察定滑轮的耳板孔和轮槽。',
   ids:['hinge','hinge-tree','pulley'],names:['合页 · 普通','合页 · 树状','滑轮 · 普通'],colors:['#326fe8','#00a38b','#8393ad'],
   answer:'留意轴套端面上的支撑底脚。更少的耗材也可能留下影响 0.45 mm 间隙的支撑痕。滑轮结构不同，不能用它判断支撑优劣。'}
];

export function recordedConfig(id){
  if(!Object.hasOwn(cards,id))throw new Error('找不到该切片案例。');
  return {...structuredClone(defaults),...cards[id].options};
}
// Price does not affect geometry or sliced paths. Hand-marked supports do.
export function hingeRecording(gap,cfg){
  if(gap!==.30||cfg.marks?.length)return null;
  const id=cfg.support==='tree'?'hinge-tree':'hinge';
  return Object.entries(recordedConfig(id)).every(
    ([k,v])=>k==='marks'||k==='price'||cfg[k]===v)?id:null;
}
export function recordedSource(id){
  if(!Object.hasOwn(cards,id))throw new Error('找不到该切片案例。');
  const {part}=cards[id];
  return part==='textbook51'?{type:'example',id:part}:{type:'kit',key:part,id:'tray'};
}
export function decodeRecording(id,part,bytes){
  if(!Object.hasOwn(cards,id))throw new Error('找不到该切片案例。');
  const meta=cards[id];
  if(Math.abs(meta.volume-part.mesh.volume)>.01||meta.size.some((v,i)=>Math.abs(v-part.mesh.size[i])>.005)){
    throw new Error('案例与现有模型版本不同，请重新生成示例。');
  }
  const {layers,bounds,summary}=JSON.parse(strFromU8(unzlibSync(bytes)));
  if(summary.layers!==meta.total||summary.grams!==meta.grams||summary.time!==meta.time){
    throw new Error('案例数据不完整，请更新网页。');
  }
  return {bounds,summary,local:true,recorded:id,
    origin:devices[meta.options.device].bed.slice(0,2).map(n=>n/2),
    layers:layers.map(([z,order,...tracks])=>({z,order:Uint8Array.from(order),
      paths:tracks.map(xy=>Float32Array.from(xy,x=>x/1000))}))};
}
export async function loadRecording(id,part){
  const response=await fetch('./cases/'+id+'.plz');
  if(!response.ok)throw new Error('预录案例缺失，请检查网页资源。');
  return decodeRecording(id,part,new Uint8Array(await response.arrayBuffer()));
}
export const lessonLaunch=`<a class="launch-course" href="?lesson=hinge" target="_blank" rel="noopener">
  <span><b>合页项目课</b><small>选孔、排盘、看支撑，最后亲手装起来</small></span><strong>开始 8 步体验 →</strong></a>`;
export function caseChooser(s){
 const selected=s.topic||0,topic=caseTopics[selected];
 const max=Math.max(...topic.ids.map(id=>cards[id].grams));
 return `${lessonLaunch}<div class="segment case-tabs">${caseTopics.map((item,i)=>`<button type="button" data-action="case-tab" data-i="${i}" class="${selected===i?'chosen':''}" aria-pressed="${selected===i}">${item.label}</button>`).join('')}</div>
   <section class="case-lesson"><h3>${topic.heading}</h3><p>${topic.detail}</p>
   <div class="case-table">
     ${topic.ids.map((id,i)=>{
       const c=cards[id];
       return `<button type="button" data-action="watch-case" data-id="${id}">
        <span><b>${topic.names[i]}</b><small>${c.supportLayers?c.supportLayers+' 个高度有支撑':'未生成支撑'}</small></span>
        <span><strong>${c.grams.toFixed(2)} g</strong><i><em style="width:${c.grams/max*100}%;background:${topic.colors[i]}"></em></i></span>
        <span>${c.time}<small>${s.paths?.recorded===id?'当前案例':'查看路径 →'}</small></span></button>`;
     }).join('')}
   </div><details><summary>课堂讲解</summary><p>${topic.answer}</p></details></section>
   <p class="desc">点一行载入该案例的模型、工艺和预录路径。采用 PrusaSlicer 2.9.8 通用配置，PLA 耗材，未使用厂商机型预设。数值来自切片器，实物结果需另行验证。</p>
   ${s.returnCase?'<button type="button" data-action="return-case" class="plain-wide">回到原来的方案</button>':''}`;
}
