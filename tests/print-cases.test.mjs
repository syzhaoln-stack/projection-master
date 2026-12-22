import test from 'node:test';
import assert from 'node:assert/strict';
import {inflateSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import cards from '../print/cases.json' with {type:'json'};
import {caseTopics,recordedConfig,recordedSource,hingeRecording,decodeRecording} from '../print/cases.js';
import {examples,partFromSource} from '../print/files.js';
import {tray,decodeSimple} from '../assembly/parts.js';

const asset=(folder,id)=>readFileSync('.cache/print-public/'+folder+'/'+id+'.bin');
const parts={textbook51:partFromSource(examples.find(x=>x.id==='textbook51'),
  JSON.parse(inflateSync(asset('parts','textbook51'))))};
for(const key of ['hinge','pulley'])parts[key]=tray(decodeSimple(key,asset('assembly',key))).part;

test('All lesson recordings match current 3D meshes, feature counts and deposition order',()=>{
  assert.deepEqual(new Set(caseTopics.flatMap(topic=>topic.ids)),new Set(Object.keys(cards)));
  for(const [id,meta] of Object.entries(cards)){
    const bytes=readFileSync('assets/print-cases/'+id+'.plz');
    assert.doesNotMatch(inflateSync(bytes).toString(),/\b(?:G\d+|M\d+|T\d+)\b/);
    const part=parts[meta.part];
    const {layers,summary,origin}=decodeRecording(id,part,bytes);
    assert.equal(recordedSource(id).id,meta.part==='textbook51'?meta.part:'tray');
    assert.equal(layers.length,meta.total);
    assert.equal(summary.supportLayers,meta.supportLayers);
    assert.deepEqual(origin,[128,128]);
    assert.equal(summary.skipped,0);
    const counts=[0,0,0,0];
    let last=0;
    for(const layer of layers){
      assert.ok(layer.z>last);
      last=layer.z;
      const n=[0,0,0,0];
      for(const kind of layer.order)n[kind]++;
      for(const [i,xy] of layer.paths.entries()){
        assert.equal(n[i]*4,xy.length);
        assert.ok(xy.every(x=>Number.isFinite(x)&&x>=0&&x<=256));
        counts[i]+=n[i];
      }
    }
    assert.deepEqual(counts,summary.kindCounts);
    assert.equal(counts.reduce((a,b)=>a+b),summary.segments);
    assert.equal(counts[2]>0,id!=='no-support');
    assert.throws(()=>decodeRecording(id,{mesh:{volume:0}},bytes),/模型版本/);
  }
});
test('Hinge lesson does not reuse a recording after geometry or process changes',()=>{
  const c=recordedConfig('hinge');
  assert.equal(hingeRecording(.3,c),'hinge');
  assert.equal(hingeRecording(.3,{...c,support:'tree',price:200}),'hinge-tree');
  for(const gap of [.2,.35,.4])assert.equal(hingeRecording(gap,c),null);
  for(const change of [{device:'mini'},{layer:.12},{material:'petg'},{marks:[{}]},{support:'off'},
    {spin:90},{speed:80},{plateOnly:true},{fill:50},{brim:0},{nozzle:.6},{surface:'smooth'}]){
    assert.equal(hingeRecording(.3,{...c,...change}),null);
  }
  const d=recordedConfig('hinge');
  d.marks.push({});
  assert.equal(recordedConfig('hinge').marks.length,0);
  assert.throws(()=>recordedConfig('constructor'),/案例/);
  assert.throws(()=>recordedSource('missing'),/案例/);
});
