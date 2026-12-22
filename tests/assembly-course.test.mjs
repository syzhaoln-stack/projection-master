import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as read,existsSync} from 'node:fs';
import {models,assemblyOrder,available,restoreProgress,poseAt,motionAt} from '../assembly/catalog.js';
import {decodeSimple,printable,tray} from '../assembly/parts.js';
import {clearances,dimensions,stepPath,modelId} from '../assembly/dimensions.js';
import {orient,bounds} from '../print/geometry.js';
import {threeMF} from '../print/files.js';
import {unzipSync,strFromU8} from 'three/addons/libs/fflate.module.js';

const root='.cache/print-public/assembly/';
const mechanism=JSON.parse(read('assets/vice-lab/assets/mechanism.json'));
const steps=assemblyOrder('vice',mechanism);
const near=(a,b,tol=.00001)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`);
test('vise preserves 15 unique parts and inverts each extraction without moving the support',()=>{
  assert.equal(steps.length,14);
  assert.equal(new Set([models.vice.base,...steps.map(s=>s.key)]).size,15);
  assert.equal(steps[0].key,'square_nut_01');
  assert.deepEqual(steps.map(s=>s.key),mechanism.disassembly.steps.map(s=>s.instanceIds[0]).reverse());
  for(const step of steps){
    near(Math.hypot(...poseAt(step,0).offset),0);
    near(poseAt(step,1).mm,step.totalDistance_m*1000);
    assert.ok(poseAt(step,.5).offset.every(Number.isFinite));
  }
});
test('only paired M8s on the same jaw can change order; undo and reverse remain possible',()=>{
  const first=steps.findIndex(s=>s.key.startsWith('jaw_screw_'));
  const done=steps.slice(0,first).map(s=>s.key);
  const choices=available(steps,done);
  assert.equal(choices.length,2);
  done.push(choices[1].key);
  assert.deepEqual(available(steps,done).map(s=>s.key),[choices[0].key]);
  const saved=restoreProgress('vice',steps,{build:[...done,'foreign-id'],take:[steps.at(-1).key],mode:'take',value:100});
  assert.deepEqual(saved.build,done);
  assert.equal(saved.take.length,1);assert.equal(saved.value,55);
  assert.equal(available(steps,saved.take,'take')[0].key,steps.at(-2).key);
  assert.equal(available(steps,steps.map(s=>s.key)).length,0);
});
test('screw rotates one turn per 4 mm without axial rotor drift, and travel is limited',()=>{
  const gap=models.vice.operation.initial;
  const r=motionAt('vice',mechanism,gap-4);
  near(r.turns,1);near(Math.abs(r.angle),Math.PI*2);near(Math.abs(r.mm),4);
  assert.ok(r.rotation.includes('lead_screw_01'));
  assert.ok(!r.translation.includes('lead_screw_01'));
  assert.ok(r.translation.includes('moving_body_01'));
  assert.deepEqual(motionAt('vice',mechanism,56),motionAt('vice',mechanism,55));
  near(motionAt('hinge',null,200).angle,-105*Math.PI/180);
  assert.ok(motionAt('pulley',null,360).rotation.includes('wheel'));
});
test('simple assembly order fixes the base, retains dependencies and rejects invalid saves',()=>{
  for(const key of ['hinge','pulley']){
    const chain=assemblyOrder(key),first=chain[0].key;
    assert.equal(chain.length,models[key].count-1);
    assert.equal(available(chain,[])[0].key,first);
    const data=restoreProgress(key,chain,{build:[first,first],take:['bad'],mode:'hidden',value:NaN});
    assert.deepEqual(data.build,[first]);assert.deepEqual(data.take,[]);assert.equal(data.mode,'build');
    assert.equal(available(chain,[],'take')[0].key,chain.at(-1).key);
  }
  assert.throws(()=>dimensions('hinge',.01));
  assert.throws(()=>tray({key:'vice'}));
  assert.throws(()=>printable({key:'vice'},'lead_screw_01'));
});
for(const key of ['hinge','pulley'])for(const gap of clearances){
  test(`${key} | radial gap ${gap} mm, STEP, layout, independent 3MF bodies and bed rotation`,()=>{
    const d=dimensions(key,gap),name=key+d.suffix;
    const report=JSON.parse(read(root+'dimensions.json'))[name];
    const set=decodeSimple(key,read(root+name+'.bin'),gap);
    const {part}=tray(set);
    const h=key==='hinge',mesh=part.mesh;
    assert.equal(part.items.length,h?3:4);
    assert.equal(modelId(part),key+'-tray'+d.suffix);
    near(report.distance[h?'hinge_pin + right_leaf':'axle + wheel'],gap);
    near(report.distance[h?'left_leaf + right_leaf':'clevis + wheel'],h?.45:1.5);
    near(d.bore,d.pin+2*gap);
    assert.ok(mesh.health.closed);
    assert.equal(mesh.health.shells,h?3:4);
    for(const item of part.items){
      assert.ok(existsSync('.cache/print-public/'+stepPath(key,item.id,gap)));
      assert.ok(printable(set,item.id).part.mesh.health.closed);
    }
    for(let spin=0;spin<4;spin++){
      const m=orient(mesh,'base',1,spin);
      const boxes=part.items.map(q=>bounds(m.v.subarray(3*q.start,3*(q.start+q.vertices))));
      for(let i=0;i<boxes.length;i++){
        const a=boxes[i];near(a.lo[2],0);
        for(const b of boxes.slice(i+1)){
          assert.ok([0,1].some(j=>Math.max(a.lo[j]-b.hi[j],b.lo[j]-a.hi[j])>=13.9999));
        }
      }
      const doc=strFromU8(unzipSync(threeMF(m,part.name,[180,180,180],part.items))['3D/3dmodel.model']);
      assert.ok(doc.includes('unit="millimeter"'));
      assert.equal((doc.match(/<object /g)||[]).length,part.items.length);
      assert.equal((doc.match(/<item /g)||[]).length,part.items.length);
      for(const item of part.items)assert.ok(doc.includes('name="'+item.name+'"'));
    }
  });
}
