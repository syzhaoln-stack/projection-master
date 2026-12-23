import {axisReading,remainingWall} from './cut-plan.js';
import {explainSurface} from './face-map.js';
import {names,views} from './projection.js';
import {labels,onOff,projection} from '../tutor/context.js';
import {readingPictures} from '../tutor/pictures.js';
import {textOf} from '../tutor/registry.js';

const appearance={line:'积聚为线',true:'反映实形',short:'缩小形',curve:'轮廓曲线',surface:'曲面投影',part:'构件投影'};
export function faceRows(face){
  if(!face?.views)return [];
  return views.map(view=>[names[view],appearance[face.views[view]?.kind]]);
}
export function readingCard({root,scene,state,part,number,item,count,chapterMode,custom,practice,answer,revealed,next}){
  const {selection,focus,active,drill,cut,surface}=state;
  const face=cut?.after?cut.patch:surface;
  const title=labels(part?.figure,part?.name);
  const step=`第 ${number+1} / ${count} 步 · ${item.name}`;
  const rows=[['章节',part?.chapter?'第 '+part.chapter+' 章':''],['图样',focus?names[focus]+'放大':'第一角画法 · 三图对照'],
    ['观察方向',names[active]],['虚线',onOff(state.hidden)],['加粗',onOff(state.strike)]];
  const key='read:'+part?.id+':'+number;
  const card={title,key,step,rows,projection,capture:state.source?()=>readingPictures(scene,root):null};
  if(!state.source)return {...card,step:'正在载入 · '+step};
  if(cut){
    const wall=remainingWall(cut.id,cut.values);
    return {...card,key:key+':'+cut.id+':'+cut.after,step:labels(textOf(root,'.rd-cut-count'),cut.title,cut.after?'切后预览':'移动切刀'),
      goal:textOf(root,'[data-cut-advice]') || cut.hint,selection:face?.name||cut.title,
      detail:face?explainSurface(face):'黄色为待切材料，虚线框为切刀。可拖黄色手柄、图中黄区或调滑杆。',
      rows:[['原步骤',step],['刀具状态',cut.after?'已预览，尚未确认切除':'正在调节，尚未切除'],
        ...cut.axes.map(axis=>[axis.label,axisReading(axis,cut.values[axis.id])+'（本次初值 '+axisReading(axis,cut.initial[axis.id])+'）']),
        ['余厚',wall?.text],['下一操作',cut.after?'继续调刀 / 确认切除':'看切后 / '+cut.action],...faceRows(face),...rows],
      suggestions:cut.after?['新形成的面投影在哪里？','确认切除前要核对什么？','这次调整改变了哪些线？']:
        ['我该往哪边拖切刀？','按现在的刀位会切掉哪里？','怎样用另两张图核对位置？']};
  }
  if(drill)return {...card,key:key+':drill:'+drill.target+':'+!!drill.done,
    step:labels('在'+names[drill.target]+'里找 P 点',drill.done?'已核对':'待定位'),goal:textOf(root,'.rd-explain p'),challenge:!drill.done,
    rows:[['原步骤',step],['尝试次数',drill.mistakes],['已标点',drill.guess?'是':'否'],...rows],
    capture:drill.done?card.capture:null};
  if(practice && !custom){
    const done=answer===item.answer||revealed;
    return {...card,key:key+':practice:'+done,step:labels(step,done?'讲评':'想一想'),goal:item.question,challenge:!done,
      rows:[['备选',item.options.join(' / ')],['我的选择',answer===null?'未选择':item.options[answer]],['讲评',done?item.why:''],...rows]};
  }
  const point=selection?.point;
  return {...card,step:labels(step,face?.kind==='feature'?'观察构件':face?'观察面':''),
    goal:textOf(root,'.rd-explain p')||item.look,
    selection:face?.name||(selection?.kind==='edge'?'棱上 P 点':selection?'表面 P 点':''),
    detail:face?explainSurface(face):'',
    rows:[...faceRows(face),['取点坐标',!face && Array.isArray(point)?'模型坐标 ('+point.map(n=>Number(n.toFixed(2))).join(', ')+')':''],
      ['本步可用切刀',chapterMode?next?.title:''],['模型状态',custom?'已按学生操作更新':'教材模型'],...rows],
    suggestions:face?['这个面在三张图里分别是什么形状？','为什么有的方向只剩一条线？','怎么判断这部分是否被挡住？']:
      ['这一步先看哪里？',next?'怎么移动这一步的切刀？':'怎样在另外两张图里找同一个点？','这里为什么画虚线？']};
}
