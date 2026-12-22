// Original coursework solids. Millimetres, Y up. All poses are assembled.
// These generous clearances are for teaching models, not production fits.
import {draw,makeBox,makeCylinder,measureVolume,measureDistanceBetween} from 'replicad';
import {deflateSync} from 'node:zlib';
import {readFile,writeFile,mkdir,access} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {prepareMesh} from '../print/geometry.js';

const Z=[0,0,1],Y=[0,1,0];
const cyl=(radius,z0,z1,x=0,y=0)=>makeCylinder(radius,z1-z0,[x,y,z0],Z);
const vertical=(radius,y0,y1,x=0,z=0)=>makeCylinder(radius,y1-y0,[x,y0,z],Y);
function turn(points){
  let line=draw(points[0]);
  for(const pt of points.slice(1))line=line.lineTo(pt);
  return line.close().sketchOnPlane('XZ').revolve(Z,{origin:[0,0,0]});
}
function leaf(fixed){
  const side=fixed?-1:1;
  let obj=makeBox(fixed?[-38,-30,-2]:[6.85,-30,-2],fixed?[-6.85,30,2]:[38,30,2])
    .fillet(2.6,e=>e.inDirection('Z'));
  for(const y of [-18,18]){
    obj=obj.cut(cyl(3,-3,3,side*24,y)).cut(cyl(4.65,.8,3,side*24,y));
  }
  for(const [a,b] of fixed?[[-30,-10.35],[10.35,30]]:[[-9.9,9.9]]){
    const connecting=makeBox([fixed?-10:0,a,-2],[fixed?0:10,b,2]);
    obj=obj.fuse(connecting).fuse(vertical(6,a,b));
  }
  return obj.cut(vertical(3.3,-32,32)).simplify();
}
function hinge(){
  const pin=turn([[0,-31],[2.5,-31],[3,-30.5],[3,30.3],[5.4,30.3],
    [5.4,33.55],[4.95,34],[0,34]]).rotate(-90,[0,0,0],[1,0,0]);
  return {left_leaf:leaf(true),right_leaf:leaf(false),hinge_pin:pin};
}
function pulley(){
  let frame=makeBox([-29,-32,-17],[29,-26,17]).fillet(3,e=>e.inDirection('Y'));
  for(const x of [-22,22])frame=frame.cut(vertical(3.25,-34,-25,x));
  for(const z0 of [-14.5,8.5]){
    const ear=makeBox([-15,-28,z0],[15,0,z0+6]).fuse(cyl(15,z0,z0+6));
    frame=frame.fuse(ear);
  }
  frame=frame.cut(cyl(4.35,-20,20)).simplify();
  let wheel=turn([[4.35,-7],[7,-7],[8,-6],[18.4,-6],[19.4,-7],[21.4,-7],[22,-6.4],
    [22,-4.8],[18.8,-1.15],[18.8,1.15],[22,4.8],[22,6.4],[21.4,7],[19.4,7],
    [18.4,6],[8,6],[7,7],[4.35,7]]);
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
  for(const file of ['tools/assembly-parts.mjs','print/geometry.js','package-lock.json'])key.update(await readFile(file));
  const hash=key.digest('hex');
  await mkdir(dir,{recursive:true});
  const files=['hinge.bin','pulley.bin','dimensions.json',...names.map(id=>id+'.step')];
  if(await readFile(stamp,'utf8').catch(()=>'')===hash &&
    await Promise.all(files.map(name=>access(join(dir,name)))).then(()=>true,()=>false))return;
  await ensureKernel();
  const specs={};
  for(const [id,fn] of Object.entries({hinge,pulley})){
    const solids=fn(),items={},audit={volume:{},distance:{}};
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
      await writeFile(join(dir,name+'.step'),new Uint8Array(await part.blobSTEP().arrayBuffer()));
      console.log(name,triangles.length/3,'triangles /',audit.volume[name],'mm³');
    }
    for(const [a,one] of Object.entries(solids))for(const [b,two] of Object.entries(solids)){
      if(a>=b)continue;
      const d=measureDistanceBetween(one,two);
      if(d<.05)throw new Error('Check clearance: '+a+' + '+b+' = '+d);
      audit.distance[a+' + '+b]=+d.toFixed(4);
    }
    specs[id]=audit;
    await writeFile(join(dir,id+'.bin'),deflateSync(JSON.stringify(items),{level:9}));
  }
  await writeFile(join(dir,'dimensions.json'),JSON.stringify(specs,null,2));
  await writeFile(stamp,hash);
}
