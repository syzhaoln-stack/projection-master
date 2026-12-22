import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
import {hiddenStrokes} from '../reading/hidden-strokes.js';
import {teachingAxis,axisReading,snapValue,remainingWall} from '../reading/cut-plan.js';
import {COMPOUND_LESSONS} from '../compound-projection-lessons.js';

const root=new URL('../.cache/print-public/readings/',import.meta.url);
const read=key=>JSON.parse(inflateSync(readFileSync(new URL(key+'.bin',root))));
const from=(key,view)=>read(key).projections[view];
const dashes=(key,view)=>hiddenStrokes(from(key,view));

test('a hidden stroke that returns on itself is inked only once, with gaps across a visible segment',()=>{
  const item={hiddenPathData:['M -8 4 L 5 4 L -5 4','M 7 4 L -7 4','M 4 -3 V 6 V -3'],
    visiblePathData:['M -2 4 h4','M4 1 V-1']};
  assert.deepEqual(hiddenStrokes(item),['M -8 4 L -2 4','M 2 4 L 7 4','M 4 -3 L 4 -1','M 4 1 L 4 6']);
  const diagonal={hiddenPathData:['M 1 2 l4 4 -3 -3'],visiblePathData:['M4 5L3 4']};
  assert.deepEqual(hiddenStrokes(diagonal),['M 1 2 L 3 4','M 4 5 L 5 6']);
});
test('hidden round edges keep the whole curve and a continuous dash phase across seams',()=>{
  const item={hiddenPathData:['M 3 0 a3 3 0 0 0 -6 0a3 3 0 0 0 6 0Z','M -3 0 A3 3 0 0 1 3 0']};
  assert.deepEqual(hiddenStrokes(item),['M 3 0 A 3 3 0 0 0 -3 0 A 3 3 0 0 0 3 0']);
  assert.equal(dashes('cases/6a','top').length,0);
  assert.equal(dashes('cases/6b','top').length,1);
  assert.equal((dashes('cases/6b','top')[0].match(/A/g)||[]).length,2);
  for(const d of dashes('textbook56-3','front').filter(d=>d.includes('C'))){
    assert.ok(d.split(' C ').length>9);
  }
});
test('no retraced dashes on the lower slot or in the aligned wheel bores',()=>{
  assert.deepEqual(dashes('cases/5b','top').sort(),['M -10.2 -3.6 L 10.2 -3.6','M -10.2 3.6 L 10.2 3.6']);
  assert.equal(dashes('cases/5a','top').length,0);
  for(const key of ['textbook55-3','textbook55-4']){
    assert.deepEqual(dashes(key,'top').sort(),['M -16.69231 -8 L 22 -8','M -16.69231 8 L 22 8']);
  }
  const axes=dashes('cases/7a','side').map(path=>{
    const [,x,h,,x2,y]=path.split(' ');
    assert.equal(x,x2);assert.equal(h,'-4');assert.equal(y,'0');
    return +x;
  }).sort((a,b)=>a-b);
  assert.deepEqual(axes,[-12.9,-9.5,-4.3,-1.7,1.7,4.3,9.5,12.9]);
});
test('all generated sheets have finite, repeatable, non-destructive hidden ink',()=>{
  for(const dir of ['','cases/'])for(const f of readdirSync(new URL(dir||'.',root)).filter(n=>n.endsWith('.bin'))){
    const data=read(dir+f.slice(0,-4));
    for(const item of Object.values(data.projections)){
      const raw=JSON.stringify(item),lines=hiddenStrokes(item);
      assert.equal(JSON.stringify(item),raw);
      assert.deepEqual(hiddenStrokes({...item,hiddenPathData:[...lines,...lines]}),lines,f);
      for(const d of lines){assert.match(d,/^M /);assert.doesNotMatch(d,/NaN|Infinity|undefined/);}
    }
  }
});
for(const [key,r,h,rise,reverse] of [['cases/4a',8.6,6.4,3.1,false],['cases/4b',8.6,6.4,3.1,true],
 ['textbookObliqueCylinder',15,27.5,16.5,false]]){
 test(key+' has a true circular plan and correctly occluded elliptic side projection',()=>{
   const {projections:p,facts}=read(key);
   assert.deepEqual(p.top.visiblePathData,[`M ${-r} 0 A ${r} ${r} 0 0 1 ${r} 0 A ${r} ${r} 0 0 1 ${-r} 0 Z`]);
   assert.deepEqual(p.top.hiddenPathData,[]);
   assert.ok(Math.abs(facts.bounds.max[2]-(h+rise))<1e-5);
   const right=+(h+(reverse?-rise:rise)).toFixed(6);
   assert.ok(p.front.visiblePathData[0].includes(`L ${r} ${-right} L`));
   const arcs=[...p.side.visiblePathData,...p.side.hiddenPathData].filter(d=>d.includes(' A '));
   assert.equal(arcs.length,2);
   assert.equal(p.side.hiddenPathData.length,reverse?1:0);
   assert.equal(arcs.at(-1),`M ${r} ${-h} A ${r} ${rise} 0 0 1 ${-r} ${-h}`);
 });
}

test('all nine teaching tools share reachable endpoints and exact physical defaults',()=>{
 const tools=COMPOUND_LESSONS.flatMap(l=>l.cutters);
 assert.equal(tools.length,9);
 for(const def of tools)for(const raw of def.axes){
   const a=teachingAxis(def,raw),initial=def.defaults[a.id];
   assert.equal(snapValue(a,initial,initial),initial);
   const n=(a.max-a.min)/a.step;
   assert.ok(Math.abs(n-Math.round(n))<1e-6,def.id+'/'+a.id);
   if(a.id!=='angleDeg'){
    const m=(initial-a.min)/a.step;
    assert.ok(Math.abs(m-Math.round(m))<1e-6,def.id+'/'+a.id);
   }
   if(def.id==='cut-iii'&&a.id==='y')assert.equal(axisReading(a,a.max),'20.25 mm');
 }
});
test('the tangent bore is visibly distinguishable from positive wall thickness',()=>{
 assert.equal(remainingWall('bore',{x:0,y:2.05}).least,5);
 for(const x of [-.4,.4])for(const y of [1.75,2.35]){
  const w=remainingWall('bore',{x,y});
  assert.equal(w.least,0);assert.equal(w.warning,true);
  assert.equal(remainingWall('bore',{x:x*.975,y}).warning,false);
 }
 const raised=remainingWall('cut-v',{x:-1.4,y:.525,height:.36});
 assert.equal(raised.lower,3.45);assert.equal(raised.upper,2.45);
});
