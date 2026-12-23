import {sceneURL} from './chapter-link.js';
import {icon} from '../print/icons.js';
import {LAB_LESSONS} from '../basic-projection-lessons.js';
import {faces,drawViews,lettersOf,trace,lerp} from './basic-board.js';
import {spatialLegend} from './basic-overlay.js';
import './foundations.css';
import {registerTutor} from '../tutor/registry.js';
import {diagram,pictures} from '../tutor/pictures.js';
import {projection} from '../tutor/context.js';

const labels={iso:'立体',front:'正面',side:'左侧',top:'上方'};
const directions={iso:[-1.36,1.11,1.57],front:[0,0,1],side:[-1,0,0],top:[0,1,.000002]};
const presets={projection:'projectionType',line:'linePreset',plane:'planePreset',relation:'relationPreset'};
const guide={
  projection:'看侧面。沿虚线从物体追到投影面，观察相交的角度。',
  point:'只拖动一个坐标。比较哪两张图的点一起移动。',
  line:'选同一条线的两个端点，比较它们在三个方向的距离。',
  plane:'轮流点 A、B、C，观察三个投影点能否围成三角形。',
  relation:'先在主视图中找到相遇的位置，再用另外两张图核对深度。'
};
const relationGuide={
  'point-on-line':'看 A 把 BC 分成的两段。再换一张图，检查分点的位置。',
  'line-in-plane':'点 D、E，分别沿边找到两个端点在三张图中的位置。',
  'skew-lines':'主视图出现交点。比较俯视和左视中的前后距离。'
};
const button=(action,label,ico='',key='',title=label)=>`<button type="button" data-b="${action}" data-key="${key}" title="${title}" aria-label="${title}">${ico?icon(ico,16):''}${label?'<span>'+label+'</span>':''}</button>`;
function tipFor(s){
  if(s.lessonId==='relation')return relationGuide[s.relationPreset];
  if(s.lessonId==='projection'&&s.projectionType==='central')return '从 S 出发，沿着每一条虚线看它怎样穿过物体，到达投影面。';
  return guide[s.lessonId];
}
export function createFoundations({dom,THREE,camera,controls,vector3,group,isActive,next,retry}){
  const root=dom.shell,host=root.querySelector('#lab-canvas-host'),grid=dom.board.querySelector('.lab-view-grid');
  root.dataset.axis='z';root.dataset.plate='book';
  const book=document.createElement('section');
  book.className='bf-book';
  book.innerHTML=`<svg role="img" aria-label="三面投影共轴展开图。正面在左上，侧面在右上，水平面在左下。"></svg>
    ${faces.map((v,i)=>button('look',['V　主视图','W　左视图','H　俯视图'][i],'',v)).join('')}`;
  grid.after(book);
  dom.book=book.querySelector('svg');
  const caption=document.createElement('div');caption.className='bf-caption';book.after(caption);
  const folds=document.createElement('div');folds.className='bf-fold';
  folds.innerHTML=`${button('fold','展开投影面','views')}<input aria-label="投影面展开角度" title="拖动展开或合拢投影面" type="range" min="0" max="90" value="0"><output>0°</output>`;
  host.append(folds);
  const foldInput=folds.querySelector('input');
  const path=document.createElementNS('http://www.w3.org/2000/svg','svg');
  path.id='lab-path';path.setAttribute('aria-hidden','true');host.append(path);
  const view=document.createElement('div');view.className='bf-views';
  view.innerHTML=Object.entries(labels).map(([k,label])=>button('look',label,'',k,'从'+label+'观察')).join('');
  host.append(view);
  const stage=document.createElement('div');stage.className='bf-stage';grid.append(stage);
  const controlsBar=document.createElement('div');
  controlsBar.className='bf-controls';
  controlsBar.innerHTML=`<div class="bf-targets"></div><i></i>
    ${button('play','追踪投影','play')}
    <input id="bf-progress" type="range" aria-label="投射进度" title="拖动查看投影过程" min="0" max="100" value="100">
    ${button('show','','eye','','隐藏教学标记')}`;
  dom.board.append(controlsBar);
  dom.answers.parentElement.insertAdjacentHTML('beforeend',`<div class="bf-after">${button('retry','再试一次','reset')}${button('next','下一节','next')}</div>`);
  dom.board.querySelector('header').insertAdjacentHTML('beforeend',`<div class="bf-key"><span><i></i>物体</span><span><i></i>投影</span></div>`);
  dom.board.querySelector('header').insertAdjacentHTML('beforeend',`<div class="bf-pages">${button('plate','共轴图','','book')}${button('plate','分图','','cards')}</div>`);
  const slider=controlsBar.querySelector('input'),play=controlsBar.querySelector('[data-b=play]');
  const target=controlsBar.querySelector('.bf-targets'),clean=controlsBar.querySelector('[data-b=show]');
  const ortho=new THREE.OrthographicCamera(-3,3,3,-3,.02,120);
  let s,a,q,key='',selected='A',visible=true,t=1,run=false,last=0,lastDraw='',paths=[],lastLesson='',signature='';
  let unfold=0,rotation=0,angleTarget=0,was=0;
  registerTutor(()=>{
    if(!isActive()||!s||!q||!root.getClientRects().length)return;
    const n=LAB_LESSONS.findIndex(lesson=>lesson.id===s.lessonId)+1;
    const point=s.lessonId==='point'?s.point:null;
    return {key:'foundations:'+key+':'+s.lessonId+':'+s.evaluated+':'+q.prompt,
      title:'投影基础 · '+dom.taskTitle.textContent,
      step:`第 ${n} / ${LAB_LESSONS.length} 节 · ${s.evaluated?'核对依据':'观察与判断'}`,
      goal:q.prompt,selection:'跟踪点 '+selected,challenge:!s.evaluated,projection,
      rows:[['观察提示',tipFor(s)],['投影面展开',Math.round(unfold*90)+'°'],
        ['跟踪进度',visible?Math.round(t*100)+'%':'标记已隐藏'],
        ['点坐标',point?`X = ${point.x}，Y = ${point.y}，Z = ${point.z}`:''],
        ['选项',q.choices.map(choice=>choice.label).join(' / ')],
        ['我的选择',q.choices.filter(choice=>s.selectedAnswers.includes(choice.id)).map(choice=>choice.label).join('、')||'未选择'],
        ['反馈',s.evaluated?dom.feedback.textContent:'']],
      capture:()=>pictures(()=>diagram(book.querySelector('svg'),'当前三面投影共轴展开图'),
        ...[...grid.querySelectorAll('svg')].slice(0,3).map(node=>()=>diagram(node,node.getAttribute('aria-label')||'当前投影视图')))};
  },{priority:20,pause:()=>{if(run)playState(false);rotation=0;}});
  const V=(...x)=>new THREE.Vector3(...x);
  const direction=()=>camera.position.clone().sub(controls.target).normalize();
  function pointAt(view){
    const zoom=camera.position.distanceTo(controls.target)||10;
    const d=V(...directions[view]).normalize();
    setFold(0);
    const middle=s.lessonId==='projection'?V(0,.42,0):V(-1.14,1.12,1.14);
    const saved=controls.enableDamping;
    controls.enableDamping=false;controls.update();
    controls.target.copy(middle);
    camera.position.copy(middle).addScaledVector(d,view==='iso'?10:Math.min(10,zoom));
    camera.up.set(0,1,0);camera.lookAt(middle);controls.update();
    controls.enableDamping=saved;
    lastDraw='';
  }
  function setFold(value){
    unfold=value;rotation=0;lastDraw='';
    folds.querySelector('output').textContent=Math.round(value*90)+'°';
    foldInput.value=String(Math.round(value*90));
    folds.querySelector('button span').textContent=value>.5?'合拢投影面':'展开投影面';
    folds.querySelector('button').setAttribute('aria-label',value>.5?'合拢投影面':'展开投影面');
    if(value>0)playState(false);
  }
  function rotateSheets(){
    for(const obj of group.children){
      const v=obj.userData.sheet;
      if(!v){obj.visible=unfold<.02;continue;}
      obj.rotation.x=v==='top'?unfold*Math.PI/2:0;
      obj.rotation.y=v==='side'?unfold*Math.PI/2:0;
    }
  }
  foldInput.addEventListener('input',()=>{visible=true;setFold(Number(foldInput.value)/90);display();});
  function link(){
    if(!isActive()||!root.closest('body')?.classList.contains('mode-lab')||document.documentElement.matches('.printing,.assembling'))return;
    const u=sceneURL();
    u.searchParams.set('mode','lab');u.searchParams.set('lesson',s.lessonId);
    if(presets[s.lessonId])u.searchParams.set('case',s[presets[s.lessonId]]);
    else u.searchParams.set('point',[s.point.x,s.point.y,s.point.z].join(','));
    history.replaceState(null,'',u);
  }
  function playState(on){
    run=on;last=0;
    play.innerHTML=icon(on?'pause':'play',16)+'<span>'+(on?'暂停':'追踪投影')+'</span>';
    play.setAttribute('aria-label',on?'暂停投影':'追踪投影');play.title=on?'暂停':'追踪投影';
  }
  function display(){
    clean.classList.toggle('on',!visible);
    clean.title=visible?'隐藏教学标记':'显示教学标记';
    clean.setAttribute('aria-label',clean.title);
    path.style.visibility=visible?'visible':'hidden';
    slider.value=String(Math.round(t*100));lastDraw='';
    for(const b of target.querySelectorAll('button'))b.setAttribute('aria-pressed',String(visible&&selected===b.dataset.key));
    draw();
  }
  function draw(){
    if(!s||!a)return;
    for(const b of root.querySelectorAll('[data-b=plate]'))b.setAttribute('aria-pressed',String(b.dataset.key===root.dataset.plate));
    drawViews(dom,{state:s,analysis:a,question:q,active:visible?selected:'',t});
  }
  function choose(id){
    if(!lettersOf(a.entities,s.lessonId==='projection')[id])return;
    selected=id;visible=true;t=1;playState(false);
    paths=trace(a.entities,s.lessonId==='projection',selected);
    display();
  }
  function render(state,analysis,question){
    s=state;a=analysis;q=question;
    const formation=s.lessonId==='projection';
    const list=Object.keys(lettersOf(a.entities,formation)).sort();
    const id=s.lessonId+'-'+(s[presets[s.lessonId]]||'point');
    if(lastLesson!==s.lessonId){
      if(root.closest('body')?.classList.contains('mode-lab'))pointAt('iso');
      lastLesson=s.lessonId;
    }
    if(key!==id){
      key=id;
      selected=s.lessonId==='relation'&&s.relationPreset==='line-in-plane'?'D':'A';
      visible=true;
    }
    playState(false);t=1;
    paths=trace(a.entities,formation,selected);
    root.dataset.subject=s.lessonId;
    root.dataset.checked=String(s.evaluated);
    root.dataset.multiple=String(question.type==='multiple');
    root.querySelector('[data-b=retry]').hidden=!s.evaluated||s.resultExact;
    const last=s.lessonId===LAB_LESSONS.at(-1).id;
    root.querySelector('[data-b=next] span').textContent=last?'读组合体':'下一节';
    root.querySelector('[data-b=next]').setAttribute('aria-label',last?'读组合体':'下一节');
    const heading=formation?'沿线看':s.lessonId==='point'?'只改一个量':s.lessonId==='relation'?'交叉核对':'跟踪同一点';
    const copy=s.evaluated?(a.correspondence||[]).slice(0,3):[];
    caption.innerHTML=`<strong>${s.lessonId==='point'?'图 3-10':s.lessonId==='plane'||s.relationPreset==='line-in-plane'&&s.lessonId==='relation'?'α = △ABC':'观察'}</strong><span>${tipFor(s)}</span>`;
    if(s.lessonId==='relation'&&s.relationPreset==='skew-lines')caption.innerHTML='<strong>重影点</strong><span>括号表示点被遮挡。比较两线在俯视图中的位置。</span>';
    const cue=formation?'<b>投射线</b>连接物体上的点和它在投影面上的位置。':
      '<b>a′、a″、a</b> 分别是 A 在主、左、俯视图上的投影。';
    stage.innerHTML=`<strong>${s.evaluated?'核对依据':heading}</strong>${s.evaluated?'<div>'+copy.map(x=>'<span>'+x+'</span>').join('')+'</div>':'<p>'+tipFor(s)+'</p>'}<details><summary>${formation?'什么是投射线':'怎样读符号'}</summary><p>${cue}</p></details>`;
    if(signature!==list.join('')){
      signature=list.join('');
      target.innerHTML=`<span>跟踪点</span>${list.map(x=>button('target',x,'',x,'跟踪点 '+x)).join('')}`;
    }
    dom.boardState.textContent=s.evaluated?'已核对':formation?'点图名转动实体':'X 向左 · Z 向上';
    dom.correspondence.hidden=true;
    link();display();
  }
  function onClick(e){
    const mark=e.target.closest('[data-lab-mark]');
    if(mark){
      const ids=mark.dataset.labMark;
      choose(ids[(ids.indexOf(selected)+1)%ids.length]);return;
    }
    const b=e.target.closest('[data-b]');
    if(!b)return;
    switch(b.dataset.b){
      case 'look':pointAt(b.dataset.key);break;
      case 'axis':root.dataset.axis=b.dataset.key;break;
      case 'plate':root.dataset.plate=b.dataset.key;draw();break;
      case 'fold':
        if(rotation){rotation=0;break;}
        angleTarget=unfold<.5?1:0;
        if(matchMedia('(prefers-reduced-motion: reduce)').matches){setFold(angleTarget);break;}
        playState(false);visible=true;display();rotation=angleTarget?1:-1;was=0;break;
      case 'target':choose(b.dataset.key);break;
      case 'show':visible=!visible;playState(false);display();break;
      case 'play':
        if(!run){setFold(0);if(t>=1)t=0;visible=true;}
        playState(!run);display();break;
      case 'next':next();break;
      case 'retry':retry();break;
    }
  }
  root.addEventListener('click',onClick);
  for(const v of faces){
    const h=dom.viewCards[v].querySelector('div');
    h.dataset.b='look';h.dataset.key=v;h.tabIndex=0;h.role='button';h.title='实体正对该方向';
    h.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pointAt(v);}});
  }
  slider.addEventListener('input',()=>{setFold(0);playState(false);visible=true;t=Number(slider.value)/100;display();});
  const observer=new ResizeObserver(()=>{lastDraw='';draw();});
  for(const svg of [...Object.values(dom.views),dom.book])observer.observe(svg);
  function frame(){
    const w=host.clientWidth,h=host.clientHeight;
    if(!w||!h||!s)return camera;
    const now=performance.now();
    if(run){
      if(last)t=Math.min(1,t+Math.min(120,now-last)/2100);
      last=now;
      if(t===1)playState(false);
      slider.value=String(Math.round(t*100));
      if(s.lessonId==='projection')draw();
    }
    if(rotation){
      const speed=rotation;
      const a=Math.min(1,Math.max(0,unfold+speed*(was?Math.min(70,now-was):0)/1400));
      was=now;setFold(a);
      if(a!==angleTarget)rotation=speed;
    }
    const stamp=[w,h,unfold,...camera.position.toArray(),...camera.quaternion.toArray(),...controls.target.toArray(),t,visible].join();
    if(stamp===lastDraw)return ortho;
    lastDraw=stamp;
    const dir=direction();
    const which=faces.find(v=>dir.dot(V(...directions[v]))>.9999)||'iso';
    for(const b of view.querySelectorAll('button'))b.setAttribute('aria-pressed',String(which===b.dataset.key));
    for(const v of faces)dom.viewCards[v].classList.toggle('aligned',which===v);
    const formation=s.lessonId==='projection';
    const signed=!formation&&s.lessonId==='point'&&Object.values(s.point).some(x=>x<0);
    const span=formation?(s.projectionType==='central'?7.25:5.65):signed?7.7:4.85+unfold*.95;
    const room=Math.min(w-18,h-(h<320?formation?69:96:formation?118:160));
    const k=span/Math.max(85,room)*camera.position.distanceTo(controls.target)/10;
    ortho.left=-w*k/2;ortho.right=w*k/2;ortho.top=h*k/2;ortho.bottom=-h*k/2;
    if(!formation)rotateSheets();
    ortho.position.copy(camera.position);ortho.quaternion.copy(camera.quaternion);
    if(!formation){
      const center=controls.target.clone();
      if(signed)center.set(-.25,.25,.25);
      center.multiplyScalar(1-unfold);
      const dist=camera.position.distanceTo(controls.target);
      ortho.quaternion.slerp(new THREE.Quaternion(),unfold);
      ortho.position.copy(center).addScaledVector(V(0,0,1).applyQuaternion(ortho.quaternion),dist);
    }
    ortho.updateProjectionMatrix();ortho.updateMatrixWorld();
    ortho.setViewOffset(w,h,0,formation?0:h<320?16:27,w,h);
    if(!visible)return ortho;
    const project=v=>{v.project(ortho);return [(1+v.x)*w/2,(1-v.y)*h/2];};
    const xy=p=>project(vector3(p)),world=arr=>project(V(...arr));
    const marker=(p,r,fill)=>`<circle cx="${p[0]}" cy="${p[1]}" r="${r}" fill="${fill}" stroke="white" stroke-width="1.8"/>`;
    let ink='';
    if(unfold<.02)for(const [from,to] of paths){
      const [x,y]=xy(from),[u,v]=xy(to),pos=xy(lerp(from,to,t));
      ink+=`<path d="M${x},${y}L${u},${v}" stroke="#be691e" stroke-width="1.5" stroke-dasharray="4 4" opacity=".75"/>`;
      if(t>0)ink+=`<path d="M${x},${y}L${pos[0]},${pos[1]}" stroke="#e37c09" stroke-width="2.2" opacity=".93"/>`;
      ink+=marker(pos,4.5,'#ed850a');
    }
    if(paths.length&&unfold<.02)ink+=marker(xy(paths[0][0]),5,'#1759c9');
    path.innerHTML=ink+spatialLegend({w,h,xy,world,analysis:a,selected,unfold,formation});
    return ortho;
  }
  return {render,frame,link,resetView:()=>pointAt('iso'),pause:()=>playState(false),dispose(){observer.disconnect();root.removeEventListener('click',onClick);}};
}
