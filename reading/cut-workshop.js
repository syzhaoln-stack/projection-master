import {cutterPreview} from './cutter-model.js';
import {axisReading,axisValue,newSurface,snapValue,remainingWall,cutHint,alignHole} from './cut-plan.js';
import {faceBook,explainSurface} from './face-map.js';
import {namePick} from './face-lessons.js';
import {drawingFrames,names} from './projection.js';

function previewFrames(source,draft){
 const frames=drawingFrames(source);
 const {id}=draft;
 const pad=id==='cut-slot'?{x:Math.max(2,5*draft.length-9),y:1,z:3}:
   id==='cut-q'?{x:1,y:5.5,z:3}:id==='cut-p'?{x:1,y:1,z:1}:
   id==='cut-iii'||id==='cut-iv'?{x:0,y:2.8,z:1}: {x:0,y:0,z:1};
 return Object.fromEntries(Object.entries(frames).map(([v,item])=>{
    const pw=v==='side'?pad.y:pad.x,ph=v==='top'?pad.y:pad.z;
    const [x,y,w,h]=item.frame;
    return [v,{frame:[x-pw,y-ph,w+pw*2,h+ph*2]}];
 }));
}
export function cutSurface(source,draft){
 const book=faceBook(source?.renderMesh?.faces);
 const sample=newSurface(draft.id,draft.values);
 if(!book||!sample)return null;
 let hit=book.nearest(sample);
 if(draft.id==='cut-slot'&&hit?.distance>.04){
   const roof=book.groups.find(g=>g.normal?.[2]<-.9999&&Math.abs(g.center[2]-10.5)<.02);
   if(roof)hit={group:roof,point:roof.point,distance:0};
 }
 if(!hit||hit.distance>.04)return null;
 return namePick({...book.select(hit.group),point:hit.point},[{group:hit.group,name:draft.face}]);
}

export function createWorkshop({root,scene,sheet,state,tool,compound,notice,setLink,returnToBook,advanceCut}){
 const $=s=>root.querySelector(s);
 let scheduled=0,preview;
 function open(plan){
   if(!plan||state.cut||!state.source)return;
   const d=state.cut={...plan,after:false,revision:0,initial:{...plan.values},
     before:{focus:state.focus,active:state.active,surface:state.surface,selection:state.selection,guides:state.guides}};
   state.focus='';state.active='';state.guides='off';state.surface=null;state.selection=null;
   d.frames=previewFrames(state.source,d);
   root.classList.add('rd-cutting');root.classList.remove('rd-has-face');
   scene().highlight(null);
   d.change=change;d.flush=flush;
   preview=cutterPreview(state.source.renderMesh.faces);
   scene().aimed(d.direction);
   refreshImage();
   controls();paper();setLink();
 }
 function release(){
   const d=state.cut;
   if(!d)return;
   cancelAnimationFrame(scheduled);scheduled=0;
   preview?.dispose();preview=null;
   scene().showCut(null,null);
   if(d.after)scene().attach(state.source);
   state.cut=null;
   root.classList.remove('rd-cutting','rd-cut-after','rd-cut-busy');
   root.removeAttribute('data-cut');
   $('.rd-navline').classList.remove('adjusting');
   Object.assign(state,d.before);
   return d;
 }
 function cancel(){
   const d=release();
   if(d)returnToBook();
 }
 function refreshImage(){
   scheduled=0;
   const d=state.cut;
   if(!d||d.after)return;
   d.image=preview.make(d.id,d.values,d.length);
   scene().showCut(d,d.image);
   sheet.updateTool();
 }
 function flush(){
   if(!scheduled)return;
   cancelAnimationFrame(scheduled);
   refreshImage();
 }
 function change(values,drag=false){
   const d=state.cut;
   if(!d||d.after||d.busy)return;
   let changed=false;
   for(const [id,v] of Object.entries(values)){
      const axis=d.axes.find(a=>a.id===id);
      if(!axis)continue;
      const value=alignHole(d,axis,snapValue(axis,v,d.def.defaults[id],drag),drag);
      if(d.values[id]!==value){d.values[id]=value;changed=true;}
   }
   if(!changed)return;
   d.revision++;d.checked=null;
   sync();
   if(!scheduled)scheduled=requestAnimationFrame(refreshImage);
 }
 function sync(){
   const d=state.cut;
   if(!d)return;
   const standard=d.axes.every(axis=>Math.abs(d.values[axis.id]-d.def.defaults[axis.id])<1e-7);
   const wall=remainingWall(d.id,d.values);
   const advice=$('[data-cut-advice]');
   if(advice&&!d.after&&!wall){
     advice.textContent=cutHint(d);advice.classList.remove('thin-wall');
   }
   if(advice&&wall){
     advice.textContent=wall.warning||!d.after&&(!standard||d.id==='bore')?wall.text:
       d.after&&d.patch?explainSurface(d.patch):d.hint;
     advice.classList.toggle('thin-wall',wall.warning);
     advice.dataset.wallMm=wall.least;
     const note=$('.cut-note');
     if(note)note.textContent=wall.warning?'可点“继续调刀”移回孔心。相切位置只供观察。':wall.text;
   }
   const badge=$('[data-cut-status]');
   if(badge)badge.textContent=standard?'教材位置':'已移动';
   for(const axis of d.axes){
     const el=$('[data-cut-axis="'+axis.id+'"]');
     if(!el)continue;
     el.value=String(d.values[axis.id]);
     el.style.setProperty('--fill',((d.values[axis.id]-axis.min)/(axis.max-axis.min)*100)+'%');
     const text=axisReading(axis,d.values[axis.id]);
     el.setAttribute('aria-valuetext',text);
     const numeric=el.closest('.rd-cut-field').querySelector('[data-cut-number]');
     if(numeric!==d.editing?.el)numeric.value=String(axisValue(axis,d.values[axis.id]));
   }
   const num=$('.rd-cut-main');
   if(num&&d.after)num.textContent='切后预览';
 }
 function field(axis){
   const {id,label,min,max}=axis;
   const unit=id==='angleDeg'?'°':'mm';
   const step=id==='angleDeg'?'any':axis.step;
   const low=axisValue(axis,min),high=axisValue(axis,max);
   return `<div class="rd-cut-field"><label for="cut-range-${id}">${label}</label>
     <span class="rd-readout"><input type="text" data-cut-number="${id}" maxlength="12"
       inputmode="${low<0?'text':'decimal'}" autocomplete="off" spellcheck="false"
       aria-label="输入${label}（${unit}）" title="点击输入，范围 ${low} 至 ${high} ${unit}">${unit}</span>
     <input type="range" id="cut-range-${id}" data-cut-axis="${id}" min="${min}" max="${max}" step="${step}" aria-label="${label}"></div>`;
 }
 // Keyboard entry and pointer dragging share the same physical scale, limits
 // and stops. Preserve incomplete decimal strings until the field is committed.
 function editNumber(el,done){
   const d=state.cut,id=el.dataset.cutNumber;
   if(!d||d.busy||d.after||!id)return;
   const axis=d.axes.find(a=>a.id===id);
   const start=axisValue(axis,d.values[id]);
   const raw=el.value.trim().replace(/[，,。]/g,'.').replace(/[−－]/g,'-');
   const value=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)?Number(raw):NaN;
   const low=axisValue(axis,axis.min),high=axisValue(axis,axis.max);
   const invalid=!(value>=low&&value<=high);
   if(invalid&&!done){
     el.setAttribute('aria-invalid','true');
     d.invalid=axis;
     const advice=$('[data-cut-advice]');
     advice.textContent=axis.label+'范围为 '+axisReading(axis,axis.min)+' 至 '+axisReading(axis,axis.max)+'。';
     advice.classList.add('thin-wall');
     return;
   }
   el.removeAttribute('aria-invalid');
   d.invalid=null;
   if(invalid){
     if(d.editing)change({[id]:d.editing.initial});
     notice('请输入 '+axisReading(axis,axis.min)+' 至 '+axisReading(axis,axis.max)+'。已恢复原值。');
   }
   else if(value!==start)change({[id]:(value-axis.offset)/axis.scale});
   if(done){
     const next=axisValue(axis,d.values[id]);
     if(!invalid&&value!==next)notice('按调节步长取到 '+axisReading(axis,d.values[id])+'。');
     el.value=String(next);
   }
   sync();
 }
 root.addEventListener('pointerdown',e=>{
   // Do not turn a rejected entry into a cut at the old position.
   if(state.cut?.invalid&&e.target.closest('[data-r=cut-apply],[data-r=cut-preview]'))e.preventDefault();
   // A drag captures the pointer and cancels the default focus change.
   // Finish numeric input before the handle copies its starting position,
   // otherwise a later blur can silently overwrite the new position.
   if(e.target.closest('[data-tool-drag],.rd-cut-handle,.rd-canvas canvas,[data-cut-axis]'))
     state.cut?.editing?.el.blur();
 },true);
 root.addEventListener('focusin',e=>{
   const el=e.target;
   if(!el.dataset.cutNumber||!state.cut)return;
   state.cut.editing={el,initial:state.cut.values[el.dataset.cutNumber]};
   el.select();
 });
 root.addEventListener('focusout',e=>{
   const d=state.cut;
   if(!d||d.editing?.el!==e.target)return;
   editNumber(e.target,true);
   d.editing=null;
 });
 root.addEventListener('keydown',e=>{
   const d=state.cut,el=e.target,id=el.dataset.cutNumber;
   if(!id||!d||d.busy||!d.editing)return;
   const axis=d.axes.find(a=>a.id===id);
   if(['ArrowUp','ArrowDown'].includes(e.key)){
     e.preventDefault();
     change({[id]:d.values[id]+(e.key==='ArrowUp'?1:-1)*axis.step});
     el.value=String(axisValue(axis,d.values[id]));
     editNumber(el,false);
     el.select();return;
   }
   if(e.key!=='Enter'&&e.key!=='Escape')return;
   e.preventDefault();e.stopPropagation();
   if(e.key==='Escape'){
     change({[id]:d.editing.initial});
     el.value=String(axisValue(axis,d.values[id]));
   }
   el.blur();
 });
 function controls(){
   const d=state.cut;
   root.dataset.cut=d.id;
   root.classList.toggle('rd-cut-after',d.after);
   $('.rd-selection').innerHTML=d.after?
     `<div><i></i><b>${d.patch?.name||'切后形体'}</b></div>${tool('cut-back','继续调刀','back')}`:
     `<div><b>拖动切刀或图中黄区</b><small data-cut-status></small></div>${tool('cut-reset','复位','reset','',false,'恢复教材刀位')}`;
   const count=d.holes?'第 '+d.applied.length+' / 3 个孔':'第 '+d.nextIndex+' / 3 刀';
   $('.rd-lesson').innerHTML=`<div class="rd-cut-count">${count}</div>
      <div class="rd-instruction"><div class="rd-explain"><strong>${d.after?'切后预览 · '+(d.patch?.name||d.title):d.title}</strong>
         <p data-cut-advice>${d.after&&d.patch?explainSurface(d.patch):d.hint}</p></div></div>
      <div class="rd-steps">${tool('cut-stop','取消')}
      ${d.after?tool('cut-back','继续调刀','back'):tool('cut-preview','看切后','eye')}
      ${tool('cut-apply',d.after?'确认切除':d.action,'check')}</div>`;
   $('.rd-navline').innerHTML=d.after?'<span class="cut-note">绿色是新形成的面。确认后保留这次切除。</span>':
    `<div class="rd-cut-sliders" style="--count:${d.axes.length}">${d.axes.map(field).join('')}</div>`;
   sync();
 }
 function paper(){
   const d=state.cut;
   if(!d)return;
   const intro=d.after?'切后预览':'切刀投影';
   const count=d.holes?'孔 '+d.applied.length+'/3':'第 '+d.nextIndex+'/3 刀';
   $('.rd-tools').innerHTML=`<strong class="rd-cut-main">${state.focus?names[state.focus]:intro}<small class="cut-progress">${count}</small></strong>
     <span>${d.after?'新形成的面':'拖动图中黄区也能移刀'}</span><i></i>
     ${state.focus?tool('focus','三图对照','shrink',state.focus):''}
     ${tool('hide','虚线','','',state.hidden)}${tool('thick','加粗','','',state.strike)}`;
   scene().emphasize(state.strike);
   sheet.refresh({...state,evidence:'',source:d.after?d.checked.source:state.source,
     surface:d.after?d.patch:null,selection:null,guides:'off'});
 }
 function busy(on){
   const d=state.cut;
   if(!d)return;
   d.busy=on;root.classList.toggle('rd-cut-busy',on);
   for(const el of root.querySelectorAll('[data-cut-axis],[data-cut-number],[data-r=cut-apply],[data-r=cut-preview],[data-r=cut-reset]'))el.disabled=on;
   const target=$('[data-r=cut-apply] span');
   if(target)target.textContent=on?'正在核对…':d.after?'确认切除':d.action;
 }
 async function check(commit){
   const d=state.cut;
   if(!d||d.busy)return;
   if(d.invalid){d.editing?.el.select();return;}
   flush();
   if(!d.image.hit){notice('切刀没有碰到材料，试试复位。');return;}
   // Show the zero-thickness limit before a learner accepts the cut.
   if(commit&&!d.after&&remainingWall(d.id,d.values)?.warning)commit=false;
   busy(true);
   try{
     const proposal=d.checked||await compound.previewTeachingCut(d.id,d.values);
     if(state.cut!==d)return;
     d.checked=proposal;
     d.patch=cutSurface(proposal.source,d);
     if(commit){
       compound.commitTeachingCut(proposal);
       release();
       return advanceCut(d);
     }
     d.after=true;
     scene().showCut(null,null);
     scene().attach(proposal.source,true);
     scene().highlight(d.patch);
     if(d.patch)scene().presentFace(d.patch);
     controls();paper();
   }catch(error){
     if(state.cut===d)notice(error.message||'试切没有完成，请微调切刀后重试。');
   }finally{
     if(state.cut===d)busy(false);
   }
 }
 function back(){
   const d=state.cut;
   if(!d?.after)return;
   d.after=false;
   scene().attach(state.source,true);
   scene().aimed(d.direction);
   refreshImage();controls();paper();
 }
 root.addEventListener('keydown',e=>{
   if(e.target.dataset.cutAxis!=='angleDeg'||!e.key.startsWith('Arrow'))return;
   e.preventDefault();
   const delta=['ArrowUp','ArrowRight'].includes(e.key)?.1:-.1;
   change({angleDeg:Number(e.target.value)+delta});
 });
 root.addEventListener('input',e=>{
   if(e.target.dataset.cutNumber)return editNumber(e.target,false);
   const id=e.target.dataset.cutAxis;
   if(id)change({[id]:Number(e.target.value)});
 });
 function run(action){
   switch(action){
    case 'cut-stop':return cancel();
    case 'cut-back':return back();
    case 'cut-preview':return check(false);
    case 'cut-apply':return check(true);
    case 'cut-reset':{
      const d=state.cut;
      if(!d||d.after||d.busy)return;
      change(d.def.defaults);flush();scene().aimed(d.direction);
    }
   }
 }
 return {open,run,paper,release,cancel};
}
