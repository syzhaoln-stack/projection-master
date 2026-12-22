
// The numbered steps are the same construction states used by the textbook
// and the exact projection engine. The last 5-1 step has three reversible cuts.
const paths={
 'example-5-1':[
   ['底板','在俯视图找两个圆角','底板上方的水平点画线，标出下一步拱顶的圆心高度。','加上拱顶立板','top'],
   ['立板','立板已放好','看主视图，立板上沿是一段圆弧。','加上圆筒和肋板','front'],
   ['筒与肋','圆筒和肋板已放好','在左视图里找到圆筒下方的矩形肋板。','定位第一个孔','side'],
   ['三孔','三个孔已切通','主视图有中心孔，俯视图有两个底板孔。','对照三视图','top']
 ],
 'example-5-5':[
   ['母体','先看完整的四棱柱','观察主视图的左上角，下一步会切去这块材料。','沿 P 面斜切','front'],
   ['P 斜面','左上角已切去','在主视图里找到新出现的斜线。','沿 Q 面切两侧','front'],
   ['Q 斜面','前后两侧已切去','看左视图，比较前后两个斜面。','切出底槽','side'],
   ['底槽','底槽已切出','看左视图，找到槽口和两侧剩下的材料。','查看最终图样','side'],
   ['核对','切割完成','从俯视图追踪两条槽边，再到左视图核对。','对照三视图','top']
 ],
 'example-5-6':[
   ['组合','看空心圆柱和底板','先在主视图里找到底板的左端。','切出底板方槽','front'],
   ['底槽','底板左端已开槽','看主视图，找到上下两叉之间的槽口。','切出前方槽','front'],
   ['前槽','前方槽已切出','看主视图，留意顶部的新缺口。','切出后拱槽','front'],
   ['后槽','后拱槽已切出','在主视图中找被前壁遮住的圆弧。','查看最终图样','front'],
   ['核对','切割完成','对照俯视图和主视图，区分前方槽和后拱槽。','对照三视图','top']
 ]
};
const views={front:'主视图',side:'左视图',top:'俯视图'};
export const holeOrder=['bore','base-hole-left','base-hole-right'];
const terms={
 bore:'中心孔','base-hole-left':'左底板孔','base-hole-right':'右底板孔',
 'cut-p':'P 斜面','cut-q':'Q 斜面','cut-slot':'底槽',
 'cut-v':'底板方槽','cut-iii':'前方槽','cut-iv':'后拱槽'
};
const holeCue=[
 '先看圆筒端面。中心孔沿圆筒轴线贯穿。',
 '中心孔已切通。下一孔从底板左边向下贯穿。',
 '对照俯视图，右孔与左孔前后对齐。'
];
export const isHoles=(lesson,index)=>lesson.id==='example-5-1'&&index===3;
export function taskPlan(lesson,state){
 const steps=paths[lesson.id],at=state.stageIndex;
 const [short,headline,tip,next,view]=steps[at];
 const plan={steps,short,headline,tip,next,view,prev:'上一步',
   advanced:lesson.id!=='example-5-1'||at===3,
   kind:at===steps.length-1?'read':'advance',holes:isHoles(lesson,at)};
 const applied=state.appliedCutters;
 const current=lesson.stages[at].appliedCutters||[];
 const pending=current.filter(id=>!applied.includes(id));
 // Use the active pending cut if a learner deliberately changed tools.
 const id=pending.includes(state.activeCutterId)?state.activeCutterId:pending[0];
 const values=state.cutterValues||{};
 const offset=values.bore&&(Math.abs(values.bore.x)>.0001||Math.abs(values.bore.y-2.05)>.0001);
 const staggered=Math.abs((values['base-hole-left']?.z??1.05)-(values['base-hole-right']?.z??1.05))>.0001;
 if(plan.holes&&applied.length){
   const last=applied.at(-1);
   plan.prev='撤销'+({bore:'中心孔','base-hole-left':'左孔','base-hole-right':'右孔'}[last]);
   if(staggered)plan.tip='两孔的前后位置不同。对照左视图，看两孔的投影怎样错开。';
   else if(offset){plan.view='front';plan.tip='圆筒孔偏离了轴线。比较主视图中内外圆的中心。';}
 }
 if(id){
   plan.kind='cut';plan.id=id;
   plan.headline='准备切出'+terms[id];
   plan.next='切出'+terms[id];
   if(plan.holes){
     plan.view=id==='bore'?'front':'top';
     plan.tip=holeCue[holeOrder.indexOf(id)];
     if(id==='base-hole-left'&&!applied.includes('bore'))plan.tip='从底板左边向下切出一个通孔。';
     if(id==='base-hole-right'&&!applied.includes('base-hole-left'))plan.tip='从底板右边向下切出一个通孔。';
     if(id==='bore'&&offset)plan.tip='刀具已偏离圆筒轴线。想要同心孔，可先恢复标准孔位。';
     if(id==='base-hole-right'&&staggered&&applied.includes('base-hole-left'))plan.tip='左右两孔的前后位置不同。切好后对照左视图。';
     if(state.showCutter&&applied.includes(state.activeCutterId)){
       plan.kind='resume';
       plan.view=state.activeCutterId==='bore'?'front':'top';
       plan.headline='正在调整'+terms[state.activeCutterId];
       plan.tip='此孔已切通。调整孔位后，再定位下一个孔。';
       plan.next='定位'+terms[id];
     }
   }else plan.tip='这次切除已被撤销。可以按当前位置重新切出。';
 }
 if(state.isolatedComponent||state.explode>.001||state.detachedComponents?.length||
    Object.values(state.assemblyOffsets||{}).some(a=>Math.hypot(a.x,a.y,a.z)>.001)){
   plan.kind='restore';plan.headline='正在分开观察';plan.tip='先让构件回到组合位置，再继续本步。';plan.next='恢复组合位置';
 }
 plan.viewName=views[plan.view];
 return plan;
}

export function stepButtons(plan,stage){
 return plan.steps.map(([name,title],i)=>`<button type="button" class="compound-stage${i===stage?' active':i<stage?' complete':''}"
   data-compound-stage="${i}" aria-label="第 ${i+1} 步，${title}" title="${name}" ${i===stage?'aria-current="step"':''}>
   <span>${i<stage?'✓':i+1}</span><b>${name}</b></button>`).join('');
}
export function holeProgress(plan,ids){
 if(!plan.holes||plan.kind==='restore')return '';
 return `<div class="task-holes" role="group" aria-label="已切 ${ids.length} 个孔，共 3 个">
   ${holeOrder.map((id,i)=>{
     const done=ids.includes(id),current=id===plan.id;
     return `<span class="${done?'cut':current?'ready':''}"><i>${done?'✓':i+1}</i>${['中心孔','左孔','右孔'][i]}</span>`;
   }).join('')}
 </div>`;
}

// Keep the current action readable below the native video controls on small screens.
// The same file carries a burned-in strip for full-screen and downloaded playback.
export function bindConstructionDemo(doc,applicable,options){
 const dialog=doc?.getElementById('compound-demo');
 const video=dialog?.querySelector?.('video');
 if(!video)return;
 const cue=video.querySelector('track[kind="metadata"]');
 const name=dialog.querySelector('footer strong');
 const action=dialog.querySelector('footer span');
 cue?.addEventListener('cuechange',()=>{
   const active=cue.track.activeCues?.[0];
   if(!active)return;
   name.textContent=active.id;
   action.textContent=active.text;
 },options);
 doc.getElementById('compound-demo-button')?.addEventListener('click',()=>{
   if(!applicable())return;
   if(!video.hasAttribute('src'))video.src='./course/build51.mp4';
   dialog.showModal();
   if(video.ended)video.currentTime=0;
   video.play().catch(()=>{}); // Manual play remains available if the browser blocks it.
 },options);
 dialog.addEventListener('close',()=>video.pause(),options);
 options?.signal?.addEventListener('abort',()=>{video.pause();if(dialog.open)dialog.close()},{once:true});
}
