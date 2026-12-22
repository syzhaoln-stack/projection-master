import {test} from 'node:test';
import {createHash} from 'node:crypto';
import {plans,mass} from '../reading/bracket.js';
import {bracketLessons,reviewText} from '../reading/bracket-lesson.js';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
import {COMPOUND_LESSONS} from '../compound-projection-lessons.js';
import {TEXTBOOK_MECHANICAL_CATALOG} from '../textbook-mechanical-models.js';
import {referenceFor,references,compoundModels,preparedLesson} from '../reading/reference.js';
import {construction,modelLessons,hints} from '../reading/lessons.js';
import {views,sheetLayout,pointsOnSheet,edgesOnSheet,landmark,nearEdges,project,rayOrigin,drawingFrames} from '../reading/projection.js';
import {laidOut,worldPoint,onMovingSheet,markName} from '../reading/trihedron.js';
import {lettersOf,trace,lerp} from '../reading/basic-board.js';

const read=key=>JSON.parse(inflateSync(readFileSync(new URL('../.cache/print-public/readings/'+key+'.bin',import.meta.url))));
const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} ≠ ${b}`);
const all=[...references.map(({key},i)=>({key,i,step:true})),...TEXTBOOK_MECHANICAL_CATALOG.map(m=>({key:m.id}))];
test('first-angle coordinates retain the two shared dimensions in each pair of views',()=>{
  const p=[-5.4,-9,30];
  assert.deepEqual(project(p,'front'),[-5.4,-30]);
  assert.deepEqual(project(p,'top'),[-5.4,9]);
  assert.deepEqual(project(p,'side'),[9,-30]);
  for(const v of views){
    const q=project(p,v);
    assert.deepEqual(project(rayOrigin(q,v,42),v),q);
  }
});
test('landscape tool labels leave more drawing space while preserving first-angle alignment',()=>{
 const p={front:{frame:[-22,-27,44,29]},top:{frame:[-22,-16,44,32]},side:{frame:[-16,-27,32,29]}};
 for(const [w,h] of [[320,109],[388,156],[480,187]]){
   const normal=sheetLayout(p,w,h),wide=sheetLayout(p,w,h,'',{tool:true});
   assert.ok(wide.rail>0&&wide.scale>1.09*normal.scale);
   const {front:f,top:t,side:s}=wide.boxes;
   approx(f.left,t.left);approx(f.top,s.top);approx(t.height,s.width);
   assert.ok(f.left>=wide.rail-.001&&s.left+s.width<=w-wide.rail+.001);
   assert.ok(f.top+f.height<t.top&&t.top+t.height<=h);
   assert.equal(sheetLayout(p,w,h,'front',{tool:true}).rail,0);
 }
});

test('the teaching examples cover every construction step and textbook model',()=>{
  assert.equal(references.length,14);
  assert.equal(all.length,22);
  assert.deepEqual(Object.keys(modelLessons).sort(),TEXTBOOK_MECHANICAL_CATALOG.map(m=>m.id).sort());
  for(const lesson of COMPOUND_LESSONS){
    assert.equal(construction[compoundModels[lesson.id]].length,lesson.stages.length);
  }
  const tasks=Object.values(construction).flat().concat(Object.values(modelLessons).flat());
  assert.equal(tasks.length,30);
  for(const task of tasks){
    assert.ok(hints[task.name]?.length,task.name);
    assert.ok(task.options[task.answer]);assert.ok(task.why);
    assert.equal(new Set(task.options).size,task.options.length);
  }
});
test('reference lookup never substitutes an unmodified solid for edits or a fabrication copy',async()=>{
  for(const {key,payload} of references){
    assert.equal(referenceFor(payload),key);
    assert.equal(referenceFor({...payload,slotLength:40.3}),null);
    assert.equal(referenceFor({...payload,printCopy:true}),null);
    assert.equal(referenceFor({...payload,visibleComponents:['missing']}),null);
    assert.equal(referenceFor({...payload,cutterValues:{...payload.cutterValues,custom:{x:.1}}}),null);
  }
  const edited={...references[0].payload,slotLength:30};
  assert.equal(await preparedLesson(edited,async p=>p),edited);
});
test('chapter 13 sources, datum dimensions, volume and estimates agree with all three solids',()=>{
  assert.deepEqual(plans.map(p=>[p.length,p.depth,p.height,p.roof,p.under]),[[56,22,32,5,5],[56,22,36,5,5],[52,22,28,1,1]]);
  const sheets=plans.map(p=>drawingFrames(read(p.id)));
  for(const v of views)for(const sheet of sheets)assert.deepEqual(sheet[v].frame,sheets[0][v].frame);
  for(const p of plans){
    const source=read(p.id);
    const bytes=readFileSync(new URL('../assets/chapter13/ear-'+p.code+'.step',import.meta.url));
    assert.equal(createHash('sha256').update(bytes).digest('hex'),p.sha256);
    assert.deepEqual(bytes,readFileSync(new URL('../.cache/print-public/parts/'+p.id+'.step',import.meta.url)));
    assert.equal(source.facts.sourceSHA256,p.sha256);
    assert.equal(source.facts.commonFrame,true);
    assert.equal(source.facts.semanticValid,true);
    approx(p.volume,source.facts.volume);
    const [x,z]=p.tangent;
    approx(Math.hypot(p.x-x,p.h-z),p.r);
    approx((p.x-x)*x+(p.h-z)*(z-p.t),0);
    const [X,Z]=[x,z].map(n=>+n.toFixed(7));
    const projection=source.projections;
    assert.ok(projection.front.visiblePathData[0].includes(`L${X} -${Z}`));
    assert.ok(projection.side.visiblePathData[0].endsWith(`M-16 -${p.t}V-${Z}`));
    assert.ok(projection.top.visiblePathData[0].includes(`M0 -16H${X}M`));
    assert.ok(reviewText(p).includes('方案 '+p.code));
    assert.equal(bracketLessons[p.id].length,2);
    assert.equal(mass(p,7.85).toFixed(2),({A:'141.61',B:'180.05',C:'116.63'})[p.code]);
    assert.equal(mass(p,2.7).toFixed(2),({A:'48.71',B:'61.93',C:'40.11'})[p.code]);
  }
});
for(const {key,step} of [...all,...plans.map(p=>({key:p.id}))]){
  test('drawing, projected measurements and teaching landmarks agree for '+key,()=>{
    const source=read(key);
    assert.equal(source.key,key);assert.ok(source.facts.passed);
    assert.ok(!source.facts.printAdaptation);
    const projections=drawingFrames(source),edges=edgesOnSheet(source.renderMesh.edges);
    const tasks=step?[construction[key.split('-')[0]][+key.split('-')[1]]]:modelLessons[key]||bracketLessons[key];
    for(const t of tasks){
      const result=landmark(edges,t.point);
      assert.ok(result.distance<.015,JSON.stringify({key,t:t.name,error:result.distance}));
      const p=result.point;
      for(const v of views){
        const coords=project(p,v),frame=projections[v].frame;
        for(let i=0;i<2;i++)assert.ok(coords[i]>=frame[i]-.001&&coords[i]<=frame[i]+frame[i+2]+.001,`${t.name} outside ${v}`);
        const segments=edges[result.edge].views[v];
        const length=segments.reduce((sum,c,i)=>sum+(i%2?Math.hypot(c[0]-segments[i-1][0],c[1]-segments[i-1][1]):0),0);
        if(length>1e-4)assert.ok(nearEdges(edges,v,coords,.05).some(e=>e.edge===result.edge));
      }
      for(const [w,h] of [[390,236],[830,498],[324,212],[618,790]]){
        const sheet=sheetLayout(projections,w,h),dots=pointsOnSheet(sheet,p);
        const {front:f,top:b,side:s}=dots;
        approx(f[0],b[0]);approx(f[1],s[1]);
        approx(s[0]-sheet.boxes.side.left,b[1]-sheet.boxes.top.top);
        for(const v of views){
          const box=sheet.boxes[v];
          const a=box.inverse(dots[v]);
          project(p,v).forEach((value,i)=>approx(value,a[i]));
          assert.ok(box.left>=0&&box.top>=0&&box.left+box.width<=w+.001&&box.top+box.height<=h+.001);
          const single=sheetLayout(projections,w,h,v);
          assert.deepEqual(Object.keys(single.boxes),[v]);
          assert.ok(single.scale>=sheet.scale);
        }
      }
    }
  });
}
test('base fillet tangencies are not sharp edges and current-stage bounds leave room for headings',()=>{
  const base=read('textbook51-0');
  const f=base.projections.front;
  assert.ok(drawingFrames(base).front.frame[3]<f.frame[3]/2);
  for(const v of ['front','side']){
    for(const d of base.projections[v].visiblePathData)assert.doesNotMatch(d,/([ML]) (-?17\.8|11\.8) (?:0|-3\.2) L \2 (0|-3\.2)(?= |$)/);
  }
  assert.equal(read('textbookFlange').projections.top.centerlinePathData.length,10);
  assert.equal(read('textbookValveAdapter').projections.side.centerlinePathData.length,10);
});
test('line of sight at the bottom slot identifies both coinciding edges',()=>{
  const edges=edgesOnSheet(read('textbook55').renderMesh.edges);
  const hits=nearEdges(edges,'front',[0,-10.5],.05);
  assert.ok(hits.some(({point})=>Math.abs(point[1]-8)<1e-5));
  assert.ok(hits.some(({point})=>Math.abs(point[1]+8)<1e-5));
});
test('point tracking joins the same endpoint to its three principal plane projections',()=>{
  const p={x:1.2,y:-1,z:1.5},q={x:0,y:0,z:.25};
  const entities=[{type:'line',points:[p,q],pointLabels:['A','B']}];
  assert.deepEqual(lettersOf(entities,false),{A:p,B:q});
  assert.deepEqual(trace(entities,false,'A').map(r=>r[1]),[{...p,y:0},{...p,x:0},{...p,z:0}]);
  assert.deepEqual(lerp(p,q,.5),{x:.6,y:-.5,z:.875});
});

test('book figure 3-10 uses X left, Y toward the observer and Z upwards',()=>{
  const p={x:2,y:1.25,z:1.5};
  assert.deepEqual(worldPoint(p),[-2,1.5,1.25]);
  assert.deepEqual(laidOut(p,'front'),[-2,-1.5]);
  assert.deepEqual(laidOut(p,'side'),[1.25,-1.5]);
  assert.deepEqual(laidOut(p,'top'),[-2,1.25]);
  for(const v of views){
    const end=onMovingSheet(p,v,1),flat=laidOut(p,v);
    approx(end[0],flat[0]);approx(end[1],-flat[1]);approx(end[2],0);
    for(let i=0;i<=90;i++)approx(Math.hypot(...onMovingSheet(p,v,i/90)),Math.hypot(...flat));
  }
});
test('book figure 3-13 puts the obscured point in parentheses in each projection',()=>{
  const p={x:1,y:1,z:1};
  for(const [v,axis,expected] of [['front','y','b′(a′)'],['side','x','b″(a″)'],['top','z','b(a)']]){
    const points={A:p,B:{...p,[axis]:1.5}};
    assert.deepEqual(laidOut(points.A,v),laidOut(points.B,v));
    for(const ids of [['A','B'],['B','A']])assert.equal(markName(ids,v,points),expected);
  }
});
