// Serialise the browser's own export routines. Independent readers are
// intentionally kept in a different language and process.
import {readFileSync as read,mkdirSync,writeFileSync as write} from 'node:fs';
import {inflateSync} from 'node:zlib';
import {tray,decodeSimple} from '../assembly/parts.js';
import {clearances,dimensions} from '../assembly/dimensions.js';
import {orient,prepareMesh} from '../print/geometry.js';
import {threeMF,stlBytes,examples,partFromSource,designSteps} from '../print/files.js';
const folder='.cache/print-verification',assets='.cache/print-public/';
mkdirSync(folder,{recursive:true});
const results={};
function emit(id,part,pose='base',spin=0){
  const model=orient(part.mesh,pose,1,spin);
  const items=part.items??[{name:part.name,id}];
  const info=designSteps(part);
  results[id]={pose,spin,size:model.size,volume:model.volume,solids:model.health.shells,
    objects:items.map((q,i)=>({name:q.name,id:q.id,size:q.size||model.size,path:info[i][1]}))};
  write(folder+'/'+id+'.stl',stlBytes(model));
  write(folder+'/'+id+'.3mf',threeMF(model,part.name,[180,180,180],part.items));
}
for(const entry of examples){
  const raw=JSON.parse(inflateSync(read(assets+'parts/'+entry.id+'.bin')));
  const part=partFromSource(entry,raw);
  emit(entry.id,part);emit(entry.id+'-front',part,'front',1);
}
for(const kit of ['hinge','pulley'])for(const gap of clearances){
  const d=dimensions(kit,gap),id=kit+d.suffix;
  const set=decodeSimple(kit,read(assets+'assembly/'+id+'.bin'),gap);
  const {part}=tray(set);
  emit(id,part);emit(id+'-spin',part,'base',1);
}
for(const dia of [6,8]){
  const {vertices,triangles,items}=JSON.parse(inflateSync(read(assets+'specimens/'+dia+'.bin')));
  const part={items,specimen:dia,name:'Fit '+dia,mesh:prepareMesh(vertices,triangles)};
  emit('fit'+dia,part);emit('fit'+dia+'-spin',part,'base',1);
}
write(folder+'/fixtures.json',JSON.stringify(results,null,2));
console.log('Exported',Object.keys(results).length,'geometry pairs');
