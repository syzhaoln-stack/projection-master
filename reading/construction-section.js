import {footprint} from './face-map.js';
import {views} from './projection.js';

// Intersect the skin of the *current* solid with the construction datums.
// A shared front face spans the base and rib of 5-1. A face-list filter
// alone would include both. Keep its vertices, normals and drill holes.
const margin=1e-5;
const point=(axis,sign,value)=>({axis,sign,value});
const above=(a,x)=>point(a,1,x);
const below=(a,x)=>point(a,-1,x);
const sections={
 base:{button:'看整块底板',name:'底板',planes:[below(2,3.2)],
   description:'看俯视图里的两个圆角。叠加的立板和肋板会挡住一部分底板，底板的范围没有改变。'},
 upright:{button:'看整块立板',name:'立板',planes:[above(2,3.2),above(1,11.5)],
   description:'主视图能看清拱顶，俯视图和左视图能看出板厚。绿色范围包含立板被挡住的部分。'},
 rib:{button:'看整块肋板',name:'矩形肋板',planes:[above(2,3.2),below(2,10),below(1,11.5)],
   description:'肋板在圆筒下方。俯视图里的绿色窄条是整块肋板的投影，挡住的两条侧棱用虚线画。'},
 barrel:{button:'看整段圆筒',name:'圆筒',planes:[above(2,10),below(1,11.5)],
   description:'圆筒沿前后方向伸展。主视图沿着筒轴看，另两张图能比较它从前端到立板的长度。'},
 top:{button:'看上段圆筒',name:'底板以上的筒身',planes:[above(2,9.5)],
   description:'以底板上表面为界，观察上段筒身。俯视图中间的孔是空的，绿色只覆盖筒壁。'},
 lower:{button:'看整个下段',name:'底板和筒身下段',planes:[below(2,9.5)],
   description:'以底板上表面为界，绿色包括底板和圆筒下段。看看俯视图，左侧的两条直边与外圆相切。'}
};
export function constructionSection(key,hit,index,building){
 if(!hit?.point||hit.kind!=='face')return null;
 const [,y,z]=hit.point;
 if(key==='textbook51'){
  if(building&&!index)return null;
  if(z<=3.2+margin)return sections.base;
  if(y>=11.5-margin)return sections.upright;
  if(z<=10+margin)return sections.rib;
  return sections.barrel;
 }
 if(key==='textbook56')return z>9.5+margin?sections.top:sections.lower;
 return null;
}
function clip(poly,{axis,sign,value}){
 const out=[];
 for(let i=0;i<poly.length;i++){
   const a=poly[i],b=poly[(i+1)%poly.length];
   const k=sign*(a[axis]-value),h=sign*(b[axis]-value);
   if(k>=-margin)out.push(a);
   if(k*h<0&&Math.min(Math.abs(k),Math.abs(h))>margin){
     const t=k/(k-h);
     out.push(a.map((x,j)=>x+t*(b[j]-x)));
   }
 }
 return out;
}
export function sectionMesh(raw,section){
 const v=raw.vertices,n=raw.normals,t=raw.triangles;
 const vertices=[],normals=[],triangles=[];
 const read=i=>[v[3*i],v[3*i+1],v[3*i+2],n[3*i],n[3*i+1],n[3*i+2]];
 for(let i=0;i<t.length;i+=3){
   let poly=[read(t[i]),read(t[i+1]),read(t[i+2])];
   for(const p of section.planes){
     // If all vertices lie precisely on a datum, the exterior normal
     // identifies which side supplies the material.
     if(poly.every(a=>Math.abs(a[p.axis]-p.value)<margin)&&poly[0][3+p.axis]*p.sign>.99){poly=[];break;}
     poly=clip(poly,p);
     if(poly.length<3)break;
   }
   if(poly.length<3)continue;
   const base=vertices.length/3;
   for(const a of poly){
     vertices.push(a[0],a[1],a[2]);normals.push(a[3],a[4],a[5]);
   }
   for(let k=1;k+1<poly.length;k++)triangles.push(base,base+k,base+k+1);
 }
 return {vertices,normals,triangles};
}
export function selectSection(raw,section,face){
 const mesh=sectionMesh(raw,section);
 if(!mesh.triangles.length)return null;
 const whole=[{start:0,count:mesh.triangles.length}];
 const paths=Object.fromEntries(views.map(view=>[view,footprint(mesh,whole,view,{part:true})]));
 return {...face,kind:'feature',name:section.name,type:'构件投影',description:section.description,original:face,mesh,views:paths};
}
