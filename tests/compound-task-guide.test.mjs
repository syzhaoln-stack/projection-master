import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
import {COMPOUND_LESSONS,createCompoundLessonState} from '../compound-projection-lessons.js';
import {holeOrder,taskPlan,stepButtons,holeProgress} from '../compound-task-guide.js';
import {referenceFor,references,partialHoles} from '../reading/reference.js';
import {fitView,alignmentSegments,exposedLimits} from '../compound-sheet.js';

function read(key) {
  const source=new URL('../.cache/print-public/readings/'+key+'.bin',import.meta.url);
  return JSON.parse(inflateSync(readFileSync(source)));
}
const first=COMPOUND_LESSONS.find(item=>item.id==='example-5-1');
const defaults=createCompoundLessonState(first);

test('one visible sequence covers each textbook stage, with tools deferred on the support',()=>{
  for(const lesson of COMPOUND_LESSONS){
    for(const [stageIndex,stage] of lesson.stages.entries()){
      const state={...createCompoundLessonState(lesson),stageIndex,appliedCutters:stage.appliedCutters};
      const plan=taskPlan(lesson,state);
      assert.equal(plan.kind,stageIndex===lesson.stages.length-1?'read':'advance');
      assert.ok(plan.next&&plan.tip&&plan.viewName);
      const nav=stepButtons(plan,stageIndex);
      assert.equal(nav.match(/data-compound-stage/g).length,lesson.stages.length);
      assert.equal(nav.match(/aria-current/g).length,1);
      if(lesson===first)assert.equal(plan.advanced,stageIndex===3);
    }
  }
});

test('the three holes can be completed in any order and undone in reverse',()=>{
  for (const a of holeOrder) for(const b of holeOrder.filter(value=>value!==a)){
    const c=holeOrder.find(value=>value!==a&&value!==b);
    const state={...defaults,stageIndex:3,appliedCutters:[]};
    for(const [index,id] of [a,b,c].entries()){
      state.activeCutterId=id;
      const plan=taskPlan(first,state);
      assert.equal(plan.kind,'cut');
      assert.equal(plan.id,id);
      assert.equal(plan.view,id==='bore'?'front':'top');
      assert.equal(holeProgress(plan,state.appliedCutters).match(/class="cut"/g)?.length??0,index);
      state.appliedCutters.push(id);
    }
    assert.equal(taskPlan(first,state).kind,'read');
    for(const id of [c,b,a]){
      state.activeCutterId=state.appliedCutters.pop();
      assert.equal(taskPlan(first,state).id,id);
    }
  }
});

test('manual isolation, explosion, offsets and disassembly must return to solid before advancing',()=>{
  for (const delta of [{isolatedComponent:'base'},{explode:.321},{detachedComponents:['rib']},{assemblyOffsets:{rib:{x:.1,y:0,z:0}}}]){
    assert.equal(taskPlan(first,{...defaults,...delta}).kind,'restore');
  }
});

test('all six partial solid variants are exact, distinct and never stand in for a moved cutter',()=>{
  assert.equal(partialHoles.length,6);
  const sources=new Set();
  for(const {key,payload} of partialHoles){
    const r=read(key);
    assert.ok(r.facts.passed&&!r.facts.printAdaptation&&r.renderMesh.faces.vertices.length);
    sources.add(JSON.stringify(r.projections));
    assert.equal(referenceFor({...payload,appliedCutters:[...payload.appliedCutters].reverse()}),key);
    for(const id of holeOrder){
      const values=structuredClone(payload.cutterValues);
      values[id].x+=.01;
      assert.equal(referenceFor({...payload,cutterValues:values}),null);
    }
  }
  assert.equal(sources.size,6);
  const current=read('textbook51');
  assert.deepEqual(current.projections,read('textbook51-3').projections);
});

test('support datums survive construction, without a false tangent, double-stroked rib or duplicate axes',()=>{
  for (const {key} of [...references,...partialHoles].filter(({key})=>key.startsWith('textbook51'))){
    const {front,side,top}=read(key).projections;
    assert.ok(front.centerlinePathData.some(d=>d.includes('-20.5')));
    assert.ok(side.centerlinePathData.some(d=>d.includes('-20.5')));
    for (const path of [...side.visiblePathData,...side.hiddenPathData]){
      assert.doesNotMatch(path,/11\.8 0 L 11\.8 -3\.2|11\.8 -3\.2 L 11\.8 0/);
      assert.doesNotMatch(path,/-14 -20\.5 L -11\.5 -20\.5|-11\.5 -20\.5 L -14 -20\.5/);
    }
    if(!['textbook51-0','textbook51-1'].includes(key)){
      for(const x of [-1.7,1.7]){
        const line=`M ${x} -11.5 L ${x} 16`;
        assert.equal(top.hiddenPathData.filter(d=>d===line).length,1,key+' rib');
        assert.ok(!top.visiblePathData.includes(line));
      }
    }
  }
  const side=read('textbook51-3').projections.side;
  assert.equal(side.centerlinePathData.filter(p=>p==='M 10.5 1.2 L 10.5 -4.4').length,1);
  for(const x of [8.7,12.3]){
    assert.equal(side.hiddenPathData.filter(p=>p===`M ${x} 0 L ${x} -3.2`).length,1);
  }
});

test('first-angle transfer meets the arch, preserves projection coordinates and bisects the depth square',()=>{
  const {projections:p,renderMesh:m}=read('textbook51-3');
  const boxes={};
  for (const [view,x,y] of [['front',0,0],['side',290,0],['top',0,270]]){
    const frame=p[view].frame;
    boxes[view]=fitView(frame,{x,y,width:5*frame[2],height:5*frame[3]});
  }
  const bounds=exposedLimits({front:{x:-22,width:44,y:-34.7,height:34.7},side:{x:-16,width:32}},m.edges.lines);
  const g=alignmentSegments(boxes,bounds);
  assert.ok(Math.abs(g.elevation[0][0][0]-boxes.front.at(0,-34.7)[0])<.4);
  for(const point of [null,[-15.5,-3.2,10.5],[0,-20.5,0]]){
    const {length,elevation,transfer,start,end}=alignmentSegments(boxes,bounds,point);
    assert.equal(end[0]-start[0],end[1]-start[1]);
    for(const [a,b] of length)assert.equal(a[0],b[0]);
    for(const [a,b] of elevation)assert.equal(a[1],b[1]);
    for (const [a,c,b] of transfer) {
      assert.equal(a[1],c[1]);assert.equal(b[0],c[0]);
      assert.equal(c[1]-start[1],c[0]-start[0]);
    }
  }
});
