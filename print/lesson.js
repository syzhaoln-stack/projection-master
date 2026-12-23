import {sceneURL} from '../reading/chapter-link.js';
import {clearances,defaultGap,dimensions} from '../assembly/dimensions.js';
import {icon} from './icons.js';
import './lesson.css';
import {setTutorLesson} from '../tutor/registry.js';
import {tutorButton} from '../tutor/host.js';

export const syllabus=[
  ['拆开看结构','移动分解滑块。找出带两段轴套的固定页片，再找出带头销轴。'],
  ['试配并选择孔径','点选单边径向间隙，观察金色孔沿。下一步将用这个孔径生成两片合页。'],
  ['选择打印工艺','核对机型和材料。页片轴孔竖直，销头朝下，检查底边能否稳住细长零件。'],
  ['检查支撑','转到侧面，观察中间轴套底面和安装孔。支撑脚会落在配合面上吗？'],
  ['沿层检查','拖动层尺找到中间轴套开始的位置。逐线查看它的第一圈轮廓。'],
  ['核对与试制','检查整盘尺寸，下载试制包。实打前用目标机型重切片，清理支撑后再试配。'],
  ['动手装配','先把活动页片拖到蓝圈，再从上方穿入销轴。也可以点零件卡片。'],
  ['验证转动','转动页片。点「看间隙」切换孔径，观察哪一处间隙变了，哪一处保持不变。']
];

export async function startLesson({print,assemble,printRoot,assemblyRoot,leave}){
  const html=document.documentElement,q=new URLSearchParams(location.search);
  const band=document.createElement('section');
  band.className='course-band';band.setAttribute('aria-label','合页项目课');
  const visited=new Map();
  let gap=clearances.includes(Number(q.get('gap')))?Number(q.get('gap')):defaultGap('hinge');
  let index=-1,current=null,busy=false,assembly=false;
  html.classList.add('lesson-active');
  setTutorLesson(card=>{
    if(index<0 || !current || card.challenge || !['print','assembly'].includes(card.area))return card;
    return {...card,key:'hinge:'+index+':'+card.key,title:'合页项目课 · '+card.title,
      step:`第 ${index+1} / ${syllabus.length} 步 · ${syllabus[index][0]}`,goal:guidance().tip,
      rows:[['当前操作',card.step],['单边径向间隙',gap.toFixed(2)+' mm'],['孔径','Ø'+dimensions('hinge',gap).bore.toFixed(2)+' mm'],...(card.rows||[])]};
  });

  function url(){
    const u=sceneURL();
    u.searchParams.set('lesson','hinge');u.searchParams.set('stage',index+1);
    u.searchParams.set('gap',gap.toFixed(2));history.replaceState(null,'',u);
  }
  function updateFit(){
    const value=current?.lessonGap?.();
    if(clearances.includes(value))gap=value;
    const tag=band.querySelector('[data-fit]');
    if(tag)tag.textContent='Ø'+dimensions('hinge',gap).bore.toFixed(2);
    if(index>=0)url();
  }
  function guidance(){
    const info=current.lessonState(),key=info.evidence;
    let tip=syllabus[index][1],label='已看',sample=false;
    let short=['拖动分解滑块，找出带两段轴套的页片。','点选单边间隙，观察金色孔沿。','核对喷嘴、材料和层高。销头应向下。','侧看中间轴套。支撑会碰到端面吗？','拖动层尺，找到活动页片的轴套起点。','下载试制包后，用目标机型重新切片。','拖到蓝圈，或点“装入此件”。','转动页片，点「看间隙」换孔径。'][index];
    if(index===3||index===4){
      const geometric=key==='几何示意'||index===3&&(!info.overlay||key==='外部路径');
      if(geometric){
        sample=key==='几何示意';
        label='已看示意';
        if(index===3){
          tip=sample?'当前显示几何示意。'+(info.ready?'点“切片检查支撑与底边”核对，或对照标准案例。':'可对照标准案例，或在切片器中复核。'):
            '正在看示意。'+(key==='外部路径'?'外部路径的坐标未经校对，不会叠加。':'点“切片结果”核对支撑和底边。');
          short=sample?'支撑示意，需切片核对。':'示意图。对比切片结果。';
        }else{
          tip='当前为几何截面。'+(info.ready?'点“在本机切片核对”或导入匹配路径。':'导入匹配路径或对照标准案例。');
          short='几何截面，未载入路径。';
        }
      }else if(key==='外部路径'){
        label='外部路径';short='外部路径，请核对模型与工艺。';tip='外部文件与本盘的匹配关系未验证。先核对模型、摆放和尺寸。';
      }else{
        label=key;
        if(index===4){
          tip=key+' · 在 Z ≈ 20.1 mm 处点“逐线看”，观察支撑与活动页片轴套的挤出顺序。';
          short='在 Z ≈ 20.1 mm 处逐线看轴套起点。';
        }else if(info.style==='off'){
          tip=short='当前已关闭支撑。中间轴套的第一圈由什么承托？';
        }
        if(info.marked)tip+=' 通用切片未应用手绘标记。';
      }
    }else if(index===6&&info.installed===1){
      tip='页片已对齐。把带头销轴拖到蓝圈，或点“装入此件”，观察销轴如何穿过三段轴套。';
      short='对准轴线，把销轴从上往下穿入。';
    }else if(index===6&&info.installed===2){
      tip='两件均已装入。进入下一步，转动活动页片，看看哪些尺寸决定了配合。';
      short='两件已装入。下一步验证转动。';label='已装配';
    }else if(index===6){
      tip='把活动页片从零件盘拖到蓝圈，也可以点蓝圈或“装入此件”。再从上方穿入销轴。';
      label='已进入';
    }else if(index===5&&info.blocked){
      tip=short='工艺检查未通过。先回到第 3 步调整。';
    }
    if(info.inspect){tip=short='单件观察中。点“返回”继续这一步。';}
    return {tip,short,label,reference:sample?info.reference:null};
  }
  function sync(){
    if(index<0||busy)return;
    const before=gap;updateFit();
    const guide=guidance();
    if(gap!==before||band.dataset.tip!==guide.tip)paint();
  }
  function paint(){
    const {tip,short,label,reference}=guidance();
    visited.set(index,label);band.dataset.tip=tip;
    const sample=reference?`<a class="course-sample" href="?mode=print&case=${reference}" target="_blank" rel="noopener" title="在新标签中查看标准方案，保留当前设置">看 Ø6.60 案例 ${icon('external',13)}</a>`:'';
    const [name]=syllabus[index],n=index+1;
    band.innerHTML=`<div class="course-line">
      <button data-course="menu" aria-expanded="false" title="课程目录">
        <span>合页项目课</span><b>${n} / ${syllabus.length}</b>${icon('down',14)}</button>
      <div class="course-copy" aria-live="polite"><strong>${name}</strong><span data-fit></span>
      <p>${tip} ${sample}</p></div>
      <div class="course-buttons">
        <button data-course="prev" aria-label="上一步" ${index===0?'disabled':''}>${icon('prev',16)}<span>上一步</span></button>
        <button data-course="next">${n===syllabus.length?'完成':'下一步'}${icon(n===syllabus.length?'check':'next',15)}</button>
        <button data-course="exit" aria-label="退出项目课" title="回到自由工作台">${icon('close',16)}<span>退出</span></button>
      </div></div>
      <div class="course-task">${short} ${sample}</div>
      <div class="course-index">${syllabus.map((_,i)=>`<i class="${i===index?'now':visited.has(i)?'seen':''}"></i>`).join('')}</div>
      <div class="course-pop" hidden>
        <h3>合页项目课</h3><p>${tip} ${sample}</p>
        <div>${syllabus.map(([a],i)=>`<button data-course="${i}" aria-current="${index===i?'step':'false'}"><b>${i+1}</b> ${a} ${visited.has(i)?'· '+visited.get(i):''}</button>`).join('')}</div>
        <small>可跳到任一步。此课的装配进度独立于自由练习。退出后保留当前视图。</small>
      </div>`;
    band.querySelector('.course-buttons').prepend(tutorButton());
    updateFit();
  }
  async function move(i){
    if(busy||i<0)return;
    if(i>=syllabus.length)return finish();
    busy=true;band.setAttribute('aria-busy','true');
    try{
      if(current)updateFit();
      assembly=i===0||i>=6;
      current=assembly?await assemble(gap):await print(i,gap);
      const host=assembly?assemblyRoot:printRoot;
      if(!current)throw new Error('课程载入中，请稍后重试。');
      host.prepend(band);
      host.dataset.course=i+1;
      await current.teach(i,gap);
      index=i;
      paint();
    }catch(e){
      if(index<0){finish();throw e;}
      current.notice(e.message);
    }finally{busy=false;band.removeAttribute('aria-busy');}
  }
  function finish(){
    setTutorLesson(null);
    document.removeEventListener('click',watch,true);
    document.removeEventListener('keydown',hide);
    for(const el of [printRoot,assemblyRoot]){
      el.removeEventListener('lessonstate',sync);
      delete el.dataset.course;
    }
    html.classList.remove('lesson-active');
    band.remove();leave(assembly);
  }
  function hide(e){
    if(e.key==='Escape'){
      const pop=band.querySelector('.course-pop');
      if(pop)pop.hidden=true;
      band.querySelector('[data-course="menu"]')?.setAttribute('aria-expanded','false');
    }
  }
  function watch(e){
    if(band.contains(e.target)||busy)return;
    hide({key:'Escape'});
    const a=e.target.closest('[data-action]')?.dataset.action;
    if(a==='models'||a==='library'){e.preventDefault();e.stopPropagation();current.notice('退出项目课后即可更换模型。');return;}
    if(['switch-model','watch-case','desk','print-part','print-tray','to-specimen','previous','import','plan-read','old-vice','specimen','example'].includes(a))finish();
    else if(a==='fit-option'&&index===1){
      const next=Number(e.target.closest('[data-gap]').dataset.gap);
      if(clearances.includes(next)){
        e.preventDefault();e.stopPropagation();
        current.chooseHole(next);move(2);
      }
    }
  }
  band.addEventListener('click',e=>{
    const action=e.target.closest('[data-course]')?.dataset.course;
    if(!action||busy)return;
    if(action==='exit')return finish();
    if(action==='menu'){
      const pop=band.querySelector('.course-pop');pop.hidden=!pop.hidden;
      band.querySelector('[data-course="menu"]').setAttribute('aria-expanded',String(!pop.hidden));return;
    }
    move(action==='prev'?index-1:action==='next'?index+1:Number(action)).catch(console.error);
  });
  document.addEventListener('click',watch,true);
  document.addEventListener('keydown',hide);
  for(const el of [printRoot,assemblyRoot])el.addEventListener('lessonstate',sync);
  await move(Math.max(0,Math.min(syllabus.length-1,(parseInt(q.get('stage'),10)||1)-1)));
}
