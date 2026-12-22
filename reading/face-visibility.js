// The engineering drawing and coloured footprint stay vector paths. Only
// the secondary tint uses a depth buffer. It is shared by all faces of the
// current mesh and is independent of the camera and the page scale.
import {directions} from './projection.js';

let current,atlas;
function depthAtlas(mesh,view){
 const [a,b,c]=view==='front'?[0,2,1]:view==='top'?[0,1,2]:[1,2,0];
 const sign=view==='side'?-1:1,depth=directions[view][c];
 const v=mesh.vertices,t=mesh.triangles;
 const xyz=new Float64Array(v.length);
 let l=Infinity,r=-l,u=l,d=-l;
 for(let i=0;i<v.length;i+=3){
   const x=xyz[i]=sign*v[i+a],y=xyz[i+1]=-v[i+b];xyz[i+2]=depth*v[i+c];
   l=Math.min(l,x);r=Math.max(r,x);u=Math.min(u,y);d=Math.max(d,y);
 }
 const k=800/Math.max(r-l,d-u,.001);
 const w=Math.ceil((r-l)*k),h=Math.ceil((d-u)*k);
 for(let i=0;i<v.length;i+=3){
   xyz[i]=(xyz[i]-l)*k;xyz[i+1]=(xyz[i+1]-u)*k;
 }
 const front=new Int32Array(w*h).fill(-1),zBuffer=new Float64Array(w*h).fill(-Infinity);
 for(const [id,g] of mesh.faceGroups.entries()){
   for(let i=g.start;i<g.start+g.count;i+=3){
     const A=t[i]*3,B=t[i+1]*3,C=t[i+2]*3;
     const x=xyz[A],y=xyz[A+1],z=xyz[A+2];
     const dx=xyz[B]-x,dy=xyz[B+1]-y,dz=xyz[B+2]-z;
     const ex=xyz[C]-x,ey=xyz[C+1]-y,ez=xyz[C+2]-z;
     const det=dx*ey-dy*ex;
     if(Math.abs(det)<1e-9)continue;
     const xmin=Math.ceil(Math.min(x,xyz[B],xyz[C])-.5),xmax=Math.floor(Math.max(x,xyz[B],xyz[C])-.5);
     const ymin=Math.ceil(Math.min(y,xyz[B+1],xyz[C+1])-.5),ymax=Math.floor(Math.max(y,xyz[B+1],xyz[C+1])-.5);
     for(let row=ymin;row<=ymax;row++){
       const py=row+.5-y;
       for(let col=xmin;col<=xmax;col++){
         const px=col+.5-x;
         const m=(px*ey-py*ex)/det,n=(py*dx-px*dy)/det;
         if(m< -1e-9||n< -1e-9||m+n>1+1e-9)continue;
         const height=z+dz*m+ez*n,idx=row*w+col;
         if(height>zBuffer[idx]){zBuffer[idx]=height;front[idx]=id;}
       }
     }
   }
 }
 return {l,u,k,w,h,front};
}

export function visibleTint(mesh,group,view){
 if(group.start!==mesh.faceGroups?.[group.number]?.start)return null;
 if(mesh!==current){current=mesh;atlas={};}
 const {l,u,k,w,h,front}=atlas[view]??=depthAtlas(mesh,view);
 const vertical=view==='top'?1:2;
 const x0=Math.max(0,Math.floor(((view==='side'?-group.high[1]:group.low[0])-l)*k)-1),
       x1=Math.min(w,Math.ceil(((view==='side'?-group.low[1]:group.high[0])-l)*k)+1);
 const y0=Math.max(0,Math.floor((-group.high[vertical]-u)*k)-1),
       y1=Math.min(h,Math.ceil((-group.low[vertical]-u)*k)+1);
 // Run lengths prevent one element per pixel and avoid visible scan seams.
 let path='',runs=new Map(),area=0;
 function close(row,next){
   for(const [start,run] of runs){
     if(next.get(start)===run)continue;
     path+='M'+start+' '+run.y+'h'+(run.end-start)+'v'+(row-run.y)+'H'+start+'Z';
   }
   runs=next;
 }
 for(let y=y0;y<y1;y++){
   const next=new Map();
   for(let x=x0;x<x1;){
     if(front[y*w+x]!==group.number){x++;continue;}
     const start=x++;
     while(x<x1&&front[y*w+x]===group.number)x++;
     area+=x-start;
     const prev=runs.get(start);
     next.set(start,prev?.end===x?prev:{y,end:x});
   }
   close(y,next);
 }
 close(y1,new Map());
 return {d:path,transform:`translate(${l} ${u}) scale(${1/k})`,area:area/(k*k)};
}
