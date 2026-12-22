import {icon} from '../print/icons.js';
import {chapters,exercise,matches,coaching} from './chapters.js';
import {createRecords,itemId} from './chapter-review.js';
import {figure,pointerValue,slotThumb} from './chapter-figures.js';
import './chapter-book.css';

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
 return `<div class="cb-fields">${q.fields.map(f=>`<div data-field="${f.key}">
   <label>${f.label}</label>
   ${btn('adjust','','minus',`data-d="-1" aria-label="减小${f.label}"`)}
   <output></output>
   ${btn('adjust','','plus',`data-d="1" aria-label="增大${f.label}"`)}
  </div>`).join('')}</div>`;
}

export function makeBook(){
 const d=document.createElement('dialog');
 d.id='chapter-book';d.setAttribute('aria-label','章节配套练习');
 const $=k=>d.querySelector(k), all=k=>[...d.querySelectorAll(k)];
 let s,previous;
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
  <div class="cb-extra">${jump('?lesson=hinge&stage=1','合页项目课')}</div></nav>
 <article>
   <section class="cb-brief">
    <div class="cb-heading"><small></small><span></span>${btn('alt','换一题','rotate')}${btn('reset','重置','reset')}</div>
    <h2 id="cb-title" tabindex="-1"></h2><p id="cb-task"></p>
   </section>
   <div class="cb-illustration">
    <svg class="cb-drawing" role="img" aria-labelledby="cb-title cb-task" viewBox="0 0 560 344"></svg>
    <aside aria-live="polite" hidden></aside>
   </div>
   <div class="cb-controller"></div>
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
  $('select').value=n;
  d.querySelector('select').title='第 '+n+' 章　'+row.small;
  d.dataset.chapter=n;
  const segment=({2:3,3:2,5:4,6:13,9:10,10:11,11:1,13:5})[n];
  const linkToClip=$('.cb-film');
  linkToClip.href='./course/index.html'+(segment?'?part='+segment:'');
  const title=segment?`课堂导览 · 第 ${digits(segment)} 段`:'课堂导览';
  linkToClip.title=title;linkToClip.setAttribute('aria-label',title);
  linkToClip.querySelector('span').textContent=title;
  linkToClip.dataset.short=segment?digits(segment)+' 段':'导览';
  $('.cb-heading small').textContent=`第 ${n} 章 · ${row.name}　${b?'B':'A'}`;
  $('#cb-title').textContent=row.title;
  $('.cb-controller').innerHTML=controls(s);
  $('.cb-deep').innerHTML=jump(q.href||row.href,row.more);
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
  $('#cb-task').textContent=done&&q.after?q.after:q.task;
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
    e.querySelector('output').textContent=v+(unit?' '+unit:'');
    e.querySelector('[data-d="-1"]').disabled=done||values[f.key]<=f.min;
    e.querySelector('[data-d="1"]').disabled=done||values[f.key]>=f.max;
  }
  action('hint').textContent=level?'看依据':'给提示';
  action('hint').hidden=done||level>=2;
  action('demo').hidden=done||level<2;
  action('check').hidden=action('undo').hidden=done;
  action('check').disabled=Boolean(q.choices&&!q.multi&&!values.pick);
  action('undo').disabled=!s.records.length;
  action('retry').hidden=stage!=='demo';
  action('advance').hidden=!done;
 }
 function move(patch){
   if(s.stage||!patch)return;
   const next={...s.values,...patch};
   if(matches(s.values,next))return;
   review.mark(s,'active');s.checked=false;
   s.records.push(s.values);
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
 function act(e){
   const b=e.target.closest('button');
   if(!b||b.disabled)return;
   switch(b.dataset.cmd){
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
 d.addEventListener('close',()=>{link();previous?.focus?.({preventScroll:true});});
 $('select').addEventListener('change',e=>load(+e.target.value));
 svg.addEventListener('click',e=>{
   if(s.stage)return;
   const m=e.target.closest('[data-mark]');
   if(m)return select(m.dataset.mark);
   const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
   move(pointerValue(s.n,[p.x,p.y]));
 });
 return {open(n,alternate=false){
  if(d.open)return;
  previous=document.activeElement;
  if(n&&alternate)lastChoice.set(n,true);
  d.showModal();
  load(n||s?.n||context());
 }};
}
