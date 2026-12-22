// The book's engineering axes point left (X), toward the observer (Y),
// and up (Z). These are display directions, not sign changes in the CAD data.
export const planeKeys=['front','side','top'];
const depthAxis={front:'y',side:'x',top:'z'};
const suffix={front:'′',side:'″',top:''};
export function worldPoint({x,y,z}){return [-x,z,y];}
export function laidOut({x,y,z},v){
  return v==='front'?[-x,-z]:v==='side'?[y,-z]:[-x,y];
}
export function onMovingSheet(p,v,t){
  const a=t*Math.PI/2,c=Math.cos(a),s=Math.sin(a);
  return v==='front'?[-p.x,p.z,0]:v==='side'?[p.y*s,p.z,p.y*c]:[-p.x,-p.y*s,p.y*c];
}
export function markName(ids,v,xyz){
  const label=id=>id.toLowerCase()+suffix[v];
  const axis=depthAxis[v];
  const [first,...covered]=[...ids].sort((a,b)=>xyz[b][axis]-xyz[a][axis]);
  return label(first)+covered.map(id=>'('+label(id)+')').join('');
}
export function edgeDistance([x,y],[a,b],[c,d]){
  const u=c-a,v=d-b;
  const scale=(u*u+v*v)||1;
  const k=Math.max(0,Math.min(1,((x-a)*u+(y-b)*v)/scale));
  return Math.hypot(x-a-k*u,y-b-k*v);
}
// Place notation near its point. Test the actual strokes inside a rectangle
// around each candidate, as well as the other points and already-set labels.
export function lettering(width,height,fs,points,segments,zones=[],origin=null){
  return ([x,y],caption)=>{
    const len=[...caption].reduce((n,c)=>n+(/[′()]/.test(c)?.35:c==='″'?.53:.65)*fs,0)+2;
    const choices = [[1,-1],[1,1],[-1,-1],[-1,1],[0,-1],[0,1],[1,0],[-1,0]];
    let best;
    for(const radius of [8,16,26,37,52])for(const [i,j] of choices){
      const left=x+(i>0?radius:i<0?-len-radius:-len/2);
      const base=y+(j>0?radius+fs-3:j<0?-radius:fs*.34);
      const u=Math.max(3,Math.min(width-len-3,left)),v=Math.max(fs+1,Math.min(height-3,base));
      const conflict=zones.some(([a,b,w])=>a<u+len+4&&a+w+4>u&&Math.abs(b-v)<fs+4);
      const pointHit=points.some(([a,b])=>a>=u-6&&a<=u+len+6&&b>=v-fs-4&&b<=v+7);
      const cross=origin&&(
        (x<origin[0]-.1&&u+len>=origin[0]-1)||(x>origin[0]+.1&&u<=origin[0]+1)||
        (y<origin[1]-.1&&v+1>=origin[1])||(y>origin[1]+.1&&v-fs<=origin[1]));
      let score=(cross?520:0)+(conflict?1500:0)+(pointHit?850:0)+Math.abs(left-u)+Math.abs(base-v)+radius;
      const mid=[u+len/2,v-fs*.37];
      for(const [start,end] of segments){
        let d=Infinity;
        for(let dx=0;dx<=len+3;dx+=4)d=Math.min(d,edgeDistance([u+dx,mid[1]],start,end));
        if(d<fs*.57)score+=150;
      }
      if(!best||score<best.score)best={x:u,y:v,len,score,far:radius>13};
    }
    zones.push([best.x,best.y,len]);
    return best;
  };
}
