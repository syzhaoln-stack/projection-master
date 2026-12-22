import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
import {prepareMesh,orient,assessFaces,comparePoses,hatch,sectionSegments,supportMap,POSES} from '../print/geometry.js';
import {defaults,devices,brands,nozzlePresets,materials,estimate,checks,layerRange,maxScale,bedReference,updateProfile} from '../print/profiles.js';
import {partFromSource,examples} from '../print/files.js';

const read=id=>JSON.parse(inflateSync(readFileSync('.cache/print-public/parts/'+id+'.bin')));
const entry=id=>partFromSource(examples.find(x=>x.id===id),read(id));
const approx=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,`${a} differs from ${b}`);
const v=[0,0,0,4,0,0,4,5,0,0,5,0, 0,0,6,4,0,6,4,5,6,0,5,6];
const t=[0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7];
const cube=prepareMesh(v,t);
test('oriented millimetre mesh has physical scale, projected footprint and zero false overhang',()=>{
  assert.equal(cube.volume,120);
  assert.equal(cube.area,148);
  assert.deepEqual(cube.size,[4,5,6]);
  for(const pose of POSES)for(let spin=0;spin<4;spin++){
    const m=orient(cube,pose.id,2,spin);
    assert.equal(m.volume,960);
    assert.equal(m.area,592);
    assert.equal(Math.min(...m.v.filter((_,i)=>i%3===2)),0);
    const result=assessFaces(m,45);
    assert.equal(result.footprint,m.size[0]*m.size[1]);
    assert.equal(result.area,0);
    assert.equal(supportMap(m,result).columns.length,0);
    assert.equal(prepareMesh(m.v,m.t).health.reversed,false);
  }
});
test('edge checks identify open, duplicate, reversed and out of range faces',()=>{
  assert.equal(prepareMesh(v,t.slice(3)).health.open,3);
  assert.equal(prepareMesh(v,[...t,0,2,1]).health.invalid,3);
  const reversed=prepareMesh(v,t.slice().reverse());
  assert.ok(reversed.health.reversed&&reversed.health.closed);
  assert.throws(()=>prepareMesh(v,[0,1,99]));
  assert.throws(()=>prepareMesh([NaN,...v.slice(1)],t));
  assert.throws(()=>prepareMesh([0,0,0,0,0,0,0,0,0]));
  assert.throws(()=>orient(cube,'unknown'));
  assert.throws(()=>orient(cube,'base',0));
});
test('horizontal hatch is clipped to actual material and does not fill a hole',()=>{
  const walls=sectionSegments(cube,3);
  const inner=walls.map(r=>r.map(n=>n*.5));
  const cuts=hatch([...walls,...inner],.25);
  assert.ok(cuts.length>20);
  for(const [x,y,u,z] of cuts){
    assert.equal(z,y);assert.ok(x>=-2&&u<=2);
    if(Math.abs(y)<1.25)assert.ok(u<=-1||x>=1);
  }
});
for(const {id} of examples)test('sealed textbook solid with projections · '+id,()=>{
  const p=entry(id);
  assert.ok(p.mesh.health.closed);assert.equal(p.mesh.health.shells,1);
  assert.equal(p.facts.solidCount,1);
  assert.ok(p.projections.front&&p.projections.side&&p.projections.top);
  assert.ok(comparePoses(p.mesh,defaults,devices.a1.bed).some(q=>q.fits));
});
test('example 5-1 print adaptation is recorded and A/B gives a real trade-off',()=>{
  const p=entry('textbook51');assert.match(p.adaptation,/0\.20?/);
  const poses=comparePoses(p.mesh,defaults,devices.a1.bed);
  const [a,,b]=poses;
  approx(a.contact,1380,1);approx(a.area,560,1);
  assert.ok(a.contact>b.contact&&b.area<a.area);
  const m=orient(p.mesh),faces=assessFaces(m,45),map=supportMap(m,faces);
  const e=estimate(m,faces,map,defaults);
  assert.equal(e.layers,174);
  assert.ok(e.supportGrams>0&&e.minutes>0);
  assert.equal(estimate(m,faces,map,{...defaults,support:'off'}).supportGrams,0);
  assert.ok(estimate(m,faces,map,{...defaults,fill:100}).grams>e.grams);
});
test('plate-only restriction excludes cavities and painted marks change the local support map',()=>{
  const upper=v.map((n,i)=>i%3===2?n+12:n);
  const m=prepareMesh([...v,...upper],[...t,...t.map(x=>x+8)]);
  const f=assessFaces(m,45);approx(f.area,20);
  const no=supportMap(m,f,{spacing:1,plateOnly:true});
  assert.ok(no.unreachable>0);assert.equal(no.columns.length,0);
  const all=supportMap(m,f,{spacing:1});
  assert.ok(all.columns.every(z=>z.base>6&&z.top<12));
  const mark={...all.columns[0],z:12,radius:.3,add:false};
  assert.equal(supportMap(m,f,{spacing:1,marks:[mark]}).columns.length,all.columns.length-1);
  assert.equal(supportMap(m,{...f,risk:[]},{spacing:1,marks:[{...mark,add:true}]}).columns.length,1);
});
test('all catalog devices have sources and legal nozzle/layer presets',()=>{
  assert.equal(Object.keys(devices).length,8);assert.equal(Object.keys(brands).length,3);
  for(const [id,d] of Object.entries(devices)){
    assert.ok(d.url.startsWith('https://')&&brands[d.brand]?.slicer);
    assert.ok(d.bed.every(x=>x>0));
    for(const nozzle of d.nozzles){
      const [lo,hi]=layerRange({...defaults,device:id,nozzle});
      assert.ok(hi<.8*nozzle);
      assert.ok(nozzlePresets[nozzle].every(n=>n>=lo&&n<=hi));
    }
  }
  const a=updateProfile(defaults,'nozzle',.8);
  assert.equal(a.layer,.4);
  const b=updateProfile(a,'device','mk4s');
  assert.equal(b.nozzle,.4);assert.equal(b.layer,.2);
  assert.deepEqual(updateProfile({...b,marks:[{}]},'spin',1).marks,[]);
});
test('surface and hotend checks are independent of envelope and compatibility',()=>{
  const run=(c,model=cube)=>checks(model,assessFaces(model,45),{columns:[]},c);
  assert.equal(run(defaults).errors.length,0);
  for(const id of Object.keys(materials)){
    const c=updateProfile(defaults,'material',id);
    const [a,b]=bedReference(c);assert.ok(c.plate>=a&&c.plate<=b);
  }
  const abs=updateProfile({...defaults,device:'mini'},'material','abs');
  assert.ok(run(abs).errors.length>=2);
  assert.equal(run({...abs,device:'p1s'}).errors.length,0);
  assert.ok(run({...updateProfile(defaults,'material','tpu'),nozzle:.2,layer:.1}).errors.length);
  const petg={...updateProfile(defaults,'material','petg'),plate:62};
  assert.equal(run(petg).warnings.length,1);
  assert.deepEqual(run({...petg,surface:'smooth'}).warnings.map(m=>m.includes('隔离层')),[true]);
  assert.equal(run({...defaults,temp:310}).fit,true);
  assert.ok(run({...defaults,temp:310}).errors.length);
  const large=orient(cube,'front',35);
  const cfg={...defaults,device:'mini',scale:3500,brim:4};
  const result=run(cfg,large);
  assert.equal(result.fit,false);assert.deepEqual(result.overflow,['Y']);
  assert.ok(maxScale(large,cfg)<cfg.scale);
});
