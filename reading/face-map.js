// Selection uses the current B-rep's face ranges, never a persistent face ID.
// Coordinates everywhere in this module are kernel mm (Z up).
import {Vector3,Triangle} from 'three';
import {directions,project,views,names} from './projection.js';
import {visibleTint} from './face-visibility.js';

const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const vAt=(data,i)=>[data[3*i],data[3*i+1],data[3*i+2]];
const xy=p=>p.map(x=>String(+x.toFixed(5))).join(' ');
const pairs=[[0,1],[1,2],[2,0]];
const tol=1e-5;
const books=new WeakMap();
const label={line:'积聚成线',true:'实形',short:'类似形',curve:'积聚成曲线',surface:'曲面投影',part:'构件投影'};

function info(mesh,g,number){
 const {vertices:v,triangles:t}=mesh;
 const a=new Vector3(),b=new Vector3(),c=new Vector3(),n=new Vector3(),sum=new Vector3();
 const lo=new Vector3(Infinity,Infinity,Infinity),hi=lo.clone().negate();
 const sample=new Vector3(),extent=[0,0,0];
 let area=0,largest=0;
 for(let i=g.start;i<g.start+g.count;i+=3){
  a.fromArray(v,t[i]*3);b.fromArray(v,t[i+1]*3);c.fromArray(v,t[i+2]*3);
  lo.min(a).min(b).min(c);hi.max(a).max(b).max(c);
  n.crossVectors(b.clone().sub(a),c.clone().sub(a));
  const twice=n.length();
  if(twice>largest){largest=twice;sample.copy(a).add(b).add(c).divideScalar(3);}
  sum.add(n);area+=twice;
  if(mesh.normals?.length===v.length)for(let j=i;j<i+3;j++)for(let k=0;k<3;k++)
    extent[k]=Math.max(extent[k],Math.abs(mesh.normals[t[j]*3+k]));
 }
 if(area<1e-10)return null;
 // Norm of the area-weighted mean equals one iff all facets are coplanar.
 const normal=sum.length()/area>.99999999?sum.normalize().toArray():null;
 const center=lo.clone().lerp(hi,.5).toArray();
 const size=hi.clone().sub(lo).toArray();
 // OCCT supplies surface normals at the vertices. The normals of chords of
 // a trimmed cylinder can depart noticeably from the true tangent plane.
 const axial=!normal&&Math.max(...extent)>.1?extent.findIndex(x=>x<1e-7):-1;
 return {number,start:g.start,count:g.count,center,size,normal,area:area/2,axial,point:sample.toArray(),
  low:lo.toArray(),high:hi.toArray()};
}

export function faceBook(mesh){
 if(!mesh?.triangles?.length||!mesh.faceGroups?.length)return null;
 if(books.has(mesh))return books.get(mesh);
 const groups=mesh.faceGroups.map((g,i)=>{
  if(!Number.isInteger(g.start)||g.start<0||g.start%3||!Number.isInteger(g.count)||
      g.count<3||g.count%3||g.start+g.count>mesh.triangles.length)return null;
  return info(mesh,g,i);
 }).filter(Boolean);
 if(!groups.length)return null;
 const byTriangle=tri=>groups.find(g=>tri*3>=g.start&&tri*3<g.start+g.count);
 function nearest(point){
   const p=new Vector3(...point),tri=new Triangle(),q=new Vector3();
   let hit=null,best=Infinity;
   for(const g of groups){
    const lower=g.low.reduce((n,x,j)=>n+Math.max(x-point[j],point[j]-g.high[j],0)**2,0);
    if(lower>best)continue;
    for(let j=g.start;j<g.start+g.count;j+=3){
      for(const [k,a] of [tri.a,tri.b,tri.c].entries())a.fromArray(mesh.vertices,mesh.triangles[j+k]*3);
      tri.closestPointToPoint(p,q);
      const error=p.distanceToSquared(q);
      if(error<best-1e-14){
        best=error;
        hit={group:g,point:q.toArray(),distance:Math.sqrt(error)};
      }
    }
   }
   return hit;
 }
 const cached=new Map();
 function select(group){
   if(!group||!groups.includes(group))return null;
   if(!cached.has(group)){
     const paths=Object.fromEntries(views.map(v=>[v,footprint(mesh,[group],v)]));
     cached.set(group,{kind:'face',group,views:paths});
   }
   return cached.get(group);
 }
 const book={groups,byTriangle,nearest,select};
 books.set(mesh,book);
 return book;
}

// A single nonzero SVG fill of consistently wound projected triangles is
// their union. Cancel oppositely directed internal edges before emitting the
// closed paths so holes remain open and no triangle diagonals are drawn.
export function footprint(mesh,groups,view,{part=false}={}){
 const {vertices,triangles}=mesh,coords=new Map(),out=new Map(),lines=new Set();
 const id=i=>{
   if(!coords.has(i))coords.set(i,project(vAt(vertices,i),view));
   return coords.get(i);
 };
 function edge(a,b){
   if(a===b)return;
   const rev=out.get(b);
   if(rev?.get(a)){
     if(rev.get(a)>1)rev.set(a,rev.get(a)-1);else rev.delete(a);
     if(!rev.size)out.delete(b);
     return;
   }
   if(!out.has(a))out.set(a,new Map());
   const list=out.get(a);
   list.set(b,(list.get(b)||0)+1);
 }
 let projectedArea=0,total=0;
 for(const group of groups){
   total+=group.area||0;
   for(let i=group.start;i<group.start+group.count;i+=3){
     const p=id(triangles[i]),q=id(triangles[i+1]),r=id(triangles[i+2]);
     const twice=(q[0]-p[0])*(r[1]-p[1])-(r[0]-p[0])*(q[1]-p[1]);
     if(Math.abs(twice)<1e-10)continue;
     projectedArea+=Math.abs(twice)*.5;
     const keys=(twice>0?[p,q,r]:[p,r,q]).map(xy);
     for(const [a,b] of pairs)edge(keys[a],keys[b]);
   }
 }
 const n=groups.length===1?groups[0].normal:null;
 const cosine=n?Math.abs(dot(n,directions[view])):null;
 let d='',kind;
 const alongAxis=groups.length===1&&groups[0].axial===directions[view].findIndex(Boolean);
 if(!part&&(cosine!==null?cosine<tol:alongAxis||projectedArea<=Math.max(1e-7,total*tol))){
   // The orthographic image of a connected planar face seen edge on is
   // one interval even with openings. Cylinders can collapse to an arc.
   kind=n?'line':'curve';
   if(n){
     const points=[...coords.values()],start=points[0];
     const far=p=>points.reduce((a,b)=>Math.hypot(p[0]-a[0],p[1]-a[1])>
       Math.hypot(p[0]-b[0],p[1]-b[1])?a:b);
     const a=far(start),b=far(a);
     d='M'+xy(a)+'L'+xy(b);
   }else{
     // Keep only the 3-D boundary. The diagonals of trimmed facets would
     // otherwise leave spurious chords across the arch or circular bore.
     const rim=new Map();
     for(const g of groups)for(let i=g.start;i<g.start+g.count;i+=3){
       for(const [u,v] of pairs){
         const a=triangles[i+u],b=triangles[i+v],k=a<b?a+'_'+b:b+'_'+a;
         if(rim.has(k))rim.delete(k);else rim.set(k,[a,b]);
       }
     }
     for(const [a,b] of rim.values()){
       const ends=[xy(id(a)),xy(id(b))].sort();
       if(ends[0]!==ends[1])lines.add('M'+ends[0]+'L'+ends[1]);
     }
     d=[...lines].join('');
   }
 }else{
   kind=part?'part':!n?'surface':cosine>1-tol?'true':'short';
   while(out.size){
     const start=out.keys().next().value;
     let p=start;
     d+='M'+p;
     do{
       const destinations=out.get(p);
       if(!destinations?.size)throw new Error('投影轮廓未闭合');
       const q=destinations.keys().next().value,k=destinations.get(q);
       if(k>1)destinations.set(q,k-1);else destinations.delete(q);
       if(!destinations.size)out.delete(p);
       if(q!==start)d+='L'+q;
       p=q;
     }while(p!==start);
     d+='Z';
   }
 }
 const item={kind,d,title:label[kind],ratio:cosine};
 if(!part&&kind!=='line'&&kind!=='curve'){
   let tint;
   Object.defineProperty(item,'tint',{get:()=>tint??=visibleTint(mesh,groups[0],view)});
 }
 return item;
}

export function projectionInk(p,view,compact=false){
 if(!p?.d)return '';
 // The overlay indicates the extent, including obscured portions. It is
 // deliberately behind the engineering ink and never changes its line type.
 const line=p.kind==='line'||p.kind==='curve';
 const tint=p.tint;
 const base=`<path data-face-view="${view}" data-image="${p.kind}" d="${p.d}" fill="${line?'none':'#1dc5a7'}" fill-opacity="${tint?.20:.43}" fill-rule="nonzero" stroke="${line?'#1ac4aa':'#0b957c'}" stroke-opacity="${line?.61:p.kind==='part'?0:.44}" stroke-width="${line?(compact?5.2:7):1.05}" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round" pointer-events="none"/>`;
 return base+(tint?.d?`<path data-face-visible="${view}" d="${tint.d}" transform="${tint.transform}" fill="#0bb69d" fill-opacity=".40" fill-rule="nonzero" pointer-events="none"/>`:'');
}
export function explainSurface(pick){
 const viewKinds=views.map(v=>pick.views[v].kind);
 const named=kind=>views.filter(v=>pick.views[v].kind===kind).map(v=>names[v]).join('和');
 if(pick.kind==='feature')return pick.description;
 if(viewKinds.includes('true'))return '正对这个面看，'+named('true')+'保留原形。沿着面看，另外两图就只剩一条线。';
 if(viewKinds.includes('line'))return '从'+named('line')+'的方向看，视线平行于这个面。换到另两个方向，斜面会缩短。';
 if(viewKinds.includes('curve'))return '沿柱面的母线看，'+named('curve')+'只留下轮廓曲线。换个方向就能看到曲面的投影范围。';
 if(viewKinds.includes('surface'))return '选中的是曲面。换个方向看，投影的轮廓和覆盖范围也会改变。';
 return '这个面斜对三个投影面。三张图中的形状都有缩短，都不能直接量出实形。';
}
