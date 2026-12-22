import {cutterPreview} from './cutter-model.js';
import {axisReading,newSurface,snapValue} from './cut-plan.js';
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
      const value=snapValue(axis,v,d.def.defaults[id],drag);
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
   const badge=$('[data-cut-status]');
   if(badge)badge.textContent=standard?'教材位置':'已移动';
   for(const axis of d.axes){
     const el=$('[data-cut-axis="'+axis.id+'"]');
     if(!el)continue;
     el.value=String(d.values[axis.id]);
     el.style.setProperty('--fill',((d.values[axis.id]-axis.min)/(axis.max-axis.min)*100)+'%');
     const text=axisReading(axis,d.values[axis.id]);
     el.setAttribute('aria-valuetext',text);
     el.closest('label').querySelector('output').textContent=text;
   }
   const num=$('.rd-cut-main');
   if(num&&d.after)num.textContent='切后预览';
 }
 function controls(){
   const d=state.cut;
   root.dataset.cut=d.id;
   root.classList.toggle('rd-cut-after',d.after);
   $('.rd-selection').innerHTML=d.after?
     `<div><i></i><b>${d.patch?.name||'切后形体'}</b></div>${tool('cut-back','继续调刀','back')}`:
     `<div><b>拖动黄色切刀</b><small data-cut-status></small></div>${tool('cut-reset','复位','reset','',false,'恢复教材刀位')}`;
   const count=d.holes?'第 '+d.applied.length+' / 3 个孔':'第 '+d.nextIndex+' / 3 刀';
   $('.rd-lesson').innerHTML=`<div class="rd-cut-count">${count}</div>
      <div class="rd-instruction"><div class="rd-explain"><strong>${d.after?'切后预览 · '+(d.patch?.name||d.title):d.title}</strong>
         <p>${d.after&&d.patch?explainSurface(d.patch):d.hint}</p></div></div>
      <div class="rd-steps">${tool('cut-stop','取消')}
      ${d.after?tool('cut-back','继续调刀','back'):tool('cut-preview','看切后','eye')}
      ${tool('cut-apply',d.after?'确认切除':d.action,'check')}</div>`;
   $('.rd-navline').innerHTML=d.after?'<span class="cut-note">绿色是新形成的面。确认后保留这次切除。</span>':
    `<div class="rd-cut-sliders" style="--count:${d.axes.length}">${d.axes.map(axis=>
     `<label><span>${axis.label}</span><output></output>
       <input type="range" data-cut-axis="${axis.id}" min="${axis.min}" max="${axis.max}" step="${axis.id==='angleDeg'?'any':axis.step}" aria-label="${axis.label}"></label>`).join('')}</div>`;
   sync();
 }
 function paper(){
   const d=state.cut;
   if(!d)return;
   const intro=d.after?'切后预览':'切刀投影';
   const count=d.holes?'孔 '+d.applied.length+'/3':'第 '+d.nextIndex+'/3 刀';
   $('.rd-tools').innerHTML=`<strong class="rd-cut-main">${state.focus?names[state.focus]:intro}<small class="cut-progress">${count}</small></strong>
     <span>${d.after?'新形成的面':'与实体同步'}</span><i></i>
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
   for(const el of root.querySelectorAll('[data-cut-axis],[data-r=cut-apply],[data-r=cut-preview],[data-r=cut-reset]'))el.disabled=on;
   const target=$('[data-r=cut-apply] span');
   if(target)target.textContent=on?'正在核对…':d.after?'确认切除':d.action;
 }
 async function check(commit){
   const d=state.cut;
   if(!d||d.busy)return;
   flush();
   if(!d.image.hit){notice('切刀没有碰到材料，试试复位。');return;}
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
