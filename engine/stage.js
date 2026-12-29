import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {groups,shows,tint,separation} from './data.js';
import {loadModel} from './geometry.js';
import {streams} from './flow.js';
import {projectionBoard,guides,screenPoint} from './projection.js';
import {callouts} from './labels.js';

const V=(...p)=>new T.Vector3(...p);
const colors={
  ceramic:0xf0f4f8,alum:0xbfc8d1,iron:0x4b5560,polish:0xd8dde2,silver:0xc3c9cf,
  blackfin:0x1b2431,cone:0x0c111a,weave:0x202736,guide:0x505953,ink:0xfcfdfc,
  blue:0x526274,teal:0x305d72,bronze:0xb89a75,turbine:0x8f8583,copper:0xc6793e,
  hot:0xb3a18e,steel:0x8493a1,cast:0x89909a,orange:0xba5734,red:0xa32721,
  rubber:0x16191d,foil:0xc6d0dd
};
function finish(name,effect){
  const paint=['ceramic','ink','rubber','weave','cone','red','orange'].includes(name);
  const gloss=['polish','foil','silver','cone'].includes(name);
  const color=({picked:0x357fee,low:0x009eae,high:0xfc7814})[effect];
  const mat=new T.MeshStandardMaterial({
    color:colors[name],roughness:gloss?.23:paint?.36:.38,metalness:paint?.15:.78,
    side:T.DoubleSide,envMapIntensity:.95
  });
  if(color){
    mat.color.lerp(new T.Color(color),.84);
    mat.emissive.set(color);mat.emissiveIntensity=.14;
    mat.metalness=.46;
  }
  if(effect==='ghost'||effect==='veil'){
    mat.transparent=true;mat.opacity=effect==='veil'?.22:.095;
    mat.side=T.FrontSide;
    mat.color.lerp(new T.Color(0x89a4c0),.6);
    mat.metalness=.22;
  }
  return mat;
}
function studio(scene,r){
  const pmrem=new T.PMREMGenerator(r),room=new RoomEnvironment();
  scene.environment=pmrem.fromScene(room,.037).texture;
  room.dispose();pmrem.dispose();
  const light=(x,y,z,color,strength)=>{
    const key=new T.DirectionalLight(color,strength);
    key.position.set(x,y,z);
    scene.add(key);
  };
  light(-4,6,3,0xfff8f0,1.97);
  light(2,3,-5,0xdceaff,2.45);
  light(3,-1,4,0xe4efff,.75);
  scene.add(new T.HemisphereLight(0xf4faff,0x8396b0,.78));
}

const gearbox=V(1.295,-.9768,.56395),end=V(5.12,-1,1.30);
function offset(group,id,t){
  if(id==='drive'){
    group.rotation.set(-.349066*t,.994838*t,0,'YXZ');
    group.position.copy(gearbox).lerp(end,t).addScaledVector(V(0,-.042,.13),Math.sin(Math.PI*t));
    group.position.sub(gearbox.clone().applyQuaternion(group.quaternion));
  }else group.position.x=(groups.find(g=>g.id===id)?.offset||0)*t;
}

export function createStage(host,onPick){
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});
  const canvas=renderer.domElement;
  canvas.tabIndex=0;
  canvas.setAttribute('aria-label','LEAP-1C 发动机模型，可拖动旋转、滚轮缩放或点选部件');
  host.prepend(canvas);
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.05,80);
  studio(scene,renderer);
  const materials=new Map(),meshes=[],assemblies=new Map(),requests=new Map();
  const flow=streams();scene.add(flow.object);
  const board=projectionBoard(),drawLabels=callouts(host.querySelector('.jet-anchors'));
  const guide=host.querySelector('.jet-guides'),sheet=host.querySelector('.jet-sheet');
  const controls=new OrbitControls(camera,canvas);
  controls.enableDamping=false;controls.enablePan=false;
  controls.minZoom=.65;controls.maxZoom=6;controls.zoomSpeed=.75;controls.rotateSpeed=.62;
  controls.addEventListener('change',invalidate);
  const tile={camera,x:0,y:0,w:0,h:0};
  const box=new T.Box3(),projected=new T.Box3(),temp=new T.Box3(),matrix=new T.Matrix4();
  let on=false,s,frame=0,point=null,pointLabel='',press,markDirty=true;

  function surface(name,effect){
    const k=name+effect;
    if(!materials.has(k))materials.set(k,finish(name,effect));
    return materials.get(k);
  }
  function attach(parts){
    for(const part of parts){
      if(!assemblies.has(part.part)){
        const parent=new T.Group();
        assemblies.set(part.part,parent);
        scene.add(parent);
      }
      const mesh=new T.Mesh(part.geometry,surface(part.mat,''));
      mesh.userData=part;mesh.visible=false;
      mesh.geometry.computeBoundingBox();
      assemblies.get(part.part).add(mesh);
      meshes.push(mesh);
    }
  }
  function ensure(solid=false){
    if(!requests.has(solid)){
      requests.set(solid,loadModel(solid).then(attach).catch(error=>{
        requests.delete(solid);throw error;
      }));
    }
    return requests.get(solid);
  }
  function pose(){
    for(const [id,group] of assemblies)offset(group,id,separation(s,id));
    for(const m of meshes){
      const {tag,spool}=m.userData;
      if(!spool||!m.visible)continue;
      const fixed=s.view==='section'&&(tag.endsWith('Shaft')||
        (!m.userData.shared&&s.overlay!=='rotors'));
      m.rotation.x=fixed?0:s.time*spool*.82;
    }
  }
  function fit(home=false,angle){
    if(!on||!s||!tile.w||!tile.h)return;
    const boardView=s.view==='views';
    const {w,h}=tile;
    const dir=angle||(
      s.solo?(s.view==='section'?[-.42,.25,1]:[-1,.42,1]):s.view==='explode'?[-.58,.52,1]:
      s.view==='exterior'?[-.77,.31,1]:[-.43,.19,1]);
    const direction=home?V(...dir).normalize():camera.position.clone().sub(controls.target).normalize();
    camera.position.copy(direction).multiplyScalar(20);
    camera.lookAt(V());camera.updateMatrixWorld();
    projected.makeEmpty();box.makeEmpty();scene.updateMatrixWorld(true);
    for(const m of meshes){
      if(!m.visible)continue;
      const b=m.geometry.boundingBox;
      box.union(temp.copy(b).applyMatrix4(m.matrixWorld));
      matrix.multiplyMatrices(camera.matrixWorldInverse,m.matrixWorld);
      projected.union(temp.copy(b).applyMatrix4(matrix));
    }
    if(box.isEmpty())return;
    if(boardView){
      const [x,y]=board.layout(w,h,box);
      sheet.style.setProperty('--sx',x+'px');sheet.style.setProperty('--sy',y+'px');
      return;
    }
    if(flow.object.visible){
      for(const x of [-.73,6.21])projected.expandByPoint(V(x,0,0).applyMatrix4(camera.matrixWorldInverse));
    }
    controls.target.copy(projected.getCenter(V()).applyMatrix4(camera.matrixWorld));
    camera.position.copy(controls.target).addScaledVector(direction,20);
    if(home)camera.zoom=1;
    const size=projected.getSize(V());
    const rails=s.labels&&!s.solo&&!s.overlay&&s.view!=='exterior';
    const top=rails?(w<480||h<290?34:56):Math.min(28,h*.085);
    const unit=Math.max(size.x/(w*.934),size.y/Math.max(h*.55,h-top*2))*.5;
    camera.left=-w*unit;camera.right=w*unit;camera.top=h*unit;camera.bottom=-h*unit;
    camera.updateProjectionMatrix();controls.update();markDirty=true;
  }
  const target=host.querySelector('.jet-target'),path=host.querySelector('.jet-flight');
  function guidePlacement(){
    const next=s.join&&groups[s.join];
    target.hidden=!next;path.toggleAttribute('hidden',!next);
    if(!next)return;
    const x=({hpc:2.08,fire:2.91,hpt:3.23,lpt:3.86})[next.id];
    const v=x?V(x,0,0):gearbox.clone();
    const [a,b]=screenPoint(v,tile);
    const [p,q]=screenPoint(v.applyMatrix4(assemblies.get(next.id).matrixWorld),tile);
    target.style.left=a+'px';target.style.top=b+'px';
    target.hidden=a<0||a>tile.w||b<0||b>tile.h;
    path.querySelector('path').setAttribute('d',`M${p},${q}L${a},${b}`);
  }
  function render(){
    if(!on||!s||!tile.w||!tile.h||document.hidden)return;
    const {w,h}=tile;
    if(s.view==='views'){
      renderer.setScissorTest(true);
      for(const t of board.tiles){
        renderer.setViewport(t.x,h-t.y-t.h,t.w,t.h);
        renderer.setScissor(t.x,h-t.y-t.h,t.w,t.h);
        renderer.render(scene,t.camera);
      }
      renderer.setScissorTest(false);
      guide.innerHTML=guides(board.tiles,s.labels,point);
      return;
    }
    renderer.setViewport(0,0,w,h);
    if(flow.object.visible)flow.update(s.time,Math.max(3,Math.min(7,w/140))*renderer.getPixelRatio());
    renderer.render(scene,camera);
    if(markDirty){
      guidePlacement();
      drawLabels(s,tile,(id,v)=>v.applyMatrix4(assemblies.get(id).matrixWorld));
      markDirty=false;
    }
  }
  function invalidate(){
    markDirty=true;
    if(!on||frame)return;
    frame=requestAnimationFrame(()=>{frame=0;render();});
  }
  function resize(){
    if(!on)return;
    const w=host.clientWidth,h=host.clientHeight;
    if(!w||!h)return;
    tile.w=w;tile.h=h;
    renderer.setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt(2200000/(w*h))));
    renderer.setSize(w,h,false);
    fit();invalidate();
  }
  new ResizeObserver(resize).observe(host);
  function update(next,{home=false,clear=false}={}){
    const start=!on;
    s=next;on=true;
    if(start)resize();
    if(clear||s.view!=='views')point=null;
    sheet.hidden=s.view!=='views';controls.enabled=sheet.hidden;
    if(!s.join){target.hidden=true;path.setAttribute('hidden','');}
    canvas.style.touchAction=sheet.hidden?'none':'pan-y';
    canvas.setAttribute('aria-label',sheet.hidden?'发动机模型，拖动旋转，Home 复位':'三视图与轴测图，点表面查看对应的四个投影点');
    canvas.style.cursor=sheet.hidden?'grab':'crosshair';
    host.querySelector('.jet-anchors').hidden=!sheet.hidden;
    for(const mesh of meshes){
      const d=mesh.userData;
      mesh.visible=shows(s,d);
      if(mesh.visible)mesh.material=surface(d.mat,tint(s,d));
    }
    flow.object.visible=s.overlay==='flow';
    pose();fit(home||start);invalidate();
  }

  canvas.addEventListener('pointerdown',e=>{
    press=e.isPrimary&&e.button===0?{id:e.pointerId,x:e.clientX,y:e.clientY}:null;
  });
  canvas.addEventListener('pointercancel',()=>{press=null;});
  canvas.addEventListener('pointerup',e=>{
    if(!on||!s||press?.id!==e.pointerId)return;
    const travel=Math.hypot(e.clientX-press.x,e.clientY-press.y);
    press=null;if(travel>5)return;
    const rect=canvas.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
    const views=s.view==='views';
    const t=views?board.tiles.find(a=>x>=a.x&&x<a.x+a.w&&y>=a.y&&y<a.y+a.h):tile;
    if(!t)return;
    const ray=new T.Raycaster();
    ray.setFromCamera({x:2*(x-t.x)/t.w-1,y:1-2*(y-t.y)/t.h},t.camera);
    const targets=meshes.filter(m=>m.visible&&(!views||!s.part||m.userData.part===s.part));
    const hits=ray.intersectObjects(targets,false);
    if(views){
      point=hits[0]?.point||null;
      const hit=hits[0]?.object.userData;
      pointLabel=groups.find(g=>g.id===hit?.part)?.name||
        ({inlet:'进气口',pylon:'吊挂',cowl:'风扇罩',nozzle:'尾喷口',reverser:'反推装置'})[hit?.tag]||'整机表面';
      guide.innerHTML=guides(board.tiles,s.labels,point);
      onPick(null,!!point);
      return;
    }
    const part=hits.find(hit=>hit.object.userData.part)?.object.userData.part;
    if(part&&!s.solo)onPick(part);
  });
  function tick(){
    pose();
    if(s.view==='explode'){fit();markDirty=true;}
    if(frame){cancelAnimationFrame(frame);frame=0;}
    render();
  }
  function suspend(){
    on=false;controls.enabled=false;
    if(frame)cancelAnimationFrame(frame);
    frame=0;
  }
  function zoom(k){
    camera.zoom=T.MathUtils.clamp(camera.zoom*k,controls.minZoom,controls.maxZoom);
    camera.updateProjectionMatrix();invalidate();
  }
  function description(){
    if(!s||s.view==='views'){
      const layout='主视图、左视图、俯视图、轴测图';
      if(!point)return layout;
      const axial=Math.round((point.x-box.min.x)/(box.max.x-box.min.x)*100);
      const side=point.y>0?'轴线上方':'轴线下方';
      const depth=point.z>0?'左视图中心线右侧':'左视图中心线左侧';
      return `${layout}。橙点在${pointLabel}，从当前模型左端起约 ${axial}%，主视图${side}，${depth}`;
    }
    const v=camera.position.clone().sub(controls.target).normalize();
    const side=Math.abs(v.z)>.12?(v.z>0?'剖切侧':'背侧'):'';
    const end=Math.abs(v.x)>.12?(v.x>0?'排气端':'进气端'):'';
    const top=Math.abs(v.y)>.18?(v.y>0?'上方':'下方'):'';
    return [end,side,top].filter(Boolean).join('偏')+' · '+camera.zoom.toFixed(1)+' 倍';
  }
  // Only render the known projection overlays onto the opt-in tutor image.
  // HTML labels, page chrome and user-entered text never enter this canvas.
  function snapshot(){
    render();
    if(s.view!=='views')return canvas;
    const shot=document.createElement('canvas');
    shot.width=canvas.width;shot.height=canvas.height;
    const ctx=shot.getContext('2d');
    ctx.drawImage(canvas,0,0);
    ctx.scale(shot.width/tile.w,shot.height/tile.h);
    ctx.strokeStyle='#ccd7e6';ctx.fillStyle='#415674';ctx.font='bold 13px sans-serif';
    board.tiles.forEach(({x,y,w,h},i)=>{
      ctx.strokeRect(x,y,w,h);
      ctx.fillText(['主视图','左视图','俯视图','轴测图'][i],x+8,y+17);
    });
    for(const p of guide.querySelectorAll('path')){
      const axis=p.classList.contains('jet-axis');
      ctx.lineWidth=axis?.9:1.45;ctx.strokeStyle=axis?'#3876ac':'#ea6c13';
      ctx.setLineDash(axis?[16,4,3,4]:[5,4]);
      ctx.stroke(new Path2D(p.getAttribute('d')));
    }
    ctx.setLineDash([]);ctx.fillStyle='#fc741c';ctx.strokeStyle='white';ctx.lineWidth=1.8;
    for(const c of guide.querySelectorAll('circle')){
      ctx.beginPath();ctx.arc(+c.getAttribute('cx'),+c.getAttribute('cy'),5,0,Math.PI*2);
      ctx.fill();ctx.stroke();
    }
    return shot;
  }
  return {ensure,update,suspend,tick,zoom,description,snapshot,
    home(angle){fit(true,angle);invalidate();},
    clearPoint(){point=null;invalidate();}
  };
}
