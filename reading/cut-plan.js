import {EXAMPLE51_DIMENSIONS,EXAMPLE56_DIMENSIONS,createExample56BaseSlot} from '../chapter5-projection-geometry.js';
// Only the upcoming tool is staged. Drafts never mutate the lesson.
const meta={
 'cut-v':['底板方槽','切出底板方槽','底槽下表面','在俯视图向右拖，槽会更深。在左视图向上拖，槽会抬高。',[-.88,-1.65,.84]],
 'cut-iii':['前方槽','切出前方槽','前方槽底面','向下拖，主视图里的槽底会降低。',[1.05,-1.9,.97]],
 'cut-iv':['后拱槽','切出后拱槽','拱槽弧面','上下移动半圆槽底，留意它与前槽的高差。',[-1.15,2,1.4]],
 'cut-p':['P 斜切','切出 P 斜面','P 斜面','向上拖，左端留下的材料会更多。',[-1.05,-2,.98]],
 'cut-q':['Q 对称斜切','切出两侧斜面','前侧 Q 斜面','拖动一侧，两把切刀会对称移动。',[-2.4,-1.14,1.28]],
 'cut-slot':['底部开槽','切出底槽','底槽顶面','前后拖动，比较左视图中两侧的壁厚。',[-1.8,-1.56,-.95]],
 'bore':['中心孔','切通中心孔','中心孔壁','对着主视图，比较孔口两侧的壁厚。',[.96,-1.96,1.04]],
 'base-hole-left':['左底板孔','切通左底板孔','左孔孔壁','在底板左侧竖直钻孔。俯视图里，黄圆标出孔口。',[-1.05,-1.9,1.58]],
 'base-hole-right':['右底板孔','切通右底板孔','右孔孔壁','在底板右侧竖直钻孔。俯视图里，黄圆标出孔口。',[1.05,-1.9,1.58]]
};
const names={
 'cut-v':['槽深','中心高度','槽高'],
 'cut-iii':['中心位置','槽底高度'],
 'cut-iv':['中心位置','圆心高度'],
 'cut-p':['左右偏移','高度偏移','切面倾角'],
 'cut-q':['对称偏移','高度偏移'],
 'cut-slot':['左右偏移','前后偏移'],
 bore:['左右偏移','孔心高度']
};
// Both teaching interfaces must read the same physical dimension from
// the original model coordinates (one construction grid unit is 10 mm).
export function teachingAxis(cutter,axis){
 const {id,axes}=cutter,k=axes.indexOf(axis);
 const offset=id==='cut-v'&&axis.id==='x'?-10*EXAMPLE56_DIMENSIONS.base.xMin:
   id==='cut-iii'&&axis.id==='y'?-5.25:0;
 return {...axis,scale:axis.id==='angleDeg'?1:10,offset,label:(names[id]||['孔心左右','孔心前后'])[k]};
}
export function remainingWall(id,values){
 // A tangent may be a few ulps below zero. Display 0, never -0.
 const mm=v=>Number((10*v).toFixed(3))+0;
 if(id==='bore'){
   const {barrelOuterRadius:outer,barrelInnerRadius:inner,barrelCenterY:h}=EXAMPLE51_DIMENSIONS;
   const least=mm(outer-inner-Math.hypot(values.x,values.y-h));
   return {least,warning:least<=0,text:least<=0?'内外圆相切，最薄处 0 mm。请把孔心移向轴线。':
     '圆筒最薄处 '+least+' mm。孔心越偏，薄侧余厚越小。'};
 }
 if(id==='cut-v'){
   const slot=createExample56BaseSlot(values);
   const upper=mm(EXAMPLE56_DIMENSIONS.base.top-slot.yMax),lower=mm(slot.yMin);
   return {upper,lower,least:Math.min(upper,lower),warning:false,
     text:'方槽上方余厚 '+upper+' mm，下方 '+lower+' mm。'};
 }
 return null;
}
export function nextCut(lesson,state){
 const holes=lesson.id==='example-5-1';
 const i=state.stageIndex;
 if(holes?i<2:i>=3)return null;
 const nextIndex=holes?3:i+1;
 const stage=lesson.stages[nextIndex];
 // Only the drilling step has a user-selected tool. On the construction
 // steps activeCutterId can still refer to an earlier demonstration.
 const selected=holes&&i===3&&lesson.cutters.find(c=>
   c.id===state.activeCutterId&&!state.appliedCutters.includes(c.id));
 const def=holes?selected||lesson.cutters.find(c=>!state.appliedCutters.includes(c.id)):
  lesson.cutters.find(c=>c.id===stage.activeCutter);
 if(!def||state.appliedCutters.includes(def.id)||!meta[def.id])return null;
 // Never quietly add a missing preceding cut after an advanced edit.
 const applied=[...state.appliedCutters,def.id];
 if(!holes&&JSON.stringify([...applied].sort())!==JSON.stringify([...stage.appliedCutters].sort()))return null;
 const [title,action,face,hint,direction]=meta[def.id];
 const axes=def.axes.map(axis=>teachingAxis(def,axis));
 const other=def.id.startsWith('base-hole-')&&state.appliedCutters.find(id=>id.startsWith('base-hole-'));
 const referenceHole=other?{...state.cutterValues[other]}:null;
 return {id:def.id,def,title,action,face,hint,direction,axes,applied,nextIndex,holes,referenceHole,
   length:state.parameters.slotLength||5,values:{...state.cutterValues[def.id]}};
}
export function cutHint({hint,referenceHole,values}){
 if(!referenceHole)return hint;
 const targetZ=referenceHole.z;
 const delta=Number(Math.abs(10*(values.z-targetZ)).toFixed(2));
 const target=Number((10*targetZ).toFixed(2));
 return delta===0?'看俯视图，两个孔心已在同一条水平线上。':
  '两孔前后相差 '+delta+' mm。把“孔心前后”调到 '+target+' mm，孔心就落在青线上。';
}
// Only direct manipulation can catch the guide. Preserve off-centre
// readings entered with the keyboard, slider, or an unrelated axis.
export function alignHole(draft,axis,value,drag){
 const target=draft.referenceHole?.z;
 if(!drag||axis.id!=='z'||!Number.isFinite(target)||value===draft.values.z)return value;
 if(value<=axis.min||value>=axis.max)return value;
 return Math.abs(value-target)<=.03+1e-9?target:value;
}
export function snapValue(axis,value,initial,tactile=false){
 if(!Number.isFinite(value))throw new Error('请指定有效的刀具位置。');
 const v=Math.min(axis.max,Math.max(axis.min,value));
 if(Math.abs(v-initial)<axis.step*(tactile?.8:.001))return initial;
 if(v===axis.min||v===axis.max)return v;
 return +Math.min(axis.max,Math.max(axis.min,axis.min+Math.round((v-axis.min)/axis.step)*axis.step)).toFixed(6);
}
export function axisValue(axis,v){
 return Number((axis.scale*v+axis.offset).toFixed(2));
}
export function axisReading(axis,v){
 return axisValue(axis,v)+(axis.id==='angleDeg'?'°':' mm');
}
export function newSurface(id,values){
 const {x,y,z,height}=values;
 switch(id){
   case 'cut-v':return [(-20.5+x*10)/2,0,10*y-5*height];
   case 'cut-iii':return [10*x,-8.9,10*y-5.25];
   case 'cut-iv':return [10*x,8.9,10*y-3.5];
   case 'cut-p':return [-10+10*x,0,16.5+10*y];
   case 'cut-q':return [18,-10-10*z,2.5+7.2*27/12.4+10*y];
   case 'cut-slot':return [10*x,-10*z,10.5];
   case 'bore':return [10*x,0,10*y+5.5];
   default:return [10*x+1.8,-10*z,1.6];
 }
}
