
import {icon} from '../print/icons.js';

// Log the route to the first successful check. Editing an answer before
// checking is normal. Reset, undo and later revision never erase help.
const key='pm.companion-work.v1';
const codes=['active','wrong','hint','demo','first','repeat','guided','afterDemo'];
const labels={
  active:'待核对',wrong:'再试一次',hint:'看过提示',demo:'看过演示',
  first:'首次通过',repeat:'再试通过',guided:'提示后通过',afterDemo:'演示后通过'
};
const passed=type=>['first','repeat','guided','afterDemo'].includes(type);
export const itemId=(n,b)=>String(n)+(b?'B':'A');
export function nextRecord(old,event){
  if(passed(old))return old;
  if(event==='correct'){
    if(old==='demo')return 'afterDemo';
    if(old==='hint')return 'guided';
    return old==='wrong'?'repeat':'first';
  }
  return ['active','wrong','hint','demo'].findLast(k=>k===old||k===event);
}
export function recommend(records,n,b,total){
  const pair=(a,v)=>({n:a,b:v,type:records[itemId(a,v)]});
  const entries=[pair(n,b),pair(n,!b)];
  for(let step=1;step<total;step++){
    const i=(n-1+step)%total+1;
    entries.push(pair(i,false),pair(i,true));
  }
  // Offer an unused variation of a chapter already attempted, starting
  // here. Only suggest a different chapter when this pair is complete.
  return entries.slice(0,2).find(a=>!a.type)||
    entries.slice(0,2).find(a=>!passed(a.type))||
    entries.find(a=>!a.type&&records[itemId(a.n,!a.b)])||
    entries.find(a=>a.type&&!passed(a.type))||entries.find(a=>!a.type);
}

import {registerTutor,textOf} from '../tutor/registry.js';
export function createRecords(chapters,onPractice){
  const records=Object.create(null);
  try{
    const source=JSON.parse(sessionStorage.getItem(key)||'{}');
    for(let i=1;i<=chapters.length;i++)for(const b of [false,true]){
      const id=itemId(i,b);
      if(codes.includes(source?.[id]))records[id]=source[id];
    }
  }catch{/* Keep the current document usable without storage. */}
  function mark(s,event){
    const id=itemId(s.n,s.b),value=nextRecord(records[id],event);
    if(records[id]===value)return;
    records[id]=value;
    try{sessionStorage.setItem(key,JSON.stringify(records));}catch{/* Memory only. */}
  }
  const d=document.createElement('dialog');
  d.id='chapter-review';
  d.setAttribute('aria-labelledby','cr-heading');
  registerTutor(()=>{
    if(!d.open)return;
    return {key:'practice-review',title:'章节案例 · 练习记录',step:'选择复习任务',
      goal:textOf(d,'.cr-next,.cr-all'),rows:[['当前章',textOf(d,'tr[aria-current] th')]],
      suggestions:['接下来建议练什么？','怎么用 A、B 题复习？','看过演示后怎么自测？']};
  },{priority:80});
  document.body.append(d);
  function centerCurrent(){
    if(!d.open)return;
    const row=d.querySelector('[aria-current]'),list=d.querySelector('.cr-list');
    if(row)list.scrollTop=row.offsetTop-(list.clientHeight-row.clientHeight)*.5;
  }
  new ResizeObserver(centerCurrent).observe(d);
  function open(s,completed){
    const best=recommend(records,s.n,s.b,chapters.length);
    const chip=(n,b)=>{
      const id=itemId(n,b),type=records[id],name=b?'B':'A';
      const label=labels[type]||'未练';
      return `<button type="button" data-record="${id}" class="${passed(type)?'cr-done':type?'cr-open':''}"
        aria-label="第 ${n} 章 ${name} 题，${label}，${passed(type)?'重新练习':'打开练习'}">${label}</button>`;
    };
    d.innerHTML=`<header>
       <h2 id="cr-heading">本页练习记录</h2>
       <button type="button" data-dismiss aria-label="返回当前练习" autofocus>${icon('close',19)}</button>
      </header>
      <p>每章答对一题即算完成。没看提示或演示，第一次核对就答对，记为「首次通过」。</p>
      ${best?`<button type="button" class="cr-next" data-record="${itemId(best.n,best.b)}">
         ${best.type?'继续':'试试'}第 ${best.n} 章 ${best.b?'B':'A'} 题　${chapters[best.n-1].small} ${icon('next',17)}</button>`:
         '<p class="cr-all">两组题都核对过了。点任一记录可以再练。</p>'}
      <div class="cr-list" tabindex="0" aria-label="选择章节和题目">
      <table><thead><tr><th scope="col">章节</th><th scope="col">A 题</th><th scope="col">B 题</th></tr></thead>
      <tbody>${chapters.map((ch,i)=>{
        const n=i+1;
        const old=completed.has(n)&&![true,false].some(b=>passed(records[itemId(n,b)]));
        return `<tr ${s.n===n?'aria-current="true"':''}><th scope="row">${String(n).padStart(2,'0')}　${ch.small}${old?'<small>旧版已完成</small>':''}</th>
          <td>${chip(n,false)}</td><td>${chip(n,true)}</td></tr>`;
      }).join('')}</tbody></table></div>
      <footer>记录仅存于本标签页。通过后再练，原记录不变。</footer>`;
    d.showModal();
    // Keep the current chapter and the sticky column headings visible.
    centerCurrent();
  }
  d.addEventListener('keydown',e=>e.stopPropagation());
  d.addEventListener('click',e=>{
    const btn=e.target.closest('button');
    if(!btn)return;
    d.close();
    if(btn.dataset.record){
      const id=btn.dataset.record;
      onPractice(Number(id.slice(0,-1)),id.endsWith('B'),passed(records[id])||records[id]==='demo');
    }
  });
  return {mark,open};
}
