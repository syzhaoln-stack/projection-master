import {meta} from './catalog.js';
import {opLabel,poseLabel} from './ui.js';
import {labels,onOff} from '../tutor/context.js';
import {textOf} from '../tutor/registry.js';

export function assemblyCard(s,root){
  const {data,mode,preview,step,choices,installed,history}=s;
  const names=ids=>[...ids].map(id=>meta[id]?.name).filter(Boolean).join('、');
  const moving=mode==='build'||mode==='take';
  const action=mode==='take'?'拆卸':'装配';
  const current=preview||mode==='operate'?null:mode==='inspect'?s.selected:step?.key;
  const part=data.parts.get(current);
  const number=Math.min(history.length+1,data.steps.length);
  const teaching=s.cut?'虎钳纵剖 · 螺旋传动':data.operation.name;
  const caption=preview?'分解观察':mode==='operate'?teaching:mode==='inspect'?'零件观察':
    s.complete?action+'完成':`${action} · 第 ${number} / ${data.steps.length} 步`;
  const goal=preview?'移动分解滑块，辨认各件的装配位置。':
    mode==='operate'?data.description:textOf(root,'.asm-instruction p')||part?.tip||data.description;
  const rows=[
    ['机构',data.principle],['基准件',meta[data.base].name],['总件数',data.count+' 件'],
    ['当前组成',moving&&!preview?'已安装 '+names(installed):mode==='inspect'?'单件观察':preview?'分解示意，保留原进度':'整机演示'],
    ['已完成'+action,moving?names(history):''],['当前可'+action,moving&&!preview?names(choices):''],
    ['动作',s.busy?`暂停在 ${Math.round(100*s.progress)}% · ${poseLabel(s)}`:''],
    ['分解程度',preview?Math.round(s.exploded*100)+'%':''],
    ['尺寸',part?.dims?part.dims.map(v=>Number(v.toFixed(2))).join(' × ')+' mm':''],
    ['运动状态',mode==='operate'?opLabel(s).join(' · '):''],
    ['配合',data.fit?`孔径 ${data.fit.bore.toFixed(2)} mm · 单边径向间隙 ${data.fit.gap.toFixed(2)} mm`:''],
    ['引导轨迹',moving?onOff(s.trace):''],['剖切',onOff(s.cut)],['透视',onOff(s.xray)]
  ];
  const suggestions=preview?['怎么判断装配顺序？','哪两个零件要同轴？','先找哪一个基准件？']:
    mode==='operate'?['我转动时，哪些零件在动？','怎么验证运动方向？','当前数值代表什么？']:
    mode==='inspect'?['这个零件有什么用？','它和哪一个零件配合？','怎么从外形判断安装方向？']:
    s.complete?['怎么验证装配是否正确？','能帮我回顾一下顺序吗？','这里为什么要留间隙？']:
    ['这一步怎么'+(mode==='take'?'拆下来？':'装上去？'),'为什么要按这个顺序？','怎么判断已经对准了？'];
  return {area:'assembly',key:`assembly:${data.key}:${mode}:${current||caption}`,title:'装配实验 · '+data.title,
    step:labels(caption,part?.name),goal,selection:part?.name,detail:part?.tip,rows,
    suggestions,guidance:'仅为教学模型的运动与装配示意，未作承力或实物干涉认证。'};
}
