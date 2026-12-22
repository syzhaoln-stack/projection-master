// The fflate shipped with Three r160 has no unzip filtering hook. Inspect
// the ZIP directory before allocating, then inflate only the requested file.
import {inflateSync,strFromU8} from 'three/addons/libs/fflate.module.js';

const MB=1024*1024;
const crcTable=Uint32Array.from({length:256},(_,i)=>{
  for(let b=0;b<8;b++)i=(i>>>1)^((i&1)?0xedb88320:0);
  return i;
});
function crc32(bytes){
  let v=-1;
  for(const b of bytes)v=crcTable[(v^b)&255]^(v>>>8);
  return (v^-1)>>>0;
}
export function archiveEntries(bytes){
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const u16=i=>d.getUint16(i,true),u32=i=>d.getUint32(i,true);
  const check=ok=>{if(!ok)throw new Error('压缩包损坏或格式不受支持，请重新导出标准单盘文件。');};
  let end=bytes.length-22;
  while(end>=Math.max(0,bytes.length-65557)&&
      (u32(end)!==0x06054b50||end+22+u16(end+20)!==bytes.length))end--;
  check(end>=Math.max(0,bytes.length-65557)&&u16(end+4)===0&&u16(end+6)===0);
  const count=u16(end+10);
  let start=u32(end+16),total=0;
  check(count===u16(end+8)&&count<=2048&&start+u32(end+12)===end);
  const out=[],names=new Set();
  let pos=start;
  for(let n=0;n<count;n++){
    check(pos+46<=end&&u32(pos)===0x02014b50);
    const flags=u16(pos+8),method=u16(pos+10),crc=u32(pos+16);
    const packed=u32(pos+20),size=u32(pos+24),nameSize=u16(pos+28),local=u32(pos+42);
    const next=pos+46+nameSize+u16(pos+30)+u16(pos+32);
    check(!(flags&1)&&[0,8].includes(method)&&next<=end&&nameSize>0&&nameSize<=1024);
    check(local+30<=start&&u32(local)===0x04034b50&&u16(local+8)===method);
    const data=local+30+u16(local+26)+u16(local+28);
    check(data+packed<=start&&(method!==0||size===packed));
    const name=strFromU8(bytes.subarray(pos+46,pos+46+nameSize));
    check(!names.has(name)&&!name.includes('\0')&&!['__proto__','constructor','prototype'].includes(name));
    names.add(name);
    if((total+=size)>64*MB)throw new Error('3MF 解压内容超过 64 MB。');
    out.push({name,size,read(){
      const src=bytes.subarray(data,data+packed);
      let result;
      try{result=method===0?src:inflateSync(src,new Uint8Array(size));}
      catch{throw new Error('压缩数据损坏，请重新导出。');}
      check(result.length===size&&crc32(result)===crc);
      return result;
    }});
    pos=next;
  }
  check(pos===end);
  return out;
}
