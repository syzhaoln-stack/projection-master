import * as T from 'three';
import {faceBook} from './face-map.js';
import {featureLines,setLineWeight} from './feature-lines.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {LineSegments2} from 'three/addons/lines/LineSegments2.js';
import {LineSegmentsGeometry} from 'three/addons/lines/LineSegmentsGeometry.js';
import {LineMaterial} from 'three/addons/lines/LineMaterial.js';
import {cutHandle} from './cutter-handle.js';
import {MeshBVH,acceleratedRaycast} from 'three-mesh-bvh';
import {directions,views,project,rayOrigin,nearEdges,edgesOnSheet,landmark} from './projection.js';

const V=(...xyz)=>new T.Vector3(...xyz);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
function free(group){
  for(const node of group.children){
    node.material.dispose();
    node.geometry.dispose();
  }
  group.clear();
}
export function createStudyScene(host,onSelect){
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const dom=renderer.domElement;
  dom.tabIndex=0;
  dom.setAttribute('aria-label','实体。点面看投影，点棱看 P，按 Shift 点击取点，拖动旋转，方向键转动，Home 复位。');
  host.prepend(dom);
  const scene=new T.Scene();
  const cam=new T.OrthographicCamera(-1,1,1,-1,.01,20000);
  cam.up.set(0,0,1);
  const controls=new OrbitControls(cam,dom);
  controls.minZoom=.35;controls.maxZoom=10;
  controls.enableDamping=false;
  const lamp=new T.DirectionalLight(0xfffaff,2.08);
  lamp.castShadow=true;
  lamp.shadow.mapSize.set(1024,1024);lamp.shadow.bias=-.00017;
  const rim=new T.DirectionalLight(0xc7dcff,1.7);
  rim.position.set(-.7,.7,.5);
  const light=new T.HemisphereLight(0xf5faff,0x7a96ca,1.6);
  light.position.set(0,0,1);
  // The lower face of a slot may be the point of the lesson. Keep it
  // readable while the part is turned upside down under the fixed key.
  const bounce=new T.DirectionalLight(0xd8ecff,1.2);
  bounce.position.set(0,0,-1);
  const shadow=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShadowMaterial({opacity:.14,depthWrite:false,color:0x244464}));
  shadow.receiveShadow=true;
  const shape=new T.Group(),selection=new T.Group();
  scene.add(shadow,shape,selection,light,lamp,lamp.target,rim,bounce);
  const ray=new T.Raycaster();
  ray.firstHitOnly=true;
  const marker=host.querySelector('.rd-point'),tag=host.querySelector('.rd-bearing');
  let w=0,h=0,span=1,mid=V(),frame=0,fitScale=1,body,edges=[],picked,down;
  let sharedFrame=false,faces;
  const direction=()=>cam.position.clone().sub(controls.target).normalize();
  const screen=p=>{
    const a=V(...p).project(cam);
    return [(a.x+1)*w/2,(1-a.y)*h/2];
  };
  const cutter=cutHandle({host,dom,scene,cam,screen});
  function showCut(draft,cut){
    cutter.show(draft,cut);
    request();
  }
  function blocked(point,toward){
    const v=V(...toward);
    ray.set(V(...point).addScaledVector(v,span*.00065),v);
    return !!ray.intersectObject(body,false).length;
  }
  function draw(){
    frame=0;
    if(!w||!h||!body||!host.clientWidth)return;
    cam.updateMatrixWorld();
    const dir=direction();
    const key=views.find(v=>dir.dot(V(...directions[v]))>.99998);
    tag.textContent=key?{front:'正对主视图',top:'正对俯视图',side:'正对左视图'}[key]:'空间观察';
    host.dataset.aligned=key||'iso';
    shadow.visible=!key&&dir.z>.08;
    renderer.render(scene,cam);cutter.place();
    marker.hidden=!picked;
    if(picked){
      const [x,y]=screen(picked.point);
      marker.hidden=x<0||x>w||y<0||y>h;
      marker.style.left=x+'px';marker.style.top=y+'px';
      marker.classList.toggle('covered',blocked(picked.point,dir.toArray()));
    }
  }
  function request(){if(!frame)frame=requestAnimationFrame(draw);}
  controls.addEventListener('change',request);
  function fit(reset=true){
    if(!body||!w||!h)return;
    const dir=direction(),right=V(1,0,0).applyQuaternion(cam.quaternion),up=V(0,1,0).applyQuaternion(cam.quaternion);
    const pts=body.geometry.getAttribute('position');
    let left=Infinity,top=-Infinity,r=-Infinity,b=Infinity;
    const a=V();
    for(let i=0;i<(sharedFrame?8:pts.count);i++){
      if(sharedFrame)a.set(i&1?56:0,i&2?22:0,i&4?36:0);
      else a.fromBufferAttribute(pts,i);
      a.sub(mid);
      const x=a.dot(right),y=a.dot(up);
      left=Math.min(x,left);r=Math.max(x,r);top=Math.max(y,top);b=Math.min(y,b);
    }
    if(reset){
      const center=mid.clone().addScaledVector(right,(left+r)/2).addScaledVector(up,(top+b)/2);
      controls.target.copy(center);cam.position.copy(center).addScaledVector(dir,span*6);
      cam.zoom=1;
    }
    const compact=h<258&&w<760;
    fitScale=Math.max((r-left)/Math.max(w-(compact?92:55),70),
      (top-b)/Math.max(h-(compact?27:50),65))*(compact?1.09:1.16);
    cam.right=w*fitScale/2;cam.top=h*fitScale/2;cam.left=-cam.right;cam.bottom=-cam.top;
    cam.updateProjectionMatrix();controls.update();request();
  }
  function orient(view='iso'){
    if(!body)return;
    // +Y is up on the top view. A tiny azimuth offset avoids a camera
    // singularity on the Z axis without changing the sheet coordinates.
    const d=view==='top'?V(0,-.000001,1):V(...(directions[view]||[1.06,-1.75,1.04]));
    controls.target.copy(mid);cam.position.copy(mid).addScaledVector(d.normalize(),span*6);
    cam.up.set(0,0,1);controls.update();fit();
  }
  let bold=false,outline;
  function emphasize(value) {
    if (bold===value) return;
    bold=value;
    if(outline){setLineWeight(outline,bold);if(body?.material.transparent)outline.material.opacity=.32;}
    request();
  }
  function resize(){
    const x=host.clientWidth,y=host.clientHeight;
    if(!x||!y||x===w&&y===h)return;
    w=x;h=y;renderer.setSize(w,h,false);
    for(const object of selection.children)object.material.resolution?.set(w,h);
    outline?.material.resolution.set(w,h);
    fit();
  }
  new ResizeObserver(resize).observe(host);resize();
  function attach(source,retain=false){
    const keepView=retain||sharedFrame&&source.facts?.commonFrame;
    sharedFrame=!!source.facts?.commonFrame;
    free(shape);free(selection);picked=null;marker.hidden=true;
    faces=faceBook(source.renderMesh.faces);
    const {faces:meshFaces,edges:raw}=source.renderMesh;
    edges=edgesOnSheet(raw);
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(meshFaces.vertices,3));
    g.setIndex(Array.from(meshFaces.triangles));
    if(meshFaces.normals?.length===meshFaces.vertices.length)g.setAttribute('normal',new T.Float32BufferAttribute(meshFaces.normals,3));
    else g.computeVertexNormals();
    g.computeBoundingBox();g.computeBoundingSphere();
    mid=g.boundingBox.getCenter(V());span=g.boundingSphere.radius*2;
    g.boundsTree=new MeshBVH(g,{indirect:true});
    body=new T.Mesh(g,new T.MeshStandardMaterial({color:0x3478d7,roughness:.50,metalness:.07,side:T.DoubleSide,
      polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1}));
    body.raycast=acceleratedRaycast;body.castShadow=true;body.receiveShadow=true;
    outline=featureLines(new T.EdgesGeometry(g,17),bold);
    outline.material.resolution.set(w,h);
    shape.add(body,outline);
    shadow.position.copy(mid);shadow.position.z=g.boundingBox.min.z-span*.011;
    shadow.scale.setScalar(span*4);
    lamp.target.position.copy(mid);lamp.position.copy(mid).addScaledVector(V(-1,-2.1,3.7),span);
    lamp.shadow.normalBias=span*.002;
    const a=lamp.shadow.camera;a.left=a.bottom=-span*.91;a.right=a.top=span*.91;
    a.near=.1;a.far=span*8;a.updateProjectionMatrix();
    resize();if(keepView)request();else orient();
  }
  function aimed(direction,tilt=false){
    if(!body||!direction)return;
    const d=V(...direction).normalize();
    if(tilt){
      if(Math.abs(d.z)<.85)d.z+=.35;
      d.x+=.17;
      d.y-=.3;
    }
    if(Math.hypot(d.x,d.y)<1e-6)d.y=-.000001;
    controls.target.copy(mid);
    cam.position.copy(mid).addScaledVector(d.normalize(),span*6);
    cam.up.set(0,0,1);controls.update();fit();
  }
  function presentFace(hit){
    const n=hit.group.normal;
    const point=hit.point;
    if(!point)return;
    const dir=direction();
    if(!blocked(point,dir.toArray())&&(!n||Math.abs(dir.dot(V(...n)))>.2))return;
    // Pick a clear oblique viewing direction for a previously hidden groove.
    // Do not rotate the object when the user taps an already visible patch.
    const tri=hit.group,local=V(...point).sub(mid).normalize();
    const candidates=[];
    if(n)candidates.push(V(...n).add(V(.35,-.48,.32)),V(...n).add(V(.1,-.17,.02)),V(...n));
    candidates.push(local.add(V(.18,-.12,.36)),V(-1,-.1,.18),V(.25,1,.64),
     V(.2,-1,.5),V(.13,-.27,1),V(.16,.3,-1),V(-1,-.12,.68),V(.05,-.01,1),V(.02,.01,-1));
    const choice=candidates.map(q=>q.normalize()).find(d=>(!n||d.dot(V(...n))>.11)&&!blocked(point,d.toArray()));
    if(choice)aimed(choice.toArray());
    else if(tri.normal)aimed(n,true);
  }
  function inkFace(hit){
    const base=body.geometry;
    const groups=hit.groups||[hit.group];
    const indices=[];
    for(const g of groups)for(let i=g.start;i<g.start+g.count;i++)indices.push(base.index.getX(i));
    for(const behind of hit.mesh?[false]:[true,false]){
      // Give each overlay its own buffers so clearing it cannot dispose the body.
      const xyz=[],normals=[];
      const positions=base.getAttribute('position'),normal=base.getAttribute('normal');
      if(hit.mesh){
        const {vertices:v,normals:n,triangles}=hit.mesh;
        for(const i of triangles){
          xyz.push(v[3*i],v[3*i+1],v[3*i+2]);
          normals.push(n[3*i],n[3*i+1],n[3*i+2]);
        }
      }else for(const i of indices){
        xyz.push(positions.getX(i),positions.getY(i),positions.getZ(i));
        normals.push(normal.getX(i),normal.getY(i),normal.getZ(i));
      }
      const geometry=new T.BufferGeometry();
      geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
      const params={color:behind?0x2eeed4:0x20c9b2,depthWrite:!!hit.mesh,side:T.DoubleSide,
        depthFunc:behind?T.GreaterDepth:T.LessEqualDepth,transparent:true,
        opacity:behind?.23:.94,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2};
      const ink=new T.Mesh(geometry,behind?new T.MeshBasicMaterial(params):new T.MeshStandardMaterial({...params,emissive:0x006252,emissiveIntensity:.46,roughness:.65,metalness:.03}));
      ink.renderOrder=behind?1:2;
      selection.add(ink);
    }
  }
  function faceFromHit(hit){
    const group=faces?.byTriangle(hit.faceIndex);
    const face=faces?.select(group);
    return face&&{...face,point:hit.point.toArray()};
  }
  function highlight(hit){
    free(selection);picked=hit;
    if(body){
      const part=!!hit?.mesh;
      const mat=body.material;
      if(mat.transparent!==part){
        mat.transparent=part;mat.opacity=part?.19:1;
        mat.depthWrite=!part;mat.needsUpdate=true;
        setLineWeight(outline,bold);
        if(part)outline.material.opacity=.32;
      }
    }
    if(hit?.group){picked=null;marker.hidden=true;inkFace(hit);request();return hit;}
    if(hit?.kind==='edge'){
      const line=edges[hit.edge].points.flat();
      for(const [behind,color,width] of [[true,0xd57204,3],[false,0xff980c,4.5]]){
        const geometry=new LineSegmentsGeometry().setPositions(line);
        const material=new LineMaterial({color,linewidth:width,depthWrite:false,transparent:true,
          opacity:behind?.68:1,dashed:behind,dashSize:span*.016,gapSize:span*.013,
          depthFunc:behind?T.GreaterDepth:T.LessEqualDepth});
        material.resolution.set(w,h);
        const mesh=new LineSegments2(geometry,material);
        mesh.renderOrder=behind?2:3;mesh.computeLineDistances();selection.add(mesh);
      }
    }
    if(hit){
      const visible=Object.fromEntries(views.map(v=>[v,!blocked(hit.point,directions[v])]));
      hit.visible=visible;
      hit.line=hit.kind==='edge'?edges[hit.edge]:null;
    }
    request();
    return hit;
  }
  function pickDrawing(view,q,radius,mode='auto'){
    const dir=V(...directions[view]);
    ray.set(V(...rayOrigin(q,view,span*8+mid.length())),dir.clone().negate());
    const surface=ray.intersectObject(body,false)[0];
    if(surface&&mode==='face'){
      const pick=faceFromHit(surface);
      if(pick)return [pick];
    }
    const candidates=mode==='point'?[]:nearEdges(edges,view,q,radius);
    if(candidates.length){
      const nearest=candidates[0].distance;
      const close=candidates.filter(a=>a.distance-nearest<Math.max(radius*.18,span*.0006));
      close.sort((a,b)=>dir.dot(V(...b.point))-dir.dot(V(...a.point)));
      const distinct=close.filter((item,i)=>!close.slice(0,i).some(hit=>V(...item.point).distanceTo(V(...hit.point))<span*.0002));
      return distinct;
    }
    if(surface)return [mode==='point'?{kind:'point',point:surface.point.toArray()}:
       faceFromHit(surface)||{kind:'point',point:surface.point.toArray()}];
    return [];
  }
  function zoom(delta){
    cam.zoom=clamp(cam.zoom*delta,controls.minZoom,controls.maxZoom);
    cam.updateProjectionMatrix();request();
  }
  dom.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});
  dom.addEventListener('pointercancel',()=>{down=null;});
  dom.addEventListener('pointerup',e=>{
    if(cutter.active()||!down||!body||e.button!==0||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;
    down=null;
    const box=dom.getBoundingClientRect();
    ray.setFromCamera({x:2*(e.clientX-box.left)/box.width-1,y:1-2*(e.clientY-box.top)/box.height},cam);
    const target=ray.intersectObject(body,false)[0],p=target?.point;
    if(!p){onSelect([]);return;}
    const hit=landmark(edges,p.toArray());
    const close=hit&&hit.distance<(e.pointerType==='touch'?13:8)*fitScale/cam.zoom;
    const face=!e.shiftKey&&faceFromHit(target);
    onSelect([face&&(!close||host.dataset.inspect==='face')?face:close&&!e.shiftKey?hit:{kind:'point',point:p.toArray()}]);
  });
  dom.addEventListener('keydown',e=>{
    if(!body)return;
    if(e.key==='Home')return orient();
    if(e.key==='+'||e.key==='-')return zoom(e.key==='+'?1.25:.8);
    if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();
    const axis=e.key==='ArrowRight'||e.key==='ArrowLeft'?V(0,0,1):V(1,0,0).applyQuaternion(cam.quaternion);
    cam.position.sub(controls.target).applyAxisAngle(axis,['ArrowLeft','ArrowUp'].includes(e.key)?.15:-.15).add(controls.target);
    controls.update();
  });
  function picture(){renderer.render(scene,cam);return dom;}
  return {attach,showCut,highlight,orient,zoom,resize,emphasize,pickDrawing,presentFace,aimed,picture,mark:q=>landmark(edges,q)};
}
