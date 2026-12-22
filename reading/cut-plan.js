// Only the upcoming tool is staged. Drafts never mutate the lesson.
const meta={
 'cut-v':['底板方槽','切出底板方槽','底槽下表面','向右拖，槽会更深。看俯视图里槽的右边界。',[-.88,-1.65,.84]],
 'cut-iii':['前方槽','切出前方槽','前方槽底面','向下拖，主视图里的槽底会降低。',[1.05,-1.9,.97]],
 'cut-iv':['后拱槽','切出后拱槽','拱槽弧面','上下移动半圆槽底，留意它与前槽的高差。',[-1.15,2,1.4]],
 'cut-p':['P 斜切','切出 P 斜面','P 斜面','向上拖，左端留下的材料会更多。',[-1.05,-2,.98]],
 'cut-q':['Q 对称斜切','切出两侧斜面','前侧 Q 斜面','拖动一侧，两把切刀会对称移动。',[-2.4,-1.14,1.28]],
 'cut-slot':['底部开槽','切出底槽','底槽顶面','前后拖动，比较左视图中两侧的壁厚。',[-1.8,-1.56,-.95]],
 'bore':['中心孔','切通中心孔','中心孔壁','对着主视图，比较孔口两侧的壁厚。',[.96,-1.96,1.04]],
 'base-hole-left':['左底板孔','切通左底板孔','左孔孔壁','圆柱刀竖直穿过底板。俯视图里能看到圆。',[-1.05,-1.9,1.58]],
 'base-hole-right':['右底板孔','切通右底板孔','右孔孔壁','对照俯视图，让左、右两个孔前后对齐。',[1.05,-1.9,1.58]]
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
export function nextCut(lesson,state){
 const holes=lesson.id==='example-5-1';
 const i=state.stageIndex;
 if(holes?i<2:i>=3)return null;
 const nextIndex=holes?3:i+1;
 const stage=lesson.stages[nextIndex];
 const def=holes?lesson.cutters.find(c=>!state.appliedCutters.includes(c.id)):
  lesson.cutters.find(c=>c.id===stage.activeCutter);
 if(!def||state.appliedCutters.includes(def.id)||!meta[def.id])return null;
 // Never quietly add a missing preceding cut after an advanced edit.
 const applied=[...state.appliedCutters,def.id];
 if(!holes&&JSON.stringify([...applied].sort())!==JSON.stringify([...stage.appliedCutters].sort()))return null;
 const [title,action,face,hint,direction]=meta[def.id];
 const axes=def.axes.map((axis,k)=>{
   const scale=axis.id==='angleDeg'?1:10;
   // The two hole centres are at 10.5 mm, halfway between the legacy
   // 0.2 mm ticks. Preserve this datum for both the handle and slider.
   const step=def.id.startsWith('base-hole-')&&axis.id==='z'?.01:axis.step;
   const offset=def.id==='cut-v'&&k===0?20.5:def.id==='cut-iii'&&k===1?-5.25:0;
   return {...axis,step,scale,offset,label:(names[def.id]||['孔心左右','孔心前后'])[k]};
 });
 return {id:def.id,def,title,action,face,hint,direction,axes,applied,nextIndex,holes,
   length:state.parameters.slotLength||5,values:{...state.cutterValues[def.id]}};
}
export function snapValue(axis,value,initial,tactile=false){
 if(!Number.isFinite(value))throw new Error('请指定有效的刀具位置。');
 const v=Math.min(axis.max,Math.max(axis.min,value));
 if(Math.abs(v-initial)<axis.step*(tactile?.8:.001))return initial;
 if(v===axis.min||v===axis.max)return v;
 return +Math.min(axis.max,Math.max(axis.min,axis.min+Math.round((v-axis.min)/axis.step)*axis.step)).toFixed(6);
}
export function axisReading(axis,v){
 return Number((axis.scale*v+axis.offset).toFixed(2))+(axis.id==='angleDeg'?'°':' mm');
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
