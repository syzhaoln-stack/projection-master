import {registerTutor,textOf} from './registry.js';
import {photo,pictures} from './pictures.js';

export function connectVice(getDocument) {
  const stop=()=>{
    const doc=getDocument();
    doc?.querySelector('#autoDemoButton[aria-pressed=true]')?.click();
  };
  registerTutor(()=>{
    const doc=getDocument();
    if(!doc)return;
    const app=doc.getElementById('app');
    const mode=app?.dataset.mode;
    if(!mode)return {key:'vice-loading',title:'原版虎钳',step:'载入模型'};
    const value=id=>textOf(app,'#'+id);
    const disassemble=mode==='disassemble',inspect=mode==='inspect';
    const step=disassemble?value('stepNumber')+' · '+value('stepTitle'):inspect?'自由取件':'夹紧原理';
    const canvas=doc.querySelector('#canvasHost canvas');
    const capture=canvas?()=>pictures(()=>new Promise(resolve=>{
      doc.defaultView.requestAnimationFrame(()=>{
        try{resolve(photo(canvas,'当前虎钳与所选零件'));}catch{resolve(null);}
      });
    })):null;
    return {key:'vice:'+mode+':'+(disassemble?value('stepNumber'):value('selectedLabel')),
      title:'原版虎钳 · 拆装实验',step,selection:value('selectedLabel'),
      detail:value('selectedRole'),goal:disassemble?value('stepHint'):inspect?'选择零件，观察它与邻件的配合及取出方向。':'从丝杠方头端看，顺时针夹紧。丝杠原位转动，丝杠每转一圈，螺母与活动钳身移动 4 mm。',
      rows:[['约束',value('selectedConstraint')],['状态',value('selectedState')],
        ['钳口开度',mode==='operate'?value('gapValue'):''],['相对转数',mode==='operate'?value('turnValue'):'']],
      capture,suggestions:disassemble?['这一步怎么拆？','沿哪个方向移动？','装回去要先对准哪里？']:
        ['这个零件起什么作用？','转一圈后钳口会怎么变？','哪些零件一起运动？']};
  },{priority:28,pause:stop});
}
