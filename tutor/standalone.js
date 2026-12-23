import {mountTutor,tutorButton} from './host.js';
import {registerTutor,visible,textOf} from './registry.js';
import {diagram,photo,pictures} from './pictures.js';
import {connectVice} from './vice.js';

function guide(film){
  const screen=document.getElementById('screen');
  document.body.classList.add('tutor-guide');
  const tutor=mountTutor(document.querySelector('body > header nav'));
  const full=tutorButton();
  full.classList.add('tutor-full');
  screen.append(full);
  registerTutor(()=>{
    const card=film.currentLesson?.();
    if(!card)return;
    return {...card,capture:film.readyState>=2?()=>pictures(()=>photo(film,'暂停时的教学视频画面')):null};
  },{pause:()=>film.pause()});
  tutor.autoOpen(()=>film.readyState>=2 && !film.seeking);
}

function worksheet(){
  const tasks=[...document.querySelectorAll('main > section')];
  if(!tasks.length)return;
  document.body.classList.add('tutor-sheet');
  const teacher=document.body.classList.contains('teacher');
  const tutor=mountTutor(document.querySelector('body > nav'));
  tasks.forEach((task,i)=>{
    const heading=task.querySelector('h2');
    const button=tutorButton('AI 助教 · 第 '+(i+1)+' 题');
    heading.append(button);
  });
  let active=tasks[0];
  function choose(trigger){
    const task=trigger?.closest('main > section');
    active=task || tasks.map(node=>{
      const {top,bottom}=node.getBoundingClientRect();
      return {node,area:Math.min(innerHeight,bottom)-Math.max(55,top)};
    }).sort((a,b)=>b.area-a.area)[0].node;
  }
  registerTutor(()=>{
    const index=tasks.indexOf(active)+1;
    const heading=active.querySelector('h2');
    const title=[...heading.childNodes].filter(n=>n.nodeType===Node.TEXT_NODE).map(n=>n.textContent.trim()).join(' ');
    // Only read static, visible problem text inside this task. The student
    // header (name, date, class), sibling tasks and hidden keys stay local.
    const prompt=[...active.querySelectorAll('p,table,li')].filter(visible)
      .map(node=>node.innerText.trim().replace(/\s+/g,' ')).filter(Boolean).join(' ');
    const drawings=[...active.querySelectorAll('svg[viewBox]')].filter(node=>!node.closest('button')&&visible(node)).slice(0,3);
    return {key:'sheet:'+document.querySelector('h1').textContent+':'+index,
      title:(teacher?'教师核对页':'课堂任务单')+' · '+document.querySelector('h1').textContent,
      step:`第 ${index} / ${tasks.length} 题 · ${title}`,
      goal:prompt,rows:[['相关内容',textOf(heading,'small')]],challenge:!teacher,
      capture:drawings.length?()=>pictures(...drawings.map(node=>()=>diagram(node,node.getAttribute('aria-label')||'题图'))):null,
      suggestions:teacher?['这道题怎么讲给新生？','哪些错误值得追问？','能给一道类似题吗？']:undefined};
  },{pause:choose});
  choose(null);tutor.autoOpen();
}

function vice(){
  const embedded=window.top!==window;
  const tutor=mountTutor(document.querySelector('#app .viewport-tools'));
  const entry=document.getElementById('ai-edit-launcher');
  const update=()=>{
    entry.hidden=embedded&&!document.fullscreenElement;
    if(entry.hidden&&document.getElementById('ai-edit-panel').open)tutor.close();
  };
  update();
  document.addEventListener('fullscreenchange',update);
  connectVice(()=>document);
  if(!embedded)tutor.autoOpen(()=>document.getElementById('loadingPanel')?.classList.contains('is-hidden'));
}
const video=document.getElementById('film');
if(video)guide(video);
else if(document.getElementById('canvasHost'))vice();
else worksheet();
