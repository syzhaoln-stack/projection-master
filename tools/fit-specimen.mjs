// A flat four-hole coupon plus an upright, headed gauge pin on the same bed.
// Count the machined dots when the printed sample is off the screen.
import {makeBox,makeCylinder} from 'replicad';
import {slots,testAxes} from '../print/fit.js';
import {prepareMesh} from '../print/geometry.js';
import {deflateSync} from 'node:zlib';
import {writeFile,mkdir,readFile,access} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';

export async function prepareSpecimens(output,ensureKernel){
 const folder=join(output,'specimens'),stamp='.cache/specimen-hash';
 const key=createHash('sha256');
 for(const file of ['tools/fit-specimen.mjs','print/fit.js','assembly/dimensions.js','assembly/teaching-contract.json','print/geometry.js','package-lock.json'])key.update(await readFile(file));
 const hash=key.digest('hex');
 await mkdir(folder,{recursive:true});
 const names=testAxes.flatMap(n=>[n+'.bin',n+'-plate.step',n+'-pin.step']);
 if(await readFile(stamp,'utf8').catch(()=>'')===hash&&
   await Promise.all(names.map(name=>access(join(folder,name)))).then(()=>true,()=>false))return;
 await ensureKernel();
 for(const diameter of testAxes){
   let plate=makeBox([-31,-11,0],[31,11,6]).fillet(2.2,e=>e.inDirection('Z'));
   for(const q of slots(diameter)){
     plate=plate.cut(makeCylinder(q.diameter/2,8,[q.x,q.y,-1]));
     for(let i=0;i<q.dots;i++){
       plate=plate.cut(makeCylinder(1.06,1.5,[q.x+(i-(q.dots-1)*.5)*3.05,-6.45,5]));
     }
   }
   const pin=makeCylinder(6.5,3,[51.5,0,0]).fuse(makeCylinder(diameter/2,14,[51.5,0,2])).simplify();
   const vertices=[],triangles=[],items=[];
   let start=0;
   for(const [name,obj] of Object.entries({plate,pin})){
     const mesh=obj.mesh({tolerance:.014,angularTolerance:.065});
     const offset=vertices.length/3;
     const one=prepareMesh(mesh.vertices,mesh.triangles);
     items.push({id:name,name:name==='plate'?'四孔试板':'配合销轴',size:one.size,pose:'base',start,
       offset:triangles.length/3,vertices:one.v.length/3,faces:one.t.length/3});
     start+=one.v.length/3;
     for(const index of mesh.triangles)triangles.push(index+offset);
     for(const val of mesh.vertices)vertices.push(val);
     await writeFile(join(folder,diameter+'-'+name+'.step'),new Uint8Array(await obj.blobSTEP().arrayBuffer()));
   }
   const test=prepareMesh(vertices,triangles);
   if(test.v.length!==start*3||test.health.shells!==2||!test.health.closed)throw new Error('Invalid clearance specimen '+diameter);
   await writeFile(join(folder,diameter+'.bin'),deflateSync(JSON.stringify({vertices,triangles,items}),{level:9}));
   console.log('Fit Ø'+diameter,test.size.join(' × '),'mm,',test.health.shells,'closed shells');
 }
 await writeFile(stamp,hash);
}
