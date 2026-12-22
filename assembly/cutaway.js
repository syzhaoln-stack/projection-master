// Longitudinal teaching cut of the existing vise GLB. These five parts
// only translate along Z while operating. The same X plane is therefore
// valid in local and operating coordinates at every opening.
import * as T from 'three';

// Offset by one micrometre from X=0 to avoid coplanar triangle edges.
export const cutX=.001;
export const cutParts={
  fixed_body_01:[0xaacaf6,0x3566a3,1],
  moving_body_01:[0xc8defc,0x5789c9,-1],
  square_nut_01:[0xffcf76,0x9e5b11,1],
  jaw_plate_01:[0xd9e4ed,0x56718b,-1],
  jaw_plate_02:[0xd9e4ed,0x56718b,1]
};
export const hiddenInSection=['jaw_screw_m8_04','jaw_screw_m8_02'];
const plane=new T.Plane(new T.Vector3(-1,0,0),cutX);

function contours(g){
  const p=g.getAttribute('position'),idx=g.index.array,graph=new Map();
  function point(a,b){
    if(p.getX(a)>p.getX(b))[a,b]=[b,a];
    const f=(cutX-p.getX(a))/(p.getX(b)-p.getX(a));
    const y=p.getY(a)+f*(p.getY(b)-p.getY(a));
    const z=p.getZ(a)+f*(p.getZ(b)-p.getZ(a));
    return [Math.round(y*1e4),Math.round(z*1e4)].join(',');
  }
  for(let i=0;i<idx.length;i+=3){
    const ends=[];
    for(let j=0;j<3;j++){
      const a=idx[i+j],b=idx[i+(j+1)%3];
      if((p.getX(a)>cutX)!==(p.getX(b)>cutX))ends.push(point(a,b));
    }
    if(ends.length!==2||ends[0]===ends[1])continue;
    for(const [a,b] of [ends,[ends[1],ends[0]]]){
      if(!graph.has(a))graph.set(a,new Set());
      graph.get(a).add(b);
    }
  }
  const rings=[];
  while(graph.size){
    const first=graph.keys().next().value,points=[];
    let curr=first,prev;
    do{
      const adj=graph.get(curr);
      if(adj?.size!==2)throw new Error('剖切轮廓不闭合，不能显示该剖面。');
      const [a,b]=adj;
      points.push(new T.Vector2(...curr.split(',').map(n=>+n/1e4)));
      graph.delete(curr);
      [prev,curr]=[curr,prev===a?b:a];
    }while(curr!==first);
    rings.push(points);
  }
  return rings;
}
function contains(ring,p){
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[i],b=ring[j];
    if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside;
  }
  return inside;
}
export function capGeometry(g){
  const area=points=>Math.abs(T.ShapeUtils.area(points));
  const rings=contours(g).sort((a,b)=>area(b)-area(a));
  const nodes=[];
  for(const points of rings){
    const parent=nodes.findLast(n=>contains(n.points,points[0]));
    const depth=parent?parent.depth+1:0;
    if(depth%2)parent.holes.push(points);
    nodes.push({points,holes:[],depth});
  }
  let expected=0,actual=0;
  const vertices=[],indices=[];
  for(const {points,holes,depth} of nodes){
    if(depth%2)continue;
    expected+=area(points)-holes.reduce((sum,h)=>sum+area(h),0);
    const offset=vertices.length/3;
    const triangles=T.ShapeUtils.triangulateShape(points,holes);
    const list=[...points,...holes.flat()];
    for(const p of list)vertices.push(cutX,p.x,p.y);
    for(const triangle of triangles){
      actual+=area(triangle.map(i=>list[i]));
      indices.push(...triangle.map(i=>i+offset));
    }
  }
  if(!expected||Math.abs(expected-actual)>1e-3)throw new Error('剖切面积核对失败。');
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);
  geometry.userData={area:actual,rings:rings.length};
  return geometry;
}

export function makeCap(id,g){
  const [paper,ink,dir]=cutParts[id];
  const material=new T.ShaderMaterial({
    uniforms:{paper:{value:new T.Color(paper)},ink:{value:new T.Color(ink)},dir:{value:dir}},
    side:T.DoubleSide,
    vertexShader:`varying vec2 yz;
      void main(){yz=position.yz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform vec3 paper;uniform vec3 ink;uniform float dir;varying vec2 yz;
      void main(){
        float v=(yz.x+dir*yz.y)/3.2;
        float dw=max(fwidth(v),.0001);
        float t=1.-smoothstep(.007,.012+dw*.94,abs(fract(v)-.5));
        gl_FragColor=vec4(mix(paper,ink,t*(1.-smoothstep(.28,.76,dw))),1.);
        #include <colorspace_fragment>
      }`
  });
  const cap=new T.Mesh(capGeometry(g),material);
  cap.userData.id=id;
  return cap;
}
export function applyCut(id,item,enabled){
  if(!Object.hasOwn(cutParts,id)||!!item.clipped===enabled)return;
  if(!item.cap){
    item.cap=makeCap(id,item.g);
    item.body.add(item.cap);
  }
  item.clipped=enabled;
  item.cap.visible=enabled;
  item.material.clippingPlanes=enabled?[plane]:null;
  item.material.clipShadows=enabled;
  item.material.needsUpdate=true;
}
