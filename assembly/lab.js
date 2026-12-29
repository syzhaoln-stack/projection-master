import {sceneURL} from '../reading/chapter-link.js';
import './studio.css';
import {available,ordered,restoreProgress,demoKey,duration,models,meta} from './catalog.js';
import {showScrollHint} from '../print/controls.js';
import {dimensions,defaultGap,clearances} from './dimensions.js';
import {fetchAssembly,printable,tray} from './parts.js';
import {createStage} from './stage.js';
import * as ui from './ui.js';
import {registerTutor,visible} from '../tutor/registry.js';
import {tutorButton} from '../tutor/host.js';
import {assemblyCard} from './tutor.js';

const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const reduce=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export function createAssembly(root,{drawing,printing}){
 root.innerHTML=ui.shell();
 const $=q=>root.querySelector(q),cards=$('.asm-cards'),modal=$('dialog'),scene=$('.asm-scene');
 showScrollHint(cards);
 const cache=new Map(),memory=new Map();
 $('.pl-actions [data-action="navigation"]').before(tutorButton());
 $('.asm-lecture .board-close').before(tutorButton());
 registerTutor(()=>{
   if(!active||!visible(root))return;
   if(inEngine)return engine?.card();
   if(!data||!p)return;
   const card=assemblyCard(state(),root);
   card.capture=()=>[{label:'当前装配状态与观察视角',dataUrl:stage.snapshot()}];
   return card;
 },{priority:15,pause:()=>{
   if(inEngine)return engine?.freeze();
   if((move||auto)&&!paused)pausePlayback();
   if(operation){cancelAnimationFrame(operation);operation=0;save();}
 }});
 const lessonMode=()=>document.documentElement.classList.contains('lesson-active');
 let data,p,active=false,selected,former='build',trace=true,xray=false,section=false,board=false,preview=false,exploded=0;
 let move=null,auto=false,paused=false,speed=1,wait=0,animation=0,operation=0,token=0,drag=null,suppress=false,toastTimer;
 let movingTo=0,turnDirection=1;
 let stage,engine,inEngine=false;
 const makeStage=()=>createStage(scene,key=>{
   if(!data||move||board)return;
   const s=state();
   if(s.step?.key===key&&!preview)return start(key);
   if(p.mode==='inspect'||p.mode==='operate'||preview)return inspect(key);
   if(s.choices.includes(key))return start(key);
   notice(meta[key].name+'　'+meta[key].tip);
 });
 const notice=msg=>{
   const el=$('.pl-toast');el.textContent=msg;el.hidden=false;
   clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,3700);
 };
 function stored(key){
   if(memory.has(key)||lessonMode())return memory.get(key);
   try{return JSON.parse(localStorage.getItem(demoKey(key)));}catch{return null;}
 }
 function save(){
   p.selected=selected;
   p.gap=data.fit?.gap;
   memory.set(data.key,p);
   if(lessonMode())return;
   try{localStorage.setItem(demoKey(data.key),JSON.stringify(p));}catch{/* session-only in private browsing */}
 }
 function link(){
   if(inEngine)return engine?.link();
   if(lessonMode()||!data)return;
   const u=sceneURL();
   u.searchParams.set('mode','assembly');u.searchParams.set('kit',data.key);
   if(section&&p.mode==='operate'&&data.key==='vice'){
     u.searchParams.set('cut','1');if(board)u.searchParams.set('board','1');
   }
   if(data.fit?.suffix)u.searchParams.set('gap',data.fit.gap.toFixed(2));
   history.replaceState(null,'',u);
 }
 function state(){
   const mode=p.mode,history=p[mode]||[],build=mode==='build',take=mode==='take';
   const choices=(build||take?available(data.steps,history,mode):[]).map(t=>t.key);
   const step=move?.step||data.steps.find(t=>t.key===(drag?.item||choices[0]));
   const progress=move?.progress||0;
   const installed=new Set(data.ids.filter(id=>id===data.base||(build?history.includes(id):!take||!history.includes(id))));
   const complete=!move&&!choices.length&&(build||take);
   const atMin=p.value<=data.operation.min,atMax=p.value>=data.operation.max;
   const direction=atMin?-1:atMax||Math.abs(p.value-data.operation.initial)<.00001?1:turnDirection;
   return {data,mode,step,progress,history,choices,auto,paused,selected,value:p.value,thumb:stage.thumb,atMin,atMax,
     speed,busy:!!move,animating:!!move,withdrawn:build?1-progress:progress,installed,complete,trace:trace&&!complete,
     xray,preview,exploded,turnDirection:direction,board,cut:section&&mode==='operate'&&data.key==='vice'&&!preview};
 }
 function applyRange(name,v){
   const el=$('[data-asm-range="'+name+'"]');
   if(el){el.value=v;el.style.setProperty('--p',(v-el.min)/(el.max-el.min)*100+'%');}
 }
 function dynamic(s){
   if(s.preview)applyRange('exploded',s.exploded);
   else if(s.mode==='operate'){
     const [amount,note]=ui.opLabel(s);
     $('[data-operation]').textContent=amount;$('[data-mechanism]').textContent=note;applyRange('operation',p.value);
     if(s.cut)ui.updateDial(root,s);
     if(s.data.fit)cards.querySelector('[data-fit-rotor]')?.setAttribute('transform','rotate('+(s.data.key==='hinge'?1:-1)*s.value+' 68 75)');
     $('[data-action="op-less"]').disabled=s.atMin;
     $('[data-action="op-more"]').disabled=s.atMax;
   }else if(s.step){
     applyRange('time',s.progress);
     $('[data-fraction]').textContent=Math.round(100*s.progress)+'%';
     if($('[data-pose]'))$('[data-pose]').textContent=ui.poseLabel(s);
   }
 }
 function layoutCards(){
   if(!data||!cards.clientWidth||window.innerWidth<=800)return;
   const h=cards.clientHeight-10,gap=Number.parseFloat(getComputedStyle(cards).rowGap)||10;
   const rows=clamp(Math.round(h/141),2,5);
   const height=clamp(Math.floor((h-(rows-1)*gap)/rows),104,157);
   cards.style.setProperty('--piece-height',height+'px');
 }
 new ResizeObserver(layoutCards).observe(cards);
 function paint(options={}){
   const s=state();stage.update(s,options);dynamic(s);
 }
 function render(options={}){
   const s=state();
   const focus=document.activeElement,old=focus?.dataset?.action,oldId=focus?.dataset?.id;
   const hasFocus=focus?.matches(':focus-visible')&&root.contains(focus);
   const scrolled={left:cards.scrollLeft,top:cards.scrollTop};
   root.dataset.mode=p.mode;root.dataset.kit=data.key;root.classList.toggle('asm-busy',s.busy);
   root.classList.toggle('asm-preview',preview);
   root.classList.toggle('asm-section',s.cut);
   root.classList.toggle('asm-board',s.cut&&s.board);
   $('.asm-title').innerHTML=ui.title(s);$('.asm-modes').innerHTML=ui.modeTabs(s);
   $('.asm-peek').innerHTML=ui.peek(s);$('.asm-viewtools').innerHTML=ui.tools(s);
   $('.asm-models').innerHTML=ui.modelsTabs(s);$('.asm-part-head').innerHTML=ui.head(s);
   if(lessonMode())root.dispatchEvent(new Event('lessonstate'));
   cards.innerHTML=ui.cards(s);cards.classList.toggle('few',data.key!=='vice');
   layoutCards();
   cards.scrollTop=scrolled.top;cards.scrollLeft=scrolled.left;
   $('.asm-foot').innerHTML=ui.foot(s);$('.asm-dock').innerHTML=ui.dock(s);
   $('.asm-legend').innerHTML=ui.legend(s);$('.pl-status').innerHTML=ui.status(s);
   if(options.scroll)(cards.querySelector('.active')||cards.querySelector('.ready'))?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
   if(hasFocus&&old){
     const current=Array.from(root.querySelectorAll('button')).find(b=>b.dataset.action===old&&b.dataset.id===oldId);
     current?.focus({preventScroll:true});
   }
   stage.update(s,options);dynamic(s);
 }
 function close(){if(modal.open)modal.close();}
 function show(id){
   if(move&&!paused)pausePlayback();
   if(inEngine)engine?.freeze();
   const [title,html]=inEngine&&id==='help'&&engine?engine.help():
     ui.dialog(id,inEngine||!data?{data:{}}:state());
   modal.querySelector('h2').textContent=title;modal.querySelector('.dialog-main').innerHTML=html;
   modal.showModal();
 }
 function halt(){
   clearTimeout(wait);cancelAnimationFrame(animation);cancelAnimationFrame(operation);
   wait=animation=operation=0;
 }
 function resetPlay(){
   halt();auto=false;paused=false;move=null;
 }
 function mode(id){
   close();resetPlay();preview=false;exploded=0;xray=false;board=false;
   if(id==='inspect'&&p.mode!=='inspect')former=p.mode;
   p.mode=id;save();link();render({home:true,scroll:true});
 }
 function inspect(id){
   if(move)return notice('完成或退回当前动作后再看零件。');
   selected=id;mode('inspect');
 }
 function clearDrag(){
   drag=null;$('.asm-float').hidden=true;root.classList.remove('asm-drag','drop-ok');
   if(suppress)setTimeout(()=>suppress=false,0);
 }
 function trigger(key,origin){
   const s=state();
   if(move)return notice('当前动作进行中，可按暂停或退回。');
   if(s.mode==='inspect'||s.mode==='operate'||preview||key===data.base)return inspect(key);
   if(s.history.includes(key))return inspect(key);
   if(!s.choices.includes(key))return wrong(key);
   start(key,origin);
 }
 function wrong(id){
   const first=state().step;
   if(!first)return;
   const msg=meta[id].name+' 还没轮到。先'+(p.mode==='build'?'装入':'拆下')+meta[first.key].name+'。'+meta[first.key].tip;
   const el=cards.querySelector('[data-id="'+id+'"]');
   if(el&&!reduce())el.animate([{transform:'translateX(0)'},{transform:'translateX(-4px)'},{transform:'translateX(4px)'},{transform:'translateX(0)'}],{duration:220});
   notice(msg);
 }
 function fly(origin,key){
   const pt=stage.dropCenter;
   if(!pt||!origin||reduce()||p.mode!=='build')return;
   const img=document.createElement('img');img.src=stage.thumb(key);
   img.className='asm-fly';root.append(img);
   const box=origin.getBoundingClientRect(),a=box.x+box.width/2,b=box.y+box.height/2;
   img.style.left=a+'px';img.style.top=b+'px';
   const motion=img.animate([
     {transform:'translate(-50%,-50%) scale(.78)',opacity:.8},
     {transform:`translate(${pt[0]-a-51}px,${pt[1]-b-33}px) scale(.95)`,opacity:1,offset:.86},
     {transform:`translate(${pt[0]-a-51}px,${pt[1]-b-33}px) scale(.6)`,opacity:0}
   ],{duration:320,easing:'cubic-bezier(.3,.1,.2,1)'});
   motion.onfinish=()=>img.remove();motion.oncancel=()=>img.remove();
 }
 function start(key,origin){
   if(!active||!data||move||preview)return;
   const s=state(),id=key||s.step?.key;
   if(!s.choices.includes(id))return;
   const step=data.steps.find(t=>t.key===id);
   clearTimeout(wait);wait=0;
   if(origin)fly(origin,id);
   selected=id;move={step,progress:0,rollback:false,undo:false};
   paused=false;
   render({scroll:true});
   play(origin&&!reduce()&&p.mode==='build'?260:0);
 }
 function play(delay=0){
   cancelAnimationFrame(animation);
   const thisMove=move;
   let last=performance.now()+delay;
   function frame(now){
     if(!active||paused||!move||thisMove!==move)return;
     const dt=clamp((now-last)*.001,0,1/15);
     if(now>=last)last=now;
     const delta=dt*speed/duration(move.step)*(move.rollback?-1:1);
     move.progress=clamp(move.progress+delta,0,1);
     paint();
     if(move.rollback?move.progress<=0:move.progress>=1)finish();
     else animation=requestAnimationFrame(frame);
   }
   animation=requestAnimationFrame(frame);
 }
 function finish(){
   if(!move)return;
   const {step,rollback,undo}=move;
   if(!rollback&&!undo)p[p.mode].push(step.key);
   if(rollback&&undo)p[p.mode].pop();
   $('[data-announce]').textContent=meta[step.key].name+(rollback?' 已退回':p.mode==='build'?' 已装入':' 已拆下');
   move=null;paused=false;save();
   const next=state();
   if(next.complete||rollback)auto=false;
   if(next.step)selected=next.step.key;
   render({frame:true,scroll:true,animated:true});
   if(auto)wait=setTimeout(()=>{if(auto&&!paused&&!move)start();},620);
 }
 function undo(){
   halt();auto=false;paused=false;
   if(move){move.rollback=true;}
   else{
     const id=p[p.mode].at(-1);if(!id)return;
     move={step:data.steps.find(t=>t.key===id),progress:1,rollback:true,undo:true};
   }
   render({frame:true,scroll:true,animated:true});play();
 }
 function pausePlayback(){
   if(!move&&!auto)return;
   paused=!paused;
   if(paused){cancelAnimationFrame(animation);clearTimeout(wait);}
   render();
   if(!paused){if(move)play();else if(auto)start();}
 }
 function toggleAuto(){
   if(auto){pausePlayback();return;}
   auto=true;if(move){paused=false;render();play();}else start();
 }

 function setOperation(value){
   if(Math.abs(p.value-value)>1e-8)turnDirection=value<p.value?1:-1;
   p.value=value;
   paint();
 }
 function transformOperation(target){
   const op=data.operation;
   const from=p.value,to=clamp(target,op.min,op.max);
   if(data.key==='vice'&&to!==target)notice('已按限位截停，本次移动 '+Math.abs(from-to).toFixed(2)+' mm，约 '+(Math.abs(from-to)/4).toFixed(2)+' 圈。');
   movingTo=to;cancelAnimationFrame(operation);
   const time=performance.now(),length=reduce()?0:Math.max(300,Math.abs(to-from)/op.delta*(data.key==='vice'?940:620));
   const change=now=>{
     const t=length?clamp((now-time)/length,0,1):1;
     setOperation(t===1?to:from+(to-from)*t*t*(3-2*t));
     if(t<1)operation=requestAnimationFrame(change);else{operation=0;save();}
   };
   operation=requestAnimationFrame(change);
 }
 // A direct turns-to-displacement control viewed from the square drive.
 // Advance by wrapped angular deltas so the pointer can cross ±π repeatedly.
 const wheel=$('.asm-wheel');
 let turning=null;
 // Use a single pivot for a continuous turn. Status text and the disabled
 // arrows can change size as the thread crosses the initial position.
 function angle(e,r){
   const x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
   return Math.hypot(x,y)<r.width*.08?null:Math.atan2(y,x);
 }
 wheel.addEventListener('pointerdown',e=>{
   if(turning||e.button!==0||!state().cut)return;
   e.preventDefault();cancelAnimationFrame(operation);operation=0;
   const r=wheel.getBoundingClientRect();
   turning={id:e.pointerId,r,a:angle(e,r)};wheel.setPointerCapture(e.pointerId);
 });
 wheel.addEventListener('pointermove',e=>{
   if(!turning||turning.id!==e.pointerId||!state().cut)return;
   const a=angle(e,turning.r),before=turning.a;
   turning.a=a;
   if(a==null||before==null)return;
   const {delta,min,max}=data.operation;
   const da=Math.atan2(Math.sin(a-before),Math.cos(a-before));
   setOperation(clamp(p.value-da*delta/(2*Math.PI),min,max));
 });
 wheel.addEventListener('lostpointercapture',()=>{turning=null;if(active)save();});
 wheel.addEventListener('keydown',e=>{
   if(!state().cut)return;
   const {delta,min,max}=data.operation;
   const base=operation?movingTo:p.value;
   const v=({ArrowLeft:base-delta,ArrowDown:base-delta,ArrowRight:base+delta,ArrowUp:base+delta,Home:min,End:max})[e.key];
   if(v!==undefined){e.preventDefault();transformOperation(v);}
 });

 async function open(key,gap){
   const t=++token;
   active=true;close();
   if(key==='leap1c'||(!key&&inEngine)){
     if(p&&data)save();
     resetPlay();clearDrag();stage?.stopFit();
     inEngine=true;
     root.dataset.mode='engine';root.dataset.kit='leap1c';
     root.classList.remove('asm-pending','asm-board','asm-preview','asm-busy','asm-section');
     $('.pl-body').hidden=true;$('.pl-status').hidden=true;$('.pl-toast').hidden=true;
     try{
       const {createEngine}=await import('../engine/lesson.js');
       if(!active||t!==token)return;
       engine??=createEngine(root,ui.modelsTabs({data:{key:'leap1c'}}));
       await engine.open();
       return;
     }catch(error){
       if(!active||t!==token)return;
       notice('飞机引擎暂未载入，稍后可重新打开。');
       key=data?.key||'vice';
     }
   }
   if(inEngine){
     engine?.pause();inEngine=false;
     $('.pl-body').hidden=false;$('.pl-status').hidden=false;
   }
   if(!Object.hasOwn(models,key))key=data?.key||'vice';
   stage??=makeStage();stage.resize();
   const requested=key==='vice'?undefined:
     clearances.includes(gap)?gap:(data?.key===key?data?.fit?.gap:stored(key)?.gap);
   const actual=key==='vice'?undefined:clearances.includes(requested)?requested:defaultGap(key);
   const asset=key+(actual?dimensions(key,actual).suffix:'');
   if(data?.key===key&&data.fit?.gap===actual){
     stage.resize();link();render({scroll:true});return;
   }
   if(p&&data)save();
   resetPlay();clearDrag();clearTimeout(toastTimer);$('.pl-toast').hidden=true;
   const el=$('.asm-loading');el.hidden=false;root.classList.add('asm-pending');
   try{
     const model=cache.get(asset)||await fetchAssembly(key,actual);
     if(t!==token||!active)return;
     cache.set(asset,model);
     data=model;stage.attach(model);
     p=restoreProgress(key,data.steps,stored(key));former='build';
     p.selected=stored(key)?.selected;
     if(p.mode==='inspect'&&!model.parts.has(p.selected))p.mode='build';
     trace=true;xray=false;preview=false;exploded=0;
     turnDirection=1;
     section=key==='vice'&&new URL(location.href).searchParams.get('cut')==='1';
     board=section&&new URL(location.href).searchParams.get('board')==='1';
     if(section)p.mode='operate';
     selected=(p.mode==='inspect'&&data.parts.has(p.selected))?p.selected:state().step?.key||data.base;
     link();render({home:true,scroll:true});
   }catch(e){
     notice('装配体读取失败。'+e.message);
     if(!data){el.textContent='打开失败，请刷新重试。'+e.message;throw e;}
     render();
   }finally{if(t===token){el.hidden=!!data;root.classList.remove('asm-pending');}}
 }
 function pause(){
   token++;active=false;halt();if(move||auto)paused=true;
   if(data&&p)save();
   close();clearDrag();stage?.stopFit();engine?.pause();
 }
 async function click(button){
   const {action:a,id,mode:k,desk}=button.dataset;
   switch(a){
     case 'old-vice':close();return drawing('vice');
     case 'desk':close();return desk==='print'?printing():drawing(desk);
     case 'home':case 'dismiss':close();break;
     case 'navigation':case 'help':case 'models':case 'gap-map':case 'intro':show(a);break;
     case 'fit-option':{
       const compare=!!button.closest('.asm-compare'),angle=p.value;
       const key=data.key,gap=Number(button.dataset.gap);
       await open(key,gap);
       if(!active||data.key!==key||data.fit?.gap!==gap)return;
       if(compare){
         p.mode='operate';p.value=angle;render();
       }else if(lessonMode())teach(Number(root.dataset.course)-1);
       save();show(compare?'gap-map':'intro');
       if(compare)modal.querySelector('[data-gap][aria-pressed=true]')?.focus({preventScroll:true});
       break;
     }
     case 'switch-model':return open(id);
     case 'mode':if(k==='inspect')selected=state().step?.key||selected;mode(k);break;
     case 'back-mode':if(lessonMode())teach(Number(root.dataset.course)-1);else mode(former);break;
     case 'part':trigger(id,button);break;
     case 'part-detail':inspect(id);break;
     case 'to-specimen':return printing({type:'specimen',diameter:data.fit.pin,gap:data.fit.gap});
     case 'print-tray':if(data.key!=='vice')return printing(tray(data));break;
     case 'print-part':if(data.key!=='vice')return printing(printable(data,selected));break;
     case 'place':start();break;
     case 'auto':toggleAuto();break;
     case 'pause':pausePlayback();break;
     case 'undo':undo();break;
     case 'reset':
       resetPlay();if(p[p.mode])p[p.mode]=[];p.value=data.operation.initial;
       xray=false;preview=false;exploded=0;selected=state().step?.key||data.base;
       save();render({home:true,scroll:true});break;
     case 'fit':stage.fit({home:true});break;
     case 'side':stage.fit({side:true});break;
     case 'focus':stage.fit({focusActive:true,animated:true});break;
     case 'in':case 'out':stage.zoom(a==='in'?1.25:.8);break;
     case 'trace':trace=!trace;render();break;
     case 'xray':xray=!xray;if(section){section=false;link();}render();break;
     case 'board':
       if(!section||data.key!=='vice'||p.mode!=='operate')break;
       board=!board;link();render();
       stage.resize();
       $(board?'.board-close':'.asm-enter-board')?.focus({preventScroll:true});
       break;
     case 'section':
       section=!section;xray=false;board=false;
       link();render({home:true,frame:true});break;
     case 'preview':
       if((move||auto)&&!paused)pausePlayback();
       preview=!preview;exploded=0;cancelAnimationFrame(operation);operation=0;
       render({frame:true,scroll:true,animated:true});break;
     case 'speed':speed=speed===1?.5:1;render();break;
     case 'op-home':transformOperation(data.operation.initial);break;
     case 'op-less':case 'op-more':transformOperation((operation?movingTo:p.value)+(a==='op-more'?1:-1)*data.operation.delta);break;
   }
 }
 root.addEventListener('click',e=>{
   if(suppress)return;
   const b=e.target.closest('[data-action]');
   if(b&&!b.disabled)click(b).catch(e=>notice(e.message));
   else if(e.target===modal){
     const box=modal.getBoundingClientRect();
     if(e.clientY<box.top||e.clientY>box.bottom||e.clientX<box.left||e.clientX>box.right)close();
   }
 });
 root.addEventListener('input',e=>{
   const name=e.target.dataset.asmRange;if(!name)return;
   const v=+e.target.value;
   if(name==='time'){
     const s=state();
     if(!s.step)return;
     halt();auto=false;paused=true;
     if(!move)move={step:s.step,rollback:false,progress:v,undo:false};
     move.progress=v;
     const current=state();$('.asm-foot').innerHTML=ui.foot(current);$('.asm-legend').innerHTML=ui.legend(current);
     const b=$('[data-action=auto]');if(b&&b.textContent!=='自动演示')b.textContent='自动演示';
     paint();
   }
   if(name==='operation'){cancelAnimationFrame(operation);operation=0;setOperation(v);}
   if(name==='exploded'){exploded=v;paint({frame:true});}
 });
 root.addEventListener('change',e=>{
   if(e.target.dataset.asmRange==='time'&&move){
     if(move.progress===1&&!move.rollback)finish();
     else if(move.progress===0){move.rollback=true;finish();}
     else render();
   }
   if(e.target.dataset.asmRange==='operation')save();
 });
 root.addEventListener('keydown',e=>{
   if(modal.open||!active)return;
   if(inEngine)return engine?.keydown(e);
   if(!data||!p)return;
   if(e.key==='Escape'){
     if(board){e.preventDefault();$('.board-close').click();}
     else if(drag)clearDrag();
     else if(preview)$('[data-action=preview]').click();
     else if(move&&!paused)pausePlayback();
   }
   if(e.code==='Space'&&!e.target.matches('button,input,a')){
     e.preventDefault();
     if(e.repeat)return;
     if(move||auto)pausePlayback();else if(!preview)start();
   }
 });
 cards.addEventListener('pointerdown',e=>{
   if(move||preview||p.mode!=='build'||e.button!==0||!e.isPrimary)return;
   const card=e.target.closest('.asm-piece');if(!card)return;
   const item=card.dataset.id;
   if(!state().choices.includes(item))return;
   drag={id:e.pointerId,item,x:e.clientX,y:e.clientY,active:false,card};
   card.setPointerCapture(e.pointerId);
 });
 cards.addEventListener('pointermove',e=>{
   if(!drag||e.pointerId!==drag.id)return;
   const el=$('.asm-float');
   if(!drag.active){
     if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return;
     drag.active=true;suppress=true;
     root.classList.add('asm-drag');el.hidden=false;
     el.innerHTML=`<img draggable="false" src="${stage.thumb(drag.item)}"><b>${meta[drag.item].name}</b>`;
     paint();stage.render();
   }
   el.style.left=e.clientX+'px';el.style.top=e.clientY+'px';
   root.classList.toggle('drop-ok',stage.hit(e.clientX,e.clientY));
 });
 function endDrag(e){
   if(!drag||drag.id!==e.pointerId)return;
   const {item,active:carrying,card}=drag;clearDrag();
   if(card.hasPointerCapture(e.pointerId))card.releasePointerCapture(e.pointerId);
   if(carrying){
     setTimeout(()=>suppress=false,0);
     if(e.type==='pointerup'&&stage.hit(e.clientX,e.clientY))trigger(item);
     else{paint();notice('本步还未装入。拖到蓝色圈内，或轻点卡片。');}
   }
 }
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])cards.addEventListener(ev,endDrag);
 document.addEventListener('visibilitychange',()=>{
   if(document.hidden&&active&&(auto||move)&&!paused)pausePlayback();
 });
 function teach(i){
   close();resetPlay();clearDrag();trace=true;xray=false;
   preview=i===0;exploded=preview?.64:0;
   p.mode=i===7?'operate':'build';
   if(i===7)p.value=37;
   selected=state().step?.key||data.base;
   render({home:true,scroll:true,frame:true});
   save();
 }
 return {open,pause,notice,current:()=>inEngine?'leap1c':data?.key,link,teach,lessonGap:()=>data?.fit?.gap,
   lessonState:()=>({inspect:p.mode==='inspect',installed:p.build?.length||0,preview}),redraw:()=>render()};
}
