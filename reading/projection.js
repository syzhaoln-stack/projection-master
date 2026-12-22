// Replicad uses millimetres and Z up. The observer is at -Y, -X or +Z.
// On this first-angle sheet the upper-right and lower-left views share -Y.
export const views=['front','side','top'];
export const directions={front:[0,-1,0],side:[-1,0,0],top:[0,0,1]};
export const names={front:'主视图',side:'左视图',top:'俯视图'};
export const letters={front:'V',side:'W',top:'H'};
export function project([x,y,z],view){
  return view==='front'?[x,-z]:view==='side'?[-y,-z]:[x,-y];
}
export function rayOrigin([u,v],view,distance){
  return view==='front'?[u,-distance,-v]:view==='side'?[-distance,-u,-v]:[u,-v,distance];
}
export function sheetLayout(projections,width,height,focus=''){
  const f=projections.front.frame,s=projections.side.frame,t=projections.top.frame;
  if(Math.abs(f[2]-t[2])>1e-4||Math.abs(f[3]-s[3])>1e-4||Math.abs(t[3]-s[2])>1e-4){
    throw new Error('三个视图比例不一致，请重新计算。');
  }
  // Solve one scale for the entire sheet, including asymmetric parts.
  const small=width<490,pad=small?11:22,gap=small?22:52,label=small?25:35;
  const fw=focus?projections[focus].frame[2]:f[2]+s[2];
  const fh=focus?projections[focus].frame[3]:f[3]+t[3];
  const w=width-2*pad-(focus?0:gap),h=height-label-(focus?0:label+pad)-2*pad;
  const scale=Math.max(.01,Math.min(w/fw,h/fh));
  const startX=pad+(w-fw*scale)*.5,startY=pad+label+(h-fh*scale)*.5;
  const boxes={};
  for(const key of focus?[focus]:views){
    const [a,b,c,d]=projections[key].frame;
    const left=startX+(!focus&&key==='side'?f[2]*scale+gap:0);
    const top=startY+(!focus&&key==='top'?f[3]*scale+label+pad:0);
    const x=left-a*scale,y=top-b*scale;
    boxes[key]={x,y,left,top,width:c*scale,height:d*scale,
      map:([u,v])=>[x+u*scale,y+v*scale],inverse:([u,v])=>[(u-x)/scale,(v-y)/scale]};
  }
  return {scale,boxes,label,width,height,focus};
}
// The original construction viewport includes space for future operations.
// Use the current solid height here, including a small margin for centre lines.
export function drawingFrames({projections,facts}){
  const bounds=facts?.bounds;
  if(!bounds||!projections)return projections;
  const lower=-bounds.max[2]-2,extent=bounds.max[2]-bounds.min[2]+4;
  if(facts.commonFrame||!facts.lessonId||projections.front.frame[3]-extent<.1)return projections;
  const fitted={...projections};
  for(const v of ['front','side']){
    const frame=projections[v].frame;
    fitted[v]={...projections[v],frame:[frame[0],lower,frame[2],extent]};
  }
  return fitted;
}
export function pointsOnSheet(layout,point){
  return Object.fromEntries(Object.entries(layout.boxes).map(([view,box])=>[view,box.map(project(point,view))]));
}
export function closestOnSegment(q,a,b){
  const dx=b[0]-a[0],dy=b[1]-a[1];
  const k=dx*dx+dy*dy;
  if(k<1e-14)return null;
  const t=Math.max(0,Math.min(1,((q[0]-a[0])*dx+(q[1]-a[1])*dy)/k));
  return {distance:Math.hypot(q[0]-a[0]-dx*t,q[1]-a[1]-dy*t),t};
}
export function edgePoints(edges,number){
  const group=edges.edgeGroups[number],line=[];
  for(let i=group.start*3;i<(group.start+group.count)*3;i+=3)line.push(Array.from(edges.lines.slice(i,i+3)));
  return line;
}
export function edgesOnSheet(edges){
  return edges.edgeGroups.map((_,i)=>{
    const points=edgePoints(edges,i);
    const views2D=Object.fromEntries(views.map(view=>[view,points.map(p=>project(p,view))]));
    return {i,points,views:views2D};
  });
}
export function nearEdges(list,view,q,radius){
  const hits=[];
  for(const edge of list){
    let best=radius;
    let pick=null;
    const coords=edge.views[view];
    for(let i=0;i<coords.length;i+=2){
      const h=closestOnSegment(q,coords[i],coords[i+1]);
      if(h&&h.distance<best){
        const point=edge.points[i].map((v,j)=>v+h.t*(edge.points[i+1][j]-v));
        best=h.distance;
        pick={kind:'edge',edge:edge.i,point,distance:best,span:edge.points.length};
      }
    }
    if(pick)hits.push(pick);
  }
  return hits.sort((a,b)=>a.distance-b.distance);
}
// A stored example is located by geometry, not an OpenCascade internal ID.
export function landmark(list,target){
  let score=Infinity,selected;
  for(const edge of list){
    for(let i=0;i<edge.points.length;i+=2){
      const p=edge.points[i],q=edge.points[i+1],d=p.map((v,j)=>q[j]-v);
      const t=Math.max(0,Math.min(1,d.reduce((n,x,j)=>n+x*(target[j]-p[j]),0)/(d.reduce((s,x)=>s+x*x,0)||1)));
      const point=p.map((v,j)=>v+t*d[j]);
      const error=Math.hypot(...point.map((v,j)=>v-target[j]));
      if(error<score){
        score=error;
        selected={kind:'edge',edge:edge.i,point,distance:error};
      }
    }
  }
  return selected;
}
