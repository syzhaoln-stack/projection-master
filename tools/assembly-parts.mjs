// Original coursework solids. Millimetres, Y up. All poses are assembled.
// These generous clearances are for teaching models, not production fits.
import {draw,makeBox,makeCylinder,measureVolume,measureDistanceBetween} from 'replicad';
import {deflateSync} from 'node:zlib';
import {readFile,writeFile,mkdir,access} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {prepareMesh} from '../print/geometry.js';

import {spec as f,defaultGap,dimensions,affected,clearances} from '../assembly/dimensions.js';
const Z=[0,0,1],Y=[0,1,0];
const cyl=(radius,z0,z1,x=0,y=0)=>makeCylinder(radius,z1-z0,[x,y,z0],Z);
const vertical=(radius,y0,y1,x=0,z=0)=>makeCylinder(radius,y1-y0,[x,y0,z],Y);
function turn(points){
  let line=draw(points[0]);
  for(const pt of points.slice(1))line=line.lineTo(pt);
  return line.close().sketchOnPlane('XZ').revolve(Z,{origin:[0,0,0]});
}
function leaf(fixed,bore){
  const end=f.hingeSpan/2,half=f.leafThickness/2;
  const side=fixed?-1:1;
  let obj=makeBox(fixed?[-38,-end,-half]:[6.85,-end,-half],fixed?[-6.85,end,half]:[38,end,half])
    .fillet(2.6,e=>e.inDirection('Z'));
  for(const y of [-18,18]){
    obj=obj.cut(cyl(f.mountDiameter/2,-half-1,half+1,side*24,y)).cut(cyl(f.counterDiameter/2,half-f.counterDepth,half+1,side*24,y));
  }
  for(const [a,b] of fixed?[[-end,-f.fixedEnd],[f.fixedEnd,end]]:[[-f.movingEnd,f.movingEnd]]){
    const connecting=makeBox([fixed?-10:0,a,-half],[fixed?0:10,b,half]);
    obj=obj.fuse(connecting).fuse(vertical(f.barrelOD/2,a,b));
  }
  return obj.cut(vertical(bore/2,-end-2,end+2)).simplify();
}
function hinge({bore}){
  const pin=turn([[0,f.pinBottom],[f.hingePin/2-.5,f.pinBottom],[f.hingePin/2,f.pinBottom+.5],
    [f.hingePin/2,f.pinShoulder],[f.pinHead/2,f.pinShoulder],[f.pinHead/2,f.pinTop-.45],
    [f.pinHead/2-.45,f.pinTop],[0,f.pinTop]]).rotate(-90,[0,0,0],[1,0,0]);
  return {left_leaf:leaf(true,bore),right_leaf:leaf(false,bore),hinge_pin:pin};
}
function pulley({bore}){
  let frame=makeBox([-29,-32,-17],[29,-26,17]).fillet(3,e=>e.inDirection('Y'));
  for(const x of [-22,22])frame=frame.cut(vertical(3.25,-34,-25,x));
  for(const z0 of [-f.earOuter,f.earInner]){
    const ear=makeBox([-15,-28,z0],[15,0,z0+6]).fuse(cyl(15,z0,z0+6));
    frame=frame.fuse(ear);
  }
  frame=frame.cut(cyl(bore/2,-20,20)).simplify();
  let wheel=turn([[bore/2,-f.wheelHalf],[7,-f.wheelHalf],[8,-6],[18.4,-6],[19.4,-7],[21.4,-7],[22,-6.4],
    [22,-4.8],[18.8,-1.15],[18.8,1.15],[22,4.8],[22,6.4],[21.4,7],[19.4,7],
    [18.4,6],[8,6],[7,f.wheelHalf],[bore/2,f.wheelHalf]]);
  for(let i=0;i<6;i++){
    const a=Math.PI*(i+.5)/3;
    wheel=wheel.cut(cyl(3.25,-9,9,12.8*Math.cos(a),12.8*Math.sin(a)));
  }
  const axle=turn([[0,-20],[3.5,-20],[4,-19.5],[4,-17.9],[3.15,-17.9],[3.15,-15.8],
    [4,-15.8],[4,15],[7,15],[7,18],[6.45,18.55],[0,18.55]]);
  // Slotted washer, slid into the groove from above. It is not a spring clip.
  const clip=makeBox([-6.7,-5.6,-17.6],[6.7,8,-16.2]).fillet(1.6,e=>e.inDirection('Z'))
    .cut(cyl(3.35,-18,-16)).cut(makeBox([-3.35,-7,-18],[3.35,0,-16]))
    .cut(cyl(.95,-18,-16,0,5.55)).simplify();
  return {clevis:frame,wheel,axle,stop_clip:clip};
}
const names=['left_leaf','right_leaf','hinge_pin','clevis','wheel','axle','stop_clip'];
export async function prepareAssemblyParts(output,ensureKernel){
  const dir=join(output,'assembly');
  const stamp='.cache/assembly-hash';
  const key=createHash('sha256');
  for(const file of ['tools/assembly-parts.mjs','assembly/teaching-contract.json','assembly/dimensions.js','print/geometry.js','package-lock.json'])key.update(await readFile(file));
  const hash=key.digest('hex');
  await mkdir(dir,{recursive:true});
  const files=['hinge.bin','pulley.bin','dimensions.json',...names.map(id=>id+'.step')];
  for(const key of Object.keys(affected))for(const gap of clearances){
    const {suffix}=dimensions(key,gap);
    if(suffix)files.push(key+suffix+'.bin',...affected[key].map(name=>name+suffix+'.step'));
  }
  if(await readFile(stamp,'utf8').catch(()=>'')===hash &&
    await Promise.all(files.map(name=>access(join(dir,name)))).then(()=>true,()=>false))return;
  await ensureKernel();
  const specs={};
  for(const [id,fn] of Object.entries({hinge,pulley})){
    const reference={};
    for(const gap of [defaultGap(id),...clearances.filter(n=>n!==defaultGap(id))]){
      const dims=dimensions(id,gap);
      const solids=fn(dims),items={},audit={...dims,volume:{},distance:{}};
      for(const [name,part] of Object.entries(solids)){
        const mesh=part.mesh({tolerance:.026,angularTolerance:.095});
        const vertices=Array.from(mesh.vertices),triangles=Array.from(mesh.triangles);
        const check=prepareMesh(vertices,triangles);
        const volume=measureVolume(part);
        if(!check.health.closed||check.health.shells!==1||Math.abs(check.volume/volume-1)>.012){
          throw new Error(name+' mesh check '+JSON.stringify(check.health));
        }
        items[name]={vertices,triangles};
        audit.volume[name]=+volume.toFixed(3);
        const lengths={left_leaf:f.hingeSpan-2*f.fixedEnd,right_leaf:2*f.movingEnd,clevis:2*(f.earOuter-f.earInner),wheel:2*f.wheelHalf};
        const length=lengths[name]||0;
        const delta=Math.PI*length*(dims.bore**2-dimensions(id).bore**2)/4;
        if(!dims.suffix)reference[name]=volume;
        if(Math.abs(reference[name]-volume-delta)>.003)throw new Error('Bore volume mismatch '+id+' '+name+' '+gap);
        if(!dims.suffix||affected[id].includes(name)){
          await writeFile(join(dir,name+dims.suffix+'.step'),new Uint8Array(await part.blobSTEP().arrayBuffer()));
        }
        console.log(name,triangles.length/3,'triangles /',audit.volume[name],'mm³');
      }
      for(const [a,one] of Object.entries(solids))for(const [b,two] of Object.entries(solids)){
        if(a>=b)continue;
        const d=measureDistanceBetween(one,two);
        if(d<.05)throw new Error('Check clearance: '+a+' + '+b+' = '+d);
        audit.distance[a+' + '+b]=+d.toFixed(4);
      }
      const contact=id==='hinge'?audit.distance['hinge_pin + right_leaf']:audit.distance['axle + wheel'];
      const axial=id==='hinge'?audit.distance['left_leaf + right_leaf']:audit.distance['clevis + wheel'];
      if(contact!==gap||axial!==dims.axial)throw new Error('Assembly clearance mismatch '+id+' '+JSON.stringify(audit));
      specs[id+dims.suffix]=audit;
      await writeFile(join(dir,id+dims.suffix+'.bin'),deflateSync(JSON.stringify(items),{level:9}));
    }
  }
  await writeFile(join(dir,'dimensions.json'),JSON.stringify(specs,null,2));
  await writeFile(stamp,hash);
}
