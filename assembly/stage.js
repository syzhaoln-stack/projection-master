import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {partPose,workingPose} from './transforms.js';
import {poseAt} from './catalog.js';
import {shadePart,underBase} from './lighting.js';
import {callout} from './callout.js';
import {applyCut,cutX,hiddenInSection} from './cutaway.js';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const paints={
  base:[0x245fc8,.34,.27],slide:[0x6d9fec,.34,.32],steel:[0xb5c6d9,.32,.68],
  brass:[0xecac46,.29,.59],dark:[0x4c627e,.29,.65],coral:[0xf27435,.33,.35]
};
function surface(finish){
  const [color,roughness,metalness]=paints[finish]||paints.steel;
  return new T.MeshStandardMaterial({color,roughness,metalness,envMapIntensity:.69});
}
function lighting(scene){
  const key=new T.DirectionalLight(0xfffaff,2.1);
  const rim=new T.DirectionalLight(0xddeaff,1.22);rim.position.set(3,4,-6);
  key.position.set(3,6,4);
  scene.add(key,rim,new T.HemisphereLight(0xf4faff,0x889fbb,.98));
  return key;
}
function ground(){
  // The grid is translucent: the first nut on the vise enters from below.
  return new T.Mesh(new T.PlaneGeometry(5000,5000),new T.ShaderMaterial({
    uniforms:{spacing:{value:10}},transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`varying vec2 xy;
      void main(){xy=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float spacing;varying vec2 xy;
      float lines(float k){
        vec2 q=xy/k; vec2 d=abs(fract(q-.5)-.5)/max(fwidth(q),vec2(.0001));
        return 1.-smoothstep(0.,.92,min(d.x,d.y));
      }
      void main(){
        float a=lines(spacing)*.115+lines(spacing*5.)*.12;
        a*=1.-smoothstep(9.,45.,length(xy/spacing));
        gl_FragColor=vec4(.23,.39,.63,a);
      }`
  }));
}
function corners(bounds,fn){
  const {min,max}=bounds;
  for(const x of [min.x,max.x])for(const y of [min.y,max.y])for(const z of [min.z,max.z])fn(V(x,y,z));
}
function presets(key){
  return {
    vice:{span:255,floor:0,grid:10},hinge:{span:88,floor:-31,grid:5},pulley:{span:68,floor:-32,grid:5}
  }[key];
}
function projectBox(bounds,view){
  const box=new T.Box3();
  for(const a of bounds)corners(a.box,p=>box.expandByPoint(p.applyMatrix4(a.matrix).applyMatrix4(view)));
  return box;
}
function fitToBox(camera,box,width,height,coverage=.8){
  const c=box.getCenter(V()),s=box.getSize(V());
  const y=Math.max(s.x*height/width,s.y)*.5/coverage;
  const x=y*width/height;
  camera.left=c.x-x;camera.right=c.x+x;camera.bottom=c.y-y;camera.top=c.y+y;
  camera.updateProjectionMatrix();
}
// An exploded overview is for identification only. The guided modes below
// use the actual extraction paths, including the second clearance segment.
const layout={
  square_nut_01:[0,-95,0],washer_gb97_16_01:[0,0,-54],lead_screw_01:[0,0,-120],
  washer_gb97_12_01:[0,0,44],ring_01:[0,0,87],pin_01:[0,64,87],
  jaw_plate_01:[0,56,17],jaw_screw_m8_04:[0,56,44],jaw_screw_m8_03:[0,56,44],
  moving_body_01:[0,105,25],jaw_plate_02:[0,105,-3],
  jaw_screw_m8_01:[0,105,-32],jaw_screw_m8_02:[0,105,-32],retaining_screw_01:[0,170,25],
  right_leaf:[40,0,0],hinge_pin:[0,76,0],wheel:[0,55,0],axle:[0,0,47],stop_clip:[0,23,-22]
};

export function createStage(host,onPick){
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance',preserveDrawingBuffer:true});
  const canvas=renderer.domElement;
  canvas.tabIndex=0;canvas.setAttribute('aria-label','装配体。拖动旋转，滚轮缩放，按 Home 复位，按方向键调整视角。');
  host.prepend(canvas);renderer.setClearAlpha(0);
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));
  renderer.localClippingEnabled=true;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.01,5000);
  const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment();
  const environment=pmrem.fromScene(room,.04);
  room.dispose();pmrem.dispose();
  scene.environment=environment.texture;
  const lamp=lighting(scene);
  lamp.castShadow=true;lamp.shadow.mapSize.set(1024,1024);lamp.shadow.bias=-.0002;lamp.shadow.normalBias=.17;
  scene.add(lamp.target);
  const groundGrid=ground(),shade=new T.Mesh(new T.PlaneGeometry(1800,1800),
    new T.ShadowMaterial({opacity:.16,depthWrite:false,color:0x39537c}));
  groundGrid.rotation.x=shade.rotation.x=-Math.PI/2;shade.receiveShadow=true;
  shade.renderOrder=-2;groundGrid.renderOrder=-1;scene.add(groundGrid,shade);
  const group=new T.Group();scene.add(group);
  cam.position.set(355,299,290);
  const ctrl=new OrbitControls(cam,canvas);ctrl.enableDamping=false;ctrl.minZoom=.23;ctrl.maxZoom=14;ctrl.screenSpacePanning=true;
  const ray=new T.Raycaster(),identity=new T.Matrix4(),meshes=new Map();
  const cue=host.querySelector('.asm-cue'),svg=host.querySelector('.asm-path');
  const scale=host.querySelector('.asm-scale'),marking=host.querySelector('.asm-callout');
  let contact=null;
  const ghost=new T.MeshBasicMaterial({color:0x7b9cc0,transparent:true,opacity:.056,depthWrite:false});
  const seeThrough=new T.MeshBasicMaterial({color:0x7295c9,transparent:true,opacity:.19,depthWrite:false,side:T.DoubleSide});
  const target=new T.MeshBasicMaterial({color:0xff9b34,transparent:true,opacity:.41,depthWrite:false,depthTest:false});
  const border=new T.LineBasicMaterial({color:0xdd7927,transparent:true,opacity:.4,depthWrite:false,depthTest:true});
  const outline=new T.LineBasicMaterial({color:0x385781,transparent:true,opacity:.09,depthWrite:false});
  let w=0,h=0,frame=0,data,state,focus,cuePoint,endPoint,down,baseSize=200,thumbs={},snapAnimation=0;
  const cache=new Map();
  const worldPixel=()=>2*baseSize/h/cam.zoom;
  function local(p){
    const a=p.clone().project(cam);return [(a.x+1)*w/2,(1-a.y)*h/2];
  }
  function guide(){
    const step=state?.step;
    if(!step||state.animating||state.preview||!['build','take'].includes(state.mode)){
      cue.hidden=true;svg.innerHTML='';cuePoint=endPoint=null;return;
    }
    const part=data.parts.get(step.key);
    const end=part.center.clone(),start=part.center.clone().add(V(...poseAt(step,1).offset));
    const p=local(start),q=local(end);
    let mid=step.clearanceAxisWorld?local(end.clone().addScaledVector(V(...step.axisWorld),1000*step.clearanceDistance_m)):null;
    // Keep a large drop zone even for tiny screws viewed exactly end-on.
    const take=state.mode==='take',small=w<550;
    const x=clamp(take?q[0]:p[0],small?33:70,w-(small?32:50)),
      y=clamp(take?q[1]:p[1],small?75:102,h-30);
    cuePoint=[x,y];endPoint=q;
    cue.hidden=false;cue.style.left=x+'px';cue.style.top=y+'px';
    cue.setAttribute('aria-label',(take?'拆下':'装入')+part.name);
    const path=[[x,y],...(mid?[mid]:[]),take?p:q];
    svg.innerHTML=`<defs><marker id="asm-tip" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 10 5 0 10Z" fill="#205de0"/></marker></defs>
      <polyline points="${path.map(a=>a.join(',')).join(' ')}" fill="none" stroke="#fff" stroke-width="4.5" opacity=".9"/>
      <polyline points="${path.map(a=>a.join(',')).join(' ')}" fill="none" stroke="#205de0" stroke-width="2" stroke-dasharray="5 4" marker-end="url(#asm-tip)"/>`;
  }
  function render(){
    frame=0;if(!data||!host.clientWidth||!state)return;
    cam.updateMatrixWorld();renderer.render(scene,cam);guide();
    marking.innerHTML=callout(state,local,w,h);
    const goal=worldPixel()*(w<550?55:98);
    const base=10**Math.floor(Math.log10(goal));
    const len=([5,2,1].find(f=>f*base<=goal)||1)*base;
    scale.textContent=Number(len.toFixed(3))+' mm';scale.style.width=len/worldPixel()+'px';
  }
  function draw(){if(!frame)frame=requestAnimationFrame(render);}
  ctrl.addEventListener('change',draw);
  function setCamera(center,span,dir){
    ctrl.target.copy(center);
    cam.position.copy(center).addScaledVector(dir,1100);
    baseSize=span;cam.left=-span*w/h;cam.right=-cam.left;cam.top=span;cam.bottom=-span;
    cam.updateProjectionMatrix();ctrl.update();draw();
  }
  function stopFit(){cancelAnimationFrame(snapAnimation);snapAnimation=0;}
  ctrl.addEventListener('start',stopFit);
  function fit(options={}){
    if(!state||!w||!h)return;
    stopFit();
    const {home=false,focusActive=false,animated=false,side=false}=options;
    const direction=state.cut&&(home||side)?(side?V(1,.001,.001):V(1,.255,.235).normalize()):
      home?V(...data.camera).normalize():side?V(.001,.009,1).normalize():cam.position.clone().sub(ctrl.target).normalize();
    const boxCam=cam.clone();boxCam.position.copy(direction).multiplyScalar(1100);boxCam.lookAt(V());boxCam.updateMatrixWorld();
    const boxes=[];
    const inspect=state.mode==='inspect';
    const active=state.step?.key;
    for(const [id,item] of meshes){
      if(inspect&&id!==state.selected)continue;
      if(focusActive&&active&&active!==id)continue;
      const box=item.g.boundingBox;
      const matrix=state.preview?new T.Matrix4().makeTranslation(...(layout[id]||[0,0,0]).map(n=>n*state.exploded))
        :state.mode==='operate'?workingPose(data,id,state.value):identity;
      boxes.push({box,matrix});
      if(!state.preview&&active===id){
        boxes.push({box,matrix:partPose(data,state.step,1)});
      }
    }
    const box=projectBox(boxes,boxCam.matrixWorldInverse),s=box.getSize(V()),c=box.getCenter(V());
    const top=state.board?Math.min(h*.43,w<720?116:Math.max(140,w*.112)):h<350?58:w<620?65:state.mode==='operate'?121:94;
    const bottom=state.board?(h<284?9:Math.min(103,Math.max(56,h*.147))):h<350?24:35;
    const availW=Math.max(100,w-(state.board?Math.min(w*.085,120):w<550?117:159)),availH=Math.max(65,h-top-bottom);
    const span=.5*h*Math.max(s.x/availW,s.y/availH,1e-4)*(focusActive?1.16:1.025);
    c.y+=span*(top-bottom)/h;
    const center=c.applyMatrix4(boxCam.matrixWorld);
    const before=ctrl.target.clone(),old=baseSize/cam.zoom;
    cam.zoom=1;
    if(animated&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
      const start=performance.now();
      function adjust(t){
        const f=clamp((t-start)/315,0,1),q=f*f*(3-2*f);
        setCamera(before.clone().lerp(center,q),old+(span-old)*q,direction);
        if(f<1)snapAnimation=requestAnimationFrame(adjust);
        else snapAnimation=0;
      }
      snapAnimation=requestAnimationFrame(adjust);
    }else setCamera(center,span,direction);
  }

function resize(){
    const x=host.clientWidth,y=host.clientHeight;
    if(!x||!y||x===w&&y===h)return;
    w=x;h=y;renderer.setSize(w,h,false);
    if(state)fit();
  }
  new ResizeObserver(resize).observe(host);resize();
  function thumbnails(){
    if(cache.has(data.key))return cache.get(data.key);
    const library={},studio=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,5000);
    studio.environment=environment.texture;lighting(studio);
    const pixelRatio=renderer.getPixelRatio();renderer.setPixelRatio(1);renderer.setSize(260,166,false);
    const picture=ids=>{
      const parts=new T.Group();studio.add(parts);
      for(const id of ids){
        const item=meshes.get(id);
        parts.add(new T.Mesh(item.g,item.material));
      }
      camera.position.copy(V(...data.camera)).normalize().multiplyScalar(900);camera.lookAt(V());camera.updateMatrixWorld();
      const bounds=new T.Box3();
      for(const id of ids){
        const g=data.parts.get(id).g,attr=g.getAttribute('position');
        const tmp=V();
        for(let i=0;i<attr.count;i++)bounds.expandByPoint(tmp.fromBufferAttribute(attr,i).applyMatrix4(camera.matrixWorldInverse));
      }
      fitToBox(camera,bounds,260,166,.86);renderer.render(studio,camera);
      studio.remove(parts);
      return canvas.toDataURL('image/png');
    };
    try{
      for(const id of data.ids)library[id]=picture([id]);
      library.full=picture(data.ids);
    }finally{renderer.setPixelRatio(pixelRatio);renderer.setSize(Math.max(w,1),Math.max(h,1),false);}
    cache.set(data.key,library);
    return library;
  }
  function attach(model){
    stopFit();state=null;data=model;focus=null;
    for(const item of meshes.values()){
      item.material.dispose();item.edges.geometry.dispose();
      item.cap?.geometry.dispose();item.cap?.material.dispose();
    }
    if(contact){contact.material.map?.dispose();contact.material.dispose();contact.geometry.dispose();}
    meshes.clear();group.clear();
    contact=underBase(data);group.add(contact);
    const {floor,grid,span}=presets(data.key),center=V(...data.focus);
    groundGrid.position.copy(center);groundGrid.position.y=floor-.13;
    groundGrid.material.uniforms.spacing.value=grid;shade.position.y=floor-.1;
    lamp.target.position.copy(center);lamp.position.copy(center).addScaledVector(V(1.4,2.6,1.35),span);
    const a=lamp.shadow.camera;
    a.near=.5;a.far=span*8;a.left=a.bottom=-span*1.15;a.top=a.right=span*1.15;
    a.updateProjectionMatrix();lamp.shadow.normalBias=span*.0009;
    for(const [id,p] of data.parts){
      const material=surface(p.finish);
      if(['base','slide'].includes(p.finish)||p.id==='wheel')shadePart(material,p);
      const body=new T.Mesh(p.g,material);
      const edges=new T.LineSegments(new T.EdgesGeometry(p.g,43),outline);
      edges.visible=false;body.add(edges);body.receiveShadow=true;body.castShadow=true;
      body.userData.id=id;body.matrixAutoUpdate=false;group.add(body);
      meshes.set(id,{body,edges,material,g:p.g});
    }
    thumbs=thumbnails();
    return thumbs;
  }
  function update(frameState,options={}){
    state=frameState;
    const inspect=state.mode==='inspect',operate=state.mode==='operate';
    const current=state.step?.key;
    const guidable=!state.preview&&!inspect&&!operate;
    const inFlight=state.animating;
    const under=guidable&&current==='square_nut_01';
    for(const [id,item] of meshes){
      const {body,edges,material}=item;
      applyCut(id,item,!!state.cut);
      const active=guidable&&id===current;
      const installed=state.installed.has(id);
      const spec=active&&!inFlight&&state.mode==='build';
      const faded=guidable&&!installed&&!active&&state.trace;
      const inner=state.xray&&!active&&!inspect&&!faded&&(
        !operate||data.key==='vice'&&['fixed_body_01','moving_body_01','jaw_plate_01','jaw_plate_02'].includes(id)
        ||data.key==='hinge'&&id!=='hinge_pin'||data.key==='pulley'&&['clevis','wheel'].includes(id));
      body.visible=inspect?id===state.selected:state.preview||operate||installed||active||faded;
      if(state.cut&&hiddenInSection.includes(id))body.visible=false;
      if(!body.visible)continue;
      body.castShadow=body.receiveShadow=!(spec||faded||inner);
      body.renderOrder=spec?4:faded?1:inner?2:0;
      edges.material=spec?border:outline;edges.visible=spec&&!['wheel','square_nut_01','lead_screw_01'].includes(id)||faded&&!id.includes('screw')||inner;
      edges.renderOrder=body.renderOrder+1;
      body.material=spec?target:faded?ghost:inner?seeThrough:material;
      material.emissive.setHex(active&&state.mode==='take'&&!inFlight?0x8f3b04:0);
      if(state.preview)body.matrix.makeTranslation(...(layout[id]||[0,0,0]).map(n=>n*state.exploded));
      else if(operate)body.matrix.copy(workingPose(data,id,state.value));
      else if(active&&inFlight)body.matrix.copy(partPose(data,state.step,state.withdrawn));
      else body.matrix.identity();
      body.matrixWorldNeedsUpdate=true;
    }
    groundGrid.visible=!inspect;shade.visible=!inspect&&!under&&!state.preview;
    contact.visible=!inspect&&!state.cut&&data.key!=='hinge';
    contact.material.opacity=under?.55:.97;
    if(options.frame||options.focusActive||options.home)fit(options);
    draw();
  }
  function pick(e){
    const r=canvas.getBoundingClientRect();
    ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},cam);
    const hits=ray.intersectObjects([...meshes.values()].map(m=>m.body).filter(o=>o.visible&&o.material!==ghost),false);
    if(!state.cut)return hits[0]?.object.userData.id;
    const caps=ray.intersectObjects([...meshes.values()].filter(m=>m.clipped).map(m=>m.cap),false);
    const body=hits.find(h=>!meshes.get(h.object.userData.id).clipped||h.point.x<=cutX);
    return (caps.length&&(!body||caps[0].distance<body.distance)?caps[0]:body)?.object.userData.id;
  }
  function hit(x,y){
    if(!cuePoint||!endPoint)return false;
    const r=host.getBoundingClientRect();
    if(x<r.left||x>r.right||y<r.top||y>r.bottom)return false;
    const to=p=>Math.hypot(x-r.left-p[0],y-r.top-p[1]);
    return to(cuePoint)<Math.max(41,Math.min(w,h)*.105)||to(endPoint)<Math.max(36,Math.min(w,h)*.082);
  }
  function zoom(delta){
    stopFit();cam.zoom=clamp(cam.zoom*delta,ctrl.minZoom,ctrl.maxZoom);
    cam.updateProjectionMatrix();draw();
  }
  canvas.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});
  canvas.addEventListener('pointerup',e=>{
    if(!down||e.button!==0||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;
    down=null;const id=pick(e);
    if(id)onPick(id);
  });
  canvas.addEventListener('keydown',e=>{
    if(!['Home','+','-','=','ArrowRight','ArrowLeft','ArrowDown','ArrowUp'].includes(e.key))return;
    e.preventDefault();stopFit();
    if(e.key==='Home')return fit({home:true});
    if(e.key.length===1)return zoom(e.key==='-'?.8:1.2);
    const horiz=e.key==='ArrowRight'||e.key==='ArrowLeft';
    const axis=horiz?V(0,1,0):V(1,0,0).applyQuaternion(cam.quaternion);
    cam.position.sub(ctrl.target).applyAxisAngle(axis,['ArrowUp','ArrowLeft'].includes(e.key)?.14:-.14).add(ctrl.target);
    ctrl.update();draw();
  });
  return {update,attach,resize,render,fit,zoom,hit,stopFit,draw,
    thumb:id=>thumbs[id],
    get dropCenter(){
      const r=host.getBoundingClientRect();
      return cuePoint&&[r.left+cuePoint[0],r.top+cuePoint[1]];
    },
    snapshot(){
      render();return canvas.toDataURL('image/jpeg',.92);
    }
  };
}
