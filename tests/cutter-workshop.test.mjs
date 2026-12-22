import test from 'node:test';
import assert from 'node:assert/strict';
import {cutterPreview} from '../reading/cutter-model.js';
import {axisReading,snapValue} from '../reading/cut-plan.js';
import {onPlane} from '../reading/cutter-handle.js';
import {constructionSection,selectSection} from '../reading/construction-section.js';
import {BufferGeometry,Float32BufferAttribute} from 'three';
import {Brush,Evaluator,INTERSECTION,computeMeshVolume} from 'three-bvh-csg';
import {COMPOUND_LESSONS,createCompoundLessonState} from '../compound-projection-lessons.js';
import {nextCut,newSurface,cutHint,alignHole} from '../reading/cut-plan.js';
import {holeGuide} from '../reading/cutter-sheet.js';
import {cutterShape} from '../reading/cutter-model.js';
import {faceBook} from '../reading/face-map.js';
import fs from 'node:fs';import {inflateSync} from 'node:zlib';
const src=key=>JSON.parse(inflateSync(fs.readFileSync(new URL('../.cache/print-public/readings/textbook'+key+'.bin',import.meta.url))));
for(const lesson of COMPOUND_LESSONS){
 test(lesson.label+' — each tool meets only the intended stock, in the correct order',()=>{
 const n=lesson.id.slice(-3).replace('-','');
 const state=createCompoundLessonState(lesson);
 if(n==='51')state.stageIndex=2;
 const seq=n==='51'?['2','cut-1','cut-3','3']:['0','1','2','3'];
 for(let j=0;j<3;j++){
  const c=nextCut(lesson,state);
  const f=src(n+'-'+seq[j]),m=f.renderMesh.faces,g=src(n+'-'+seq[j+1]);
  const a=new BufferGeometry();a.setAttribute('position',new Float32BufferAttribute(m.vertices,3));a.setIndex(Array.from(m.triangles));
  const solver=new Evaluator();solver.useGroups=false;solver.attributes=['position'];solver.useCDTClipping=true;
  const stock=new Brush(a);
  const {tools}=cutterShape(c.id,c.values);
  let vol=0;
  for(const gg of tools){gg.clearGroups();const res=solver.evaluate(stock,new Brush(gg),INTERSECTION);vol+=computeMeshVolume(res.geometry)}
  const diff=f.facts.volume-g.facts.volume;
  const target=faceBook(g.renderMesh.faces).nearest(newSurface(c.id,c.values));
  assert.ok(diff>0&&Math.abs(vol/diff-1)<.002,c.id);
  assert.ok(target.distance<.01,c.id);
  const preview=cutterPreview(m),before=JSON.stringify(m);
  for(const variant of ['min','default','max']){
   const values=variant==='default'?c.values:Object.fromEntries(c.axes.map(axis=>[axis.id,axis[variant]]));
   const sample=preview.make(c.id,values,c.length);
   assert.equal(sample.hit,true);
   for(const v of ['front','side','top']){
     for(const path of [sample.range[v],sample.outline[v]]){
       assert.ok(path.startsWith('M')&&path.endsWith('Z')&&!/NaN|Infinity/.test(path),c.id+' '+v);
     }
   }
   sample.tools.forEach(tool=>tool.dispose());
  }
  assert.equal(JSON.stringify(m),before,c.id+' preview must not change the lesson mesh');
  preview.dispose();
  Object.assign(state,{stageIndex:c.nextIndex,appliedCutters:c.applied});
 }
 assert.equal(nextCut(lesson,state),null);
 });
}
test('the selected uncut hole wins, with textbook order for stale and unknown tools',()=>{
 const lesson=COMPOUND_LESSONS[0],state=createCompoundLessonState(lesson);
 state.activeCutterId='base-hole-right';
 state.stageIndex=2;
 assert.equal(nextCut(lesson,state).id,'bore');
 state.stageIndex=3;
 assert.equal(nextCut(lesson,state).id,'base-hole-right');
 state.appliedCutters=['base-hole-right'];
 assert.equal(nextCut(lesson,state).id,'bore');
 state.activeCutterId='bogus';
 assert.equal(nextCut(lesson,state).id,'bore');
 state.appliedCutters.push('bore');
 assert.equal(nextCut(lesson,state).id,'base-hole-left');
});

test('alignment compares against a real drilled hole in either order, including a custom depth',()=>{
 const lesson=COMPOUND_LESSONS[0];
 for(const side of ['left','right']){
   const first='base-hole-'+side;
   const state={...createCompoundLessonState(lesson),stageIndex:3,activeCutterId:first,appliedCutters:[]};
   const tool=nextCut(lesson,state);
   assert.match(cutHint(tool),/黄圆/);
   assert.equal(holeGuide(tool,'top'),'');
   state.cutterValues[first].z=1.2;
   state.appliedCutters.push(first);
   state.activeCutterId=side==='left'?'base-hole-right':'base-hole-left';
   const second=nextCut(lesson,state);
   assert.match(cutHint(second),/相差 1\.5 mm.*12 mm/);
   const [x,z]=second.axes;
   assert.match(holeGuide(second,'top'),/data-hole-guide="offset"/);
   assert.equal(holeGuide(second,'front'),'');
   assert.equal(holeGuide(second,'side'),'');
   assert.equal(alignHole(second,z,1.18,true),1.2);
   assert.equal(alignHole(second,z,1.16,true),1.16);
   assert.equal(alignHole(second,z,1.18,false),1.18);
   assert.equal(alignHole(second,x,1.18,true),1.18);
   second.values.z=1.2;
   assert.match(holeGuide(second,'top'),/data-hole-guide="aligned"/);
   assert.match(cutHint(second),/同一条水平线/);
 }
});

test('relative size of 5-6 slot and the original half-mm base bore centre are preserved',()=>{
 const lesson=COMPOUND_LESSONS[2],s=createCompoundLessonState(lesson);
 const v=nextCut(lesson,s);
 assert.deepEqual(v.axes.map(a=>axisReading(a,v.values[a.id])),['6.5 mm','4.75 mm','3.6 mm']);
 const holes=nextCut(COMPOUND_LESSONS[0],{...createCompoundLessonState(COMPOUND_LESSONS[0]),stageIndex:3,appliedCutters:['bore']});
 const axis=holes.axes[1];
 assert.equal(axisReading(axis,holes.values.z),'10.5 mm');
 assert.equal(snapValue(axis,1.05,1.05),1.05);
 assert.equal(snapValue(axis,1.04,1.05),1.04);
 assert.equal(snapValue(axis,30,1.05),1.3);
 assert.deepEqual(onPlane(20,-10,[10,0],[0,-10]),[2,1]);
 assert.deepEqual(onPlane(20,20,[0,0],[0,10]),[0,2]);
});

test('a merged B-rep face spanning the base and rib is split on the 3.2 mm datum',()=>{
 const mesh=src('51-3').renderMesh.faces;
 const book=faceBook(mesh);
 function section(p){
   const hit=book.nearest(p);
   const f={...hit,...book.select(hit.group)};
   const s=constructionSection('textbook51',f,3,true);
   return selectSection(mesh,s,f);
 }
 const base=section([9,-16,1.6]),rib=section([0,-16,6]);
 assert.equal(rib.original.group,base.original.group);
 const bounds=(hit,axis)=>{
   const vals=hit.mesh.vertices.filter((_,i)=>i%3===axis);
   return [Math.min(...vals),Math.max(...vals)].map(v=>+v.toFixed(4));
 };
 assert.deepEqual(bounds(base,2),[0,3.2]);
 assert.deepEqual(bounds(rib,2),[3.2,10]);
 assert.deepEqual(bounds(rib,1),[-16,11.5]);
 assert.deepEqual(bounds(rib,0),[-1.7,1.7]);
 assert.ok(Object.values(rib.views).every(v=>v.kind==='part'&&v.d.includes('Z')));
});
