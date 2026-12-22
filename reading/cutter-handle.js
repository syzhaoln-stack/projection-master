import * as T from 'three';

// Solve motion in the actual projected plane of the tool. A head-on view
// of an axis can lose a degree of freedom. In that case use only the other
// axis, keeping the hidden coordinate stable instead of amplifying jitter.
export function onPlane(dx,dy,[x,y],[u,v]){
 const det=x*v-u*y,a=x*x+y*y,b=u*u+v*v;
 if(Math.abs(det)<.14*Math.max(a,b)||!det){
   if(a>=b)return [a?(x*dx+y*dy)/a:0,0];
   return [0,b?(u*dx+v*dy)/b:0];
 }
 return [(dx*v-dy*u)/det,(x*dy-y*dx)/det];
}
export function cutHandle({host,dom,scene,cam,screen}){
 const tab=document.createElement('button');
 tab.className='rd-cut-handle';tab.hidden=true;tab.type='button';
 tab.setAttribute('aria-label','拖动切刀，也可用方向键微调');
 tab.title='拖动切刀 · 方向键微调';
 tab.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3"/></svg>';
 host.append(tab);
 const group=new T.Group(),ray=new T.Raycaster();
 scene.add(group);
 const front=new T.MeshBasicMaterial({color:0xffc10c,transparent:true,opacity:.69,depthWrite:false,side:T.FrontSide});
 const back=new T.MeshBasicMaterial({color:0xffbe05,transparent:true,opacity:.32,depthWrite:false,depthFunc:T.GreaterDepth,side:T.FrontSide});
 const ink=new T.LineBasicMaterial({color:0x904000,transparent:true,opacity:.92,depthWrite:false,depthTest:false});
 let draft,drag,anchor,meshes=[];
 function place(){
   if(!draft)return;
   let [x,y]=screen(anchor);
   const w=host.clientWidth,h=host.clientHeight;
   if(h<255&&draft.id!=='cut-p')y+=draft.id.startsWith('cut-i')?-19:0;
   tab.hidden=x<0||y<0||x>w||y>h;
   tab.style.left=Math.max(17,Math.min(w-17,x))+'px';tab.style.top=Math.max(16,Math.min(h-16,y))+'px';
 }
 function clear(){
   const all=new Set(group.children.map(m=>m.geometry));
   for(const g of all)g.dispose();
   meshes=[];group.clear();
 }
 function show(tool,cut){
   clear();
   draft=tool;
   if(!cut){tab.hidden=true;drag=null;draft=null;host.removeAttribute('data-drag-cut');return;}
   anchor=cut.anchor;
   for(const geometry of cut.tools){
     const fg=new T.Mesh(geometry,front),bg=new T.Mesh(geometry,back);
     const lines=new T.LineSegments(new T.EdgesGeometry(geometry,12),ink);
     fg.renderOrder=6;bg.renderOrder=5;lines.renderOrder=7;
     group.add(bg,fg,lines);meshes.push(fg);
   }
   cam.updateMatrixWorld();
   place();
 }
 const vector={x:[10,0,0],y:[0,0,10],z:[0,-10,0]};
 host.addEventListener('pointerdown',e=>{
   if(!draft||drag||e.button!==0||!e.isPrimary)return;
   const badge=tab.contains(e.target);
   let rear=false;
   if(!badge){
     if(e.target!==dom)return;
     const b=dom.getBoundingClientRect();
     ray.setFromCamera({x:2*(e.clientX-b.left)/b.width-1,y:1-2*(e.clientY-b.top)/b.height},cam);
     const hits=ray.intersectObjects(meshes,false);
     if(!hits.length)return;
     rear=hits[0].object===meshes[1];
   }
   e.preventDefault();e.stopImmediatePropagation();
   const base=screen(anchor);
   const axes=[...draft.def.dragPlane];
   const deltas=axes.map(axis=>{
     const dir=rear&&axis==='z'?-1:1;
     const end=screen(anchor.map((x,k)=>x+vector[axis][k]*dir));
     return end.map((n,i)=>n-base[i]);
   });
   const capture=badge?tab:dom;
   drag={capture,axes,deltas,initial:{...draft.values},x:e.clientX,y:e.clientY,id:e.pointerId};
   capture.focus({preventScroll:true});capture.setPointerCapture(e.pointerId);
   host.dataset.dragCut='true';
 },true);
 function move(e){
   if(!draft||drag?.id!==e.pointerId)return;
   e.stopImmediatePropagation();e.preventDefault();
   const {initial,deltas,axes,x,y}=drag;
   const d=onPlane(e.clientX-x,e.clientY-y,...deltas);
   // Lock nearly horizontal/vertical gestures to the intended dimension.
   // Projected 3-D basis vectors are skewed in an axonometric view.
   const dx=Math.abs(e.clientX-x),dy=Math.abs(e.clientY-y);
   const vertical=axes.indexOf('y')>=0?axes.indexOf('y'):axes.indexOf('z');
   if(dy<.27*dx)d[vertical]=0;
   else if(dx<.27*dy)d[1-vertical]=0;
   const n=Object.fromEntries(axes.map((key,i)=>[key,initial[key]+d[i]]));
   draft.change(n,true);
 }
 function release(e){
   if(drag?.id!==e.pointerId)return;
   if(e.type==='pointerup')move(e);
   const {capture}=drag;
   drag=null;
   if(capture.hasPointerCapture(e.pointerId))capture.releasePointerCapture(e.pointerId);
   host.removeAttribute('data-drag-cut');e.stopImmediatePropagation();
   draft?.flush();
 }
 host.addEventListener('pointermove',move,true);
 for(const event of ['pointerup','pointercancel','lostpointercapture'])host.addEventListener(event,release,true);
 tab.addEventListener('keydown',e=>{
   if(!draft||!e.key.startsWith('Arrow'))return;
   e.preventDefault();e.stopPropagation();
   const dx={ArrowLeft:-1,ArrowRight:1}[e.key]||0,dy={ArrowUp:1,ArrowDown:-1}[e.key]||0;
   const plane=draft.def.dragPlane;
   const key=plane==='yz'?dx?'z':'y':dx?'x':plane[1];
   const step=draft.axes.find(a=>a.id===key).step;
   const amount=(plane==='xz'?-dy:dy)||dx;
   draft.change({[key]:draft.values[key]+amount*step*(e.shiftKey?5:1)});
 });
 return {show,place,active:()=>!!draft};
}
