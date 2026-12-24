import {createAiModelAssistant} from '../ai-model-assistant.js';
import {AI_SHARED_DEFAULT} from '../ai-edit-protocol.js';
import {currentLesson,visible,textOf} from './registry.js';
import {lessonContext} from './context.js';
import './assistant.css';

const sparkle = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="m10 4 2.2 6.1L18 12l-5.8 2.1L10 21l-2.3-6.9L2 12l5.7-1.9Z"/><path d="M19 1v7m-3.5-3.5h7"/></svg>';
const caption = sparkle+'<b>AI<span> 助教</span></b>';
export function tutorButton(label='AI 助教') {
  const button=document.createElement('button');
  button.type='button'; button.dataset.askTutor=''; button.className='ask-tutor';
  button.innerHTML=caption;
  button.title=label; button.setAttribute('aria-label',label);
  button.setAttribute('aria-controls','ai-edit-panel'); button.setAttribute('aria-haspopup','dialog');
  return button;
}

export function mountTutor(mount) {
  let source=null,ui,settings,contextDetails,body,autoQuestion=false,localHintOpen=false;
  const needsHelp = state => ['unavailable','unconfigured','account'].includes(state);
  const read = () => {
    const card=currentLesson(source);
    const modal=source?.closest('dialog[open]');
    const heading=modal && textOf(modal,':scope > header h2,:scope > header strong,:scope > header h3');
    if(heading && heading!==card.title && !card.step?.includes(heading)) {
      card.key=(card.key||card.title)+':window:'+heading;
      card.rows=[['当前窗口',heading],...(card.rows||[])];
    }
    return card;
  };
  const classroom={
    mount,
    setup(controls){
      ui=controls;
      const {launcher,panel,el,instruction}=ui;
      launcher.className='ask-tutor';
      launcher.setAttribute('aria-label','AI 助教');
      launcher.setAttribute('aria-haspopup','dialog');
      launcher.title='AI 助教 · 结合当前步骤提问';
      launcher.innerHTML=caption;
      panel.classList.add('tutor-panel');
      panel.querySelector('#ai-edit-title').innerHTML=sparkle+' AI 助教';
      el('close').setAttribute('aria-label','关闭 AI 助教，回到当前步骤');
      el('model-label').textContent='机械制图';
      const header=panel.querySelector('.ai-edit-header');
      header.firstElementChild.append(el('model-label'));
      const swap=document.createElement('button');
      swap.type='button';swap.className='tutor-swap';swap.textContent='移到左侧';
      swap.title='移动助教，方便对照图样';
      swap.addEventListener('click',()=>{
        const left=panel.classList.toggle('tutor-left');
        swap.textContent=left?'移到右侧':'移到左侧';
      });
      header.insertBefore(swap,el('close'));
      const target=el('target').parentElement;
      target.firstElementChild.textContent='已带入当前步骤';
      contextDetails=document.createElement('details');
      contextDetails.className='tutor-facts';
      contextDetails.innerHTML='<summary>查看本次上下文</summary><dl></dl>';
      target.append(contextDetails);
      body=panel.querySelector('.ai-edit-body');
      instruction.rows=3;
      panel.querySelector('.ai-edit-label').textContent='想问什么？';
      el('include-views').parentNode.lastChild.textContent='附上当前画面';
      panel.querySelector('.ai-edit-upload').firstChild.textContent='添加图片';
      el('preview-images').textContent='预览';
      panel.querySelector('.ai-edit-vision p').textContent='可另附 2 张图片，每张不超过 6 MB。';
      const footer=el('generate').parentElement;
      footer.nextElementSibling.remove();
      const reconnect=el('retry-service');
      reconnect.classList.add('ai-edit-primary');
      reconnect.title='仅检查连接，不发送问题和图片';
      const local=document.createElement('button');
      local.type='button';local.dataset.ai='local-hint';local.hidden=true;
      local.textContent='查看本步提示';
      local.addEventListener('click',()=>{
        localHintOpen=true;
        contextDetails.open=true;
        contextDetails.querySelector('summary').focus({preventScroll:true});
        body.scrollTop=0;
      });
      footer.prepend(reconnect,local);
      const extra=el('undo').nextElementSibling;
      extra.classList.add('tutor-edit-hint');
      settings=document.createElement('details');
      settings.className='tutor-settings';
      settings.innerHTML='<summary>连接设置与隐私</summary>';
      const toggle=el('use-shared-service').parentElement;
      el('connection').querySelector('details').replaceWith(toggle);
      settings.append(el('connection'));
      body.append(settings);
      const review=document.createElement('button');
      review.dataset.ai='review-sheet';review.type='button';review.hidden=true;
      review.textContent='复制参数或保存打印复核图';
      review.addEventListener('click',()=>{
        const show=read().review;
        if(show){assistant.close();show();}
      });
      settings.before(review);
      const note=document.createElement('p');
      note.className='tutor-notice';
      note.textContent='发送时，DeepSeek 会收到问题、当前上下文、近期对话和附图。请勿发送敏感资料。';
      panel.append(note,footer);
      footer.before(el('status'));
      panel.querySelector('.ai-edit-vision').before(el('suggestions'));
    },
    connection(state){
      ui.el('model-label').textContent=({personal:'个人连接',checking:'检查连接中',ready:'共享模式',unconfigured:'服务未配置',unavailable:'连接失败',account:'暂不可用'})[state] || '机械制图';
      ui.panel.dataset.service=state;
      if(state==='personal') settings.open=true;
      ui.el('local-hint').hidden=contextDetails.hidden || !needsHelp(state);
      if(localHintOpen && (state==='ready'||state==='personal')){
        localHintOpen=false;
        contextDetails.open=false;
        ui.instruction.scrollIntoView({block:'nearest'});
      }
    },
    paint(context){
      const {el,panel}=ui;
      const {step,goal,rows,selection,challenge,canCapture}=context.lesson;
      el('review-sheet').hidden=!read().review;
      panel.querySelector('.ai-edit-vision p').textContent=context.lesson.privateSource?
        '本地文件默认不附图。请确认图纸可以分享，再勾选附图。':'可另附 2 张图片，每张不超过 6 MB。';
      el('scope').textContent=selection&&!step.includes(selection)?step+' · '+selection:step;
      el('target').parentNode.firstElementChild.textContent=challenge?'已带入当前题目 · 提示模式':'已带入当前步骤';
      const facts=contextDetails.querySelector('dl'); facts.replaceChildren();
      const originalFacts=context.modelFacts;
      const extra=originalFacts.summary.split('\n').slice(rows.length).join(' ');
      for(const [name,value] of [
        ['当前任务',goal],['选中',selection],['特征',originalFacts.selectedComponent?.description!==goal?originalFacts.selectedComponent?.description:''],
        ...rows,['模型资料',extra],['投影',originalFacts.projectionNotes?.join(' ')],
        ['构件',originalFacts.components?.map(x=>x.label+' × '+x.count).join('、')],
        ['尺寸',originalFacts.dimensions?.map(x=>x.label+' '+x.value+x.unit).join('、')],
        ['可调参数',context.parameters.map(x=>x.label+' '+x.value+(x.unit||'')).join('、')]
      ]) {
        if(!value) continue;
        const dt=document.createElement('dt'),dd=document.createElement('dd');
        dt.textContent=name;dd.textContent=value;
        facts.append(dt,dd);
      }
      contextDetails.hidden=!facts.children.length;
      el('local-hint').hidden=contextDetails.hidden || !needsHelp(panel.dataset.service);
      el('include-views').parentElement.hidden=!canCapture;el('preview-images').hidden=!canCapture;
      panel.querySelector('.tutor-edit-hint').hidden=!context.parameters.length;
    },
    beforeOpen(trigger){
      source=trigger;localHintOpen=false;currentLesson(source,true);
      contextDetails.open=false;
    },
    opened(context){
      body.scrollTop=0;
      if(autoQuestion && !ui.instruction.value) ui.instruction.value=context.lesson.suggestions[0];
      autoQuestion=false;
      if(!ui.el('conversation').hidden)ui.el('messages').lastElementChild?.scrollIntoView({block:'start'});
    },
    closed(){source=null;}
  };
  const assistant=createAiModelAssistant({classroom,sharedByDefault:AI_SHARED_DEFAULT,
    backupUrl:AI_SHARED_DEFAULT ? import.meta.env?.VITE_AI_BACKUP_URL : undefined,
    getContext:()=>lessonContext(read()),
    applyPlan:(...args)=>read().applyPlan?.(...args),
    captureImages:async()=> {
      try{return (await read().capture?.()) || [];}catch{return [];}
    }
  });
  const triggerSelector='[data-ask-tutor],#print-lab [data-action="ai"]';
  document.addEventListener('click',event=>{
    const button=event.target.closest?.(triggerSelector);
    if(!button || button.disabled) return;
    event.preventDefault();event.stopPropagation();
    assistant.open(button);
  },true);
  // Native modal dialogs live above the document. Add the entry in their own
  // header, leaving the original close control, focus and scroll state intact.
  function equip(dialog){
    if(dialog===ui.panel || !dialog.open || dialog.querySelector('[data-ask-tutor]'))return;
    const header=dialog.querySelector(':scope > header,:scope > form > header');
    const button=tutorButton();
    if(header) {
      header.insertBefore(button,header.lastElementChild);
    } else {
      button.classList.add('tutor-dialog-corner');dialog.append(button);
    }
  }
  new MutationObserver(changes=>{
    for(const {target} of changes) if(target.tagName==='DIALOG')equip(target);
  }).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
  document.querySelectorAll('dialog[open]').forEach(equip);
  const auto=new URLSearchParams(location.search).get('ai')==='1';
  let started=false;
  return { ...assistant, autoOpen(isReady=()=>true){
    if(!auto || started || ui.panel.open) return;
    started=true;
    const deadline=performance.now()+6500;
    function enter(){
      if(ui.panel.open) return;
      if(performance.now()<deadline&&!isReady()) {setTimeout(enter,100);return;}
      autoQuestion=true;
      const candidates=[...document.querySelectorAll(triggerSelector+',#ai-edit-launcher')].filter(visible);
      assistant.open(candidates.findLast(button=>button.closest('dialog[open]')) || candidates[0] || ui.launcher);
    }
    requestAnimationFrame(enter);
  }};
}
