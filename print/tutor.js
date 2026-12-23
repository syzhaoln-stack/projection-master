import {brands,devices} from './profiles.js';
import {recordFor,comparisonRows} from './files.js';
import {plans} from '../reading/bracket.js';
import {labels,onOff,localIdentity} from '../tutor/context.js';
import {textOf} from '../tutor/registry.js';

const goals=[
  '核对机型、材料和零件朝向，检查接触面、尺寸、喷嘴与层高。',
  '检查朝下的悬垂面，先看支撑能否落地，再看打印后能否拆除。',
  '沿层观察轮廓、孔口和支撑的变化，核对预览来源。',
  '核对尺寸、工艺和路径来源。几何文件还需在目标切片器中复核。'
];
const suggestions=[
  ['这个摆放方向合适吗？','这台机器的层高怎么选？','这个零件哪里可能需要支撑？'],
  ['按现在的摆放，哪里需要支撑？','怎么手动增加支撑？','哪些支撑可能不好拆？'],
  ['这一层要检查什么？','这是真实切片还是估算？','怎样看出孔顶能否成形？'],
  ['导出前还要检查什么？','该选 STL 还是 3MF？','怎样核对实际耗材？']
];

// Original bore axis = Y. poseAxes[2] is the signed source axis mapped
// to build Z. Spin around build Z cannot turn a horizontal bore vertical.
export function boreEvidence(info) {
  const plan=plans.find(p=>p.id===info.id);
  if(!plan)return '';
  const axis=info.poseAxes[2],factor=info.settings.scale*info.sourceUnitMm/100;
  const mm=v=>Number((factor*v).toFixed(3));
  const basic=`原件圆孔沿 Y 轴贯通。当前比例下孔径 Ø${mm(plan.bore)} mm，原件外弧与孔顶的径向余厚约 ${mm(plan.roof)} mm。`;
  if(Math.abs(axis)===2)return basic+'当前孔轴与成层方向平行，圆孔逐层叠出，不存在水平圆孔的孔顶封合。另查外形的朝下面。';
  const center=({1:plan.x,'-1':plan.length-plan.x,3:plan.h,'-3':plan.height-plan.h})[axis];
  return basic+`当前孔轴水平。自平台沿成层方向，孔中心高约 ${mm(center)} mm。孔内壁上半圈朝下（Z 约 ${mm(center)}–${mm(center+plan.bore/2)} mm），越靠近孔顶越需检查悬垂和封合。下半圈内壁朝上。是否加支撑要核对切片的逐层路径。`;
}
export function printCard(s,root,modalKey,steps,modes){
  const info=recordFor(s),{settings:c}=info;
  const path=s.mode==='paths',layer=path||s.mode==='layers';
  const custom=['file','modified'].includes(info.id);
  const external=s.paths&&!s.paths.local&&!s.paths.recorded;
  const source=custom?localIdentity(s.part):info.id;
  const pathKey=external?localIdentity(s.paths):s.paths?.recorded;
  const part=info.id==='file'?'导入的模型':info.model;
  const activeBrand=modalKey==='devices'?brands[s.brand]?.name:'';
  const title='3D 打印 · '+part;
  const issue=s.check.errors.concat(s.check.warnings);
  const step=`第 ${s.step+1} / 4 步 · ${steps[s.step]} · ${modes[s.mode][0]}`+(layer?' · 第 '+s.layer+' 层':'');
  const printer=devices[c.device];
  const baseKey=labels('print',source,pathKey,s.step,s.mode,modalKey);
  const privateSource=info.id==='file'||external;
  if(modalKey==='challenge'){
    const options={base:'A 底面朝下',front:'B 正面朝下',tie:'两者相近'};
    const stage=s.answer?'核对预测':'先预测';
    return {area:'print',privateSource,title,step:'课堂挑战 · '+stage,key:baseKey+':'+stage,
      challenge:!s.answer,goal:'保持设备和尺寸不变，哪个方向的悬垂投影更小？',
      rows:[['可选方向',Object.values(options).join(' / ')],['判断依据','先想象悬空的截面在哪里出现，再看下面是否有材料承托。'],
        ['悬垂阈值',c.threshold+'°'],['我的选择',options[s.answer]||'尚未选择'],
        ...(s.answer?[0,2].map((index,i)=>{
          const pose=s.poses[index];
          return [i?options.front:options.base,`悬垂投影 ${pose.area.toFixed(1)} mm²，平台接触 ${pose.contact.toFixed(1)} mm²`];
        }):[])],
      suggestions:s.answer?['两种摆放的差别在哪里？','悬垂少就一定更稳吗？','怎么用切片来复核？']:
        ['我应该先观察哪个方向？','怎样判断一个面是否悬空？','给我一个提示，先别说答案']};
  }
  const changes=[];
  if(modalKey==='compare' && s.pin){
    const current=new Map(comparisonRows(info).slice(1));
    for(const [label,previous] of comparisonRows(s.pin).slice(1)){
      if(current.has(label)&&current.get(label)!==previous)changes.push([label+'变化',previous+' → '+current.get(label)]);
    }
    if(!changes.length)changes.push(['比较结果','保存和当前的工艺参数一致']);
  }
  const rows=[
    ...changes,['浏览品牌',activeBrand],['成形空间',printer.bed.join(' × ')+' mm'],
    ['当前路径',info.slice?.source||'未载入切片路径，仅教学估算'],
    ['层位',layer?textOf(root,'[data-level]'):''],['逐线查看',path&&s.byLine?'第 '+s.line+' 段':''],
    ['孔轴与成层',boreEvidence(info)],['检查提示',issue.join('。')],
    ...comparisonRows(info).slice(1),
    ['支撑标记',`增加 ${c.marks.filter(m=>m.add).length} 处，屏蔽 ${c.marks.filter(m=>!m.add).length} 处`],
    ['手动操作',s.brush?s.brush==='add'?'正在添加支撑':'正在屏蔽支撑':''],
    ['透视',onOff(s.xray)],['实测外廓',info.measuredMm?.some(x=>x>0)?info.measuredMm.map(x=>x>0?x:'未测').join(' × ')+' mm':'']
  ];
  return {area:'print',privateSource,key:baseKey,title,step,goal:goals[s.step],rows,
    guidance:'仅用于教学试制。区分摆放朝向与原始三视图。以当前成层方向判断悬垂，不提供开机指令、机床代码或承力保证。外部路径可能与工件不匹配。',
    suggestions:modalKey==='compare'?['这两套方案改变了哪些参数？','怎样核对耗材的变化？','如何做单变量比较？']:modalKey==='devices'?['我正在看哪个品牌，已选哪台机器？','这台机器放得下吗？','选机型要核对哪些参数？']:suggestions[s.step]};
}
