import {chapterLink} from '../reading/chapter-entry.js';
import {btn,glyph,flow,tab,row,note} from '../print/ui.js';
import {icon,logo} from '../print/icons.js';
import {models,meta,motionAt,poseAt,ordered} from './catalog.js';
import {fitControls,fitSketch} from './fit-diagram.js';
import {stepPath} from './dimensions.js';
import {fitResult,referenceText} from '../print/observations.js';
import {fmt} from '../print/profiles.js';

const num=n=>('0'+n).slice(-2);
const heading={build:'装配',take:'拆卸',operate:'运动',inspect:'零件'};
const action=(key,name,current)=>tab('switch-model',name,current===key,`data-id="${key}"`);
export const shell=()=>`
 <header class="pl-header">
  <div class="pl-logo">${logo}<strong>现代机械制图</strong>${chapterLink}</div>
  <nav class="pl-nav" aria-label="课程导航">${flow('lab','投影基础')}${flow('compound','组合体')}${flow('explore','模型与三视图')}
    ${flow('print','3D 打印')}${btn('home','装配实验','','current','aria-current="page"')}${flow('quiz','空间练习')}</nav>
  <div class="pl-actions">${glyph('help','help','装配指南')}${btn('old-vice','原版虎钳','box','pl-assist')}${btn('navigation','课程','grid','compact-nav')}</div>
 </header>
 <div class="pl-body">
  <main class="pl-stage asm-stage">
   <div class="asm-lecture">
    <strong>虎钳 · 纵剖</strong>
    ${btn('fit','斜看','isom')+btn('side','正看','views')+btn('board','退出讲解','close','board-close')}
   </div>
   <div class="asm-scene">
    <svg class="asm-path" width="100%" height="100%" aria-hidden="true"></svg>
    ${btn('place','<span>'+icon('plus',22)+'</span>','','asm-cue','hidden aria-label="点这里或拖入零件" title="点这里或拖入零件"')}
    <div class="asm-scale"></div><svg class="asm-callout" aria-hidden="true" width="100%" height="100%"></svg><div class="asm-viewtools"></div>
    <div class="asm-loading" role="status">读取装配体…</div>
    <div class="asm-legend"></div>
    <div class="asm-crank">
      <div class="asm-wheel" role="slider" tabindex="0" aria-label="从方头端转动丝杠，顺时针夹紧" aria-valuemin="0" aria-valuemax="55">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="43" fill="#f4f8ff" stroke="#bdd0ea" stroke-width="1.5"/>
          <circle cx="50" cy="50" r="37" fill="none" stroke="#6482ac" stroke-width="5" stroke-dasharray="1 8.687"/>
          <g fill="none" stroke="#2466bb" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
            <path data-turn-close d="M71 8 A47 47 0 0 1 96 53 M90 46 L96 54 L99 45"/>
            <path data-turn-open d="M29 8 A47 47 0 0 0 4 53 M10 46 L4 54 L1 45"/>
          </g>
          <g data-dial>
            <rect x="27" y="27" width="46" height="46" rx="5" fill="#284a7c" stroke="#17385c" stroke-width="1.4"/>
            <rect x="31" y="31" width="38" height="38" rx="4" fill="#4a6c94"/>
            <path d="M50 50V19" stroke="#feba55" stroke-width="5" stroke-linecap="round"/>
            <circle cx="50" cy="16" r="6" fill="#ef8316" stroke="white" stroke-width="2"/>
          </g>
          <circle cx="50" cy="50" r="4" fill="white"/>
        </svg>
      </div>
      <div><b data-dial-note>拖转方头</b><span data-direction>顺时针夹紧</span><strong data-slide></strong></div>
    </div>
   </div>
   <div class="asm-top">
     <div class="asm-title"></div><div class="asm-modes"></div><div class="asm-peek"></div>
   </div>
   <div class="asm-dock"></div>
  </main>
  <aside class="pl-inspector asm-rail" aria-label="零件盘">
    <div class="asm-models"></div><div class="asm-part-head"></div><div class="asm-cards"></div>
    <div class="asm-foot"></div>
  </aside>
 </div>
 <footer class="pl-status"></footer>
 <div class="asm-float" hidden></div>
 <dialog class="pl-dialog"><header><h2></h2>${glyph('dismiss','close','关闭')}</header><div class="dialog-main"></div></dialog>
 <div role="status" class="pl-toast" hidden></div>
 <div class="sr-only" aria-live="polite" data-announce></div>`;
export function title(s){
  const d=s.data;
  return `<div class="eyebrow">${d.level}<i></i>${d.count} 件<i></i>${d.principle}</div>
  <h1>${btn(document.documentElement.classList.contains('lesson-active')?'intro':'models',d.title+icon('down',18),'','','aria-haspopup="dialog"')}</h1>
  <span>${btn('help','操作指南','help')}${btn('intro',d.fit?'配合尺寸':'机构说明','info')}</span>`;
}
export const modeTabs=s=>Object.entries(heading).map(([k,n],i)=>tab('mode',icon(['box','layers','rotate','goal'][i],16)+n,s.mode===k&&!s.preview,`data-mode="${k}"`)).join('');
export const modelsTabs=s=>action('hinge','合页',s.data.key)+action('pulley','定滑轮',s.data.key)+action('vice','虎钳',s.data.key)+action('leap1c','飞机引擎',s.data.key);
export const peek=s=>s.data.key==='vice'&&s.mode==='operate'&&!s.preview?
  (s.cut?btn('board','放大讲解','full','asm-enter-board','title="放大讲解，按 Esc 返回"'):'')+btn('section',s.cut?'恢复外观':'剖开钳身','layers',s.cut?'chosen':'',`aria-pressed="${s.cut}"`):
  btn('preview',s.preview?'返回'+heading[s.mode]:'整机参考',s.preview?'back':'isom',s.preview?'chosen':'',`aria-pressed="${s.preview}"`);
export const tools=s=>glyph('fit','home','复位视角')+glyph('side','views',s.cut?'正对剖面':'正面观察')+
  glyph('focus','goal','对准当前零件','',s.step&&!s.preview?'':'disabled')+'<i></i>'+
  glyph('in','zoomIn','放大')+glyph('out','zoomOut','缩小')+
  (s.mode!=='inspect'&&!s.preview?'<i></i>'+glyph('xray','eye','透视遮挡',s.xray?'chosen':'',`aria-pressed="${s.xray}"`):'')+
  (s.mode==='build'&&!s.preview?glyph('trace','layers','整机虚影',s.trace?'chosen':'',`aria-pressed="${s.trace}"`):'');
export const legend=s=>s.cut?'纵剖示意 · 丝杠原位转动，金色螺母与活动钳身每圈移动 4 mm':s.preview?'分解位置用于认件，装拆请看引导轨迹':s.mode==='inspect'?'拖动旋转 · 滚轮缩放':s.mode==='operate'?s.data.description:
 s.complete?'':s.busy?'<b data-pose></b>':s.mode==='build'?'<span><i></i>目标位置</span><span><i></i>放置点</span><span class="asm-touch-guide">点零件，或拖到蓝圈</span>':'点按高亮零件或右侧卡片拆下';
export function head(s){
 const d=s.data,h=s.history;
 const basic=s.mode==='operate'||s.mode==='inspect'||s.preview;
 const name=s.preview?'整机组成':s.mode==='inspect'?'单件观察':s.mode==='operate'?'机构组成':s.mode==='take'?'拆卸顺序':'零件盘';
 const hint=s.mode==='build'?'把零件拖到蓝圈，或直接点卡片装入。':'按顺序选择，观察退让和旋出方向。';
 return `<div><h2>${name}</h2>${basic?'<span>'+d.count+' 件</span>':'<strong>'+h.length+' <small>/ '+d.steps.length+'</small></strong>'}</div>
  ${basic?'':`<div class="progress-line"><i style="width:${100*h.length/d.steps.length}%"></i></div>`}
  <p>${s.preview?'通过下方滑块分解装配体。':s.mode==='operate'?(s.cut?'从方头端看，拖转旋钮或移动开度尺。点卡片观察单件。':'移动滑块验证运动，点卡片观察单件。'):
  s.mode==='inspect'?(d.key==='vice'?'点击零件，单独旋转观察。':'点击零件，可送去 3D 打印或下载 STEP。'):
  s.complete?'本组已完成。可回放、拆解或验证运动。':hint}</p>`;
}
export function cards(s){
 const {data,mode}=s,view=mode==='inspect'||mode==='operate'||s.preview;
 const items=view?data.ids:ordered(data.steps,mode).map(st=>st.key);
 const all=items.map((key,i)=>{
   const p=meta[key];
   const active=view?mode==='inspect'&&key===s.selected:s.step?.key===key;
   const done=!view&&s.history.includes(key);
   const ready=!view&&s.choices.includes(key);
   const status=view?'':done?mode==='build'?'已装':'已拆':active?(s.busy?s.paused?'已暂停':'进行中':mode==='build'?'待装':'待拆'):ready?'可选':'';
   const cls=(active?'active ':'')+(ready?'ready ':'')+(done?'done ':'');
   return `<div class="asm-card ${cls}" data-id="${key}">
     ${btn('part',`<i>P${num(data.ids.indexOf(key)+1)}</i>${status?'<em>'+status+'</em>':''}
       <img src="${s.thumb(key)}" draggable="false" alt="">
       <b>${p.name}</b>`,'','asm-piece',`data-id="${key}" aria-label="P${num(data.ids.indexOf(key)+1)} ${p.name} ${status}" aria-pressed="${active}"`)}
     ${glyph('part-detail','info','查看'+p.name,'asm-detail',`data-id="${key}"`)}
   </div>`;
 }).join('');
 if(mode==='operate'&&data.fit&&!s.preview)return all+btn('gap-map',
   `<span>配合间隙 <b>换孔径 ${icon('next',14)}</b></span>
   ${fitSketch(data.key,data.fit.gap,s.value)}
   <small>深蓝固定 · ${data.key==='hinge'?'浅蓝':'金色'}转动 · 橙色间隙已放大</small>`,'','asm-clearance','aria-haspopup="dialog"');
 return all;
}
export function foot(s){
 const {data,mode,selected}=s;
 if(s.preview)return '';
 if(mode==='operate'&&data.fit&&document.documentElement.classList.contains('lesson-active'))return `<p class="asm-note">${data.fit.bore.toFixed(2)} mm 孔配 Ø${data.fit.pin} 轴。两片平展时为 0°。</p>`;
 if(mode==='operate')return `<p class="asm-note">${s.cut?'原 GLB 纵剖示意。剖开钳身、钳口板和方块螺母，隐藏近侧两颗钳口螺钉。丝杠、挡环和销保留完整外形。':data.limit}</p>`+btn('mode','回到装配','box','primary','data-mode="build"');
 if(mode==='inspect'){
   if(data.key==='vice')return note('原模型用于机构观察，不提供承力件的打印方案。')+btn('old-vice','原版自由取件','box','plain-wide');
   const dia=data.fit.pin,prev=fitResult(dia,data.fit.gap);
   return `<div class="asm-fit-recap">${btn('intro',referenceText(dia,data.fit.gap)+' '+icon('down',13),'','link-btn')}${prev?`<small>${prev}</small>`:''}</div>
    <div class="asm-fit-choice">${btn('to-specimen','先试配 Ø'+(data.key==='pulley'?8:6)+' 孔轴','measure','mini')}${btn('print-tray','整套排盘','grid','mini')}</div><div class="asm-transfer">
      <a download="${meta[selected].name}.step" href="${stepPath(data.key,selected,data.fit.gap)}" class="plain-wide">${icon('download')} P${num(data.ids.indexOf(selected)+1)} STEP</a>
      ${btn('print-part','试制此件','print','primary')}
    </div>`;
 }
 if(s.complete)return (mode==='build'&&data.key!=='vice'?btn('print-tray','整套排盘试制','print','plain-wide'):'')+`<div class="asm-controls">${btn('undo','撤回上步','back','plain-wide')}${btn('mode',mode==='build'?'验证运动':'重新装配','rotate','primary','data-mode="'+(mode==='build'?'operate':'build')+'"')}</div>`;
 return `<div class="asm-controls">${btn('undo',s.busy?'退回':'撤销','back','plain-wide',s.history.length||s.busy?'':'disabled')}
   ${s.busy?btn('pause',s.paused?'继续':'暂停',s.paused?'play':'pause','primary'):btn('place',mode==='build'?'装入此件':'拆下此件',mode==='build'?'plus':'minus','primary')}
 </div>`;
}
const range=(name,value,min,max,step,label)=>`<input type="range" min="${min}" max="${max}" step="${step}" value="${value}" style="--p:${(value-min)*100/(max-min)}%" data-asm-range="${name}" aria-label="${label}">`;
function controls(s){
 const playing=s.auto&&!s.paused;
 return `<div class="asm-auto">${btn('auto',playing?'暂停演示':s.auto?'继续演示':'自动演示',playing?'pause':'play','asm-play')}
   ${btn('speed',s.speed+'×','','asm-speed','title="调整演示速度"')}${glyph('reset','reset','重新开始')}</div>`;
}
export function dock(s){
 const {data,mode,step,selected}=s;
 if(s.preview)return `<div class="asm-demo"><div><h3>${data.title} · 整机与分解</h3><small>拖动滑块观察各件</small></div>
  <div><span>整机</span>${range('exploded',s.exploded,0,1,.01,'分解间距')}<span>分解</span></div></div>`;
 if(mode==='operate'){
   const op=data.operation;
   return `<div class="asm-demo asm-operation"><div><h3>${op.name}　<output data-operation></output></h3>
    ${data.fit?btn('gap-map','','','asm-gap-link','data-mechanism aria-haspopup="dialog"'):'<strong data-mechanism></strong>'}${glyph('op-home','reset','回到初始位置')}</div>
   <div>${btn('op-less',op.less,'minus','mini')}${range('operation',s.value,op.min,op.max,op.step,op.name)}${btn('op-more',op.more,'plus','mini')}</div></div>`;
 }
 if(mode==='inspect'){
   const part=data.parts.get(selected);
   return `<div class="asm-instruction"><div><h3>${part.name}</h3><strong>${part.dims.map(n=>fmt(n,2)).join(' × ')} mm</strong>
    ${btn('back-mode','返回','back','mini')}</div><p>${part.tip}</p></div>`;
 }
 if(s.complete){
   const build=mode==='build';
   return `<div class="asm-instruction"><div><h3>${icon('check')} ${build?'装配完成':'拆卸完成'}</h3>${btn('reset','再练一次','reset','mini')}</div>
   <p>${build?data.description:'基准件 '+meta[data.base].name+' 已保留。试着把刚才拆下的零件重新装回去。'}</p></div>`;
 }
 const part=data.parts.get(step.key),index=Math.max(0,s.history.length-(s.history.includes(step.key)?1:0));
 const info=mode==='build'?part.tip:step.label+'。'+(step.clearanceAxisWorld?'先解除轴向配合，再向上提起，避开相邻零件。':step.pitch_m?'按螺距反向旋出，脱离后沿轴线取走。':'沿孔轴线退出，观察相邻件的约束。');
 return `<div class="asm-instruction"><div><strong>步骤 ${num(index+1)} / ${num(data.steps.length)}</strong><h3>${part.name}</h3>${controls(s)}</div>
 <p>${info}</p>
 <div class="asm-scrub">${range('time',s.progress,0,1,.002,'本步动作进度')}<output data-fraction></output></div></div>`;
}
export function poseLabel(s){
 if(!s.step)return '';
 const p=poseAt(s.step,s.withdrawn),thread=s.step.pitch_m;
 const part=thread&&p.mm<s.step.threadedTravel_m*1000+.001;
 return (part?(s.mode==='take'?'旋出':'旋入'):'沿轨迹移动')+'　距装配位 '+fmt(p.mm,1)+' mm'+(part?' · '+fmt(Math.abs(p.angle)/(Math.PI*2),2)+' 圈到装配位':'');
}
export function updateDial(root,s){
 const motion=motionAt('vice',s.data.mechanism,s.value);
 const face=root.querySelector('.asm-wheel');
 face.querySelector('[data-dial]').setAttribute('transform','rotate('+(motion.turns*360)+' 50 50)');
 face.setAttribute('aria-valuenow',s.value.toFixed(2));
 face.setAttribute('aria-valuetext','开度 '+s.value.toFixed(2)+' 毫米，相对初始 '+Number(motion.turns.toFixed(2)).toFixed(2)+' 圈');
 face.querySelector('[data-turn-close]').style.display=s.atMin?'none':'';
 face.querySelector('[data-turn-open]').style.display=s.atMax?'none':'';
 root.querySelector('[data-dial-note]').textContent=s.atMin?'已闭合':s.atMax?'已达最大开度':'拖转方头';
 root.querySelector('[data-direction]').hidden=s.atMin||s.atMax;
 const label=s.atMin?'逆时针松开':s.atMax?'顺时针夹紧':Math.abs(motion.mm)<.005?'初始位置':(motion.mm<0?'夹紧 ':'松开 ')+Math.abs(motion.mm).toFixed(2)+' mm';
 root.querySelector('[data-slide]').textContent=label;
}
export function opLabel(s){
 const op=s.data.operation,m=motionAt(s.data.key,s.data.mechanism,s.value);
 return [(s.data.key==='vice'?s.value.toFixed(2):fmt(s.value,1))+' '+op.unit,s.data.key==='vice'?'相对初始 '+(Math.abs(m.turns)<.005?'':m.turns>=0?'↻ ':'↺ ')+Math.abs(m.turns).toFixed(2)+' 圈 · 4\u00a0mm/圈':
   '看间隙 · 径向 '+s.data.fit.gap.toFixed(2)+' mm'];
}
export const status=s=>`<div class="status-one"><i></i>${s.data.title}　·　${s.data.count} 件</div>
 <span>基准件　${meta[s.data.base].name}</span><span>${s.data.key==='vice'?'原始 GLB · 运动示意，未作干涉认证':'原创教学实体 · 不作承力用途'}</span>
 <span class="spacer"></span><span>拖动旋转　滚轮缩放　右键平移</span><span class="attribution">大连交通大学 · 赵诗宇</span>`;

export function dialog(id,s){
 const d=s.data;
 if(id==='navigation')return ['切换学习场景',`<div class="pl-menu">${flow('lab','投影基础')}${flow('compound','组合体')}${flow('explore','模型与三视图')}${flow('print','3D 打印')}${flow('quiz','空间练习')}${btn('old-vice','原版虎钳')}</div>`];
 if(id==='models')return ['选择装配体',`<div class="asm-picker">${['hinge','pulley','vice'].map(key=>{
    const a=models[key];return btn('switch-model',`<strong>${a.title}</strong><span>${a.level} · ${a.count} 件</span><small>${a.principle}${icon('next',15)}</small>`,'','plain-wide',`data-id="${key}"`);
  }).join('')}${btn('switch-model','<strong>飞机引擎</strong><span>LEAP-1C</span><small>纵剖与六组分解'+icon('next',15)+'</small>','','plain-wide','data-id="leap1c"')}</div><p>先装合页，再给滑轮穿轴，最后挑战机用虎钳。拓展观察可用飞机引擎对照三视图。</p>`];
 if(id==='gap-map'&&d.fit)return [d.title+' · 换孔径看间隙',
   `<div class="asm-compare"><p>${d.key==='hinge'?'折转角 '+fmt(s.value,1)+'°，平展时为 0°':'轮体转角 '+fmt(s.value,1)+'°'}。换一档，观察哪个间隙变了。</p>
    ${fitControls(d.key,d.fit.gap,s.value)}</div>`];
 if(id==='intro')return [d.title+' · '+d.principle,`<img class="asm-cover" alt="完整装配体" src="${s.thumb('full')}">
   ${row('基准件',meta[d.base].name)}${row('零件数量',d.count+' 件，含基准件')}<p>${d.description}</p>
   ${d.fit?fitControls(d.key,d.fit.gap):''}
   ${note(d.limit,'warn')}
   <p>${d.key==='vice'?'复用原始装配体。安装轨迹取自原模型的拆卸路径并反向播放。螺纹、销孔、导轨等处有网格接触或相交，不能据此确认公差与无干涉。运动模式回到装配基准再演示联动。':'装配几何按毫米建模。网页不计算重力、变形和摩擦，部分零件装入时需要临时扶住。打印前请核对朝向、孔径和试配余量。'}</p>
   ${btn('mode','试试机构运动','rotate','primary','data-mode="operate"')}`];
 return ['怎么装起来',`<ol>
  <li><b>看位置。</b> 先认基准件。橙色半透明模型标出目标，蓝圈对应送入起点。用「整机参考」查看完整结构。</li>
  <li><b>拿零件。</b> 拖动高亮卡片到蓝圈或橙色目标。也能直接点卡片、蓝圈或「装入此件」。同一钳口板的两颗 M8 可以互换次序。</li>
  <li><b>看动作。</b> 拖本步进度条查看旋入和避让。可半速、暂停、撤销。自动演示按顺序完成余下步骤。</li>
  <li><b>验证。</b> 到「运动」试转。点「零件」可单独观察。原创教具支持下载 STEP、单件试制和整套排盘。</li>
  </ol><p>键盘可用 Tab 选控件、回车操作。选中三维区时，方向键旋转，Home 复位，空格装入或暂停。</p>
  ${note('装配路径用于教学。留意临时支承和间隙，不作实机装配规范。')}
  ${btn('dismiss','开始操作','next','primary')}`];
}
