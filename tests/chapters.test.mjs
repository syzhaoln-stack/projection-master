import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chapters,exercise,matches,coaching} from '../reading/chapters.js';
import {nextRecord,recommend} from '../reading/chapter-review.js';
import {figure,isoPoint,pointerValue} from '../reading/chapter-figures.js';
import {sceneURL} from '../reading/chapter-link.js';
import {attempt,createDrill,keyboardPlace,plotDrill} from '../reading/locate-point.js';
import {project,views} from '../reading/projection.js';

test('scene links keep the selected chapter separate from the active app',()=>{
 const base='http://localhost/?mode=explore&model=textbook51';
 assert.equal(sceneURL(base+'&chapter=6&variant=b').search,'?chapter=6&variant=b');
 for(const bad of ['0','14','-1','NaN','3.5','hello',''])assert.equal(sceneURL(base+'&chapter='+bad).search,'');
});
test('exercise Cartesian pitch and isometric axes stay consistent with their figures',()=>{
 const axes=[isoPoint(1,0,0),isoPoint(0,1,0),isoPoint(0,0,1)];
 for(const [x,y] of axes){
  assert.ok(Math.abs(Math.hypot(x,y)-1)<1e-9);
  for(const [u,v] of axes)if(x!==u||y!==v)assert.ok(Math.abs(x*u+y*v+.5)<1e-9);
 }
 for(const b of [false,true]){
  const a=exercise(3,b),c=exercise(12,b);
  assert.deepEqual(pointerValue(3,[286+22*a.y-3,180-22*a.z+5]),a.goal);
  assert.deepEqual(pointerValue(12,[78+4.4*c.goal.x+4,262-4.4*c.goal.y-9]),c.goal);
  assert.equal(pointerValue(3,[100,200]),null);
 }
});

for(let n=1;n<=chapters.length;n++)test('chapter '+n+' is solvable in both conditions without an answer in the initial state',()=>{
 const row=chapters[n-1];
 assert.match(row.href,/^\?mode=/);
 for(const b of [false,true]){
  const q=exercise(n,b);
  assert.ok(q.task&&q.hint&&q.signal&&q.why);
  assert.ok(matches(q.goal,q.goal));
  assert.ok(!matches(q.start,q.goal),'initial state');
  const list=[q.start,q.goal];
  for(const f of q.fields||[]){
   const v=q.goal[f.key];
   assert.ok(v>=f.min&&v<=f.max);
   assert.ok(Number.isInteger((v-q.start[f.key])/f.step));
   for(let i=f.min;i<=f.max;i+=f.step)list.push({...q.start,[f.key]:i});
  }
  if(q.choices){
   const solutions=q.choices.map(([key])=>key);
   if(q.multi){
    for(const key of solutions)assert.equal(typeof q.goal[key],'boolean');
   }else{
    assert.ok(solutions.includes(q.goal.pick));
    list.push(...solutions.map(pick=>({pick})));
   }
  }
  if(n===2)assert.equal(q.goal.rise+q.base,q.total);
  if(n===7)assert.equal(q.goal.count*(b?60:90),360);
  if(n===8)assert.equal(q.goal.total,q.width+q.pitch);
  if(n===9)assert.equal(q.goal.pick/200,q.gap);
  for(const solution of list){
   const drawing=figure(n,q,solution,{done:matches(solution,q.goal),blocked:n===10&&solution.offset!==0,help:true});
   assert.doesNotMatch(drawing,/undefined|NaN|Infinity/);
   assert.match(drawing,/<path/);
  }
 }
});
test('two known projections determine the third with screen-space feedback',()=>{
 const p=[7,-5,18];
 const boxes=Object.fromEntries(views.map(v=>[v,{left:0,top:0,width:100,height:100,map:q=>q,inverse:q=>q}]));
 const known=Object.fromEntries(views.map(v=>[v,project(p,v)]));
 const axes={front:['length','height'],side:['width','height'],top:['length','width']};
 for(const view of views){
   const drill=createDrill(view);
   const [x,y]=known[view];
   const fresh=plotDrill(drill,boxes,known,()=>{throw new Error('an alignment guide should be opt-in');});
   assert.equal(fresh.pin,'');
   assert.doesNotMatch(fresh.grid,/rd-pin/);
   assert.deepEqual(keyboardPlace(boxes,drill,'ArrowDown',2,true),{q:[50,51],radius:3});
   for(const [dX,dY,ok,axis] of [[1,0,true,0],[4,4,false,1],[8,-1,false,0],[0,8,false,1]]){
     const ans=attempt({...drill,guess:[x+dX,y+dY],radius:4},p);
     assert.equal(ans.ok,ok);
     assert.equal(ans.wrong,axes[view][axis]);
   }
 }
});
test('a correct choice never receives a correction in the opposite direction',()=>{
 for(let n=1;n<=13;n++)for(const b of [false,true]){
   const q=exercise(n,b);
   assert.equal(coaching(q,q.goal),q.signal);
   assert.ok(coaching(q,q.start));
 }
});
test('hole angle and clearance disclose computed readings after a check',()=>{
 for(const n of [7,9])for(const b of [false,true]){
   const q=exercise(n,b);
   const v=n===7?{count:5}:{pick:80};
   const answer=n===7?'72°':'0.40';
   assert.ok(!figure(n,q,v).includes('>'+answer+'<'));
   for(const mode of [{checked:true},{done:true}])assert.ok(figure(n,q,v,mode).includes('>'+answer+'<'));
 }
});
test('first successful check distinguishes help, repeats and demonstrations',()=>{
 const trace=events=>events.reduce(nextRecord,undefined);
 assert.equal(trace(['active','active','correct']),'first');
 assert.equal(trace(['wrong','active','correct']),'repeat');
 assert.equal(trace(['hint','active','wrong','correct']),'guided');
 assert.equal(trace(['wrong','hint','demo','active','correct']),'afterDemo');
 assert.equal(trace(['demo','wrong']),'demo');
 assert.equal(trace(['correct','demo','hint','active','correct']),'first');
 assert.equal(trace(['wrong','correct','active','correct']),'repeat');
});
test('chapter review suggests an untouched variation and never treats watching as passing',()=>{
 const a={};for(let i=1;i<=13;i++){a[i+'A']='first';a[i+'B']='guided';}
 assert.equal(recommend(a,13,true,13),undefined);
 a['7A']='demo';
 assert.deepEqual(recommend(a,5,true,13),{n:7,b:false,type:'demo'});
 delete a['7B'];
 assert.deepEqual(recommend(a,7,false,13),{n:7,b:true,type:undefined});
});
