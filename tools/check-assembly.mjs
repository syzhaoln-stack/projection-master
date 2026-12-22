// A sampled surface-intersection audit. Contact, coplanarity and simplified
// thread representation can produce hits. This is not a tolerance analysis.
import {readFile} from 'node:fs/promises';
import {MeshBVH} from 'three-mesh-bvh';
import {Matrix4} from 'three';
import {decodeSimple,decodeVise} from '../assembly/parts.js';
import {partPose,workingPose} from '../assembly/transforms.js';
import {clearances,dimensions} from '../assembly/dimensions.js';
import {poseAt} from '../assembly/catalog.js';
const work='./.cache/print-public/assembly/',source='./assets/vice-lab/assets/';
async function inspect(key,data){
  const results={id:key,gap:data.fit?.gap,poseError:0,samples:0,contacts:{},moving:{}};
  for(const item of data.parts.values()){
    item.g.boundsTree=new MeshBVH(item.g);
  }
  const axis=(a,b,transform,sample,group)=>{
    const first=data.parts.get(a).g,second=data.parts.get(b).g;
    if(!second.boundingBox.clone().applyMatrix4(transform).intersectsBox(first.boundingBox))return;
    if(!first.boundsTree.intersectsGeometry(second,transform))return;
    const name=b+' + '+a;
    const rec=group[name]??={from:sample,to:sample,count:0};
    rec.to=sample;rec.count++;
  };
  const fixed=[data.base],identity=new Matrix4();
  for(const step of data.steps){
    const origin=partPose(data,step,0);
    results.poseError=Math.max(results.poseError,...origin.elements.map((n,i)=>Math.abs(n-identity.elements[i])));
    const steps=Math.max(80,Math.ceil(step.totalDistance_m*1000));
    for(let j=0;j<=steps;j++){
      const t=j/steps,dist=+poseAt(step,t).mm.toFixed(2);
      for(const id of fixed)axis(id,step.key,partPose(data,step,t),dist,results.contacts);
      results.samples++;
    }
    fixed.push(step.key);
  }
  const op=data.operation;
  for(let i=op.min;i<=op.max;i+=key==='vice'?.5:1){
    const poses=data.ids.map(id=>workingPose(data,id,i));
    for(let j=0;j<data.ids.length;j++){
      for(let k=0;k<j;k++){
        if(poses[k].equals(poses[j]))continue;
        const transform=poses[k].clone().invert().multiply(poses[j]);
        axis(data.ids[k],data.ids[j],transform,i,results.moving);
      }
    }
    results.samples++;
  }
  console.log(JSON.stringify(results,null,2));
  if(results.poseError>1e-6 || (key!=='vice'&&(Object.keys(results.contacts).length||Object.keys(results.moving).length)))process.exitCode=1;
}
for(const key of ['hinge','pulley']){
  for(const gap of clearances){
    const {suffix}=dimensions(key,gap);
    const bytes=await readFile(work+key+suffix+'.bin');
    await inspect(key,decodeSimple(key,bytes,gap));
  }
}
const buffer=await readFile(source+'虎钳_assembled.glb');
await inspect('vice',await decodeVise(Uint8Array.from(buffer).buffer,JSON.parse(await readFile(source+'mechanism.json','utf8'))));
