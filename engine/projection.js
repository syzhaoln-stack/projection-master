import {Vector3,OrthographicCamera} from 'three';
const V=(...v)=>new Vector3(...v);
const ortho=(x,y,z,up=[0,1,0])=>{
  const camera=new OrthographicCamera(-1,1,1,-1,.05,80);
  camera.up.set(...up);camera.position.set(x,y,z);
  return {camera,axis:camera.position.clone().normalize()};
};

// First angle. The front view defines X/Y, the horizontal view X/-Z and
// the view from the inlet Z/Y. All three share the same pixels per metre.
export function projectionBoard(){
  const tiles=[ortho(0,0,1),ortho(-1,0,0),ortho(0,1,0,[0,0,-1]),ortho(-1,.78,1)];
  function layout(w,h,bounds){
    const center=bounds.getCenter(V()),size=bounds.getSize(V());
    const horizontal=size.x/(size.x+size.z);
    const split=Math.round(w*Math.min(.65,Math.max(.46,horizontal)));
    const mid=Math.round(h/2),pad=w<580?7:18,head=h<380?21:29;
    const scale=Math.min((split-pad*2)/size.x,(w-split-pad*2)/size.z,
      (mid-head-pad*1.3)/Math.max(size.y,size.z));
    for(const [i,tile] of tiles.entries()){
      const {camera,axis}=tile;
      tile.x=i%2?split:0;tile.y=i>1?mid:0;
      tile.w=i%2?w-split:split;tile.h=i>1?h-mid:mid;
      const k=i===3?Math.min((tile.w-2*pad)/((size.x+size.z)*.71),(tile.h-head-pad)/(.9*size.y+.38*(size.x+size.z))):scale;
      const unit=.5/Math.max(.01,k);
      camera.left=-tile.w*unit;camera.right=tile.w*unit;
      camera.top=(tile.h+head)*unit;camera.bottom=(-tile.h+head)*unit;
      camera.position.copy(center).addScaledVector(axis,20);camera.lookAt(center);
      camera.updateProjectionMatrix();camera.updateMatrixWorld();
    }
    return [split,mid];
  }
  return {tiles,layout};
}
export function screenPoint(p,tile){
  const v=p.clone().project(tile.camera);
  return [tile.x+(v.x+1)*tile.w/2,tile.y+(1-v.y)*tile.h/2];
}
export function guides(tiles,showAxis,point){
  const [front,left,,iso]=tiles;
  const w=left.x+left.w,h=iso.y+iso.h;
  const [[,cy],[cx],[,cz]]=tiles.map(t=>screenPoint(V(),t));
  let lines='';
  if(showAxis){
    if(cy>0&&cy<front.h)lines+=`M6,${cy}H${w-6}`;
    if(cz>iso.y&&cz<h)lines+=`M6,${cz}H${front.w-6}`;
    if(cx>left.x&&cx<w)lines+=`M${cx},6V${left.h-5}`;
  }
  let markup=`<path class="jet-axis" d="${lines}"/>`;
  if(point){
    const [[x,y],[u],[,v],ax]=tiles.map(t=>screenPoint(point,t));
    markup+=`<path class="jet-construction" d="M${u},${y}H${x}V${v}"/>`;
    for(const [a,b] of [[x,y],[u,y],[x,v],ax]){
      markup+=`<circle class="jet-mark" cx="${a}" cy="${b}" r="4.5"/>`;
    }
  }
  return markup;
}
