import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as read,existsSync} from 'node:fs';
import {models,assemblyOrder,available,restoreProgress,poseAt,motionAt} from '../assembly/catalog.js';
import {cutParts,capGeometry,cutX,hiddenInSection} from '../assembly/cutaway.js';
import {workingPose} from '../assembly/transforms.js';
import {decodeSimple,decodeVise,printable,tray} from '../assembly/parts.js';
import {clearances,dimensions,stepPath,modelId} from '../assembly/dimensions.js';
import {fitSketch} from '../assembly/fit-diagram.js';
import {orient,bounds,previewSpacing,supportMap,assessFaces} from '../print/geometry.js';
import {threeMF} from '../print/files.js';
import {unzipSync,strFromU8} from 'three/addons/libs/fflate.module.js';

const root='.cache/print-public/assembly/';
const mechanism=JSON.parse(read('assets/vice-lab/assets/mechanism.json'));
const steps=assemblyOrder('vice',mechanism);
const near=(a,b,tol=.00001)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`);
test('hinge starts flat and a positive turn folds the moving leaf toward the fixed one',()=>{
  const op=models.hinge.operation;
  assert.equal(op.initial,0);
  assert.equal(op.delta,30);
  assert.match(op.name,/折转/);
  assert.match(op.more,/折起/);
  assert.match(op.less,/展开/);
  for(const v of [0,30,67,90,105]){
    const m=motionAt('hinge',null,v);
    assert.deepEqual(m.rotation,['right_leaf']);
    assert.deepEqual(m.axis,[0,1,0]);
    // The fixed leaf extends along −X and the open right leaf along +X.
    near(Math.acos(-Math.cos(m.angle))*180/Math.PI,180-v);
    assert.ok(-Math.sin(m.angle)>=0);
  }
});
test('both fit sketches follow the active diameter with fixed axial clearances',()=>{
  for(const key of ['hinge','pulley'])for(const gap of clearances){
    const svg=fitSketch(key,gap,30);
    assert.ok(svg.includes(gap.toFixed(2)+' mm'));
    assert.ok(svg.includes((key==='hinge'?'0.45':'1.50')+' mm'));
    assert.ok(svg.includes('rotate('+(key==='hinge'?30:-30)+' 68 75)'));
  }
});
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
    if(h)for(const spin of [0,1,2,3]){
      const placed=orient(mesh,'base',1,spin);
      const region=assessFaces(placed);
      const preview=supportMap(placed,region,{spacing:previewSpacing(placed,.4,true),gap:.20});
      const underside=preview.columns.filter(p=>Math.abs(p.top-19.90)<.005&&p.base===0);
      assert.ok(underside.length>=15,'missing support below the moving knuckle');
      assert.ok(!preview.limited);
    }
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

test('longitudinal vise cut closes five profiles and the nut advances 4 mm per turn',async()=>{
  const bytes=read('assets/vice-lab/assets/虎钳_assembled.glb');
  const data=await decodeVise(Uint8Array.from(bytes).buffer,mechanism);
  const initial=data.operation.initial;
  assert.equal(Object.keys(cutParts).length,5);
  for(const id of Object.keys(cutParts)){
    const g=capGeometry(data.parts.get(id).g),pos=g.getAttribute('position');
    assert.ok(g.userData.rings>=1&&g.userData.area>=197.99);
    if(id.startsWith('jaw_plate_'))near(g.userData.area,9*22);
    for(let i=0;i<pos.count;i++)near(pos.getX(i),cutX);
    for(const value of [0,initial-4,initial,55]){
      const pose=workingPose(data,id,value);
      near(pose.elements[12],0);
      near(pose.elements[13],0);
      near(pose.elements[14],mechanism.groups.movingSlide.includes(id)?value-initial:0);
    }
  }
  for(const id of hiddenInSection){
    assert.ok(data.parts.get(id).g.boundingBox.min.x>cutX);
  }
  assert.ok(!Object.hasOwn(cutParts,'lead_screw_01'));
  near(motionAt('vice',mechanism,initial-4).turns,1);
  near(workingPose(data,'lead_screw_01',initial-4).elements[14],0);
});
