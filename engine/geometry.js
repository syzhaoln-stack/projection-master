import {BufferAttribute,BufferGeometry} from 'three';
import {unzlibSync} from 'three/addons/libs/fflate.module.js';
import {groupOf,rotor} from './data.js';

const files={
  section:new URL('../assets/leap1c/section-v1.bin',import.meta.url).href,
  solid:new URL('../assets/leap1c/solid-v1.bin',import.meta.url).href
};
export async function loadModel(solid){
  const response=await fetch(solid?files.solid:files.section,{signal:AbortSignal.timeout(45000)});
  if(!response.ok)throw new Error('模型文件读取失败');
  return unpack(new Uint8Array(await response.arrayBuffer()),solid);
}

// Inverse of tools/prepare-leap.py. Components and face indices use modular
// deltas; the batches are byte packed and may start on odd addresses.
export function unpack(bytes,solid=false){
  const raw=unzlibSync(bytes);
  const view=new DataView(raw.buffer,raw.byteOffset,raw.length);
  if(view.getUint32(0)!==0x4c433031)throw new Error('模型版本不符');
  let pos=8+view.getUint32(4,true);
  const header=JSON.parse(new TextDecoder().decode(raw.subarray(8,pos)));
  const parts=header.map(({tag,mat,nv,ni,min,span,shared,solids})=>{
    const wide=nv>65535,limit=pos+9*nv+ni*(wide?4:2);
    if(!(nv>0&&ni>0&&ni%3===0&&limit<=raw.length))throw new Error('模型数据不完整');
    const xyz=new Float32Array(nv*3),n=new Int8Array(nv*3);
    for(let c=0;c<3;c++){
      let q=0;
      for(let i=c;i<xyz.length;i+=3){
        q=(q+view.getUint16(pos,true))&65535;pos+=2;
        xyz[i]=min[c]+span[c]*q/65535;
      }
    }
    for(let c=0;c<3;c++)for(let i=c;i<n.length;i+=3)n[i]=view.getInt8(pos++);
    const index=wide?new Uint32Array(ni):new Uint16Array(ni);
    let q=0;
    for(let i=0;i<ni;i++){
      q=wide?(q+view.getUint32(pos,true))>>>0:(q+view.getUint16(pos,true))&65535;
      if(q>=nv)throw new Error('无效的模型索引');
      index[i]=q;pos+=wide?4:2;
    }
    const geometry=new BufferGeometry();
    geometry.setAttribute('position',new BufferAttribute(xyz,3));
    geometry.setAttribute('normal',new BufferAttribute(n,3,true));
    geometry.setIndex(new BufferAttribute(index,1));
    return {geometry,tag,mat,shared,solid,solids,part:groupOf(tag)?.id,spool:rotor(tag)};
  });
  if(pos!==raw.length)throw new Error('模型长度不符');
  return parts;
}
