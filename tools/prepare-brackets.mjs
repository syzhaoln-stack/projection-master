import {readFile,writeFile,access} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {deflateSync} from 'node:zlib';
import {drawProjection,importSTEP} from 'replicad';
import {bracketViews,plans} from '../reading/bracket.js';
import {prepareMesh} from '../print/geometry.js';

const equal=(a,b,eps=.0001)=>a.length===b.length&&b.every((n,i)=>Math.abs(n-a[i])<eps);
const sha=file=>createHash('sha256').update(file).digest('hex');
export async function prepareBrackets(dir,kernel){
 const assets=plans.map(p=>'assets/chapter13/ear-'+p.code+'.step');
 const files=['reading/bracket.js','tools/prepare-brackets.mjs','replicad-kernel-worker.js',
   'tests/helpers/exact-kernel.mjs','package-lock.json',...assets];
 const fingerprint=sha(Buffer.concat(await Promise.all(files.map(f=>readFile(f)))));
 const stamp='.cache/brackets-hash';
 const paths=id=>[join(dir,'parts',id+'.step'),join(dir,'parts',id+'.bin'),join(dir,'readings',id+'.bin')];
 if(await readFile(stamp,'utf8').catch(()=>'')===fingerprint&&
    await Promise.all(plans.flatMap(p=>paths(p.id).map(file=>access(file)))).then(()=>true,()=>false))return;
 const engine=await kernel();
 for(const [i,p] of plans.entries()){
   const bytes=await readFile(assets[i]);
   if(sha(bytes)!==p.sha256)throw new Error('Chapter 13 STEP changed. Check the lesson dimensions and tangency again.');
   const shape=await importSTEP(new Blob([bytes]));
   const projections=bracketViews(p);
   const {facts,renderMesh}=engine.commonFacts(shape,p.id,projections);
   const vertices=shape.edges.flatMap(e=>[e.startPoint.toTuple(),e.endPoint.toTuple()]);
   const checks=[[0,6,0],[0,16,p.t],[0,22,p.t],[43-p.r,0,p.t],[43-p.r,0,p.h],
    [p.length,0,p.h],[p.length,p.depth,p.h],[p.tangent[0],16,p.tangent[1]],
    [p.tangent[0],22,p.tangent[1]],[51,0,p.h],[51,22,p.h]];
   const {faces}=renderMesh,mesh=prepareMesh(faces.vertices,faces.triangles);
   const views=Object.values(projections).map(({cameraPlane})=>{
     const {visible,hidden}=drawProjection(shape,cameraPlane);
     return [visible.toSVGPaths(),hidden.toSVGPaths()].map(x=>x.flat(Infinity).length);
   });
   const semanticValid=equal(facts.bounds.min,[0,0,0])&&equal(facts.bounds.size,[p.length,22,p.height])&&
     equal([facts.volume],[p.volume])&&checks.every(q=>vertices.some(v=>equal(q,v)))&&
     views.every(([v])=>v>0)&&mesh.health.closed&&mesh.health.shells===1;
   if(!semanticValid||!facts.topologyValid||!facts.projectionsValid||!facts.projectionAlignmentValid)
     throw new Error('Chapter 13 geometry failed '+JSON.stringify({facts,views,health:mesh.health}));
   Object.assign(facts,{passed:true,semanticValid,commonFrame:true,sourceSHA256:p.sha256,
     verticesChecked:checks.length,rawHlrPathCounts:views});
   const serial=JSON.stringify({key:p.id,renderMesh,projections,facts},(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v);
   const zipped=deflateSync(serial,{level:9});
   const [step,part,drawing]=paths(p.id);
   await Promise.all([writeFile(step,bytes),writeFile(part,zipped),writeFile(drawing,zipped)]);
   console.log('Chapter 13',p.code,facts.volume.toFixed(4),'mm³',zipped.length,'bytes');
 }
 await writeFile(stamp,fingerprint);
}
