import {sceneURL} from '../reading/chapter-link.js';
import {icon,logo} from './icons.js';
import './drawing-desk.css';
import {chapterEntry} from '../reading/chapter-entry.js';

const html=document.documentElement, root=document.getElementById('print-lab');
const startWithAssistant=new URLSearchParams(location.search).get('ai')==='1';
const printButton=document.getElementById('open-print');
const assemblyRoot=document.getElementById('pl-assembly');
let workbench,studio,assembly,opening=false;
document.getElementById('logo').innerHTML=logo;
document.querySelector('#brand h1').textContent='现代机械制图';
chapterEntry();
const nav=document.getElementById('doc-tabs');
const assemblyButton=document.getElementById('open-assembly');
const legacy=nav.querySelector('[data-mode="vice"]');
for(const [mode,label] of Object.entries({lab:'投影基础',compound:'组合体',vice:'原版虎钳'})){
  const tab=nav.querySelector('[data-mode="'+mode+'"]');
  tab.title=tab.textContent;tab.setAttribute('aria-label',tab.textContent);tab.textContent=label;
}
nav.insertBefore(printButton,legacy);
nav.insertBefore(assemblyButton,legacy);
nav.append(legacy);
document.getElementById('workflow-toggle').innerHTML=icon('steps',16)+'演示工作流';
const show=(print,assemble=false)=>{
  html.classList.toggle('printing',print);
  html.classList.toggle('assembling',assemble);
  if(!print)studio?.pause();
  if(!assemble)assembly?.pause();
  if(assemble||print)workbench?.suspendDrawingDesk();
};
const focusTitle=()=>{
  const target=root.querySelector('[data-action="library"]');
  if(target)target.focus({preventScroll:true});
};
function route(mode,modelId){
  if(html.classList.contains('lesson-active'))return;
  const u=sceneURL();
  u.searchParams.set('mode',mode);
  if(mode==='print'&&modelId?.startsWith('case-'))u.searchParams.set('case',modelId.slice(5));
  if(modelId?.startsWith('textbook')||/^fit[68]$|^(hinge|pulley)-/.test(modelId))u.searchParams.set('model',modelId);
  history.replaceState(null,'',u);
}
async function drawing(mode,part,first=false){
  if(opening)return;
  if(mode==='assembly')return assembling(part?.assembly,part?.gap);
  opening=true;
  try{
    if(!first)route(mode,part?.id);
    show(false);
    workbench??=await import('../projection-master.js');
    const launcher=document.getElementById('ai-edit-launcher');
    if(launcher&&launcher.parentNode.id==='brand'){
      document.getElementById('appbar').append(launcher);
      launcher.innerHTML=icon('ai',16)+'AI 助手';
      if(first&&startWithAssistant){
        launcher.click();
        const question=document.querySelector('#ai-edit-instruction');
        if(question&&!question.value)question.value='对照当前零件，选一个孔或一块面，告诉我怎样在三视图里找到它。';
      }
    }
    if(!first)await workbench.openDrawingDesk(mode,part);
  }finally{opening=false;}
}
async function assembling(key,gap){
  if(opening)return;
  opening=true;
  try{
    if(!assembly){
      const {createAssembly}=await import('../assembly/lab.js');
      show(false,true);
      assembly=createAssembly(assemblyRoot,{drawing,printing});
    }else show(false,true);
    await assembly.open(key,gap);
  }catch(err){
    if(!assembly)assemblyRoot.textContent='装配区无法启动。'+err.message;
    else assembly.notice(err.message);
    throw err;
  }finally{opening=false;}
}
async function printing(selection,first=false){
  if(opening)return;
  opening=true;
  try{
    if(!studio){
      const {createPrintLab}=await import('./studio.js');
      show(true);
      studio=createPrintLab(root,drawing);
    }else show(true);
    await studio.open(selection);
    if(!first)focusTitle();
    route('print',studio.currentId());
    if(first&&startWithAssistant&&!html.classList.contains('lesson-active'))root.querySelector('[data-action="ai"]')?.click();
  }catch(err){
    if(!studio){root.textContent='工作台载入失败，请刷新或检查 WebGL 支持。'+err.message;}
    else studio.notice(err.message);
    if(workbench&&!first)show(false);
    throw err;
  }finally{opening=false;}
}
printButton.addEventListener('click',async()=>{
  if(opening)return;
  try{
    const selection=workbench?.printSelection();
    printButton.disabled=true;
    await printing(selection);
  }catch(e){window.alert(e.message);}finally{printButton.disabled=false;}
});
document.getElementById('open-assembly').addEventListener('click',()=>assembling().catch(console.error));
document.getElementById('doc-tabs').addEventListener('click',e=>{
  const tab=e.target.closest('[data-mode]');if(tab){if(tab.dataset.mode!=='lab'||new URLSearchParams(location.search).get('mode')!=='lab')route(tab.dataset.mode);tab.scrollIntoView({inline:'nearest',block:'nearest'});}
});
document.addEventListener('keydown',e=>{
  if(html.classList.contains('printing')&&e.target.closest?.('#print-lab')){
    // Legacy global shortcuts must not unfold the desk behind the active lab.
    if(e.code==='Space' && !e.target.matches('input,button,textarea,select'))e.preventDefault();
  }
});
if(new URLSearchParams(location.search).get('lesson')==='hinge'){
  import('./lesson.js').then(({startLesson})=>startLesson({
    printRoot:root,assemblyRoot,
    async assemble(gap){await assembling('hinge',gap);return assembly;},
    async print(i,gap){
      const first=i===1?{type:'specimen',diameter:6,gap}:{type:'kit',key:'hinge',id:'tray',gap};
      await printing(studio?null:first,true);
      return studio;
    },
    leave(onAssembly){
      if(onAssembly){assembly?.link();assembly?.redraw();}
      else{route('print',studio?.currentId());studio?.redraw();}
    }
  })).catch(console.error);
}else if(html.classList.contains('assembling')){
  const q=new URLSearchParams(location.search);
  assembling(q.get('kit'),Number(q.get('gap'))).catch(console.error);
}else if(html.classList.contains('printing')){
  const id=new URLSearchParams(location.search).get('model');
  const kit=/^(hinge|pulley)-(\w+)(?:-g(20|30|35|40))?$/.exec(id);
  const sample=new URLSearchParams(location.search).get('case');
  printing(['baseline','grid-tree','no-support','layer12','layer28','hinge','hinge-tree','pulley'].includes(sample)?{type:'case',id:sample}:kit?{type:'kit',key:kit[1],id:kit[2],gap:kit[3]?Number(kit[3])/100:undefined}:/^fit[68]$/.test(id)?{type:'specimen',diameter:+id.slice(3)}:id?{type:'example',id}:null,true).catch(console.error);
}else drawing(null,null,true).catch(console.error);
