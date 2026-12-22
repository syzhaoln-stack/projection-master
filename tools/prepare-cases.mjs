// Build each solved companion exercise at course preparation time. Only the
// dimensions given in the question are instructional. The remaining dimensions
// preserve the proportions of the exercise drawing (or are marked as examples).
import {readFile,writeFile,mkdir,access} from 'node:fs/promises';
import {join} from 'node:path';
import {deflateSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {draw,drawProjection,makeBox,makeCylinder} from 'replicad';
import {exercise} from '../reading/chapters.js';
import {caseModel,solidChapters} from '../reading/case-models.js';
import {faceBook} from '../reading/face-map.js';
import {obliqueProjection} from '../textbook-mechanical-geometry.js';

const PI=Math.PI;
const incline=q=>({radius:8.6,cutCenterHeight:6.4,cutSlope:(q.leftHigh?-1:1)*3.1/8.6});
function body(n,q){
 const block=(x,y,z)=>makeBox([-x/2,-y/2,0],[x/2,y/2,z]);
 const hole=(r,h,x=0,y=0,z=-1)=>makeCylinder(r,h+2,[x,y,z]);
 if(n===1)return [block(25.8,13.4,8.4).cut(hole(5,8.4)),[25.8,13.4,8.4],(25.8*13.4-25*PI)*8.4];
 if(n===2){
  const {base,total}=q;
  const cap=makeBox([-10,-12,base],[10,12,total]);
  return [block(32,44,base).fuse(cap).simplify(),[32,44,total],32*44*base+20*24*(total-base)];
 }
 if(n===4){
  const {radius,cutCenterHeight,cutSlope}=incline(q);
  const h=x=>cutCenterHeight+cutSlope*x;
  const wedge=draw([-12,h(-12)]).lineTo([12,h(12)]).lineTo([12,13]).lineTo([-12,13]).close()
   .sketchOnPlane('XZ',[0,-10,0]).extrude(20,{extrusionDirection:[0,1,0]});
  return [makeCylinder(radius,11).cut(wedge),[2*radius,2*radius,h(radius*Math.sign(cutSlope))],PI*radius**2*cutCenterHeight];
 }
 if(n===5){
  const tool=makeBox([-11,-3.6,q.lower?-1:6.2],[11,3.6,q.lower?5:12.2]);
  return [block(20.4,14.4,11.2).cut(tool),[20.4,14.4,11.2],20.4*(14.4*11.2-7.2*5)];
 }
 if(n===6){
  const tool=makeCylinder(4.3,5.8,[0,0,q.reverse?-1:10.2]);
  return [block(19,15,15).cut(hole(2.3,15)).cut(tool),[19,15,15],
    19*15*15-PI*(4.3**2*4.8+2.3**2*10.2)];
 }
 if(n===7){
  let wheel=makeCylinder(14.9,4).cut(hole(4.3,4));
  for(let i=0;i<q.count;i++){
   const angle=2*PI*i/q.count;
   wheel=wheel.cut(hole(1.7,4,11.2*Math.sin(angle),11.2*Math.cos(angle)));
  }
  return [wheel,[29.8,29.8,4],4*PI*(14.9**2-4.3**2-q.count*1.7**2)];
 }
 if(n===8){
  const r=q.width/2,d=q.pitch/2;
  const tool=draw([-d,-r]).lineTo([d,-r]).threePointsArcTo([d,r],[d+r,0])
    .lineTo([-d,r]).threePointsArcTo([-d,-r],[-d-r,0]).close().sketchOnPlane('XY',[0,0,5]).extrude(4);
  return [block(32,16,8).cut(tool),[32,16,8],32*16*8-3*(q.pitch*q.width+PI*r*r)];
 }
 throw new Error('Missing chapter shape '+n);
}
const vert=(x,h)=>`M${x} 1V${-h-1}`;
const cross=(x,y,r)=>`M${x-r} ${y}h${2*r}M${x} ${y-r}v${2*r}`;
function axes(n,q,[x,y,h]){
 const axes={front:[],side:[],top:[]};
 if([1,4,6,7].includes(n)){
  axes.front.push(vert(0,h));
  axes.side.push(vert(0,h));
  axes.top.push(cross(0,0,n===1?6.2:n===6?5.3:x/2+1));
 }
 if(n===7){
  axes.top.push('M11.2 0a11.2 11.2 0 1 0 -22.4 0a11.2 11.2 0 1 0 22.4 0Z');
  for(let i=0;i<q.count;i++){
   const a=i*2*PI/q.count,b=+(11.2*Math.sin(a)).toFixed(6),c=+(11.2*Math.cos(a)).toFixed(6);
   if(b)axes.front.push(vert(b,h));
   if(c)axes.side.push(vert(-c,h));
   axes.top.push(`M${b*0.75} ${-c*0.75}L${b*1.25} ${-c*1.25}`);
  }
 }
 if(n===8){
  const r=(q.pitch+q.width)/2+1;
  axes.top.push(`M-${r} 0H${r}`,...[-1,1].map(k=>`M${k*q.pitch/2} -${q.width/2+1}v${q.width+2}`));
  axes.front.push(vert(-q.pitch/2,h),vert(q.pitch/2,h));
  axes.side.push(vert(0,h));
 }
 return axes;
}
function project(shape,n,q,dims,engine){
 const [x,y,h]=dims;
 const frames={front:[-x/2-2,-h-2,x+4,h+4],side:[-y/2-2,-h-2,y+4,h+4],top:[-x/2-2,-y/2-2,x+4,y+4]};
 const centers=axes(n,q,dims);
 return Object.fromEntries(Object.entries(engine.TEXTBOOK_PROJECTION_CAMERAS).map(([sheetView,cameraPlane])=>{
   const frame=frames[sheetView];
   let visiblePathData,hiddenPathData;
   if(n===4){
     ({visiblePathData,hiddenPathData}=obliqueProjection(sheetView,incline(q)));
   }else{
     const {visible,hidden}=drawProjection(shape,cameraPlane);
     const paths=d=>[...new Set(d.toSVGPaths().flat(Infinity).filter(Boolean))];
     visiblePathData=paths(visible);hiddenPathData=paths(hidden);
   }
   const centerlinePathData=[...new Set(centers[sheetView])];
   return [sheetView,{sheetView,cameraPlane,frame,viewBox:frame.join(' '),horizontalMirrored:false,
     visiblePathData,hiddenPathData,centerlinePathData,visiblePaths:visiblePathData.length,
     hiddenPaths:hiddenPathData.length,centerlinePaths:centerlinePathData.length}];
 }));
}

export async function prepareCases(dir,kernel){
 const root=join(dir,'readings','cases'),stamp='.cache/reading-cases-hash',hash=createHash('sha256');
 for(const file of ['tools/prepare-cases.mjs','reading/chapters.js','reading/case-models.js','reading/face-map.js',
    'replicad-kernel-worker.js','textbook-mechanical-geometry.js','tests/helpers/exact-kernel.mjs','package-lock.json'])hash.update(await readFile(file));
 const fingerprint=hash.digest('hex');
 const cases=solidChapters.filter(n=>n!==13).flatMap(n=>(n===1?[false]:[false,true]).map(b=>({n,b,...caseModel(n,b)})));
 const path=key=>join(dir,'readings',key+'.bin');
 if(await readFile(stamp,'utf8').catch(()=>'')===fingerprint&&
   await Promise.all(cases.map(({key})=>access(path(key)))).then(()=>true,()=>false))return;
 await mkdir(root,{recursive:true});
 const engine=await kernel();
 for(const {n,b,key,targets} of cases){
  const q=exercise(n,b),[shape,dims,volume]=body(n,q),projections=project(shape,n,q,dims,engine);
  const {facts,renderMesh}=engine.commonFacts(shape,key,projections);
  const book=faceBook(renderMesh.faces);
  const sampleHits=targets.map(t=>book.nearest(t.point));
  const passed=facts.topologyValid&&facts.projectionAlignmentValid&&facts.projectionsValid&&
   dims.every((x,i)=>Math.abs(facts.bounds.size[i]-x)<1e-4)&&Math.abs(facts.volume-volume)<1e-4&&
   sampleHits.every(h=>h.distance<.04)&&new Set(sampleHits.map(h=>h.group)).size===targets.length;
  if(!passed)throw new Error('Case validation failed '+JSON.stringify({key,dims,volume,facts,errors:sampleHits.map(h=>h.distance)}));
  Object.assign(facts,{passed,teachingExample:true});
  const data=JSON.stringify({key,facts,projections,renderMesh},(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v);
  await writeFile(path(key),deflateSync(data,{level:9}));
  console.log('Chapter case',key,facts.bounds.size,facts.faceCount,'faces');
 }
 await writeFile(stamp,fingerprint);
}
