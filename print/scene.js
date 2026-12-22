import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {buffer,printMaterial,pigments,shadowPlane,platform} from './surface.js';
import {sectionSegments,hatch} from './geometry.js';
import {devices,fmt} from './profiles.js';
import {slots} from './fit.js';
import {pathColors} from './toolpath.js';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const directions={test:[.22,-.89,1.39],iso:[.88,-1.38,.88],front:[0,-1,0],right:[1,0,0],left:[-1,0,0],back:[0,1,0],top:[0,-.00001,1],bottom:[0,-.00001,-1]};
function clear(group){
  group.traverse(o=>{
    if(o.isInstancedMesh)o.dispose();
    o.geometry?.dispose();
    if(o.material){o.material.map?.dispose();o.material.dispose();}
  });group.clear();
}
function lines(group,coords,color,opacity=1){
  if(!coords.length)return;
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  const l=new T.LineSegments(geom,new T.LineBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:opacity>=1}));
  group.add(l);return l;
}
function cylinders(group,paths,color,opacity=1){
  if(!paths.length)return;
  const g=new T.CylinderGeometry(1,1,1,8,1,false);
  const m=new T.MeshStandardMaterial({color,roughness:.72,transparent:opacity<1,opacity});
  const inst=new T.InstancedMesh(g,m,paths.length);
  const dummy=new T.Object3D(),up=V(0,1,0);
  for(let i=0;i<paths.length;i++){
    const [a,b,r]=paths[i];const d=b.clone().sub(a);
    dummy.position.copy(a).lerp(b,.5);dummy.scale.set(r,d.length(),r);
    dummy.quaternion.setFromUnitVectors(up,d.normalize());dummy.updateMatrix();
    inst.setMatrixAt(i,dummy.matrix);
  }
  inst.frustumCulled=false;group.add(inst);return inst;
}
function drawSupports(group,s,until=Infinity){
  if(s.cfg.support==='off')return;
  const {columns,step}=s.support;
  const paths=[],tree=s.cfg.support==='tree';
  // Diagram: merge only neighbouring columns that start at the same level.
  // No support is merged through a different solid base inside a bore.
  const buckets=new Map();
  for(const hit of columns){
    const {x,y,base,top}=hit;
    if(!tree || top-base<2.3*step) {
      if(until>base)paths.push([V(x,y,base),V(x,y,Math.min(top,until)),step*(tree?.16:.19)]);
      continue;
    }
    const key=[Math.round(x/step/3),Math.round(y/step/3),Math.round(base*100)].join('/');
    const group=buckets.get(key)||[];group.push(hit);buckets.set(key,group);
  }
  for(const nodes of buckets.values()){
    const avg=(k)=>nodes.reduce((a,n)=>a+n[k],0)/nodes.length;
    const cx=avg('x'),cy=avg('y');
    const trunk=nodes.reduce((a,b)=>Math.hypot(a.x-cx,a.y-cy)<Math.hypot(b.x-cx,b.y-cy)?a:b);
    const {x,y,base}=trunk;
    if(until<=base)continue;
    const split=base+(Math.min(...nodes.map(p=>p.top))-base)*.48;
    paths.push([V(x,y,base),V(x,y,Math.min(split+.1*step,until)),step*.31]);
    for(const pt of nodes){
      if(until<=split)continue;
      const start=V(x,y,split),end=V(pt.x,pt.y,pt.top);
      if(end.z>until)end.lerp(start,(end.z-until)/(end.z-split));
      paths.push([start,end,.14*step]);
    }
  }
  cylinders(group,paths,0xfa9d39,.96);
}
function drawRisk(group,s){
  const {v,t}=s.mesh,coords=[];
  for(const f of s.faces.risk)for(let j=0;j<3;j++){
    const k=t[f+j]*3;coords.push(v[k],v[k+1],v[k+2]);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  const m=new T.MeshBasicMaterial({color:0xff7838,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  group.add(new T.Mesh(g,m));
}
function drawMarks(group,s){
  for(const mark of s.cfg.marks){
    const dot=new T.Mesh(new T.SphereGeometry(mark.radius,24,14),
      new T.MeshBasicMaterial({color:mark.add?0x00bc93:0xdd3779,transparent:true,opacity:.58,depthWrite:false}));
    dot.position.set(mark.x,mark.y,mark.z);group.add(dot);
  }
}

function drawCut(target,s,z){
  const seg=sectionSegments(s.mesh,z);
  const total=Math.max(...s.mesh.size);
  const pitch=Math.max(total/650,s.cfg.nozzle*1.1);
  const wall=seg.map(([a,b,c,d])=>[V(a,b,z),V(c,d,z),pitch*.47]);
  if(seg.length<4500)cylinders(target,wall,0x225bc1);
  else lines(target,seg.flatMap(([a,b,c,d])=>[a,b,z,c,d,z]),0x225bc1);
  const skin=Math.min(z,s.mesh.size[2]-z)<s.metrics.capThickness;
  const fill=skin?100:s.cfg.fill;
  if(fill>0){
    const strokes=hatch(seg,pitch*100/fill,s.layer%2?Math.PI/4:-Math.PI/4);
    if(strokes.length<6500)cylinders(target,strokes.map(([a,b,c,d])=>[V(a,b,z),V(c,d,z),pitch*.42]),0x38bcb9);
    else lines(target,strokes.flatMap(([a,b,c,d])=>[a,b,z,c,d,z]),0x38bcb9);
  }
}
// Upload the accumulated paths only once. Each layer change only alters
// draw ranges and the short section rendered as the active extrusion.
function updateHistory(target,s){
  const file=s.paths;
  if(target.userData.source!==file){
    clear(target);target.userData.source=file;
    if(file){
      const {layers,bounds}=file,cx=file.origin?.[0]??(bounds[0]+bounds[2])/2,cy=file.origin?.[1]??(bounds[1]+bounds[3])/2;
      for(let k=0;k<4;k++){
        const vertices=layers.reduce((n,l)=>n+l.paths[k].length/2,0);if(!vertices)continue;
        const xyz=new Float32Array(vertices*3),ends=new Uint32Array(layers.length+1);
        let i=0,p=0;
        for(const layer of layers){
          const xy=layer.paths[k];
          for(let j=0;j<xy.length;j+=2){
            xyz[i++]=xy[j]-cx;xyz[i++]=xy[j+1]-cy;xyz[i++]=layer.z;
          }
          ends[++p]=i/3;
        }
        const path=lines(target,xyz,pathColors[k],.19);
        path.userData={ends,kind:k};
      }
    }
  }
  const overlay=s.mode==='support'&&s.overlay&&file?.local;
  target.visible=!!file&&(overlay||s.mode==='paths'&&!s.single);
  if(target.visible)for(const obj of target.children){
    const {kind,ends}=obj.userData;
    obj.visible=overlay?kind>=2:s.showKinds[kind];
    obj.material.opacity=overlay?(kind===3?.95:.68):.17;
    obj.geometry.setDrawRange(0,overlay?ends.at(-1):ends[s.layer-1]);
  }
}
// Retain the segment buffers for the selected layer. Reveal the 4 feature
// types in their original interleaved order, including subdivided arcs.
function drawPath(target,s){
  const file=s.paths,selected=file.layers[s.layer-1];if(!selected)return;
  const {bounds}=file,cx=file.origin?.[0]??(bounds[0]+bounds[2])/2,cy=file.origin?.[1]??(bounds[1]+bounds[3])/2;
  const cached=target.userData;
  if(cached.layer!==selected){
    clear(target);
    cached.layer=selected;
    cached.batches=selected.paths.map((xy,k)=>{
      if(xy.length<40000){
        const segments=[];
        for(let j=0;j<xy.length;j+=4)segments.push([
          V(xy[j]-cx,xy[j+1]-cy,selected.z),V(xy[j+2]-cx,xy[j+3]-cy,selected.z),s.paths.local?s.cfg.nozzle*.46:.18]);
        return cylinders(target,segments,pathColors[k]);
      }
      const points=new Float32Array(xy.length/2*3);
      for(let j=0,i=0;j<xy.length;j+=2){
        points[i++]=xy[j]-cx;points[i++]=xy[j+1]-cy;points[i++]=selected.z;
      }
      return lines(target,points,pathColors[k]);
    });
    cached.tip=new T.Group();
    const cone=new T.Mesh(new T.CylinderGeometry(1.45,.21,2.6,12),
      new T.MeshStandardMaterial({color:0xffc43b,emissive:0x9c5200,roughness:.37,metalness:.15}));
    cone.rotation.x=Math.PI/2;cone.position.z=1.42;
    const collar=new T.Mesh(new T.CylinderGeometry(1.76,1.76,1.14,6),
      new T.MeshStandardMaterial({color:0xff9900,emissive:0x754600,roughness:.5}));
    collar.rotation.x=Math.PI/2;collar.position.z=3.29;
    cached.tip.add(cone,collar);target.add(cached.tip);
    cached.cursor=0;cached.counts=[0,0,0,0];
  }
  const n=s.byLine?s.line:selected.order.length;
  if(n<cached.cursor){cached.cursor=0;cached.counts.fill(0);}
  while(cached.cursor<n)cached.counts[selected.order[cached.cursor++]]++;
  cached.batches.forEach((obj,k)=>{
    if(!obj)return;
    obj.visible=s.showKinds[k];
    if(obj.isInstancedMesh)obj.count=cached.counts[k];
    else obj.geometry.setDrawRange(0,cached.counts[k]*2);
  });
  const last=selected.order[n-1],xy=selected.paths[last];
  cached.tip.visible=!!(s.byLine&&s.showKinds[last]);
  if(cached.tip.visible){
    const at=cached.counts[last]*4;
    cached.tip.position.set(xy[at-2]-cx,xy[at-1]-cy,selected.z);
    cached.tip.scale.setScalar(Math.max(...file.summary.size)/45);
  }
}
export function layerZ(s){
  if(s.paths && s.mode==='paths') return s.paths.layers[s.layer-1]?.z || 0;
  const max=s.mesh.size[2],prev=(s.layer-1)*s.cfg.layer;
  return Math.min(max-.000001,(prev+Math.min(max,s.layer*s.cfg.layer))/2);
}
function viewCube(cam){
  // Cube faces and their labels stay tied to the camera. Each visible face
  // is also a direct shortcut back to its orthographic standard view.
  const list=[
    ['top','顶',[0,0,1],[1,0,0],[0,1,0]],['bottom','底',[0,0,-1],[1,0,0],[0,-1,0]],
    ['front','前',[0,-1,0],[1,0,0],[0,0,1]],['back','后',[0,1,0],[-1,0,0],[0,0,1]],
    ['left','左',[-1,0,0],[0,-1,0],[0,0,1]],['right','右',[1,0,0],[0,1,0],[0,0,1]]
  ];
  const xy=v=>{const p=v.applyQuaternion(cam.quaternion.clone().invert());return [p.x*23,-p.y*23,p.z];};
  return list.map(([id,label,n,u,w])=>{
    const [x,y,z]=xy(V(...n));if(z<.025)return '';
    const [a,b]=xy(V(...u)),[c,d]=xy(V(...w));
    const points=[[1,1],[-1,1],[-1,-1],[1,-1]].map(([f,g])=>[44+x+f*a+g*c,44+y+f*b+g*d].join(',')).join(' ');
    return `<g data-view="${id}"><polygon points="${points}" fill="${id==='top'?'#fff':id==='front'?'#edf3fc':'#dce6f5'}" stroke="#9cadc5" stroke-linejoin="round"/><text transform="matrix(${a/23} ${b/23} ${-c/23} ${-d/23} ${44+x} ${44+y})" y="5" text-anchor="middle" font-weight="600" font-size="14" fill="#475e7e">${label}</text></g>`;
  }).join('');
}
function axes(cam){
  return [[1,0,0,'#d05255','X'],[0,1,0,'#198468','Y'],[0,0,1,'#2a69d9','Z']].map(([x,y,z,color,cap])=>{
    const q=V(x,y,z).applyQuaternion(cam.quaternion.clone().invert());
    return `<path d="M42 42L${42+q.x*28} ${42-q.y*28}" stroke="${color}" stroke-width="2"/><circle cx="${42+q.x*28}" cy="${42-q.y*28}" r="2" fill="${color}"/><text x="${42+q.x*37}" y="${46-q.y*37}" fill="${color}" font-size="11" font-weight="700" text-anchor="middle">${cap}</text>`;
  }).join('')+'<circle cx="42" cy="42" r="3" fill="#7588a0"/>';
}

function dimensions(cam,size,width,height,multiple){
  const [w,d,h]=size;
  const xy=(x,y,z)=>{const p=V(x,y,z).project(cam);return [(p.x+1)*width/2,(1-p.y)*height/2];};
  const ctr=xy(0,0,h/2),u=V(0,0,1).applyQuaternion(cam.quaternion);
  const sx=u.x<0?-1:1,sy=u.y<0?-1:1,base=u.z>0?0:h;
  const line=(a,b,val)=>{
    const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
    if(len<64)return '';
    const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
    const side=((mid[0]-ctr[0])*(-dy)+(mid[1]-ctr[1])*dx)>0?1:-1;
    const off=side*(width<520?15:30);
    const cap=(multiple?'外廓 ':'')+fmt(val,2)+' mm',box=cap.length*(width<520?6.8:8.6)+14;
    const flip=(Math.abs(dx)<.01?dy>0:dx<0)?180:0;
    return `<g transform="translate(${a.join(' ')}) rotate(${Math.atan2(dy,dx)*180/Math.PI})">
    <path d="M0 ${side*5}V${off+side*6}M${len} ${side*5}V${off+side*6}M0 ${off}H${len}" fill="none" stroke="#526987" stroke-width="1.1"/>
    <path d="M0 ${off}l6 -2v4zm${len} 0-6 -2v4z" fill="#536b87"/>
    <g transform="translate(${len/2} ${off}) rotate(${flip})"><rect x="${-box/2}" y="-10" width="${box}" height="20" rx="4" fill="#f3f7fc" fill-opacity=".96"/>
    <text text-anchor="middle" fill="#304864" font-family="Arial, sans-serif" font-size="${width<520?11:13}" font-weight="600" y="4">${cap}</text></g></g>`;
  };
  const corner=xy(sx*w/2,sy*d/2,base);
  return line(xy(-sx*w/2,sy*d/2,base),corner,w)+line(corner,xy(sx*w/2,-sy*d/2,base),d)
    +line(xy(sx*w/2,-sy*d/2,0),xy(sx*w/2,-sy*d/2,h),h);
}

export function createScene(host,{mark,onCamera}){
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});
  renderer.setClearAlpha(0);renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  const el=renderer.domElement;el.setAttribute('aria-label','可旋转的三维零件，方向键旋转，Home 键复位');el.tabIndex=0;
  host.prepend(el);
  const cube=host.querySelector('[data-cube]'),axis=host.querySelector('[data-axis]'),dims=host.querySelector('[data-dims]');
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.01,5000);
  const historyGroup=new T.Group();scene.add(historyGroup);
  cam.up.set(0,0,1);cam.position.set(95,-170,100);
  const ctrl=new OrbitControls(cam,el);
  ctrl.enableDamping=false;ctrl.screenSpacePanning=true;
  ctrl.minZoom=.08;ctrl.maxZoom=20;ctrl.zoomToCursor=true;
  const modelGroup=new T.Group(),baseGroup=new T.Group(),detail=new T.Group(),cutGroup=new T.Group();
  const lamp=new T.DirectionalLight(0xffffff,2.05);lamp.position.set(-30,-65,90);
  scene.add(new T.HemisphereLight(0xffffff,0xc3cfe2,1.8),lamp,modelGroup,baseGroup,detail,cutGroup);
  let w=0,h=0,lastMesh,bedKey='',body,shadow,frame=0,s=null,isBed=false;
  const ray=new T.Raycaster();
  const size=()=>s.mode==='paths'&&s.paths?s.paths.summary.size:s.mesh.size;
  function render(){
    frame=0;
    if(!s?.mesh||!host.clientWidth)return;
    cam.updateMatrixWorld();
    baseGroup.visible=cam.position.z>ctrl.target.z+.01 && (!s.single||s.byLine);
    shadow.visible=baseGroup.visible && !['layers','paths'].includes(s.mode);
    renderer.render(scene,cam);
    cube.innerHTML=viewCube(cam);axis.innerHTML=axes(cam);
    dims.innerHTML=s.dims && !['paths','layers'].includes(s.mode) && !isBed?dimensions(cam,s.mesh.size,w,h,s.part.items):'';
    const scale=host.querySelector('[data-scale-bar]');
    const mm=(cam.right-cam.left)/(w*cam.zoom);
    const goal=(w<520?51:90)*mm;
    const base=Math.pow(10,Math.floor(Math.log10(goal)));
    const len=([5,2,1].find(n=>n*base<=goal)||1)*base;
    scale.innerHTML=''+fmt(len,3)+' mm';scale.style.width=len/mm+'px';
    onCamera?.(isBed);
  }
  function draw(){if(!frame)frame=requestAnimationFrame(render);}
  function fit(view='iso',bed=false,reset=true){
    if(!s?.mesh || !w||!h)return;
    isBed=bed;
    const [x,y,z]=size(),plate=devices[s.cfg.device].bed;
    const dir=view==='keep'?cam.position.clone().sub(ctrl.target).normalize():V(...(directions[view]||directions.iso)).normalize();
    const max=Math.max(...plate,x,y,z,10);
    const dist=max*3;
    if(reset)cam.zoom=1;
    ctrl.target.set(0,0,bed?Math.min(z/2,plate[1]*.1):z*.46);
    cam.position.copy(ctrl.target).addScaledVector(dir,dist);
    cam.near=.01;cam.far=max*8;cam.lookAt(ctrl.target);cam.updateMatrixWorld();
    const box=new T.Box3(),inv=cam.matrixWorldInverse;
    const add=(x,y,z)=>box.expandByPoint(V(x,y,z).applyMatrix4(inv));
    if(s.mode==='paths'||bed) {
      const L=bed?Math.max(plate[0],x):x,D=bed?Math.max(plate[1],y):y;
      for(const i of [-L/2,L/2])for(const j of [-D/2,D/2])for(const k of [0,z])add(i,j,k);
    }else{
      const v=s.mesh.v;
      for(let k=0;k<v.length;k+=3)add(v[k],v[k+1],v[k+2]);
    }
    const b=box.getSize(V()),mid=box.getCenter(V());
    const mh=h<420,wide=w>=650;
    const availableW=bed?.89:(wide?.70:.71),availableH=bed?.78:(mh?(h<300?.56:.615):.66);
    const rel=s.mode==='paths'&&!bed?(mh?.92:.85):1;
    const span=Math.max(b.x*h/(w*availableW),b.y/availableH,.01)*rel;
    cam.left=-span*w/h/2;cam.right=-cam.left;cam.top=span/2;cam.bottom=-cam.top;
    cam.updateProjectionMatrix();
    const center=V(mid.x,mid.y+span*(mh?.027:s.dims&&!bed?-.004:.021),0).applyQuaternion(cam.quaternion);
    cam.position.add(center);ctrl.target.add(center);
    ctrl.update();draw();
  }
  function resize(){
    const a=host.clientWidth,b=host.clientHeight;
    if(!a||!b||(a===w&&b===h))return;
    w=a;h=b;renderer.setSize(w,h,false);fit('keep',isBed,false);
  }
  new ResizeObserver(resize).observe(host);resize();
  ctrl.addEventListener('change',draw);
  function refreshLayers(){
    if(s.mode!=='paths'){clear(cutGroup);cutGroup.userData={};}
    updateHistory(historyGroup,s);
    const path=s.mode==='paths',layer=s.mode==='layers';
    body.visible=path?s.byLine&&s.paths.local:(!layer||!s.single);
    const z=layerZ(s);
    body.material.uniforms.ceiling.value=layer?z:1e9;
    if(path && s.paths)drawPath(cutGroup,s);
    else if(layer){
      drawCut(cutGroup,s,z+.001);
      if(!s.single)drawSupports(cutGroup,s,z);
      else {
        const pts=s.support.columns.filter(n=>n.top>z&&n.base<z).map(n=>[V(n.x,n.y,z-.025),V(n.x,n.y,z+.025),s.support.step*.21]);
        if(s.cfg.support!=='off')cylinders(cutGroup,pts,0xff9933);
      }
    }
    draw();
  }
  function update(state,{refit=false}={}){
    s=state;const mesh=s.mesh;
    if(!mesh)return;
    const changed=lastMesh!==mesh;
    if(changed){
      clear(modelGroup);lastMesh=mesh;
      body=new T.Mesh(buffer(mesh),printMaterial(mesh,s.cfg,s.color));shadow=shadowPlane(mesh);
      modelGroup.add(body,shadow);
    }
    const key=s.cfg.device+s.check.fit;
    if(bedKey!==key){clear(baseGroup);baseGroup.add(platform(devices[s.cfg.device].bed,s.check.fit));bedKey=key;}
    const m=body.material;
    m.uniforms.pitch.value=s.cfg.layer;
    m.uniforms.ink.value=pigments[s.color].map(v=>V(...v));
    m.transparent=s.mode==='risk'||s.xray||s.byLine;
    m.uniforms.alpha.value=s.byLine?.105:m.transparent?(s.xray?.28:.41):1;
    m.depthWrite=!m.transparent;
    if(m.userData.previous!==m.transparent){m.needsUpdate=true;m.userData.previous=m.transparent;}
    clear(detail);
    if(s.part.specimen&&s.mode==='solid'){
      const slot=slots(s.part.specimen)[s.activeHole];
      const ring=new T.Mesh(new T.RingGeometry(slot.diameter/2,slot.diameter/2+.85,72),
        new T.MeshBasicMaterial({color:0xffbb47,side:T.DoubleSide}));
      // The original plate spans [-31,31]. The separate pin ends at X = 58.
      ring.position.set(slot.x-13.5,slot.y,6.025).applyAxisAngle(V(0,0,1),s.cfg.spin*Math.PI/2);
      detail.add(ring);
    }
    if(s.mode==='risk'||s.mode==='support'&&s.showRisk)drawRisk(detail,s);
    if(s.mode==='support'&&!s.overlay)drawSupports(detail,s);
    if(s.mode==='support'||s.mode==='risk')drawMarks(detail,s);
    if(s.showJoin && s.part.adaptation && s.cfg.pose==='base' && s.cfg.spin===0){
      const q=mesh.scale;
      const join=new T.Mesh(new T.BoxGeometry(3.4*q,27.5*q,.2*q),
        new T.MeshBasicMaterial({color:0xff5d23,depthTest:false,transparent:true,opacity:.95}));
      join.position.set(0,-2.25*q,10.1*q);join.renderOrder=5;detail.add(join);
    }
    if(changed||refit)fit(refit==='keep'?'keep':'iso',refit==='plate');
    ctrl.enabled=!s.brush;el.style.cursor=s.brush?'crosshair':'grab';
    refreshLayers();
  }
  function zoom(factor){cam.zoom=T.MathUtils.clamp(cam.zoom*factor,.08,20);cam.updateProjectionMatrix();draw();}
  el.addEventListener('keydown',e=>{
    if(!['Home','+','-','=','ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(e.key))return;
    e.preventDefault();
    if(e.key==='Home'){fit();return;}
    if(e.key.length===1){zoom(e.key==='-'?.8:1.25);return;}
    const axis=e.key==='ArrowLeft'||e.key==='ArrowRight'?V(0,0,1):V(1,0,0).applyQuaternion(cam.quaternion);
    const delta=e.key==='ArrowLeft'||e.key==='ArrowUp'?.16:-.16;
    cam.position.sub(ctrl.target).applyAxisAngle(axis,delta).add(ctrl.target);
    ctrl.update();draw();
  });
  el.addEventListener('pointerdown',e=>{
    if(!s?.brush||!body)return;
    const r=el.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height),cam);
    const hits=ray.intersectObject(body,false);
    const pick=hits.find(item=>item.face.normal.z<-.005 && item.point.z>s.cfg.layer);
    if(!pick){mark(null);return;}
    const {x,y,z}=pick.point;
    mark({x,y,z,face:pick.faceIndex,radius:Math.max(s.support.step*1.5,Math.max(...s.mesh.size)*.055),add:s.brush==='add'});
  });
  return {update,fit,zoom,refreshLayers,resize,render,
    get isBed(){return isBed;},
    photo(){
      render();
      const target=document.createElement('canvas');
      target.width=Math.min(1440,el.width);target.height=Math.round(el.height*target.width/el.width);
      const ctx=target.getContext('2d');ctx.fillStyle='#eff3f8';ctx.fillRect(0,0,target.width,target.height);
      ctx.drawImage(el,0,0,target.width,target.height);
      return target.toDataURL('image/jpeg',.92);
    }};
}
