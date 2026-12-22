// Reproduce after check-local-slicing.py. Publish only path coordinates,
// feature order and the slicer's own aggregate metrics, never machine commands.
import {readFileSync as read,mkdirSync,writeFileSync as write} from 'node:fs';
import {deflateSync} from 'node:zlib';
import {parseToolpath} from '../print/toolpath.js';
const folder='.cache/print-verification/';
const dir='assets/print-cases/';
const entries=JSON.parse(read(folder+'slicer-results.json'));
const fixtures=JSON.parse(read(folder+'fixtures.json'));
const allowed=['baseline','no-support','grid-tree','layer12','layer28','hinge','hinge-tree','pulley'];
const cards={};
mkdirSync(dir,{recursive:true});
for(const id of allowed){
  const {name,part,options}=entries.find(x=>x.name===id);
  const raw=read(folder+name+'.preview.txt','utf8');
  const {layers,bounds,summary}=parseToolpath(raw,'PrusaSlicer 2.9.8 · 预录');
  const scaled=layers.map(layer=>[layer.z,Array.from(layer.order),
    ...layer.paths.map(points=>Array.from(points,n=>Math.round(n*1000)))]);
  const sample=deflateSync(JSON.stringify({bounds,summary,layers:scaled}),{level:9});
  write(dir+name+'.plz',sample);
  cards[name]={id,part,options,grams:summary.grams,time:summary.time,supportLayers:summary.supportLayers,
    total:layers.length,volume:fixtures[part].volume,size:fixtures[part].size};
  console.log(name,sample.length,'bytes',summary.grams,'g',summary.supportLayers,'support heights');
}
write('print/cases.json',JSON.stringify(cards,null,2)+'\n');
