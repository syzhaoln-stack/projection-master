import {COMPOUND_LESSONS,createCompoundLessonState} from '../compound-projection-lessons.js';
import {strFromU8,unzlibSync} from 'three/addons/libs/fflate.module.js';

export const compoundModels={'example-5-1':'textbook51','example-5-5':'textbook55','example-5-6':'textbook56'};
export function referencePayload(lesson,i){
  const state=createCompoundLessonState(lesson);
  const stage=lesson.stages[i];
  return {lessonId:lesson.id,slotLength:(state.parameters.slotLength||5)*10,
    visibleComponents:stage.visible,appliedCutters:stage.appliedCutters||[],cutterValues:state.cutterValues};
}
export function stageKey(lesson,i){
  return compoundModels[lesson.id]+'-'+i;
}
export const references=COMPOUND_LESSONS.flatMap(lesson=>lesson.stages.map((_,i)=>({
  key:stageKey(lesson,i),payload:referencePayload(lesson,i)
})));
// Intermediate hole cuts are separate from the 14 canonical textbook steps.
// These are exact local projections, including non-default order and undo.
const threeHoles=references.find(item=>item.key==='textbook51-3').payload;
export const partialHoles=Array.from({length:6},(_,i)=>{
  const mask=i+1;
  return {key:'textbook51-cut-'+mask,payload:{...threeHoles,
    appliedCutters:threeHoles.appliedCutters.filter((id,index)=>mask&(1<<index))}};
});
const available=[...references,...partialHoles];
export function referenceFor(payload){
  if(payload?.printCopy)return null;
  const {lessonId,slotLength,visibleComponents,appliedCutters,cutterValues}=payload;
  // A nonstandard tool position must go through the live kernel even when
  // its current view looks identical at first glance.
  const canonical=x=>JSON.stringify(x);
  return available.find(({payload:p})=>lessonId===p.lessonId&&(slotLength??50)===p.slotLength&&
    Array.isArray(appliedCutters)&&canonical([...appliedCutters].sort())===canonical([...p.appliedCutters].sort())&&
    canonical(visibleComponents)===canonical(p.visibleComponents)&&
    canonical(cutterValues)===canonical(p.cutterValues))?.key||null;
}
const registry=new Map();
export async function loadReference(key){
  if(!registry.has(key))registry.set(key,(async()=>{
    try{
      const response=await fetch('./readings/'+key+'.bin');
      if(!response.ok)throw new Error('该步图样暂不可用');
      const result=JSON.parse(strFromU8(unzlibSync(new Uint8Array(await response.arrayBuffer()))));
      if(result.key!==key||!result.facts?.passed||result.facts.printAdaptation)throw new Error('载入图样校核失败');
      return result;
    }catch(error){registry.delete(key);throw error;}
  })());
  return registry.get(key);
}
export async function preparedLesson(payload,compute){
  const key=referenceFor(payload);
  if(key&&typeof document!=='undefined'){
    try{
      const r=await loadReference(key);
      return {...r,facts:{...r.facts}};
    }catch{/* An uncached drawing can still be recomputed locally. */}
  }
  return compute(payload);
}
