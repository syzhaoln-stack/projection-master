import {icon} from '../print/icons.js';
import {chapters,exercise,matches,coaching} from './chapters.js';
import {createRecords,itemId} from './chapter-review.js';
import {figure,pointerValue,slotThumb} from './chapter-figures.js';
import {chapterCue,chapterGestures} from './chapter-gestures.js';
import {pointControl} from './coordinate-fold.js';
import {solidChapters} from './case-models.js';
import './chapter-book.css';
import './chapter-focus.css';
import {registerTutor,textOf} from '../tutor/registry.js';
import {diagram,pictures} from '../tutor/pictures.js';

const digits=n=>String(n).padStart(2,'0');
const btn=(key,text,ico='',attrs='')=>`<button type="button" data-cmd="${key}" ${attrs}>${ico?icon(ico,17):''}${text}</button>`;
const jump=(url,label)=>`<a href="${url}" target="_blank" rel="noopener">${label}<span aria-hidden="true">↗</span></a>`;
const progressKey='pm.companions.v1';
function context(){
 const u=new URL(location.href),m=u.searchParams.get('model');
 return ({lab:3,compound:5,assembly:10,vice:10,explore:/Cylinder/.test(m)?4:/^textbook13/.test(m)?13:m==='textbookKeyedShaft'?8:m==='textbookFlange'?7:m==='textbookValveAdapter'?10:5})[u.searchParams.get('mode')]||1;
}

function initial(n,b=false){
 const q=exercise(n,b);
 return {n,q,b,values:{...q.start},records:[],level:0,stage:'',blocked:false};
}
function fieldValue({n,q,values},field){
 const k=field.key;
 return values[k]-(n===12?q[k]:0);
}
function message(s){
 const {q,values,stage,level}=s;
 if(stage)return q.why;
 if(level>=2)return q.signal;
 return coaching(q,values);
}
function controls(s){
 const {n,q}=s;
 if(q.choices)return `<div class="cb-choices" role="group" aria-label="选择并预览">${q.choices.map(([val,label])=>{
    const sign=n===5?slotThumb(val):n===1?`<svg viewBox="0 0 50 10" aria-hidden="true"><path class="cb-${val}" d="M0 5h50"/></svg>`:'';
    return btn('pick',sign+label,'',`data-pick="${val}"`);
  }).join('')}</div>`;
 const single=q.fields.length===1;
 return `<div class="cb-fields ${single?'cb-numeric':''}">${q.fields.map(f=>`<div data-field="${f.key}">
   <label>${f.label}</label>
   ${btn('adjust','','minus',`data-d="-1" aria-label="减小${f.label}"`)}
   ${single?`<input type="range" aria-label="${f.label}" data-slide="${f.key}" min="${f.min}" max="${f.max}" step="${f.step}"/>`:''}
   <output></output>
   ${btn('adjust','','plus',`data-d="1" aria-label="增大${f.label}"`)}
  </div>`).join('')}</div>`;
}

export function makeBook(){
 const d=document.createElement('dialog');
 d.id='chapter-book';d.setAttribute('aria-label','章节配套练习');
 const $=k=>d.querySelector(k), all=k=>[...d.querySelectorAll(k)];
 let s,previous,viewer;
 const sessions=new Map(),lastChoice=new Map();
 const review=createRecords(chapters,(n,b,reset)=>load(n,false,reset,b));
 const passed=new Set();
 try{
   const saved=JSON.parse(sessionStorage.getItem(progressKey)||'[]');
   for(const n of saved)if(Number.isInteger(n)&&n>0&&n<=chapters.length)passed.add(n);
 }catch{/* Works in restricted or private sessions. */}
 d.innerHTML=`<header><b>${icon('grid',18)}章节案例</b>
  <select aria-label="章节">${chapters.map((row,i)=>`<option value="${i+1}">第 ${i+1} 章　${row.small}</option>`).join('')}</select>
  ${btn('review','<span></span>','down','class="cb-count" aria-haspopup="dialog" title="查看 A、B 两题记录并选择复练"')}
  <a class="cb-film" href="./course/index.html" target="_blank" rel="noopener" title="打开课堂导览，分段看演示" aria-label="打开课堂导览，分段看演示">${icon('play',17)}<span>分段演示</span></a>
  ${btn('close','','close','aria-label="关闭章节案例" title="回到刚才的页面"')}
 </header>
 <div class="cb-layout"><nav aria-label="教材章节">${chapters.map((row,i)=>
  btn('chapter',`<b>${digits(i+1)}</b>${row.small}<i>${icon('check',15)}</i>`,'',`data-n="${i+1}" title="第 ${i+1} 章　${row.name}"`)).join('')}
  <div class="cb-extra">${jump('?lesson=hinge&stage=1','合页项目课')}<span class="cb-engine"></span></div></nav>
 <article>
   <section class="cb-brief">
    <div class="cb-heading"><small></small><span></span>${btn('alt','换一题','rotate')}${btn('reset','重置','reset')}</div>
    <h2 id="cb-title" tabindex="-1"></h2><p id="cb-task"></p>
   </section>
   <div class="cb-illustration">
    <svg class="cb-drawing" role="group" aria-labelledby="cb-title cb-task" viewBox="0 0 560 344"></svg>
    <div class="cb-preview-caption" aria-live="polite"></div>
    <aside aria-live="polite" hidden></aside>
   </div>
   <div class="cb-controller"></div>
   <div class="cb-compare" hidden>${btn('compare','看本题三视图','box','aria-haspopup="dialog"')}</div>
   <div class="cb-fold" hidden>
      ${btn('fold','展开三面')}
      <input type="range" min="0" max="90" step="1" aria-label="投影面展开角度"/><output>0°</output>
   </div>
   <div class="cb-coordinate" hidden>
      ${btn('basis','从原点量','rotate')}
   </div>
   <div class="cb-related" hidden></div>
   <footer>
    <div class="cb-deep"></div><span></span>
    ${btn('undo','<span class="cb-undo">撤销</span>','back','aria-label="撤销上次调整" title="撤销上次调整"')}
    ${btn('hint','给提示')}
    ${btn('demo','看演示')}
    ${btn('check','核对','check')}
    ${btn('retry','自己再试')}
    ${btn('advance','下一章','next')}
   </footer>
 </article></div>`;
 document.body.append(d);
 const svg=$('.cb-drawing');
 const folding=pointControl(d,svg);
 registerTutor(()=>{
   if(!d.open||!s)return;
   const {q,n,b,values,stage}=s,done=!!stage;
   const picked=q.choices?.filter(([v])=>q.multi?values[v]:values.pick===v).map(([,label])=>label);
   return {key:`chapter:${n}:${b?'B':'A'}:${stage||'question'}`,
     title:`第 ${n} 章 · ${chapters[n-1].name} · ${b?'B':'A'} 题`,
     step:chapters[n-1].title+' · '+(stage==='demo'?'演示':done?'已核对':'动手练习'),goal:q.task,challenge:!done,
     rows:[['当前操作',textOf(d,'#cb-task')],['选项',q.choices?.map(([,label])=>label).join(' / ')],
       ['当前选择',picked?picked.join('、')||'未选择':''],
       ...(q.fields||[]).map(f=>[f.label,textOf(d,'[data-field="'+f.key+'"] output')]),
       ['已操作',s.records.length+' 次'],['已显示提示',s.level?'第 '+s.level+' 级':''],
       ['已公开讲解',done?q.why:'']],
     capture:()=>pictures(()=>diagram(svg,'本题当前图样')),
     suggestions:done?['这一题的关键依据是什么？','我容易在哪一步出错？','换个条件会怎样？']:
       ['先给一个提示，不说答案','这里应该点哪里？','怎样检查我现在的选择？']};
 },{priority:65,pause:()=>folding.stop()});
 const action=name=>$('[data-cmd="'+name+'"]');
 function link(){
  const url=new URL(location.href);
  url.searchParams.delete('chapter');url.searchParams.delete('variant');
  if(d.open){url.searchParams.set('chapter',s.n);if(s.b)url.searchParams.set('variant','b');}
  history.replaceState(history.state,'',url);
 }
 function progress(){
   $('.cb-count').setAttribute('aria-label',`本页练习记录，已完成 ${passed.size} / ${chapters.length} 章`);
   $('.cb-count span').textContent=`已完成 ${passed.size} / ${chapters.length}`;
   $('.cb-count').dataset.count=passed.size+' / '+chapters.length;
   for(const e of all('nav [data-n]')){
    e.setAttribute('aria-current',Number(e.dataset.n)===s.n?'step':'false');
    e.classList.toggle('pass',passed.has(+e.dataset.n));
   }
 }
 function load(n,rotate=false,reset=false,variant){
  const b=variant??(rotate?!lastChoice.get(n):Boolean(lastChoice.get(n)));
  const id=itemId(n,b);
  s=reset||!sessions.has(id)?initial(n,b):sessions.get(id);
  sessions.set(id,s);lastChoice.set(n,b);
  const {q}=s,row=chapters[n-1];
  s.absolute=false;
  $('select').value=n;
  d.querySelector('select').title='第 '+n+' 章　'+row.small;
  d.dataset.chapter=n;
  const focused=n===5||n===11;
  const segment=({2:3,3:2,5:10,6:13,9:10,10:11,11:13,13:5})[n];
  const linkToClip=$('.cb-film');
  linkToClip.href='./course/index.html'+(segment?(focused?'?film=projection&part=':'?part=')+segment:'');
  const title=segment?`${focused?'选面与移刀':'课堂导览'} · 第 ${digits(segment)} 段`:'课堂导览';
  linkToClip.title=title;linkToClip.setAttribute('aria-label',title);
  linkToClip.querySelector('span').textContent=title;
  linkToClip.dataset.short=segment?digits(segment)+' 段':'导览';
  $('.cb-heading small').textContent=`第 ${n} 章 · ${row.name}　${b?'B':'A'}`;
  $('#cb-title').textContent=row.title;
  $('.cb-controller').innerHTML=controls(s);
  $('.cb-deep').innerHTML=jump(q.href||row.href,row.more);
  const engine='?mode=assembly&kit=leap1c&view=';
  const view=({3:'views',6:'section',10:'explode'})[n];
  const jumpEngine=jump(engine+(view||'section'),({3:'引擎三视图',6:'引擎纵剖',10:'引擎分解'})[n]||'飞机引擎');
  $('.cb-engine').innerHTML=jumpEngine;
  $('.cb-related').innerHTML=jump(q.href||row.href,row.more)+(view?jumpEngine:'');
  $('article').scrollTop=0;
  action('check').innerHTML=icon('check',17)+(q.verify||'核对');
  action('advance').innerHTML=(n===chapters.length?'回到工作台':'下一章')+icon('next',17);
  progress();paint();
  if(d.open){
   link();
   $('[aria-current="step"]').scrollIntoView({block:'nearest',inline:'nearest'});
   $('#cb-title').focus({preventScroll:true});
  }
 }
 function paint(){
  const {q,n,values,stage,level,blocked}=s,done=Boolean(stage);
  d.dataset.stage=stage;
  $('#cb-task').innerHTML=chapterCue(s);
  const changed=s.records.length>0;
  d.dataset.interacted=changed?'yes':'no';
  d.dataset.variant=s.b?'b':'a';
  const caption=$('.cb-preview-caption');
  caption.hidden=done||!!level||![2,3,5,6,7,8,10,11,12,13].includes(n);
  if(!caption.hidden){
    const v=values;
    caption.textContent=({
      2:'总高 = 底板厚度 + 凸台高度',
      3:'从 O 向右量宽度，向上量高度',
      5:'左视图的高度跟主视图对齐，宽度看俯视图',
      6:'已选 '+['l','c','r'].filter(k=>v[k]).length+' 区',
      7:'孔数包含最开始的那个孔',
      8:'量全长时，起点和终点都要落在外轮廓上',
      10:'蓝线是固定孔轴线，橙线随右叶移动',
      11:'可直接点轴上的刻度，下方按钮可微调。',
      12:'ΔX 和 ΔY 从 A 点量起，可为负数。',
      13:s.b?'外弧半径已改为 9 mm':'底板已加厚到 10 mm'
    })[n];
  }
  svg.innerHTML=figure(n,q,values,{help:level>=2,done,blocked,checked:s.checked});
  const tip=$('aside');
  tip.hidden=!done&&!level;
  tip.innerHTML=tip.hidden?'':`<strong>${({ok:'判断正确',demo:'演示'})[stage]||(level>=2?'作图依据':'提示')}</strong><span>${message(s)}</span>`;
  for(const a of all('[data-pick]')){
    a.setAttribute('aria-pressed',q.multi?!!values[a.dataset.pick]:String(values.pick)===a.dataset.pick);
    a.disabled=done;
  }
  for(const f of q.fields||[]){
    const e=$('[data-field="'+f.key+'"]'),v=fieldValue(s,f),unit=f.unit;
    const shown=v+(unit?' '+unit:'');
    e.querySelector('output').textContent=shown;
    const range=e.querySelector('input');
    if(range){
      range.disabled=done;
      range.value=String(v);range.setAttribute('aria-valuetext',shown);
      range.style.setProperty('--cb-fill',((v-f.min)/(f.max-f.min)*100)+'%');
    }
    e.querySelector('[data-d="-1"]').disabled=done||values[f.key]<=f.min;
    e.querySelector('[data-d="1"]').disabled=done||values[f.key]>=f.max;
  }
  action('hint').textContent=level?'看依据':'给提示';
  action('hint').hidden=done||level>=2;
  action('demo').hidden=done||level<2;
  action('check').hidden=action('undo').hidden=done;
  action('check').disabled=Boolean(q.choices&&(q.multi?!Object.values(values).some(Boolean):!values.pick));
  action('undo').disabled=!s.records.length;
  const compare=done&&solidChapters.includes(n),point=done&&(n===3||n===11);
  const related=done&&[3,6,9,10].includes(n);
  $('.cb-related').hidden=!related;
  $('.cb-deep').hidden=related;
  $('.cb-fold').hidden=!point;
  folding.init(point?s:null);
  $('.cb-coordinate').hidden=!(done&&n===12);
  if(done&&n===12)showBasis(false);
  $('.cb-compare').hidden=!compare;
  $('.cb-controller').hidden=done;
  action('retry').hidden=stage!=='demo';
  action('advance').hidden=!done;
 }
 function move(patch,gesture=null){
   if(s.stage||!patch)return;
   const next={...s.values,...patch};
   if(matches(s.values,next))return;
   review.mark(s,'active');s.checked=false;
   if(!gesture?.marked)s.records.push(s.values);
   if(gesture)gesture.marked=true;
   s.values=next;s.blocked=false;
   if(s.level===1)s.level=0;
   paint();
 }
 function select(id){
  const option=s.q.choices.find(([k])=>String(k)===id);
  if(!option)return;
  move(s.q.multi?{[id]:!s.values[id]}:{pick:option[0]});
 }
 function complete(show){
   if(!show&&!matches(s.values,s.q.goal)){
    review.mark(s,'wrong');s.checked=true;
    s.misses=(s.misses||0)+1;
    s.level=Math.min(2,Math.max(s.level,s.misses));
    s.blocked=s.n===10;
   }else{
    review.mark(s,show?'demo':'correct');
    s.values={...s.q.goal};s.stage=show?'demo':'ok';s.blocked=false;
    if(!show){
     passed.add(s.n);
     try{sessionStorage.setItem(progressKey,JSON.stringify([...passed]));}catch{/* session-only memory */}
     progress();
    }
   }
   paint();
 }
 function showBasis(absolute){
   s.absolute=absolute;
   svg.innerHTML=figure(12,{...s.q,absolute},s.values,{done:true});
   action('basis').innerHTML=icon('rotate',17)+(absolute?'改从 A 量相对位移':'改从 O 量绝对坐标');
   $('#cb-task').innerHTML=absolute?
     '<strong>从原点 O 量</strong>橙色线段 AB 不动。蓝色折线从 O 出发，终点是 B。':
     '<strong>从起点 A 量</strong>绿色折线表示相对位移。改从原点量，看看终点会不会变。';
 }
 function act(e){
   const b=e.target.closest('button');
   if(!b||b.disabled)return;
   switch(b.dataset.cmd){
    case 'fold':return folding.animate();
    case 'basis':if(s.stage&&s.n===12)showBasis(!s.absolute);return;
    case 'compare':{
      if(s.stage&&solidChapters.includes(s.n)){
        const item=s;
        import('./case-viewer.js').then(({caseViewer})=>{
          if(d.open&&s===item)(viewer??=caseViewer()).open(item.n,item.b);
        }).catch(()=>{b.textContent='图样暂不可用，点此重试';});
      }
      return;
    }
    case 'review':return review.open(s,passed);
    case 'chapter':return load(+b.dataset.n);
    case 'close':return d.close();
    case 'alt':return load(s.n,true);
    case 'reset':case 'retry':return load(s.n,false,true);
    case 'undo':if(s.records.length){s.values=s.records.pop();s.checked=false;s.blocked=false;s.level=0;paint();}return;
    case 'adjust':{
      const key=b.closest('[data-field]').dataset.field;
      return move({[key]:s.values[key]+(+b.dataset.d)*s.q.fields.find(f=>f.key===key).step});
    }
    case 'pick':return select(b.dataset.pick);
    case 'hint':review.mark(s,'hint');s.level=Math.min(2,s.level+1);return paint();
    case 'demo':return complete(true);
    case 'check':return complete(false);
    case 'advance':return s.n===chapters.length?d.close():load(s.n+1);
   }
 }
 d.addEventListener('click',act);
 d.addEventListener('keydown',e=>e.stopPropagation());
 d.addEventListener('close',()=>{folding.stop();link();previous?.focus?.({preventScroll:true});});
 $('select').addEventListener('change',e=>load(+e.target.value));
 chapterGestures(svg,{current:()=>s,move,select,pointerValue});
 let slide=null;
 const controller=$('.cb-controller');
 controller.addEventListener('pointerdown',e=>{
   if(e.target.dataset.slide)slide={id:e.pointerId};
 });
 for(const k of ['pointerup','pointercancel','lostpointercapture'])controller.addEventListener(k,()=>{slide=null;});
 controller.addEventListener('input',e=>{
   const key=e.target.dataset.slide;
   if(key)move({[key]:Number(e.target.value)},slide);
 });
 return {open(n,alternate=false){
  if(d.open)return;
  previous=document.activeElement;
  if(n&&alternate)lastChoice.set(n,true);
  d.showModal();
  load(n||s?.n||context());
 }};
}
