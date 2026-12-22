// All preview solids are in the same Z-up millimetre frame as the B-rep.
// The lesson's X/Y/Z controls are right/up/towards, measured in 10 mm units.
import {BufferGeometry,Float32BufferAttribute,BoxGeometry,CylinderGeometry,ExtrudeGeometry,Shape} from 'three';
import {Evaluator,Brush,INTERSECTION} from 'three-bvh-csg';
import {createExample55Construction,createExample56BaseSlot,EXAMPLE56_DIMENSIONS} from '../chapter5-projection-geometry.js';
import {views} from './projection.js';
import {footprint} from './face-map.js';

const box=(x0,y0,z0,x1,y1,z1)=>new BoxGeometry(x1-x0,y1-y0,z1-z0)
 .translate((x0+x1)*.5,(y0+y1)*.5,(z0+z1)*.5);
function prism(profile,plane,lo,hi){
 const outline=new Shape();
 profile.forEach(([x,y],i)=>i?outline.lineTo(x,y):outline.moveTo(x,y));
 outline.closePath();
 const g=new ExtrudeGeometry(outline,{depth:hi-lo,bevelEnabled:false,steps:1});
 if(plane==='xz')return g.rotateX(Math.PI/2).translate(0,hi,0);
 return g.rotateX(Math.PI/2).rotateZ(Math.PI/2).translate(lo,0,0);
}
// Only shorten the unused tail of P, outside the limits of the stock. Its
// default rigid wedge is much larger than the piece at the angle extremes.
function trimWedge(points){
 for(const [j,sgn,x] of [[0,1,24.5],[0,-1,-24.5],[1,1,29.5],[1,-1,-2.5]]){
  const output=[];
  for(let i=0;i<points.length;i++){
   const a=points[i],b=points[(i+1)%points.length];
   const ai=sgn*(a[j]-x)<=0,bi=sgn*(b[j]-x)<=0;
   if(ai)output.push(a);
   if(ai!==bi)output.push(a.map((val,k)=>val+(b[k]-val)*(x-a[j])/(b[j]-a[j])));
  }
  points=output;
 }
 return points;
}
export function cutterShape(id,values,slotLength=5){
 const x=10*values.x,z=10*values.y,y=-10*values.z;
 switch(id){
  case 'bore':return {tools:[new CylinderGeometry(5.5,5.5,36,96).translate(x,0,z)],anchor:[x,-18,z]};
  case 'base-hole-left':case 'base-hole-right':return {
   tools:[new CylinderGeometry(1.8,1.8,8,64).rotateX(Math.PI/2).translate(x,y,2)],anchor:[x,y,6]};
  case 'cut-p':{
   const {pCutter:p}=createExample55Construction({cutterValues:{[id]:values}});
   const profile=trimWedge(p.polygon.map(q=>q.map(a=>10*a)));
   return {tools:[prism(profile,'xz',-16.25,16.25)],anchor:[p.pivot[0]*10,-16.25,p.pivot[1]*10]};
  }
  case 'cut-q':{
   const pair=[-1,1].map(sign=>prism([[sign*(17.2-y),29.5+z],[sign*(17.2-y),2.5+z],[sign*(4.8-y),29.5+z]],'yz',-24.25,24.25));
   return {tools:pair,anchor:[-24.25,-13+y,22+z]};
  }
  case 'cut-slot':{
   const {slotLength:length}=createExample55Construction({slotLength});
   return {tools:[box(x-5*length,y-8,-4.5,x+5*length,y+8,10.5)],anchor:[x,y,2]};
  }
  case 'cut-v':{
   const cut=createExample56BaseSlot(values);
   return {tools:[box(cut.toolXMin*10,-5*cut.toolWidth,10*cut.yMin,10*cut.xMax,5*cut.toolWidth,10*cut.yMax)],
    anchor:[x,-5*cut.toolWidth,z]};
  }
  case 'cut-iii':{
   const top=EXAMPLE56_DIMENSIONS.ring.top*10+2.5;
   return {tools:[box(x-3.5,-14.3,z-5.25,x+3.5,-1.3,top)],anchor:[x,-14.3,z]};
  }
  case 'cut-iv':{
   const top=EXAMPLE56_DIMENSIONS.ring.top*10+2.5;
   const floor=Array.from({length:65},(_,i)=>[x+3.5*Math.cos(i*Math.PI/64),z-3.5*Math.sin(i*Math.PI/64)]);
   return {tools:[prism([[x-3.5,top],[x+3.5,top],...floor],'xz',1.2,14.4)],anchor:[x,14.4,z+2.8]};
  }
  default:throw new Error('未找到这把切刀');
 }
}

function paths(geometries){
 const out=Object.fromEntries(views.map(v=>[v,'']));
 for(const g of geometries){
  const positions=g.getAttribute('position');
  if(!positions?.count)continue;
  const count=Math.min(g.drawRange.count,g.index?.count??positions.count);
  const mesh={vertices:positions.array,triangles:g.index?.array||Array.from({length:count},(_,i)=>i)};
  for(const view of views)out[view]+=footprint(mesh,[{start:g.drawRange.start,count}],view,{part:true}).d;
 }
 return out;
}
function brush(geometry){
 geometry.clearGroups();
 const tool=new Brush(geometry);
 tool.updateMatrixWorld();
 return tool;
}

// Compute A ∩ B on the displayed triangulation only. Applying a cut always
// rebuilds A − B with the exact kernel. The preview never replaces the source.
export function cutterPreview(faces){
 const solver=new Evaluator();
 solver.useGroups=false;solver.attributes=['position'];solver.useCDTClipping=true;
 const g=new BufferGeometry();
 g.setAttribute('position',new Float32BufferAttribute(faces.vertices,3));
 g.setIndex(Array.from(faces.triangles));
 const stock=brush(g);
 return {
  make(id,values,length){
   const {tools,anchor}=cutterShape(id,values,length);
   const overlap=[];
   try{
    for(const geo of tools){
      const cutter=brush(geo);
      const result=solver.evaluate(stock,cutter,INTERSECTION);
      overlap.push(result.geometry);
      cutter.disposeCacheData?.();
    }
    const range=paths(overlap);
    return {tools,anchor,outline:paths(tools),range,hit:views.every(v=>!!range[v])};
   }finally{
    for(const part of overlap)part.dispose();
   }
  },
  dispose(){stock.disposeCacheData?.();g.dispose();}
 };
}

export function cutInk(cut,view){
 const {outline,range}=cut;
 return `<g pointer-events="none" data-tool-view="${view}">
   <path d="${range[view]}" fill="#ffb50b" fill-rule="nonzero" fill-opacity=".76" data-material="${view}"/>
   <path d="${outline[view]}" fill="none" stroke="#be7008" stroke-width="1.8" stroke-linejoin="round" stroke-dasharray="6 3.8" vector-effect="non-scaling-stroke"/></g>`;
}
