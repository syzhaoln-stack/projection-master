// Millimetres, right-handed, Z up. Nothing in this file uses viewport scale.
export const MAX_FACES = 250000;
export const POSES = [
  { id:'base', label:'底面朝下', axes:[1,2,3] },
  { id:'back', label:'背面朝下', axes:[1,3,-2] },
  { id:'front', label:'正面朝下', axes:[1,-3,2] },
  { id:'right', label:'右侧朝下', axes:[3,2,-1] },
  { id:'left', label:'左侧朝下', axes:[-3,2,1] },
  { id:'flip', label:'顶面朝下', axes:[-1,2,-3] }
];
export function bounds(v) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i=0;i<v.length;i++) {
    const k=i%3, x=v[i];
    if (!Number.isFinite(x) || Math.abs(x)>1e8) throw new Error('存在无效坐标，请核对文件和单位。');
    if (x<lo[k]) lo[k]=x;
    if (x>hi[k]) hi[k]=x;
  }
  return {lo,hi,size:hi.map((x,k)=>x-lo[k])};
}
export function normal(v, a, b, c) {
  const ux=v[b]-v[a], uy=v[b+1]-v[a+1], uz=v[b+2]-v[a+2];
  const vx=v[c]-v[a], vy=v[c+1]-v[a+1], vz=v[c+2]-v[a+2];
  return [uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx];
}

// Join seam vertices produced separately for adjacent analytic CAD faces.
// Audit directed edges as well as their multiplicities. These checks cannot
// prove absence of self-intersections or assess the strength of a part.
export function prepareMesh(raw, indices, factor=1) {
  const n=indices?.length || raw?.length/3;
  if (!Number.isInteger(n) || n<3 || n%3 || !raw?.length || raw.length%3) throw new Error('文件中没有完整的三角面。');
  if (n>MAX_FACES*3 || raw.length>MAX_FACES*12) throw new Error('网格超过 25 万个三角面，请先简化模型。');
  if (!(Number.isFinite(factor)&&factor>0)) throw new Error('请核对模型单位。');
  const {lo,hi,size}=bounds(raw);
  const span=Math.max(...size);
  if (!(span>1e-8)) throw new Error('模型没有有效尺寸。');
  const origin=[(lo[0]+hi[0])/2,(lo[1]+hi[1])/2,lo[2]];
  const weld=new Map(), verts=[], faces=[], remap=new Int32Array(raw.length/3).fill(-1);
  const tol=span*1e-7;
  function vertex(i) {
    if (!Number.isInteger(i) || i<0 || i>=remap.length) throw new Error('网格索引超出范围。');
    if (remap[i]>=0) return remap[i];
    const x=raw[i*3]-origin[0],y=raw[i*3+1]-origin[1],z=raw[i*3+2]-origin[2];
    const key=Math.round(x/tol)+','+Math.round(y/tol)+','+Math.round(z/tol);
    let at=weld.get(key);
    if (at===undefined) {
      at=verts.length/3;
      weld.set(key,at);
      verts.push(x*factor,y*factor,z*factor);
    }
    remap[i]=at;
    return at;
  }
  let signed=0, area=0, removed=0;
  for (let i=0;i<n;i+=3) {
    const a=vertex(indices?.[i]??i),b=vertex(indices?.[i+1]??i+1),c=vertex(indices?.[i+2]??i+2);
    const [x,y,z]=normal(verts,a*3,b*3,c*3), d=Math.hypot(x,y,z);
    if (d<=tol*tol*factor*factor) {removed++;continue;}
    faces.push(a,b,c);
    area+=d/2;
    signed+=(x*verts[a*3]+y*verts[a*3+1]+z*verts[a*3+2])/6;
  }
  if (!faces.length) throw new Error('没有可用的三角面。');
  if (signed<0) for (let i=0;i<faces.length;i+=3) [faces[i+1],faces[i+2]]=[faces[i+2],faces[i+1]];
  const V=verts.length/3, edges=new Map(), components=new Int32Array(V);
  for(let i=0;i<V;i++) components[i]=i;
  function root(i){while(components[i]!==i) {components[i]=components[components[i]];i=components[i];}return i;}
  // Positive/negative edge directions have distinct counts in one integer.
  function edge(a,b){
    const key=a<b?a*V+b:b*V+a;
    edges.set(key,(edges.get(key)||0)+(a<b?1:1000000));
    components[root(a)]=root(b);
  }
  for (let i=0;i<faces.length;i+=3) {
    const a=faces[i],b=faces[i+1],c=faces[i+2];
    edge(a,b);edge(b,c);edge(c,a);
  }
  let open=0,invalid=0;
  for(const count of edges.values()) {
    if (count===1 || count===1000000) open++;
    else if(count!==1000001) invalid++;
  }
  const shells=new Set();
  for(const i of faces) shells.add(root(i));
  const closed=!open && !invalid && Math.abs(signed)>0;
  const dims=bounds(verts).size;
  return {v:Float64Array.from(verts), t:Uint32Array.from(faces), size:dims, volume:Math.abs(signed), area,
    health:{closed,open,invalid,removed,reversed:signed<0,shells:shells.size}};
}

export function orient(mesh, poseId='base', scale=1, spin=0) {
  const p=POSES.find(p=>p.id===poseId);
  if (!p || !(scale>0) || !Number.isFinite(scale)) throw new Error('无效摆放。');
  let [x,y,z]=p.axes;
  for(let turn=0;turn<((spin%4)+4)%4;turn++) [x,y]=[-y,x];
  const axes=[x,y,z],v=new Float64Array(mesh.v.length);
  const offsets=axes.map(k=>Math.abs(k)-1);
  const dir=axes.map(k=>Math.sign(k)*scale);
  const size=offsets.map(k=>mesh.size[k]*scale);
  for(let i=0;i<v.length;i+=3) {
    for(let a=0;a<3;a++){
      const k=offsets[a];
      v[i+a]=(mesh.v[i+k]-(k===2?mesh.size[2]/2:0))*dir[a]+(a===2?size[2]/2:0);
    }
  }
  return {v,t:mesh.t,size,volume:mesh.volume*scale**3,area:mesh.area*scale**2,health:mesh.health,poseId,spin,scale};
}
export function assessFaces(mesh, threshold=45) {
  const {v,t}=mesh;
  let area=0, footprint=0, low=Infinity, high=0;
  const risk=[], cut=-Math.cos(threshold*Math.PI/180);
  const eps=Math.max(...mesh.size)*1e-6;
  for(let i=0;i<t.length;i+=3) {
    const a=3*t[i], b=3*t[i+1], c=3*t[i+2];
    const [x,y,z]=normal(v,a,b,c);
    if(z>=0) continue;
    const za=v[a+2],zb=v[b+2],zc=v[c+2];
    if(Math.max(za,zb,zc)<eps) {footprint-=z/2;continue;}
    // Threshold is measured from the horizontal plane. At equality a slope
    // is treated as self-supporting; the bottom face on the bed is excluded.
    if(z/Math.hypot(x,y,z)>=cut-1e-9) continue;
    risk.push(i);area-=z/2;
    low=Math.min(low,za,zb,zc);high=Math.max(high,za,zb,zc);
  }
  return {area,risk,footprint,low:Number.isFinite(low)?low:0,high,threshold};
}

// Intersect a vertical ray with every projected triangle that covers (x,y).
// A support may only extend across free space to the next lower surface.
function visitXY(v,t,i,step,nx,ny,x0,y0,fn){
  const a=t[i]*3,b=t[i+1]*3,c=t[i+2]*3;
  const ax=v[a],ay=v[a+1],bx=v[b],by=v[b+1],cx=v[c],cy=v[c+1];
  const d=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
  if(Math.abs(d)<1e-14) return;
  const imin=Math.max(0,Math.ceil((Math.min(ax,bx,cx)-x0)/step-1e-8));
  const imax=Math.min(nx-1,Math.floor((Math.max(ax,bx,cx)-x0)/step+1e-8));
  const jmin=Math.max(0,Math.ceil((Math.min(ay,by,cy)-y0)/step-1e-8));
  const jmax=Math.min(ny-1,Math.floor((Math.max(ay,by,cy)-y0)/step+1e-8));
  for(let j=jmin;j<=jmax;j++){
    const y=y0+j*step;
    for(let k=imin;k<=imax;k++){
      const x=x0+k*step;
      const u=((by-cy)*(x-cx)+(cx-bx)*(y-cy))/d;
      const w=((cy-ay)*(x-cx)+(ax-cx)*(y-cy))/d;
      if(u < -1e-7 || w < -1e-7 || u+w>1+1e-7) continue;
      fn(j*nx+k,u*v[a+2]+w*v[b+2]+(1-u-w)*v[c+2],d<0);
    }
  }
}
// Tray width includes the gaps between parts. Keep enough samples across a
// small knuckle or bore when it sits at one end of a wide build plate.
export function previewSpacing(mesh,nozzle,tray=false){
  return Math.max(nozzle*(tray?2.5:3.8),Math.max(...mesh.size)/(tray?68:32));
}

export function supportMap(mesh,faces,{plateOnly=false,spacing=3,marks=[],gap=0.2}={}) {
  const {v,t,size:[sx,sy]}=mesh;
  const step=Math.max(0.4,spacing,Math.max(sx,sy)/70);
  const nx=Math.max(1,Math.ceil(sx/step)),ny=Math.max(1,Math.ceil(sy/step));
  const x0=-(nx-1)*step/2+step*0.0037,y0=-(ny-1)*step/2+step*0.0013;
  const risk=new Set(faces.risk), grid=Array.from({length:nx*ny},()=>[]);
  let hits=0;
  for(let i=0;i<t.length;i+=3){
    if(hits>200000)return {limited:true,columns:[],step,unreachable:0,excluded:0,volume:0};
    visitXY(v,t,i,step,nx,ny,x0,y0,(key,z,below)=>{hits++;grid[key].push({z,below,risk:risk.has(i)});});
  }
  const columns=[];
  let unreachable=0,excluded=0,volume=0;
  grid.forEach((hits,k)=>{
    let floor=0,last=-Infinity;
    const x=x0+(k%nx)*step,y=y0+Math.floor(k/nx)*step;
    for(const hit of hits.sort((a,b)=>a.z-b.z)){
      const {z,below}=hit;
      if(Math.abs(z-last)<1e-5) continue;
      last=z;
      if(!below) {floor=z;continue;}
      if(z-floor<gap*1.1) continue;
      let wanted=hit.risk;
      for(const m of marks) if(Math.hypot(x-m.x,y-m.y,z-m.z)<=m.radius){
        wanted=m.add;
        if(!wanted && hit.risk) excluded++;
      }
      if(!wanted) continue;
      if(plateOnly && floor>1e-4){unreachable++;continue;}
      const top=z-gap,base=floor>1e-4?floor+gap:0;
      if(top<=base) continue;
      columns.push({x,y,top,base});
      volume+=(top-base)*step*step;
    }
  });
  return {columns,step,unreachable,excluded,volume};
}

export function comparePoses(mesh,cfg,bed) {
  return POSES.map(({id,label})=>{
    const model=orient(mesh,id,cfg.scale/100,cfg.spin);
    const f=assessFaces(model,cfg.threshold);
    const fits=model.size.every((s,j)=>s<=bed[j]+1e-4);
    const ratio=f.footprint/Math.max(0.001,model.size[0]*model.size[1]);
    return {id,label,area:f.area,contact:f.footprint,height:model.size[2],fits,
      score:(fits?0:1e5)+(ratio<0.03?100:0)+f.area/Math.max(1,mesh.area*model.scale**2)*10-ratio*0.2};
  });
}

// Exact intersections with triangle edges at the middle of each layer.
// Half-open intervals keep a vertex shared by two facets from counting twice.
export function sectionSegments(mesh,z){
  const {v,t}=mesh, out=[];
  for(let i=0;i<t.length;i+=3){
    const a=t[i]*3,b=t[i+1]*3,c=t[i+2]*3;
    if (z<Math.min(v[a+2],v[b+2],v[c+2]) || z>=Math.max(v[a+2],v[b+2],v[c+2])) continue;
    let p=null;
    for(let k=0;k<3;k++){
      const u=t[i+k]*3,w=t[i+(k+1)%3]*3;
      if((v[u+2]>z)===(v[w+2]>z)) continue;
      const f=(z-v[u+2])/(v[w+2]-v[u+2]);
      const x=v[u]+f*(v[w]-v[u]),y=v[u+1]+f*(v[w+1]-v[u+1]);
      if(!p) p=[x,y];
      else if(Math.hypot(p[0]-x,p[1]-y)>1e-8) out.push([p[0],p[1],x,y]);
    }
  }
  return out;
}
// Intersections with a family of parallel scan lines. Even/odd filling keeps
// through-holes open. This is a diagram and never printer motion code.
export function hatch(segments,pitch,angle=0) {
  if(!segments.length || !(pitch>0)) return [];
  const cs=Math.cos(angle),sn=Math.sin(angle),rows=new Map();
  for(const [x1,y1,x2,y2] of segments){
    const a=x1*cs+y1*sn,b=y1*cs-x1*sn,c=x2*cs+y2*sn,d=y2*cs-x2*sn;
    const k0=Math.ceil(Math.min(b,d)/pitch),k1=Math.ceil(Math.max(b,d)/pitch);
    for(let k=k0;k<k1;k++){
      const get=rows.get(k)||[];get.push(a+(c-a)*(k*pitch-b)/(d-b));rows.set(k,get);
    }
  }
  const lines=[];
  for(const [k,row] of rows){
    row.sort((a,b)=>a-b);const y=k*pitch;
    for(let j=1;j<row.length;j+=2){
      const a=row[j-1],b=row[j];
      if(b-a>1e-6) lines.push([a*cs-y*sn,y*cs+a*sn,b*cs-y*sn,y*cs+b*sn]);
    }
  }
  return lines;
}
