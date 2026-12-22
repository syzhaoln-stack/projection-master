import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
import {inflateSync} from 'node:zlib';
import {zipSync,unzipSync,strToU8,strFromU8} from 'three/addons/libs/fflate.module.js';
import {assessFaces,orient,prepareMesh,supportMap} from '../print/geometry.js';
import {defaults,estimate,checks} from '../print/profiles.js';
import {specimenLog,specimenCsv,slots} from '../print/fit.js';
import {observations,saveTrial,loadTrial,fitResult} from '../print/observations.js';
import {validateRecord,meshKey} from '../print/transfer.js';
import {partFromSource,examples,recordFor,reportHTML,packKit,threeMF,unpackGcode,designSteps} from '../print/files.js';
import {parseToolpath} from '../print/toolpath.js';
const box='.cache/print-public/';
const readData=name=>JSON.parse(inflateSync(read(box+name+'.bin')));
async function state(){
  const part=partFromSource(examples[0],readData('parts/textbook51'));
  part.key=await meshKey(part.mesh);
  const cfg=structuredClone(defaults),mesh=orient(part.mesh),faces=assessFaces(mesh,45);
  const support=supportMap(mesh,faces);
  const metrics=estimate(mesh,faces,support,cfg);
  return {part,cfg,mesh,faces,support,metrics,check:checks(mesh,faces,support,cfg),measurements:[]};
}
test('intent JSON round trips identity and settings; changed meshes, numeric ranges and unsafe keys are rejected',async()=>{
  const s=await state(),r=recordFor(s);
  assert.equal(r.sourceKey.length,64);
  assert.deepEqual(validateRecord(JSON.parse(JSON.stringify(r)),s.part),s.cfg);
  const other=orient(s.part.mesh,'base',1.03);
  assert.throws(()=>validateRecord({...r,sourceKey:'not-the-same'},s.part));
  assert.notEqual(await meshKey(other),r.sourceKey);
  for(const change of [{material:'__proto__'},{device:'constructor'},{layer:.219},
    {surface:'<svg>'},{support:'foo'},{spin:1.5},{unit:1000},{scale:0},{brim:.2},{plateOnly:'false'},
    {marks:[{face:1e8,x:0,y:22,z:30,radius:1}]}]){
    assert.throws(()=>validateRecord({...r,settings:{...r.settings,...change}},s.part));
  }
});
test('kit includes marked process and geometry, but no commands; HTML and XML names are escaped',async()=>{
  const s=await state();
  const name='夹具 <img onerror=1> & "样件"';
  assert.ok(designSteps(s.part).length);
  s.part.name=name;
  s.cfg.marks=[{add:true,x:5,y:6,z:7,face:1,radius:1.1}];
  const html=reportHTML(s,'data:image/jpeg;base64,xx');
  assert.ok(!html.includes('<img onerror=1>')&&html.includes('&lt;img onerror=1&gt;'));
  assert.ok(html.includes('加强 [5, 6, 7]'));
  const files=unzipSync(packKit(s,'',{'设计坐标 STEP/part.step':strToU8('test')}));
  assert.ok(files['设计坐标 STEP/part.step']);
  assert.equal(JSON.parse(strFromU8(files['方案.json'])).settings.marks[0].radius,1.1);
  assert.ok(!Object.keys(files).some(n=>n.endsWith('.gcode')));
  const stl=files['part-mm.stl'];assert.equal(stl.byteLength,84+50*s.mesh.t.length/3);
  const xml=strFromU8(unzipSync(files['part.3mf'])['3D/3dmodel.model']);
  assert.ok(xml.includes('&lt;img onerror=1&gt;')&&xml.includes('&quot;'));
  assert.ok(xml.includes('128 128 0'));
  assert.ok(!xml.includes('support_material'));
});
for(const dia of [6,8])test('Ø'+dia+' coupon is separate from its pin, and hole differences are twice the radial clearances',()=>{
  const {vertices,triangles,items}=readData('specimens/'+dia);
  const m=prepareMesh(vertices,triangles);
  assert.equal(m.health.shells,2);
  const doc=strFromU8(unzipSync(threeMF(m,'trial',[180,180,180],items))['3D/3dmodel.model']);
  assert.ok(doc.includes('配合销轴')&&doc.includes('四孔试板'));
  assert.deepEqual(slots(dia).map(d=>d.diameter),[dia+.4,dia+.6,dia+.7,dia+.8]);
  const record=specimenLog(dia,dia+.11,[dia+.31,dia+.07],['偏紧','无法插入','=SUM(1)']);
  assert.equal(record.slots[0].holeDeviation,-.09);assert.equal(record.pinDeviation,.11);
  assert.equal(record.slots[0].radial,.10);assert.equal(record.slots[1].radial,-.02);
  assert.equal(record.slots[2].radial,null);assert.equal(record.slots[2].feel,'');
  const csv=specimenCsv({device:'A1',material:'PLA',settings:defaults,trial:record});
  assert.equal(csv.charCodeAt(0),0xfeff);
  assert.equal(csv.split('\r\n').length,5);
  assert.ok(!csv.includes('=SUM')&&csv.includes('轴偏差'));
});
test('fit records are isolated by profile, matched to the chosen hole, restored from numeric input only',()=>{
  const db=new Map();
  const old=globalThis.localStorage;
  try{
    Object.defineProperty(globalThis,'localStorage',{value:{getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)},configurable:true});
    const raw={axis:6.1,holes:[6.5,6.49],feel:['顺滑','偏紧']};
    assert.ok(saveTrial(6,defaults,raw));
    assert.equal(loadTrial(6,defaults).holes[1],6.49);
    assert.equal(loadTrial(6,{...defaults,layer:.12}).axis,null);
    assert.match(fitResult(6,.3),/干涉风险/);assert.match(fitResult(6,.2),/顺滑/);
    assert.equal(fitResult(8,.3),'');
    const {measurements,trial}=observations({measuredMm:['<script>',2,-2],trial:{diameter:6,
      slots:[{measured:'100',feel:'=1'},{measured:6.6,radial:33,feel:'顺滑'}]}},6);
    assert.deepEqual(measurements,[null,2,null]);assert.equal(trial.holes[0],null);
    assert.equal(trial.holes[1],6.6);assert.equal(trial.feel[0],'');
  }finally{
    delete globalThis.localStorage;
    if(old!==undefined)Object.defineProperty(globalThis,'localStorage',{value:old,configurable:true});
  }
});
test('text G-code preserves interleaved feature order without including travel or retracts',()=>{
  const result=parseToolpath(['; estimated printing time (normal mode) = 1h 3m 6s','; filament used [g] = 8.12',
    'M83','G1 Z0.2',';TYPE:Skirt/Brim','G1 X2 E1',';TYPE:External perimeter','G1 X5 E0.1',
    ';TYPE:Internal infill','G1 Y6 E.01','G0 X10','G1 E-1',';TYPE:Support material interface','G1 X15 E.1',
    ';TYPE:Perimeter','G1 X10 E.1','G1 Z0.4','G92 E0','M82','G1 X17 E.25','G1 X18 E.05'].join('\n'));
  assert.equal(result.layers.length,2);
  assert.deepEqual([...result.layers[0].order],[3,0,1,2,0]);
  assert.deepEqual(result.summary.kindCounts,[3,1,1,1]);
  assert.equal(result.summary.grams,8.12);assert.equal(result.summary.time,'1 时 3 分 6 秒');
  assert.equal(result.summary.supportLayers,1);
  assert.equal(result.layers[1].paths[0][2],17);
});
test('reader handles relative axes, I/J arcs, inch units and flags unhandled radii',()=>{
  const {summary,layers}=parseToolpath('M83\nG20\nG1 Z.01\nG91\nG1 X1 E.1\nG21\nG3 X-2 I-1 J0 E.3\nG2 X3 R4 E.05\nT1');
  assert.ok(Math.abs(layers[0].paths[0][2]-25.4)<.001);
  assert.ok(summary.segments>5);assert.equal(layers[0].z,.254);
  assert.equal(summary.skipped,1);assert.equal(summary.toolChanges,1);
});
test('only one sliced plate per package can be previewed; binary G-code and empty jobs are rejected',()=>{
  const p=strToU8('G1 X1 E.1');
  assert.equal(unpackGcode(zipSync({'Metadata/plate_1.gcode':p})),strFromU8(p));
  assert.throws(()=>unpackGcode(zipSync({'Metadata/plate_1.gcode':p,'Metadata/plate_2.gcode':p})));
  assert.throws(()=>parseToolpath('GCDE'));
  assert.throws(()=>parseToolpath('G1 Z.2\nM104 S220\nG1 X12'));
});
test('archive rejects inconsistent CRC and inflated size before reading truncated data',()=>{
  const make=()=>zipSync({'Metadata/plate_1.gcode':strToU8('G1 X1 E0.25\n'.repeat(500))});
  const large=make(),view=new DataView(large.buffer),cd=view.getUint32(large.length-6,true);
  view.setUint32(cd+24,65*1024*1024,true);
  assert.throws(()=>unpackGcode(large),/64 MB/);
  view.setUint32(cd+24,54*1024*1024,true);
  assert.throws(()=>unpackGcode(large),/48 MB/);
  const broken=make();broken[cd+16]^=128;
  assert.throws(()=>unpackGcode(broken));
  assert.throws(()=>unpackGcode(new Uint8Array(0)));
});
