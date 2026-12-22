// The control state uses the lesson's X (right), Y (up), Z (toward
// the student), in 10 mm units. The sheet uses mm, with its Y axis down.
const directions={front:['x','y'],side:['z','y'],top:['x','z']};
export function slideAxes(plane,view){
 return directions[view].map(axis=>plane.includes(axis)?axis:'');
}
export function sheetShift(draft,view,origin,dx,dy){
 const [u,v]=slideAxes(draft.def.dragPlane,view);
 const delta={};
 if(u)delta[u]=dx/10;
 if(v)delta[v]=dy/(v==='y'?-10:10);
 // The two mirrored Q wedges appear on opposite sides of the centre
 // line in W and H. Preserve the side first touched through the gesture.
 if(draft.id==='cut-q'&&'z' in delta&&origin[view==='top'?1:0]<0)delta.z*=-1;
 return delta;
}
export function toolTarget(draft,view,transform){
 const [x,y]=slideAxes(draft.def.dragPlane,view);
 const axis=x&&y?'both':x?'x':'y';
 const hint=x&&y?'拖动黄区移刀':x?'左右拖动黄区':'上下拖动黄区';
 return `<path data-tool-drag="${view}" data-axis="${axis}" transform="${transform}"
  d="${draft.image.outline[view]}" fill="transparent" stroke="transparent" stroke-width="10"
  vector-effect="non-scaling-stroke" stroke-linejoin="round" pointer-events="all"><title>${hint}</title></path>`;
}
// A temporary registration line belongs to the horizontal projection
// only. Its first endpoint is the drilled centre, including any offset.
export function holeGuide({referenceHole:ref,values},view){
 if(!ref||view!=='top')return '';
 const x=10*values.x,y=10*values.z,u=10*ref.x,v=10*ref.z;
 const aligned=Math.abs(y-v)<1e-6;
 return `<g data-hole-guide="${aligned?'aligned':'offset'}" pointer-events="none" aria-hidden="true" fill="none" stroke="#008272">
   <path d="M${u} ${v}H${x}" stroke-width="1.5" stroke-dasharray="5 3" vector-effect="non-scaling-stroke"/>
   <path d="M${x-1.1} ${v}h2.2 M${x} ${v-1.1}v2.2" stroke-width="1.7" vector-effect="non-scaling-stroke"/>
   <circle cx="${u}" cy="${v}" r=".48" fill="#008272" stroke="none"/>
   <circle cx="${x}" cy="${y}" r=".5" fill="${aligned?'#008272':'#904400'}" stroke="none"/>
 </g>`;
}
export function dragOnSheet(svg,current){
 let drag;
 svg.addEventListener('pointerdown',e=>{
   const cut=current(),target=e.target.closest('[data-tool-drag]');
   if(!target||drag||!e.isPrimary||e.button!==0||!cut||cut.busy||cut.after)return;
   const inverse=target.getScreenCTM()?.inverse();
   if(!inverse)return;
   const {x,y}=new DOMPoint(e.clientX,e.clientY).matrixTransform(inverse);
   if(!Number.isFinite(x+y))return;
   e.preventDefault();e.stopPropagation();
   drag={cut,view:target.dataset.toolDrag,inverse,id:e.pointerId,origin:[x,y],initial:{...cut.values}};
   svg.dataset.dragging=drag.view;
   // The path is regenerated on every update. Its parent persists even
   // when the cutter and the sheet are redrawn.
   svg.setPointerCapture(e.pointerId);
 });
 function update(e){
   if(!drag||drag.id!==e.pointerId||current()!==drag.cut)return;
   const {view,cut,inverse,initial,origin}=drag;
   if(cut.busy||cut.after)return;
   e.preventDefault();e.stopPropagation();
   const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(inverse);
   let dx=pt.x-origin[0],dy=pt.y-origin[1];
   const [u,v]=slideAxes(cut.def.dragPlane,view);
   if(u&&v){
     if(Math.abs(dx)<.16*Math.abs(dy))dx=0;
     else if(Math.abs(dy)<.16*Math.abs(dx))dy=0;
   }
   const delta=sheetShift(cut,view,origin,dx,dy);
   cut.change(Object.fromEntries(Object.keys(delta).map(k=>[k,initial[k]+delta[k]])),true);
 }
 function release(e){
   if(!drag||drag.id!==e.pointerId)return;
   if(e.type==='pointerup')update(e);
   const {cut}=drag;
   drag=null;delete svg.dataset.dragging;
   if(svg.hasPointerCapture(e.pointerId))svg.releasePointerCapture(e.pointerId);
   if(current()===cut&&!cut.after)cut.flush();
 }
 svg.addEventListener('pointermove',update);
 for(const type of ['pointerup','pointercancel','lostpointercapture'])svg.addEventListener(type,release);
}
