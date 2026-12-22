// Original textbook geometry only. Do not substitute the adjusted 3D-print
// version: the rib on the textbook support is tangent to the cylinder.
import {readFile,writeFile,mkdir,access} from 'node:fs/promises';
import {join} from 'node:path';
import {deflateSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {references,partialHoles,compoundModels} from '../reading/reference.js';
import {createTextbookMechanicalModels} from '../textbook-mechanical-models.js';
import {auditTextbookMechanicalShape} from '../textbook-mechanical-geometry.js';

export async function prepareReadings(dir,kernel){
  const root=join(dir,'readings');
  const hash=createHash('sha256');
  for(const file of ['tools/prepare-readings.mjs','tests/helpers/exact-kernel.mjs','reading/reference.js',
    'compound-projection-lessons.js','textbook-mechanical-models.js','textbook-mechanical-contract.json',
    'textbook-mechanical-geometry.js','replicad-kernel-worker.js','example55-cutting.js','package-lock.json']){
    hash.update(await readFile(file));
  }
  const fingerprint=hash.digest('hex'),stamp='.cache/reading-hash';
  const models=createTextbookMechanicalModels({auditMechanical:id=>auditTextbookMechanicalShape(id)});
  const keys=[...Object.keys(models),...[...references,...partialHoles].map(r=>r.key)];
  const path=key=>join(root,key+'.bin');
  if(await readFile(stamp,'utf8').catch(()=>'')===fingerprint&&
     await Promise.all(keys.map(id=>access(path(id)))).then(()=>true,()=>false))return;
  await mkdir(root,{recursive:true});
  const engine=await kernel();
  const results=new Map();
  for(const {key,payload} of references){
    const result=await engine.auditLesson(payload);
    results.set(key,result);
    results.set(compoundModels[payload.lessonId],result);
  }
  for(const {key,payload} of partialHoles){
    results.set(key,await engine.auditLesson(payload));
  }
  for(const [key,model] of Object.entries(models)){
    if(!results.has(key)){
      await model.load();
      results.set(key,model.getFabricationSource());
    }
  }
  for(const [key,result] of results){
    if(!result.facts?.passed||result.facts.printAdaptation)throw new Error('Unverified source '+key);
    const json=JSON.stringify({key,...result},(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v);
    const bytes=deflateSync(json,{level:9});
    await writeFile(path(key),bytes);
    console.log('Reading',key,bytes.length,'bytes');
  }
  await writeFile(stamp,fingerprint);
}
