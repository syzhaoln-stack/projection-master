import './studio.css';
import {icon} from '../print/icons.js';
import {sceneURL} from '../reading/chapter-link.js';
import {placementDrag} from './drag.js';
import {groups,initialState,setLink,needsSolid,assemblyStep} from './data.js';
import {createStage} from './stage.js';
import {shell,help} from './ui.js';
import {teaching,engineCard} from './tutor.js';

const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const chip=(color,label)=>`<span><i style="background:${color}"></i>${label}</span>`;

export function createEngine(root,tabs){
  const el=document.createElement('div');
  el.className='jet-lab';el.hidden=true;
  el.innerHTML=shell(tabs);root.appendChild(el);
  const $=q=>el.querySelector(q),all=q=>el.querySelectorAll(q),btn=a=>$(`[data-jet="${a}"]`);
  const wait=$('.jet-wait'),input=$('.jet-range input'),field=$('.jet-field');
  let stage,s,active=false,version=0,pending=null,hasPoint=false,frame=0,last=0,travel=null;
  const placeButton=$('.jet-placement [data-jet="place"]');
  const clearDrag=placementDrag(el,place,hint);
  function hint(text){$('.jet-caption').textContent=text;}
  function link(){
    if(!active||!s)return;
    history.replaceState(null,'',setLink(sceneURL(),s));
  }
  function caption(){
    if(s.join)return hint(groups[s.join]?'点蓝框部件，或拖到虚线圈内。':'已合拢六组部件，切到纵剖核对内部位置。');
    const html=s.view==='views'?hasPoint?'同一个表面点 · 橙点也标出被遮挡的位置':s.part?'点选中部件的表面，看同一点的投影':'点任一图的表面，在四张图里找同一点':
      s.overlay==='rotors'?chip('#039eab','低压转子')+chip('#eb7618','高压转子')+'<em>转速示意 1∶2</em>':
      s.overlay==='flow'?chip('#1888ec','外涵道')+chip('#00a78f','内涵道')+chip('#fa7217','热燃气'):
      s.solo?'拖动旋转部件，滚轮或双指缩放':
      s.view==='explode'?'拖动滑块，观察各组如何靠拢':
      s.view==='exterior'?'拖动旋转 · 双指或滚轮缩放':
      s.labels?'点编号定位 · 拖动旋转 · 滚轮缩放':'拖动旋转 · 双指或滚轮缩放';
    $('.jet-caption').innerHTML=html;
    btn('clearPoint').disabled=!hasPoint;
  }
  function updateRange(){
    const v=Math.round(s.spread*100);
    $('.jet-range output').textContent=v+'%';
    input.value=String(v);
    input.setAttribute('aria-valuetext','分开 '+v+'%');
    input.style.setProperty('--p',v+'%');
  }
  function playback(){
    if(s.join){
      const next=groups[s.join];
      placeButton.innerHTML=travel?icon('pause')+'暂停':next?
        (s.progress?'继续装入':'装入')+next.short:'看纵剖'+icon('next');
    }
    btn('play').innerHTML=s.playing?icon('pause')+'暂停':icon('play')+(s.overlay==='flow'?'播放':'运转');
    btn('speed').textContent=s.speed+'×';
    btn('spread').innerHTML=travel?icon('pause')+'暂停':icon('layers')+(s.spread>.5?'合拢':'分开');
  }
  function draw(){
    const view=s.view,views=view==='views',explode=view==='explode',cut=view==='section';
    const idx=groups.findIndex(g=>g.id===s.part);
    el.dataset.view=view;
    el.classList.toggle('jet-solo',s.solo);
    for(const b of all('[data-jet="view"]'))b.setAttribute('aria-pressed',String(b.dataset.value===view));
    for(const [i,b] of [...all('.jet-part')].entries()){
      b.setAttribute('aria-pressed',String(b.dataset.value===s.part));
      b.classList.toggle('placed',i<s.join);
      b.classList.toggle('to-place',!!s.join&&i===s.join);
      b.querySelector('small').textContent=i<s.join?'✓':'0'+(i+1);
    }
    $('.jet-placement').hidden=!s.join;
    $('.jet-count').textContent=`已装 ${s.join} / 6`;
    $('.jet-aside-top h2').textContent=s.join?'逐组装回':'六大部件';
    btn('undo').disabled=s.join<=1;
    btn('exercise').hidden=!explode||s.solo||!!s.join;
    $('.jet-continue').hidden=!!s.join;
    el.classList.toggle('jet-joining',!!s.join);
    for(const id of ['rotors','flow'])btn(id).setAttribute('aria-pressed',String(s.overlay===id));
    for(const id of ['axes','labels'])btn(id).setAttribute('aria-pressed',String(s.labels));
    btn('bare').setAttribute('aria-pressed',String(s.bare));
    btn('bare').innerHTML=icon('layers',16)+(s.bare?'装回短舱':'移除短舱');
    btn('labels').hidden=(!cut&&!explode)||s.solo||!!s.overlay||!!s.join;
    btn('bare').hidden=view!=='exterior'||s.solo;
    $('.jet-tools').hidden=views;
    $('.jet-motion').hidden=!cut||s.solo;
    $('.jet-playback').hidden=views||explode||s.solo;
    $('.jet-projection').hidden=!views;
    $('.jet-range').hidden=!explode||s.solo||!!s.join;
    $('.jet-dock').hidden=s.solo&&!views;
    btn('solo').hidden=idx===-1;
    btn('solo').innerHTML=icon(s.solo?'back':'goal')+(s.solo?'回到整体':'单独看');
    btn('all').hidden=!!s.join;
    btn('all').disabled=!s.part&&!s.solo&&!s.overlay&&!s.bare;
    const {title,goal,note,step}=teaching(s);
    $('.jet-kind').textContent=idx>=0?step:'观察任务';
    $('.jet-info h3').textContent=title;
    $('.jet-info p').textContent=goal;
    $('.jet-note').textContent=note;
    const next=idx<0?'从风扇开始':idx<groups.length-1?'下一个部件':views?'回看整机':'对照三视图';
    btn('next').innerHTML=next+icon('next');
    updateRange();playback();caption();
  }

  function stop(){
    cancelAnimationFrame(frame);frame=0;travel=null;last=0;
    if(s)s.playing=false;
  }
  function freeze(){
    if(!active||!s||(!s.playing&&!travel))return;
    stop();playback();if(s.join)caption();link();
  }
  function tick(now){
    frame=0;
    if(!active||!s||(!s.playing&&!travel))return;
    const dt=last?Math.min(.12,(now-last)/1000):0;
    last=now;
    if(travel){
      const f=Math.min(1,(now-travel.start)/travel.duration);
      const v=travel.from+(travel.to-travel.from)*f*f*(3-2*f);
      if(s.join){
        s.progress=v;
        if(f>=1)return join(s.join+1);
      }else{
        s.spread=v;
        if(f>=1){travel=null;playback();link();}
        updateRange();
      }
    }else s.time+=dt*s.speed;
    stage.tick();
    if(travel||s.playing)frame=requestAnimationFrame(tick);
  }
  function animate(){
    playback();last=0;
    if(!frame)frame=requestAnimationFrame(tick);
  }

  // A failed second download keeps the already usable cutaway intact. An
  // out-of-date request may fill the cache, but must never change the lesson.
  async function show(next,options={}){
    const request=++version;
    stop();clearDrag();pending={next,options};
    wait.hidden=false;wait.querySelector('span').textContent=needsSolid(next)?'正在载入整机…':'正在载入纵剖模型…';
    btn('retry').hidden=true;
    $('.jet-continue').hidden=!s;
    el.setAttribute('aria-busy','true');
    try{
      stage??=createStage(field,pick);
      const jobs=[stage.ensure()];
      if(needsSolid(next))jobs.push(stage.ensure(true));
      await Promise.all(jobs);
      if(!active||version!==request)return;
      const reset=options.home||!s||s.view!==next.view||s.solo!==next.solo||(next.solo&&s.part!==next.part);
      const clear=reset||s.part!==next.part;
      if(clear)hasPoint=false;
      s=next;
      $('.jet-continue').hidden=false;
      if(reset)el.scrollTop=0;
      draw();stage.update(s,{home:reset,clear});
      pending=null;wait.hidden=true;link();
      if(s.playing)animate();
    }catch(err){
      if(!active||version!==request)return;
      console.warn('LEAP-1C',err);
      wait.querySelector('span').textContent='未能载入模型，请检查网络或浏览器的三维显示支持。';
      btn('retry').hidden=false;
    }finally{
      if(version===request)el.setAttribute('aria-busy','false');
    }
  }
  const change=(patch,options)=>show({...s,playing:false,...patch},options);
  function pick(part,marked=false){
    if(!active||!s||pending)return;
    if(part===null){hasPoint=marked;caption();return;}
    if(s.join){
      if(travel||!groups[s.join])return;
      if(part===s.part)return place();
      return hint('先装蓝框里的'+groups[s.join].name+'，再看其他部件。');
    }
    return change({part,overlay:''});
  }
  function choose(view){
    return change({view,overlay:'',bare:false,join:0,progress:0,part:s.join?'':s.part,
      spread:view==='explode'&&(s.view!=='explode'||s.join)?1:s.spread,labels:true},{home:true});
  }
  function join(n){
    return change(assemblyStep(n),{home:!s.join||!n});
  }
  function place(){
    if(!active||!s?.join||pending)return;
    if(travel)return freeze();
    if(s.join===groups.length)return choose('section');
    if(reduced())return join(s.join+1);
    travel={from:s.progress,to:1,start:performance.now(),duration:Math.max(260,(1-s.progress)*1100)};
    hint('正在装入'+groups[s.join].name+'…');
    animate();
  }
  function toggleSpread(){
    if(travel)return freeze();
    const to=s.spread>.5?0:1;
    if(reduced()){
      s.spread=to;stage.tick();updateRange();playback();link();return;
    }
    travel={from:s.spread,to,start:performance.now(),duration:Math.max(640,2000*Math.abs(s.spread-to))};
    animate();
  }
  function run(step){
    if(s.playing&&!step)return freeze();
    if(step)freeze();
    const overlay=s.view==='section'&&!s.overlay?'rotors':s.overlay;
    const state={playing:!step,time:s.time+(step?.2:0),overlay};
    if(overlay!==s.overlay)return change({...state,part:''});
    Object.assign(s,state);
    if(step)stage.tick();else animate();
  }

  function action(id,value){
    if(id==='retry'&&pending)return show(pending.next,pending.options);
    if(id==='view'&&!s)return show(initialState(new URLSearchParams({view:value})),{home:true});
    if(!active||!s)return;
    if(id==='view')return choose(value);
    if(pending&&id!=='all')return;
    switch(id){
      case 'part':return pick(value);
      case 'exercise':return join(1);
      case 'undo':return join(Math.max(1,s.join-1));
      case 'place':return place();
      case 'leave':return join(0);
      case 'next':{
        const idx=groups.findIndex(g=>g.id===s.part);
        if(idx===groups.length-1)return change({view:s.view==='views'?'section':'views',solo:false,
          part:s.view==='views'?'':s.part,bare:false,overlay:'',labels:true},{home:true});
        return pick(groups[idx+1].id);
      }
      case 'all':return change({part:'',overlay:'',solo:false,bare:false},{home:true});
      case 'solo':return change({solo:!s.solo,overlay:''});
      case 'labels':case 'axes':return change({labels:!s.labels});
      case 'bare':return change({bare:!s.bare});
      case 'rotors':case 'flow':{
        const overlay=s.overlay===id?'':id;
        return change({overlay,part:'',playing:!!overlay&&!reduced()},{home:true});
      }
      case 'play':return run(false);
      case 'step':return run(true);
      case 'spread':return toggleSpread();
      case 'speed':s.speed=s.speed===1?.5:s.speed===.5?.25:1;return playback();
      case 'in':return stage.zoom(1.22);
      case 'out':return stage.zoom(1/1.22);
      case 'inlet':return stage.home([-1,0,0]);
      case 'side':return stage.home([0,0,1]);
      case 'home':return stage.home();
      case 'clearPoint':stage.clearPoint();hasPoint=false;return caption();
    }
  }
  el.addEventListener('click',e=>{
    const b=e.target.closest('button[data-jet]');
    if(b&&!b.disabled)action(b.dataset.jet,b.dataset.value);
  });
  input.addEventListener('input',()=>{
    if(!s||s.view!=='explode'||pending)return;
    stop();s.spread=+input.value/100;
    updateRange();playback();stage.tick();link();
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)freeze();});
  function keydown(e){
    if(!s||pending||e.repeat)return;
    if(e.key==='Escape'){
      if(s.playing||travel)freeze();
      else if(s.join)join(0);
      else if(hasPoint)action('clearPoint');
      else if(s.solo)action('solo');
      else action('all');
    }
    if(e.target.closest('button,a,input,select,textarea')||e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==='ArrowRight'&&!s.solo&&['section','exterior'].includes(s.view)){
      e.preventDefault();return run(true);
    }
    if(e.key==='Home'&&s.view!=='views'){e.preventDefault();return stage.home();}
    if(e.code==='Space'&&!s.solo&&s.view!=='views'){
      e.preventDefault();action(s.join?'place':s.view==='explode'?'spread':'play');
    }
  }
  function open(){
    active=true;el.hidden=false;
    const q=new URLSearchParams(location.search);
    return show(q.get('kit')==='leap1c'||!s?initialState(q):{...s,playing:false},{home:true});
  }
  function pause(){
    active=false;version++;stop();clearDrag();stage?.suspend();el.hidden=true;
  }
  return {open,pause,freeze,link,help,keydown,
    card:()=>s&&active&&!pending?engineCard(s,stage,hasPoint):null};
}
