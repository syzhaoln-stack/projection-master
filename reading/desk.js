import {sceneURL} from './chapter-link.js';
import {icon} from '../print/icons.js';
import {COMPOUND_LESSONS} from '../compound-projection-lessons.js';
import {bracketComparison,bracketLessons} from './bracket-lesson.js';
import {plans,planFor} from './bracket.js';
import {compoundModels,loadReference,referenceFor} from './reference.js';
import {construction,modelLessons,hints} from './lessons.js';
import {createSheet} from './sheet.js';
import {createStudyScene} from './scene.js';
import {views,names} from './projection.js';
import {createDrill,attempt,prompt} from './locate-point.js';
import {constructionSection,selectSection} from './construction-section.js';
import {nextCut,remainingWall} from './cut-plan.js';
import {createWorkshop} from './cut-workshop.js';
import {faceBook,explainSurface} from './face-map.js';
import {studySet,namePick} from './face-lessons.js';
import './desk.css';
import './study-faces.css';
import './quiz.css';
import './bracket.css';
import './cut-workshop.css';
import './small-study.css';
import {positionTask,trackChoice,practiceReport} from './practice.js';
import {registerTutor,visible} from '../tutor/registry.js';
import {readingCard} from './tutor.js';

const navChapters={4:'截切体',5:'组合体',7:'零件表达',10:'装配接口',13:'AI 辅助制图'};
const keyFor=id=>Object.keys(compoundModels).find(key=>compoundModels[key]===id);
const tool=(action,caption,ico='',value='',selected=false,label=caption)=>
  `<button type="button" data-r="${action}" data-v="${value}" title="${label}" aria-label="${label}" class="${selected?'is-on':''}">${ico?icon(ico,16):''}${caption?'<span>'+caption+'</span>':''}</button>`;
const next=(fn)=>new Promise((resolve,reject)=>requestAnimationFrame(()=>{try{resolve(fn());}catch(e){reject(e);}}));
const sleepFrame=()=>new Promise(resolve=>setTimeout(resolve,42));
const sheetTitle={length:'长对正',height:'高平齐',width:'宽相等'};
const laws={
  length:'主视和俯视共用长度方向。看 P 是否在同一竖线上。',
  height:'主视和左视共用高度方向。看 P 是否在同一水平线上。',
  width:'从俯视图的 P 向右走，碰到 45° 线后向上转，找到左视图的 P。'
};
const viewButtons=()=>['iso',...views].map(v=>tool('match',v==='iso'?'立体':names[v].slice(0,2),'',v,false,v==='iso'?'恢复立体视角':'正对'+names[v])).join('');
const layout=`<nav class="rd-nav" aria-label="选择教材案例"></nav>
  <div class="rd-study">
    <section class="rd-space">
      <div class="rd-top"><div class="rd-info"></div>
        <div class="rd-views">${viewButtons()}</div>
      </div>
      <div class="rd-canvas"><span class="rd-point" hidden><b>P</b></span><div class="rd-bearing"></div></div>
      <div class="rd-zoom">${tool('match','','home','iso',false,'复位视角')}${tool('zoom','','plus','1',false,'放大实体')}${tool('zoom','','minus','-1',false,'缩小实体')}</div>
      <div class="rd-selection"></div>
    </section>
    <section class="rd-paper">
      <div class="rd-position"></div><div class="rd-tools"></div>
      <div class="rd-sheet"><svg role="img" aria-label="同一实体的第一角三视图。点击棱线可定位到模型。"></svg><div class="rd-view-buttons"></div></div>
      <div class="rd-navline"></div>
    </section>
  </div>
  <section class="rd-lesson" aria-label="本步任务"></section>
  <div class="rd-wait" role="status" hidden>正在核对实体和三视图…</div>
  <div class="rd-toast" role="status" hidden></div>
  <dialog class="rd-help" aria-labelledby="rd-help-title">
    <header><strong id="rd-help-title">怎样读这三张图</strong>${tool('dismiss','','close','',false,'关闭')}</header>
    <div class="rd-intro">
      <div class="rd-planes"><b>V　主视图<br><small>从前往后看</small></b><b>W　左视图<br><small>从左往右看</small></b><b>H　俯视图<br><small>从上往下看</small></b><em>第一角画法</em></div>
      <p>点图名，实体会正对这张图。点图名旁的放大键可单独看一张。</p>
      <details name="rd-topic" data-topic="face"><summary>怎样找到同一个面？</summary>
        <p>点实体的面或图中轮廓的内部。看绿色标记，它在三张图中可能是面，也可能积聚成线。浅绿部分被挡住了。</p>
        <p>点“换个面”看下一处。例 5-1 和例 5-6 还可以从一个面切换到它所属的整块构件。</p>
      </details>
      <details name="rd-topic" data-topic="cut"><summary>怎样移动切刀？</summary>
        <p>从切除前一步点“移动切刀”。拖黄色手柄或图中的黄区。用滑杆微调，或点数字输入，按回车确认。虚线框表示切刀，黄色表示待切材料。</p>
        <p>点“看切后”检查新面。可以回去“继续调刀”，也可以“确认切除”。取消会保留原来的形体。</p>
      </details>
      <details name="rd-topic" data-topic="point"><summary>怎样从两张图找到第三张图上的 P 点？</summary>
        <p>点棱线，橙色标出它投到哪里。点同一个面两次或点“取点”放置 P。实心点可见，空心点被挡住，可见性由三角网格估算。</p>
        <p>点“找 P 点”，对照另外两张图，在蓝框里点出 P 的位置。方向键可移动，按住 Shift 微调，回车核对。</p>
      </details>
      <details name="rd-topic" data-topic="ink"><summary>实线、虚线和点画线怎样区分？</summary>
        <div class="rd-lines"><b></b>粗实线　可见轮廓<b></b>细虚线　被挡住的棱或轮廓<b></b>细点画线　中心或对称位置</div>
        <p>读轮廓时看黑色图线，颜色和辅助线用于追踪投影关系。</p>
      </details>
      <p class="rd-more-tools"></p>
    </div>
    <footer><a class="rd-instruction-film" target="_blank" rel="noopener" href="./course/index.html?film=projection">${icon('play',16)}<span>看操作演示</span></a>${tool('dismiss','开始观察','check')}</footer>
  </dialog>`;

export function createReadingDesk(adapter){
  const {compound,chooseModel,getMode,modelId,modelSource}=adapter;
  const catalog=[...adapter.catalog,...plans];
  const node=id=>document.getElementById(id);
  const root=document.createElement('section');
  root.id='read-desk';root.hidden=true;root.setAttribute('aria-label','教材读图导读');
  root.innerHTML=layout;
  document.body.append(root);
  const toggle=document.createElement('button');
  toggle.id='study-toggle';toggle.type='button';toggle.hidden=true;
  node('workflow-toggle').before(toggle);
  const $=sel=>root.querySelector(sel),modal=$('dialog');
  const compareBracket=bracketComparison(root,async p=>{
    if(p.id!==caseId)await load(p.id);
  },p=>{if(active&&caseId===p.id&&state.source?.key===p.id)node('open-print').click();});
  const query=new URLSearchParams(location.search);
  const quizRoot=node('quiz-overlay'),quizSlot=document.createComment('space practice');
  quizRoot.before(quizSlot);
  trackChoice(root);
  let exam=null;
  let guided=query.get('view')!=='free'&&!query.has('gallery');
  let fromLab='';
  let active=false,session=0,chapterMode=false,caseId='',number=0,scene,toastTimer;
  let item,tasks,custom=false,practice=false,answer=null,revealed=false,alternate=false,variants=[],which=0;
  const sheet=createSheet($('.rd-sheet'),pickDrawing,toggleFocus);
  const state={source:null,selection:null,surface:null,active:'',focus:'',guides:'all',hidden:true,strike:false,practice:false};
  const locate=id=>catalog.find(entry=>entry.id===id);
  const available=()=>['compound','explore'].includes(getMode());
  const isOpen=()=>active&&!root.hidden;
  registerTutor(()=>{
    if(!isOpen()||exam||!item||!visible(root))return;
    return readingCard({root,scene,state,part:locate(caseId),number,item,count:tasks.length,
      chapterMode,custom,practice,answer,revealed,next:state.source&&!state.cut?pendingCut():null});
  },{priority:25});
  const workshop=createWorkshop({root,scene:()=>scene,sheet,state,tool,compound,notice,setLink,
    returnToBook(){
      if(fromLab==='cut')return restoreLab();
      scene.highlight(state.surface||state.selection);
      if(state.surface)scene.presentFace(state.surface);else scene.orient();
      paper();renderTask();setLink();
    },
    async advanceCut(draft){
      const pending=load(caseId,draft.nextIndex,true);
      const ticket=session;
      await pending;
      if(!isOpen()||ticket!==session||!state.source)return;
      if(draft.patch){
        scene.aimed(draft.direction);
        scene.presentFace(draft.patch);
        select([draft.patch]);
        if(remainingWall(draft.id,draft.values)?.warning)notice('内外圆相切，最薄处 0 mm。点“撤销上一孔”可重新定位。');
      }
    }});
  function pendingCut(){
    if(!chapterMode||practice||exam||!state.source||state.drill)return null;
    return nextCut(compound.getLesson(),compound.getState());
  }
  function previousStep(){
    if(chapterMode&&caseId==='textbook51'&&number===3&&!practice){
       const ids=compound.getState().appliedCutters;
       if(ids.length>1){
         compound.restoreTeachingHoles(ids.slice(0,-1));
         return load(caseId,3,true);
       }
    }
    return move(number-1);
  }
  function fitTop(){root.style.setProperty('--read-top',node('appbar').getBoundingClientRect().bottom+'px');}
  new ResizeObserver(fitTop).observe(node('appbar'));
  function notice(message){
    const el=$('.rd-toast');el.textContent=message;el.hidden=false;
    clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,3600);
  }
  function modeLabel(){
    toggle.hidden=!available();
    if(active&&getMode()==='compound'){
      toggle.innerHTML=icon('layers',16)+'跟着做';
      toggle.title='从当前步骤动手构形，查看刀具和参数';
      $('.rd-more-tools').textContent='点右上角“跟着做”，从当前步骤动手叠加或切除。再点“读图引导”回这里核对。';
      return;
    }
    $('.rd-more-tools').textContent='需要改参数或展开投影面时，进入右上角的“自由实验”。';
    if(active&&getMode()==='explore'&&planFor(caseId)){
      $('.rd-more-tools').textContent='点右上角“对照方案”，把三种耳板支座按相同比例排在一起。';
      toggle.innerHTML=icon('compare',16)+'对照方案';toggle.title='按相同比例比较 A、B、C 和理论质量';return;
    }
    toggle.innerHTML=icon(active?'settings':'views',15)+(active?'自由实验':'读图引导');
    toggle.title=active?'查看参数、投影展开和更多工具':'回到读图引导';
  }
  function setVisible(on){
    if(!on&&exam){
      quizSlot.after(quizRoot);exam=null;
      root.classList.remove('rd-exam','rd-blind','rd-marked','rd-hinting','rd-summary');
      state.strike=false;state.hidden=true;state.practice=practice;
      $('.rd-sheet').removeAttribute('data-measure');
      state.source=null;
    }
    if(!on){workshop.release();state.drill=null;root.classList.remove('rd-placing','rd-enlarge');}
    active=on;root.hidden=!on;
    document.body.classList.toggle('reading-now',on);
    for(const name of ['workspace','ribbon','statusbar']){
      const target=node(name);
      if(target){target.inert=on||name==='ribbon'&&getMode()==='quiz';}
    }
    modeLabel();
    if(!on){session++;if(modal.open)modal.close();if(compareBracket.detail.open)compareBracket.detail.close();if(compareBracket.modal.open)compareBracket.modal.close();adapter.resize();}
    else{
      fitTop();
      if(!scene)scene=createStudyScene($('.rd-canvas'),inspectPick);
      scene.resize();
    }
  }
  function setLink(){
    if(!available()||document.documentElement.matches('.printing,.assembling'))return;
    const u=sceneURL();u.searchParams.set('mode',getMode());
    const freeLab=!active&&getMode()==='compound';
    const model=freeLab?compoundModels[compound.getLesson().id]:caseId;
    const index=freeLab?compound.getState().stageIndex:number;
    if(model&&locate(model)){
      u.searchParams.set('model',model);
      u.searchParams.set('stage',index+1);
    }
    if(!active){
      u.searchParams.set('view','free');
      if(freeLab&&new URLSearchParams(location.search).get('guides')==='1')u.searchParams.set('guides','1');
    }
    else if(state.cut)u.searchParams.set('cut','1');
    else if(state.surface){
      const n=faceList.findIndex(row=>row.group===state.surface.group);
      if(n>=0){
        u.searchParams.set('face',n+1);
        if(state.surface.kind==='feature')u.searchParams.set('part','1');
      }
    }
    if((freeLab||chapterMode)&&model==='textbook51'&&index===3){
      // Historically stage=4 with no extra fields was the complete solid.
      // Distinguish an explicit zero from this default and keep the undo order.
      const {appliedCutters:ids,activeCutterId}=compound.getState();
      const canonical=compound.getLesson().stages[3].appliedCutters;
      if(ids.join()!==canonical.join())u.searchParams.set('holes',ids.join(',')||'none');
      const pending=canonical.filter(id=>!ids.includes(id));
      if(pending.includes(activeCutterId)&&activeCutterId!==pending[0])u.searchParams.set('tool',activeCutterId);
    }
    if(active&&fromLab&&(state.cut||state.surface))u.searchParams.set('from','free');
    if(active&&state.drill?.link)u.searchParams.set('task',state.drill.target);
    if(u.href!==location.href)history.replaceState(null,'',u);
  }
  compound.onStudyProgress(()=>{
    if(!active&&!guided&&getMode()==='compound')setLink();
  });
  function tabs(){
    const m=locate(caseId);
    modeLabel();
    const keys=chapterMode?COMPOUND_LESSONS.map(t=>compoundModels[t.id]):catalog.filter(x=>x.chapter===m.chapter).map(x=>x.id);
    const chapters=chapterMode?`<strong>第 5 章 <small>· 构形过程</small></strong>`:
      Object.entries(navChapters).map(([n,label])=>tool('chapter','第 '+n+' 章','',''+n,Number(n)===Number(m.chapter),'第 '+n+' 章 '+label)).join('');
    const tab=key=>{
      const row=locate(key),entry=COMPOUND_LESSONS.find(x=>x.id===keyFor(key));
      return tool('model',chapterMode?entry.label+'　'+entry.shortTitle:row.code?'方案 '+row.code:row.name,'',key,key===caseId,row.figure+' '+row.name);
    };
    $('.rd-nav').innerHTML=`<div class="rd-chapters">${chapters}</div>${chapterMode?'':`<select class="rd-mobile-chapter" aria-label="选择章节">${Object.entries(navChapters).map(([n,label])=>`<option value="${n}" ${+n===+m.chapter?'selected':''}>第 ${n} 章</option>`).join('')}</select>`}<i></i>
      <div class="rd-examples">${keys.map(tab).join('')}${!chapterMode&&+m.chapter===10?tool('engine','飞机引擎','external','',false,'打开 LEAP-1C 飞机引擎装配实验'):''}</div><span></span>
      ${tool('help','读图说明','help')}`;
    for(const sel of ['.rd-chapters .is-on','.rd-examples .is-on'])$(sel)?.scrollIntoView({block:'nearest',inline:'nearest'});
    if(chapterMode)for(const b of $('.rd-examples').children){
      const span=document.createElement('small');span.textContent=b.textContent.split('　')[0];b.append(span);
    }
    const holes=chapterMode&&caseId==='textbook51'&&number===3?compound.getState().appliedCutters:null;
    const partway=holes&&holes.length<3;
    $('.rd-info').innerHTML=`<small>${m.figure}${partway?' · 已切通 '+holes.length+'/3 个孔':custom?' · 改参副本':''}</small><h1>${m.name}</h1>`;
  }
  function startDrill(view,link=false){
    if(!state.selection||!state.source||exam)return;
    const prev=state.drill?.before||{focus:state.focus,guides:state.guides,active:state.active};
    const target=views.includes(view)?view:'side';
    state.drill={...createDrill(target),before:prev,link:state.drill?.link||link,large:state.drill?.large||false};
    state.guides='off';state.focus='';state.active=target;
    paper();setLink();
    $('.rd-sheet svg').focus({preventScroll:true});
  }
  function closeDrill(){
    if(!state.drill)return;
    Object.assign(state,state.drill.before);state.drill=null;paper();renderTask();setLink();
  }
  function checkDrill(demo=false){
    const d=state.drill;
    if(!d||d.done)return;
    if(demo){d.done='demo';}
    else{
      if(!d.guess){notice('在蓝框内点出你判断的位置。');return;}
      d.result=attempt(d,state.selection.point);
      if(d.result.ok)d.done='ok';
      else{
        d.checked=true;d.mistakes++;
        // Keep the first attempt visible. At the next check isolate just
        // the coordinate with the larger error. A guide is always optional.
        if(d.mistakes>1)d.hint=d.result.wrong;
        else if(d.hint!==d.result.wrong)d.hint='';
      }
    }
    if(d.done)state.guides='all';
    paper();
  }
  function drillTools(){
    const d=state.drill,p=prompt(d);
    const key=tool;
    $('.rd-selection').innerHTML='<div><i></i><b>已锁定 P 点</b><small>● 可见　○ 被遮挡</small></div>';
    $('.rd-tools').innerHTML=`<strong>找 P 点</strong>${key('enlarge',d.large?'显示实体':'收起实体',d.large?'shrink':'full')}<i></i>${views.map(v=>key('drill',names[v],'',v,d.target===v)).join('')}`;
    $('.rd-navline').innerHTML=d.done?`<b>${d.done==='ok'?'已对准 P 点':'比较十字与 P 点'}</b>${key('drill','再试一次','rotate',d.target)}`:
      `<em>单看一条辅助线</em><div>${p.options.map(([k,label])=>tool('line',label,'',k,d.hint===k)).join('')}</div>`;
    $('.rd-lesson').innerHTML=`<div class="rd-instruction" aria-live="polite"><div class="rd-explain">
      <strong>${p.title}</strong><p>${p.line}</p></div></div>
      <div class="rd-steps">${key('stop-drill','回到读图','back')}
       ${d.done?key('drill','换一张','rotate',views[(views.indexOf(d.target)+1)%3]):
        (d.mistakes>1?key('worked','看作法'):'')+('<button type="button" data-r="verify" '+(d.guess?'':'disabled')+'>核对位置</button>')}
      </div>`;
  }
  let faceList=[],lastBook,lastRow;
  function faceGroups(){
    const book=faceBook(state.source?.renderMesh?.faces);
    const row=[caseId,number,chapterMode,custom].join('.');
    if(book!==lastBook||row!==lastRow){
      lastBook=book;lastRow=row;
      faceList=custom?[]:studySet(book,caseId,number,chapterMode);
    }
    return book;
  }
  function recommendFace(rank=0){
    if(!state.source||state.drill||practice||exam)return;
    const book=faceGroups();
    if(!book)return;
    const list=faceList.length?faceList:book.groups.filter(g=>!!g.normal).sort((a,b)=>b.area-a.area).map(group=>({group}));
    if(!list.length)return;
    const from=state.surface?list.findIndex(f=>f.group===state.surface.group):-1;
    const row=list[rank>0&&rank<=list.length?rank-1:(from+1)%list.length];
    const point=row.point||row.group.point;
    const face={...book.select(row.group),point};
    state.focus='';state.active='';
    scene.presentFace(face);
    select([face]);
  }
  function partForFace(){
    return constructionSection(caseId,state.surface,number,chapterMode);
  }
  function toggleSection(){
    const face=state.surface;
    if(face?.original)return select([face.original]);
    const piece=partForFace();
    if(!piece)return;
    const hit=selectSection(state.source.renderMesh.faces,piece,face);
    if(hit)select([hit]);
  }
  function surfaceTools(){
    const h=state.surface;
    const two=(faceList.length||lastBook?.groups.length)>1;
    const part=partForFace();
    $('.rd-selection').innerHTML=`<div class="rd-selected-name"><i></i><b>${h.name}</b></div>
      ${two?tool('face-next','换个面','rotate'):''}
      ${h.original?tool('part','看'+h.original.name,'layers'):part?tool('part',part.button,'layers'):''}
      ${!h.original?tool('face-point','取点','pin','',false,'在选中面上取 P 点'):''}
      ${tool('face-exit','','close','',false,fromLab==='face'?'回到跟着做':'回到本步棱线')}`;
    $('.rd-navline').innerHTML=`<p class="face-trace"><span>点实体或图内换面</span><span>点图名，转到对应视角</span></p>`;
  }
  function exitFace(){
    if(fromLab==='face')return restoreLab();
    state.guides='all';
    if(custom)select([]);else showTarget();
  }
  function inspectPick(hits){
    if(!state.source||state.drill||state.cut)return;
    const first=hits[0];
    if(first?.kind==='face'){
      if(exam||practice)return select([{kind:'point',point:first.point}]);
      if(!state.surface?.original&&state.surface?.group===first.group&&first.point){
        // A second tap on the face places P at the new tap, useful on touch.
        return select([{kind:'point',point:first.point}]);
      }
    }
    select(hits);
  }
  function paper(){
    if(state.cut)return workshop.paper();
    state.evidence=!exam&&practice&&answer!==null&&item?.name==='四孔分布'?'flange':'';
    root.classList.toggle('rd-placing',!!state.drill);
    root.classList.toggle('rd-enlarge',!!state.drill?.large);
    root.classList.toggle('rd-has-face',!!state.surface);
    $('.rd-canvas').dataset.inspect=state.surface?'face':'auto';
    scene?.emphasize(state.strike);
    sheet.refresh(state);
    if(state.drill){drillTools();return;}
    $('.rd-tools').innerHTML=`<strong>${state.focus?names[state.focus]:'第一角画法'}</strong>
      <span>${state.focus?'单图放大':'三图同尺度'}</span><i></i>
      ${state.focus?tool('focus','三图对照','shrink',state.focus):
        tool('clean',state.selection||state.surface?'净图':'看标记','eye','',!state.selection&&!state.surface,'切换图样与本步标记')}
      ${tool('hide','虚线','','',state.hidden,'显示或隐藏虚线')}
      ${tool('thick','加粗','','',state.strike,'同时加粗模型特征边和三视图图线')}
      ${!exam&&!practice&&(state.selection||state.surface)&&!state.focus?tool('drill','找 P 点','goal','side',false,'对照主视图和俯视图，在左视图里点出 P 的位置'):''}`;
    if(state.surface){surfaceTools();return;}
    const tag=state.focus?names[state.focus]+' · '+{front:'从前向后，看长和高',side:'从左向右，看宽和高',top:'从上向下，看长和宽'}[state.focus]:'';
    $('.rd-navline').innerHTML=state.focus?tag+'　'+tool('match','正对这张图','goal',state.focus):
      `<div>${Object.entries(sheetTitle).map(([k,v])=>tool('law',v,'',k,state.guides===k,laws[k])).join('')}</div>${tool('lines',state.guides==='all'?'隐藏辅助':'辅助线','','all')}`;
    const sel=state.selection,compare=!exam&&item?.name==='三个贯穿孔'&&!custom;
    const faceAction=!practice&&!exam&&faceGroups()?tool('face','看面投影','layers','',false,'选中本步的面，查看它在三视图中的投影'):'';
    const badge=sel?.kind==='edge'?'点实体可换面或棱':'● 可见　○ 被遮挡';
    $('.rd-selection').innerHTML=sel?
      `${faceAction}<div><i></i><b>${sel.kind==='edge'?'棱上 P 点':'表面取点 P'}</b><small>${variants.length>1?'此处重合 '+(which+1)+' / '+variants.length:badge}</small></div>
      ${compare?tool('compare',alternate?'看底板孔':'看中心孔','rotate'):''}
      ${variants.length>1?tool('variant','换一条','rotate'):''}
      ${!custom&&!exam&&variants.length<2&&!compare?tool('locate','定位本步','goal'):''}
      ${tool('clear','','close','',false,'清除选择')}`:
      `${faceAction}<span>点实体或图线，查看三面投影</span>${!custom&&!exam?tool('locate','定位本步','goal'):''}`;
  }
  function select(hits){
    if(!state.source||state.drill)return;
    const hadFace=!!state.surface;
    if(hits[0]?.kind==='face'||hits[0]?.kind==='feature'){
      faceGroups();variants=[];which=0;alternate=false;
      state.selection=null;
      state.surface=scene.highlight(hits[0].name?hits[0]:namePick(hits[0],faceList));
      paper();renderTask();setLink();return;
    }
    if(hadFace)fromLab='';
    state.surface=null;
    variants=hits;which=0;
    alternate=Boolean(hits[0]?.alternate);
    state.selection=scene.highlight(hits[0]||null);paper();
    if(hadFace){renderTask();setLink();}
  }
  function pickDrawing(view,q,radius,mode){
    if(!state.source)return;
    if(state.drill){
      if(!view){notice('请在'+names[state.drill.target]+'的蓝框内点选。');return;}
      Object.assign(state.drill,{guess:q,radius,checked:false});
      paper();return;
    }
    const hits=scene.pickDrawing(view,q,radius,mode);
    if(!hits.length){notice('此处没有可取的实体。请点选图线或实体表面。');return;}
    state.active=view;inspectPick(hits);
  }
  function toggleFocus(view){
    if(state.drill)return;
    state.focus=state.focus?'':view;
    paper();
  }
  function introduce(){
    if(custom||(practice&&planFor(caseId)))select([]);else showTarget();
  }
  function showTarget(other=false){
    if(!item||custom||!state.source)return;
    const hit=scene.mark(other?[0,-16,26]:item.point);
    if(hit)hit.alternate=other;
    state.active=other?'front':item.view;
    select(hit&&hit.distance<.16?[hit]:[]);
  }
  function beginExam(question,index,total){
    if(getMode()!=='quiz'||!locate(question.modelId)||!modelSource(question.modelId))return;
    ++session;
    const source=modelSource(question.modelId),part=locate(question.modelId);
    const alt=['textbook-flange-counterbore','textbook-valve-stepped-bore','textbook-keyway-blind','textbook-slot-tongue-width'].includes(question.id);
    exam={question,index,total,show:alt?1:0};
    item=modelLessons[question.modelId][exam.show];custom=false;
    setVisible(true);
    root.classList.add('rd-exam');
    root.classList.remove('rd-marked','rd-hinting','rd-summary');
    root.classList.toggle('rd-blind',question.id==='textbook-flange-first-angle');
    positionTask(root,question,source.projections.front);
    $('.rd-wait').hidden=true;root.removeAttribute('aria-busy');
    root.append(quizRoot);
    const isBore=question.id==='textbook-valve-stepped-bore';
    $('.rd-sheet').dataset.measure=isBore?'valve':'';
    $('.rd-nav').innerHTML=`<strong>空间练习　<b>${index+1} / ${total}</b></strong>
      <progress aria-label="答题进度" value="${index}" max="${total}"></progress>
      <em>${question.skill}</em><span></span>${tool('exam-exit','退出练习','close')}`;
    $('.rd-info').innerHTML=`<small>${part.figure}</small><h1>${part.name}</h1>`;
    state.source=source;state.guides='off';state.hidden=Boolean(question.showHidden);
    state.active='';state.focus='';state.practice=true;
    scene.attach(source);select([]);root.scrollTop=0;
    requestAnimationFrame(()=>{if(exam){fitTop();scene.resize();}});
  }
  function guideExam(done=false){
    if(!exam)return;
    const {question,index}=exam;
    root.classList.toggle('rd-marked',done);root.classList.toggle('rd-hinting',!done);
    if(!done&&root.classList.contains('rd-blind'))return;
    if(done){
      root.classList.remove('rd-blind');
      $('.rd-nav progress').value=index+1;
    }
    state.guides='all';state.focus='';
    if(question.revealHiddenAfterSubmit&&done)state.hidden=true;
    showTarget(question.id==='textbook51-cylinder-front');
  }
  function reportExam(rows,retry){
    if(!exam)return;
    root.classList.add('rd-summary');
    practiceReport(root,rows,retry);
  }
  function renderTask(){
    if(exam||state.cut)return;
    const cutter=pendingCut(),partial=cutter?.holes&&number===3;
    const undoHole=chapterMode&&caseId==='textbook51'&&number===3&&!practice&&compound.getState().appliedCutters.length;
    const multiple=tasks.length>1,total=tasks.length;
    const h=state.surface;
    const heading=h?(h.type===h.name?h.name:h.name+' · '+h.type):partial?'已切通 '+(cutter.applied.length-1)+' / 3 个孔':custom?'核对修改后的形体':item.name;
    const insight=laws[state.guides]||item.look;
    const question=practice&&!custom;
    const text=h?explainSurface(h):partial?'下一处是'+cutter.title+'。先看圆柱切刀，再观察孔口投在哪里。':custom?'图样已按你的操作更新。点选修改处，追踪三张图中的棱。恢复教材参数后可答题。':insight;
    const solved=answer===item.answer,solution=solved||revealed;
    const enlarge=!h&&planFor(caseId)&&number===0&&(!question||solution)?tool('detail','孔边放大','zoomIn'):'';
    const feedback=answer===null?'':solution?
      `<p role="status">${solved?'答对了。':'解析　'}${item.why}${enlarge}</p>`:
      `<p class="rd-hint" role="status">再试一次。${item.hint||hints[item.name]} ${tool('reveal','查看解析')}</p>`;
    const prob=question?`<div class="rd-exercise"><strong>${item.question}</strong><div>${item.options.map((option,i)=>
       `<button data-r="answer" data-v="${i}" class="${solution&&i===item.answer?'right':answer===i?'wrong':''}">${solution&&i===item.answer?'✓ ':answer===i?'× ':''}${option}</button>`).join('')}</div></div>
       ${feedback}`:
       `<div class="rd-explain"><strong>${heading}</strong><p>${text}${enlarge}</p></div>`;
    $('.rd-lesson').innerHTML=`<div class="rd-sequence">
      <span>${chapterMode?'构形步骤':'观察任务'} <b>${number+1} / ${total}</b></span><div>${tasks.map((t,i)=>tool('stage',String(i+1),'',i,number===i,t.name)).join('')}</div></div>
      <div class="rd-instruction">${prob}</div>
      <div class="rd-steps">
        ${partial?'':custom?tool('default','恢复教材','reset'):tool('test',question?'看讲解':'想一想',question?'views':'help','',question)}
        ${cutter?tool('cut',partial?'下一把切刀':'移动切刀','','',false,'移动切刀，试切'+cutter.title):!custom?tool('locate','','goal','',false,'重新定位本步棱线'):''}
        <div>${number?tool('prev',partial&&undoHole?'撤销上一孔':'','back','',false,undoHole?'撤销上一孔':'上一步'):''}
        ${partial?'':tool('next',multiple&&number<total-1?'下一步':'下一例','next')}</div></div>`;
  }
  function currentTasks(){
    tasks=chapterMode?construction[caseId]:(bracketLessons[caseId]||modelLessons[caseId]);
    number=Math.max(0,Math.min(tasks.length-1,Number(number)||0));
    item=tasks[number];
  }
  async function load(id,step=0,follow=false){
    const ticket=++session;
    fromLab='';
    workshop.release();
    const keepFace=!follow&&active&&caseId===id&&!!state.surface&&!practice;
    state.drill=null;state.surface=null;
    if(!locate(id))return;
    caseId=id;number=step;custom=false;currentTasks();
    const wait=$('.rd-wait');wait.hidden=false;
    root.setAttribute('aria-busy','true');
    state.source=null;
    try{
      let source;
      if(chapterMode){
        const key=keyFor(id);
        if(compound.getLesson().id!==key)compound.selectLesson(key);
        if(!follow&&compound.getState().stageIndex!==number)compound.selectStage(number);
        if(!compound.canRead()){
          throw new Error('先合拢构件，退出独立观察，再打开读图引导。');
        }
        const deadline=performance.now()+45000;
        while(performance.now()<deadline){
          if(ticket!==session)return;
          const result=compound.getReadingSource();
          if(result){source=result.source;custom=!referenceFor(result.payload)||(caseId==='textbook51'&&number===3&&result.payload.appliedCutters.length<3);break;}
          if(['error','failed'].includes(compound.getVerification().status))break;
          await sleepFrame();
        }
      }else if(planFor(id)){
        source=await loadReference(id);
      }else{
        if(modelId()!==id||!modelSource(id)){
          if(!await chooseModel(id))throw new Error('未能载入教材零件。');
        }
        source=modelSource(id);
      }
      if(ticket!==session)return;
      if(!source?.renderMesh||!source.projections)throw new Error('三视图仍未生成，请核对当前参数。');
      state.source=source;state.focus='';state.guides=practice||pendingCut()?'off':'all';state.active='';
      state.practice=practice;answer=null;revealed=false;
      tabs();renderTask();
      await next(()=>{if(ticket===session){scene.attach(source);introduce();if(keepFace)recommendFace(1);}});
      if(ticket===session)setLink();
    }catch(e){
      if(ticket!==session)return;
      setVisible(false);guided=false;
      adapter.notify(e.message);
    }finally{
      if(ticket===session||!active){wait.hidden=true;root.removeAttribute('aria-busy');}
    }
  }
  function move(i){
    if(chapterMode)return load(caseId,i);
    number=i;currentTasks();answer=null;revealed=false;state.focus='';state.guides=practice?'off':'all';state.active='';
    const keepFace=!!state.surface&&!practice;
    renderTask();introduce();if(keepFace)recommendFace(1);
    setLink();
  }
  function advance(){
    if(number+1<tasks.length)return move(number+1);
    const choices=chapterMode?COMPOUND_LESSONS.map(l=>compoundModels[l.id]):catalog.map(m=>m.id);
    load(choices[(choices.indexOf(caseId)+1)%choices.length],0);
  }
  function activate(params=null,origin=''){
    if(!available()||!guided||!node('mechanical-workflow').hidden)return;
    node("doc-tabs").querySelector(".mode-tab.active")?.scrollIntoView({block:"nearest",inline:"nearest"});
    chapterMode=getMode()==='compound';
    const requested=params?.get('model');
    const st=Number(params?.get('stage'))-1;
    const current=chapterMode?compoundModels[compound.getLesson().id]:modelId();
    if(!chapterMode&&current==='imported'&&!locate(requested)){
      guided=false;modeLabel();adapter.notify('外部模型可在自由实验里点选图线。打开教材模型后可使用分步引导。');return;
    }
    const id=locate(requested)&&(!chapterMode||keyFor(requested))?requested:
      locate(current)?current:'textbookFlange';
    const n=Number.isInteger(st)&&st>=0?st:chapterMode&&id===current?compound.getState().stageIndex:0;
    const target=params?.get('task');
    const holes=params?.get('holes')||(!origin&&params?.get('cut')==='1'?'none':'');
    if(holes&&chapterMode&&id==='textbook51'&&n===3){
      if(compound.getLesson().id!==keyFor(id))compound.selectLesson(keyFor(id));
      compound.restoreTeachingHoles(holes==='none'?[]:holes.split(','),{tool:params?.get('tool')});
    }
    setVisible(true);
    const loaded=load(id,n),ticket=session;
    return loaded.then(()=>{
      if(ticket!==session||!active||!state.source)return;
      fromLab=origin||(params?.get('from')==='free'?(params.get('cut')==='1'?'cut':'face'):'');
      if(views.includes(target)&&!custom)startDrill(target,true);
      else if(params?.get('cut')==='1')workshop.open(pendingCut());
      else if(Number(params?.get('face'))>0){
        recommendFace(Math.trunc(+params.get('face')));
        if(params?.get('part')==='1')toggleSection();
      }
    });
  }
  function free(){
    guided=false;setVisible(false);setLink();
    node('viewport')?.focus({preventScroll:true});
  }
  // A temporary inspection is a round trip. Only a new step or a
  // confirmed cut should move the student into the guided progression.
  function restoreLab(){
    const trigger=fromLab;
    fromLab='';
    free();
    node('compound-shell')?.querySelector('[data-study-open="'+trigger+'"]')?.focus({preventScroll:true});
  }
  node('compound-shell')?.addEventListener('click',e=>{
    const action=e.target.closest('[data-study-open]')?.dataset.studyOpen;
    if(active||!['face','cut'].includes(action)||getMode()!=='compound')return;
    guided=true;practice=false;
    const p=new URLSearchParams({model:compoundModels[compound.getLesson().id],
      stage:String(compound.getState().stageIndex+1),[action]:'1'});
    activate(p,action);
  });
  toggle.addEventListener('click',()=>{
    if(active&&getMode()==='explore'&&planFor(caseId))return compareBracket.show(planFor(caseId));
    if(active)return free();
    if(!node('mechanical-workflow').hidden)node('mechanical-workflow').querySelector('[data-flow=close]')?.click();
    guided=true;activate();
  });
  node('workflow-toggle')?.addEventListener('click',()=>{if(active)free();},true);
  root.addEventListener('change',e=>{
    if(e.target.matches('.rd-mobile-chapter'))load(catalog.find(m=>Number(m.chapter)===+e.target.value).id);
  });
  root.addEventListener('click',e=>{
    const b=e.target.closest('[data-r]');
    if(!b||b.disabled)return;
    const {r,v}=b.dataset;
    if(r.startsWith('cut-'))return workshop.run(r);
    switch(r){
      case 'cut':return workshop.open(pendingCut());
      case 'drill':
        if(state.surface)select([{kind:'point',point:state.surface.point}]);
        return startDrill(v);
      case 'stop-drill':return closeDrill();
      case 'enlarge':state.drill.large=!state.drill.large;return paper();
      case 'line':state.drill.hint=state.drill.hint===v?'':v;return paper();
      case 'verify':return checkDrill();
      case 'worked':return checkDrill(true);
      case 'exam-exit':node('quiz-close').click();return;
      case 'model':return load(v);
      case 'engine':return node('open-engine').click();
      case 'chapter':return load(catalog.find(m=>Number(m.chapter)===+v).id);
      case 'stage':return move(+v);
      case 'prev':return previousStep();
      case 'next':return advance();
      case 'default':compound.reset();return load(caseId,0);
      case 'part':return toggleSection();
      case 'face':case 'face-next':return recommendFace();
      case 'face-point':if(state.surface)return select([{kind:'point',point:state.surface.point}]);return;
      case 'face-exit':return exitFace();
      case 'clean':if(state.selection||state.surface)select([]);else if(exam)notice('点选实体上的一条棱或图中的线。');else if(custom)notice('点击图样或实体选取一条棱。');else showTarget();return;
      case 'compare':return showTarget(!alternate);
      case 'variant':
        which=(which+1)%variants.length;state.selection=scene.highlight(variants[which]);paper();return;
      case 'match':scene.orient(v);state.active=v;paper();return;
      case 'zoom':return scene.zoom(+v===1?1.22:1/1.22);
      case 'lines':
        state.guides=state.guides==='all'?'off':'all';
        if(!state.selection&&state.guides!=='off')showTarget();
        renderTask();paper();return;
      case 'law':
        state.guides=state.guides===v?'all':v;
        if(!state.selection)showTarget();
        renderTask();paper();return;
      case 'locate':state.focus='';state.guides='all';showTarget();renderTask();return;
      case 'clear':select([]);return;
      case 'focus':return toggleFocus(v);
      case 'hide':state.hidden=!state.hidden;return paper();
      case 'thick':state.strike=!state.strike;return paper();
      case 'detail':return compareBracket.enlarge(planFor(caseId));
      case 'help':{
        const topic=state.cut?'cut':state.drill?'point':'face';
        for(const details of modal.querySelectorAll('details')){
          details.hidden=details.dataset.topic==='cut'&&!chapterMode;
          details.open=details.dataset.topic===topic;
        }
        const film=modal.querySelector('.rd-instruction-film');
        function updateLink(){
          const detail=modal.querySelector('details[open]')?.dataset.topic;
          const index=detail==='cut'?(state.cut?.after?7:4):detail==='point'?12:
            state.surface?.kind==='feature'?(caseId==='textbook51'?9:3):1;
          film.href='./course/index.html?film=projection&part='+index;
        }
        modal.ontoggle=updateLink;
        for(const details of modal.querySelectorAll('details'))details.ontoggle=updateLink;
        updateLink();
        modal.showModal();modal.scrollTop=0;
        return;
      }
      case 'dismiss':return modal.close();
      case 'test':
        practice=!practice;state.practice=practice;answer=null;revealed=false;state.guides=practice?'off':'all';
        state.active='';state.focus='';renderTask();introduce();return;
      case 'answer':
        answer=+v;revealed=false;state.guides=answer===item.answer?'all':'off';state.focus='';
        if(planFor(caseId)&&answer!==item.answer)select([]);else showTarget();
        renderTask();return;
      case 'reveal':
        revealed=true;state.guides='all';state.focus='';showTarget();renderTask();return;
    }
  });
  document.addEventListener('keydown',e=>{
    if(!isOpen()||exam||modal.open||compareBracket.detail.open||compareBracket.modal.open||document.querySelector('#chapter-book[open],#ai-edit-panel[open]')||document.documentElement.matches('.printing,.assembling'))return;
    if(state.drill&&e.target.closest('.rd-sheet svg')){
      if(e.key.startsWith('Arrow')){e.preventDefault();e.stopImmediatePropagation();sheet.nudge(e.key,e.shiftKey);return;}
      if(e.key==='Enter'){e.preventDefault();e.stopImmediatePropagation();checkDrill();return;}
    }
    if(state.cut&&e.target.matches('[data-cut-number]'))return;
    if(e.key==='Escape'){
      if(state.cut){workshop.cancel();return;}
      if(state.drill){closeDrill();return;}
      if(state.focus)toggleFocus(state.focus);else if(state.surface)exitFace();else select([]);
    }
    if(e.code==='Space'&&!e.target.closest('button,a,input,summary')){e.preventDefault();e.stopImmediatePropagation();}
  },true);
  return {
    isOpen,beginExam,guideExam,reportExam,
    printDraft(){
      const d=isOpen()&&chapterMode&&state.cut;
      if(!d)return null;
      if(d.busy)throw new Error('正在核对切后形体，请稍等片刻再进入打印工作台。');
      if(d.invalid)throw new Error('请先修正切刀读数，或按 Esc 还原。');
      if(d.after&&!d.checked)throw new Error('请重新点“看切后”，核对切后形体。');
      if(!d.after)return {trial:'before'};
      // Keep only the projected paths. A print comparison must not retain
      // a live reference to the draft, its mesh, or its controls.
      const studyInk=d.patch?{name:d.patch.name,before:{...d.image.range},
        after:Object.fromEntries(views.map(v=>{
          const {d:path,kind}=d.patch.views[v];return [v,{path,kind}];
        }))}:null;
      return {trial:'after',proposal:d.checked,studyInk};
    },
    bracket(){
      if(!isOpen()||getMode()!=='explore'||!planFor(caseId))return null;
      if(state.source?.key!==caseId)throw new Error('请等待所选方案原件载入。');
      return caseId;
    },
    start(){
      modeLabel();
      if(!guided&&getMode()==='compound'){
        const id=keyFor(query.get('model'));
        if(id&&id!==compound.getLesson().id)compound.selectLesson(id);
        const step=+query.get('stage')-1;
        const holes=query.get('holes');
        const restored=step===3&&holes&&compound.getLesson().id==='example-5-1'
          &&compound.restoreTeachingHoles(holes==='none'?[]:holes.split(','),{preview:true,tool:query.get('tool')});
        if(!restored&&Number.isInteger(step)&&step>=0&&step<compound.getLesson().stages.length&&compound.getState().stageIndex!==step)compound.selectStage(step);
        setLink();
      }else if(available())return activate(query);
    },
    mode(){
      if(active)setVisible(false);
      modeLabel();
      if(available()&&guided)queueMicrotask(()=>{if(!active)activate();});
    },
    sync(part){
      if(planFor(part?.id)&&getMode()==='explore'){
        guided=true;chapterMode=false;
        if(!active)setVisible(true);
        if(caseId!==part.id||state.source?.key!==part.id)return load(part.id);
        fitTop();scene.resize();setLink();return;
      }
      if(part&&(part.id==='file'||part.id==='assembly'||part.id==='modified'||part.specimen)){
        if(active)setVisible(false);
        return;
      }
      if(active&&getMode()==='explore'&&part?.id!==caseId&&locate(part?.id))return load(part.id);
      if(!active&&available()&&guided)return activate();
      if(active){fitTop();scene.resize();setLink();}
    }
  };
}
