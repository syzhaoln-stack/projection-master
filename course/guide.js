// The same chapter boundaries (seconds) are stored in walkthrough.mp4.
// Keep both the narration transcript and the transfer question available offline.
(()=>{
'use strict';
const projection=new URLSearchParams(location.search).get('film')==='projection'&&Boolean(window.projectionSteps);
const title=projection?'选面与移刀':'从读图到装配';
const rows=projection?window.projectionSteps:[
{"name":"点的投影与展开","href":"?mode=lab&lesson=point","action":"拖动空间点","q":"只增加 Z 坐标，哪张图里的点不动？","opts":["主视图","左视图","俯视图"],"correct":2,"why":"俯视图由 X 和 Y 定位。高度改变时，主视图和左视图里的点一起上下移动。","hint":"先想象自己从上往下看。点竖直上升，桌面上的投影会移动吗？","start":0,"duration":8.12,"voice":["只改高度，哪两个点会动？","现在展开，正面保持不动。"],"cues":[[0,"点的投影","只改高度，哪些点会动？"],[4.12,"展开投影面","正面不动，展开水平面和侧面"]],"chapter":3,"focus":[0.36,0.45]},
{"name":"补出侧面投影","href":"?mode=lab&lesson=point&chapter=3","action":"试着找位置","q":"确定左视图中点的高度，该对齐哪张图？","opts":["主视图","俯视图","任选一张"],"correct":0,"why":"主视图和左视图高平齐。宽度再从俯视图沿 45° 转折线传递。","hint":"俯视图提供长度和宽度。找能读出上下位置的那张图。","start":8.12,"duration":9.24,"voice":["轮到你补左视图。先从主视图带出高度，再沿四十五度线，转过来找宽度。"],"cues":[[0,"章节案例","主视图定高度，俯视图沿 45° 线传递宽度"]],"chapter":3,"focus":[0.55,0.45]},
{"name":"支座的构形步骤","href":"?mode=compound&model=textbook51&stage=1&view=free","action":"分步搭支座","q":"圆筒的中心孔沿前后方向贯穿，哪张图里能看到完整的圆？","opts":["俯视图","左视图","主视图"],"correct":2,"why":"视线沿圆筒轴线看，孔口是圆。转到上面看底板孔，再比较两个方向。","hint":"圆孔正对你的时候才是圆。哪一个视向与孔轴平行？","start":17.36,"duration":13.64,"voice":["先立起一块板，再放上圆筒和肋板。每次加一个，猜猜哪张图会变。","底板孔和圆筒孔，方向一样吗？"],"cues":[[0,"支座构形","逐次加底板、立板、圆筒和肋板"],[8.41,"孔的方向","比较两个孔的轴线方向"]],"chapter":5,"focus":[0.75,0.49]},
{"name":"在左视图里找 P 点","href":"?mode=compound&model=textbook51&stage=4&task=side","action":"在图上找 P 点","q":"假设选出的 P 点高度正确、位置偏左，应该核对什么？","opts":["长对正","宽相等","高平齐"],"correct":1,"why":"左视图把宽度画在水平方向。可从俯视图经 45° 转折线核对。","hint":"想一想左视图里的横坐标代表长度还是宽度。","start":31,"duration":9.16,"voice":["藏起一个点，试着补回来。","顺着箭头调整，再核对三条线。"],"cues":[[0,"找 P 点","对照主视图和俯视图，在左视图里点出 P 的位置"],[3.92,"自己核对","先按箭头调整，再看三条对应关系"]],"chapter":5,"focus":[0.86,0.33]},
{"name":"三种耳板支座","href":"?mode=explore&model=textbook13C","action":"对照三个原件","q":"假设孔径 16 mm 不变，外弧改为 R11，孔顶余厚是多少？","opts":["3 mm","5 mm","1 mm"],"correct":0,"why":"内外同心，余厚等于 11 − 16 ÷ 2 = 3 mm。换回 C 原件时，外弧是 R9。","hint":"R11 是半径，16 是直径。先把两项都换成半径。","start":40.16,"duration":17.68,"voice":["对齐底面再切换。哪个方案的孔，抬高了？","看最右边，两处都只剩一毫米。","同体积，铝比钢轻。这里算实心质量，打印用料另看切片。"],"cues":[[0,"三套原件","逐个切换方案，保持相同比例和底面"],[6.03,"核对余厚","方案 C 的孔顶余厚和孔底到板面的距离均为 1 mm"],[10.61,"比较方案","按体积和密度估算实心质量，打印用料另看切片"]],"chapter":13,"focus":[0.54,0.46]},
{"name":"缩放会改变什么","href":"?mode=print&model=textbook13C","action":"检查尺寸依据","q":"孔随外形缩到 75%，配原来的 16 mm 销轴会怎样？","opts":["仍有间隙","刚好贴合","无法穿过"],"correct":2,"why":"孔径已缩小到 12 mm，销轴仍为 16 mm。外形能放上打印板还不够，还要复核配合。","hint":"只缩小了耳板，销轴仍是原来的尺寸。","start":57.84,"duration":11.2,"voice":["转去打印，核对原始尺寸。","缩到四分之三，孔边也只剩零点七五毫米。"],"cues":[[0,"转入打印","打开尺寸依据，核对两处余厚"],[4.78,"等比缩放","缩到 75% 后，孔径 12 mm，余厚 0.75 mm"]],"chapter":13,"focus":[0.5,0.47]},
{"name":"设备、材料和层高","href":"?mode=print&model=textbook51","action":"选择打印机","q":"保持模型高度不变，层高从 0.20 改成 0.12 mm，几何层数怎么变？","opts":["增加","减少","不变"],"correct":0,"why":"在固定层高下，几何层数按高度除以层高向上取整。实际挤出高度还可能受首层和支撑影响。","hint":"把同一叠纸换成更薄的纸张，需要的张数怎样变化？","start":69.04,"duration":14.8,"voice":["先选手边的打印机。核对成型空间，再看它能装多大的喷嘴。","换材料先看温度。层高越小，层数越多。"],"cues":[[0,"打印准备","核对成型空间、喷嘴和温度上限"],[8.54,"材料与层高","换材料时检查温度，换层高时观察层数"]],"chapter":7,"focus":[0.78,0.42]},
{"name":"悬垂面与支撑","href":"?mode=print&case=grid-tree","action":"看支撑路径","q":"这次树状支撑用料更少。只凭克数，能判断用时吗？","opts":["一定更短","需要看路径","一定更长"],"correct":1,"why":"这组教学切片从 14.13 g 降至 12.21 g，用时却略长。网页笔刷只作标记，实际支撑在切片器复核。","hint":"还要考虑移动路径、回抽和每段速度。看两次切片的时间列。","start":83.84,"duration":10.16,"voice":["从下方找悬垂，切片前要复核标记。","这一次，树状支撑省料，却更慢。"],"cues":[[0,"支撑位置","笔刷只作标记，实际支撑需在切片器复核"],[5.13,"比较切片","本例换用树状支撑，预估少用 1.92 g，时间略长"]],"chapter":5,"focus":[0.48,0.51]},
{"name":"跟着一层看挤出","href":"?mode=print&case=hinge-tree","action":"逐线看合页","q":"判断支撑是否碰到轴套，停在哪一段最有帮助？","opts":["顶层封口","第一层底面","轴套下缘附近"],"correct":2,"why":"在轴套刚开始成形的高度，来回拖几层。对照支撑接口、零件外壁和轴孔，估计是否方便清理。","hint":"支撑从下方托住悬空部分。找零件开始离开下层轮廓的位置。","start":94,"duration":10.96,"voice":["看合页的切片记录。轴套下面，橙色的支撑垫在哪里？","停在一层，看挤出顺序。"],"cues":[[0,"逐层检查","橙色表示支撑，留意轴套下缘"],[7.05,"跟踪挤出","停在一个高度，看挤出顺序"]],"chapter":10,"focus":[0.4,0.54]},
{"name":"先做孔轴试片","href":"?mode=print&model=fit6","action":"选择试片孔径","q":"销轴 Ø6 mm，单边间隙改成 0.30 mm，孔径应是多少？","opts":["6.30 mm","6.60 mm","6.15 mm"],"correct":1,"why":"直径方向有两侧，孔径应为 6 + 2 × 0.30 = 6.60 mm。先记下实测值，再决定整套试件用哪个间隙。","hint":"画一个穿过轴心的直径。轴两边各有一处间隙。","start":104.96,"duration":12.36,"voice":["先打孔轴试片。这个示例，两边各留零点三五毫米。","下载试制包，再用自己的机型重新切片。"],"cues":[[0,"试配间隙","试配示例　销轴 Ø6 mm，单边 0.35 mm，孔径 Ø6.70 mm"],[7.03,"交给切片器","根据试配结果生成合页，用目标机型重新切片"]],"chapter":9,"focus":[0.5,0.45]},
{"name":"装好一副合页","href":"?mode=assembly&kit=hinge","action":"装配合页","q":"装销轴之前，两片合页先满足哪个条件？","opts":["轴套同轴","两片完全重合","表面贴紧"],"correct":0,"why":"轴套要交错排好并共用一条轴线，销轴才能穿入。装好后还可以转动活动页片。","hint":"两片不能占据同一位置。想象销轴需要沿什么方向穿过去。","start":117.32,"duration":12.88,"voice":["先把两片合页的轴套交错排好，再对准轴线，穿入销轴。","转动页片，观察销轴和轴套的相对运动。"],"cues":[[0,"装配合页","先交错排好轴套，再沿同一轴线穿入销轴"],[7.58,"验证运动","转动页片，观察销轴和轴套的相对运动"]],"chapter":10,"focus":[0.45,0.47]},
{"name":"把零件装进虎钳","href":"?mode=assembly&kit=vice","action":"拖入方块螺母","q":"小零件被挡住时，如何看清它从哪里进入？","opts":["跳到装好","只看正视图","暂停回看路径"],"correct":2,"why":"先看定位圈，再暂停演示，转动模型观察装入方向。也可以单步退回再试。","hint":"只看完成态，能判断零件进入的方向吗？","start":130.2,"duration":11.56,"voice":["从右边拿起方块螺母，拖到蓝圈里。","装入前先暂停。猜猜零件会从哪个方向进去？"],"cues":[[0,"装配虎钳","把右边的方块螺母拖到蓝色定位圈"],[4.71,"观察装入路径","演示可以暂停，猜一猜下一个零件的装入方向"]],"chapter":10,"focus":[0.72,0.44]},
{"name":"剖开看丝杠传动","href":"?mode=assembly&kit=vice&cut=1&board=1","action":"转动方头","q":"本模型每圈移动 4 mm。沿闭合方向转半圈，开度怎样变？","opts":["减小 4 mm","减小 2 mm","增大 2 mm"],"correct":1,"why":"没碰到行程端点时，半圈移动 2 mm。拖动方头，对照螺母、丝杠和活动钳口的位置。","hint":"一整圈才移动 4 mm。先算半圈的距离，再判断增减。","start":141.76,"duration":8.36,"voice":["剖开看，螺母在哪里？","转一圈，钳口开度减小四毫米。"],"cues":[[0,"剖开看传动","开度 39.34 mm。找到金色螺母，看丝杠从哪里穿过。"],[3.6,"转动一圈","顺时针一圈，开度从 39.34 mm 减至 35.34 mm。"]],"chapter":6,"focus":[0.534,0.25],"scale":1.65}
];

const stageLabels=projection?{0:'观察一个面',3:'调整与试切',8:'回到题图'}:{0:'读图与投影',4:'尺寸与制造',9:'试配与装配'};
const $=s=>document.getElementById(s);
const film=$('film'), seek=$('seek'), picker=$('chooser');
film.src=projection?'./faces.mp4':'./walkthrough.mp4';
const local=location.protocol==='file:';
if(projection){
  document.querySelector('aside h2').innerHTML='选面与移刀 <span>13 段 · 1 分 59 秒</span>';
  $('other-film').textContent='从读图到装配';
  $('other-film').href='./index.html';
}
if(local&&!location.pathname.endsWith('/index.html'))$('other-film').hidden=true;
const root=local? 'http://127.0.0.1:5187/':new URL('../',location.href).href;
const icons={
 zoom:'<circle cx="10" cy="10" r="7"/><path d="m15.5 15.5 6 6M6.5 10h7M10 6.5v7"/>',
 wide:'<circle cx="10" cy="10" r="7"/><path d="m15.5 15.5 6 6M6.5 10h7"/>',
 play:'<path fill="currentColor" stroke="none" d="M6 3.4v17.2L21 12Z"/>',
 pause:'<path stroke-width="4.6" d="M7 5v14M17 5v14"/>',
 repeat:'<path d="M5 4v6h6M5 10a8 8 0 1 1 0 5"/>',
 sound:'<path d="M3 9v6h4l5 4V5L7 9ZM16 8q4 4 0 8m3-11q7 7 0 14"/>',
 mute:'<path d="M3 9v6h4l5 4V5L7 9ZM16 9l6 6m0-6-6 6"/>',
 full:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
 shrink:'<path d="M4 9h5V4m6 0v5h5m0 6h-5v5m-6 0v-5H4"/>',
 open:'<path d="M6 18 18 6M8 6h10v10"/>',
 done:'<path d="m5 12 4.5 4.5 10-10"/>',
 next:'<path d="m9 5 7 7-7 7"/>'
};
const icon=name=>`<svg viewBox="0 0 24 24" height="20" width="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
function setIcon(id,name,label){
 const el=$(id);
 if(el.title===label)return;
 el.innerHTML=icon(name);
 el.title=label;el.setAttribute('aria-label',label);
}
const digits=n=>String(n).padStart(2,'0');
const clock=t=>Math.floor(t/60)+':'+digits(Math.floor(t%60));
const rowAt=u=>Math.max(0,Math.min(rows.length-1,(Number(new URL(u).searchParams.get('part'))|0)-1));
let i=rowAt(location.href),current=rows[i],ended=false,raf=0,seeked=false;
const end=()=>current.start+current.duration;
const answers=new Map();
const phone=matchMedia('(max-width:575px)');
function actionPosition(){
 const action=$('try');
 if(phone.matches)$('count').before(action);
 else $('forward').before(action);
}
phone.addEventListener('change',actionPosition);
actionPosition();
const continuous=()=>document.querySelector('input[name="auto"]:checked').value==='yes';
$('local').hidden=!local;
if(projection)$('paper').href='./projection-sheet.html';
if(local&&!location.pathname.endsWith('/index.html'))$('paper').href=projection?'./选面与移刀_学生任务单.pdf':'./课堂任务单.pdf';
for(const a of document.querySelectorAll('a[data-url]')){
 a.href=root+a.dataset.url;a.target='_blank';a.rel='noopener';
}
$('contents').innerHTML=rows.map((row,k)=>`${stageLabels[k]?'<h3>'+stageLabels[k]+'</h3>':''}
 <button type="button" data-row="${k}"><b>${digits(k+1)}</b><span>${row.name}</span><small>${clock(Math.round(row.duration))}</small></button>`).join('');
picker.innerHTML=rows.map((row,k)=>`<option value="${k}">${digits(k+1)}　${row.name}</option>`).join('');
const list=[...document.querySelectorAll('[data-row]')];
function fillList(){
 for(const [n,el] of list.entries()){
    el.setAttribute('aria-current',n===i?'step':'false');
    const done=answers.get(n)===rows[n].correct;
    el.classList.toggle('done',done);
    el.querySelector('b').innerHTML=done?icon('done'):digits(n+1);
    el.title=rows[n].name+(done?' · 已答对':'');
 }
}
function paintFeedback(){
 const answer=answers.get(i),win=answer===current.correct;
 for(const [n,el] of Array.from($('choices').children).entries()){
   el.className=answer===n?(win?'yes':'no'):'';
   el.setAttribute('aria-pressed',n===answer?'true':'false');
   el.textContent=(answer===n?(win?'✓ ':'× '):'')+current.opts[n];
 }
 $('feedback').hidden=answer===undefined;
 $('feedback').className=win?'yes':'no';
 $('feedback').textContent=win?'判断正确。'+current.why:answer===undefined?'':'再试一次。'+current.hint;
 fillList();
}
function show(n,move=true){
 i=n;current=rows[i];ended=false;
 setZoom(false);
 picker.value=String(i);
 $('index').textContent=digits(i+1);
 $('count').textContent=(i+1)+' / '+rows.length;
 $('name').textContent=current.name;
 $('ask').textContent=current.q;
 $('length').textContent=clock(Math.round(current.duration));
 $('choices').innerHTML=current.opts.map((a,j)=>`<button type="button" data-choice="${j}">${a}</button>`).join('');
 $('try').innerHTML=current.action+icon('open');
 $('try').href=root+current.href;
 $('build51').hidden=projection||i!==2;
 $('related').href=root+'?mode=lab&lesson=point&chapter='+current.chapter;
 $('related').title='第 '+current.chapter+' 章案例 · 可切换全部章节';
 $('notes').textContent=current.voice.join('');
 $('forward').innerHTML=(i===rows.length-1?'回到开头':'下一段')+icon('next');
 for(const el of document.querySelectorAll('[data-go="-1"]'))el.disabled=i===0;
 document.querySelector('.mobile [data-go="1"]').textContent=i===rows.length-1?'回到开头':'下一段';
 $('feedback').hidden=true;
 paintFeedback();
 $('issue').hidden=!film.error;
 if(move){
   if(film.readyState)film.currentTime=current.start+.04;
   else seeked=true;
 }
 if(!local||location.pathname.endsWith('/index.html')){
   const url=new URL(location.href);url.searchParams.set('part',String(i+1));
   try{history.replaceState(null,'',url);}catch{/* Some file: contexts disallow history updates. */}
 }
 document.title=current.name+' · '+title;
 tick();
}
function choose(n){
 film.pause();show(n);
 $('notes').parentElement.open=false;
}
let latest=null;
film.currentLesson=()=>{
 const answer=answers.get(i),done=answer===current.correct;
 const dt=ended?current.duration:Math.min(current.duration,Math.max(0,film.currentTime-current.start));
 const cue=current.cues.findLast(c=>c[0]<=dt)||current.cues[0];
 return {key:'film:'+(projection?'projection':'guide')+':'+i+':'+done,
  title:projection?'分段演示 · 选面与移刀':'课堂导览 · 从读图到装配',
  step:'第 '+(i+1)+' / '+rows.length+' 段 · '+current.name,goal:current.q,challenge:!done,
  rows:[['当前片段','第 '+current.chapter+' 章 · 本段 '+dt.toFixed(1)+' / '+current.duration.toFixed(1)+' 秒'],
    ['正在演示',cue[1]+' · '+cue[2]],['选项',current.opts.join(' / ')],
    ['已选',answer===undefined?'未选择':current.opts[answer]],['讲评',done?current.why:'']],
  suggestions:['这一秒在演示什么？','我该看画面里的哪个位置？',done?'这个结论怎么验证？':'给我一个提示，先别说答案']};
};
function tick(){
 let dt=ended?current.duration:Math.min(current.duration,Math.max(0,film.currentTime-current.start));
 const cue=current.cues.findLast(c=>c[0]<=dt)||current.cues[0];
 if(cue!==latest){
   latest=cue;
   $('cue').innerHTML=`<b>${cue[1]}</b> ${cue[2].replace(/(\d) (mm|g)\b/g,"$1\u00a0$2")}`;
 }
 seek.value=String(Math.round(dt/current.duration*1000));
 seek.style.setProperty('--done',seek.value/10+'%');
 $('clock').textContent=clock(Math.min(Math.round(current.duration),ended?Math.round(dt):Math.floor(dt)));
 seek.setAttribute('aria-valuetext','本段 '+dt.toFixed(1)+' 秒，共 '+current.duration.toFixed(1)+' 秒');
 if(ended)setIcon('play','repeat','重播本段');
 else if(film.paused)setIcon('play','play','播放本段');
 else setIcon('play','pause','暂停');
}
function monitor(){
 cancelAnimationFrame(raf);
 if(film.paused||film.ended){tick();return;}
 if(!film.seeking&&film.currentTime>=end()-.054){
   if(continuous()&&i+1<rows.length)show(i+1,false);
   else{
      ended=true;film.pause();
      film.currentTime=end()-.08;
      tick();return;
   }
 }
 tick();
 raf=requestAnimationFrame(monitor);
}
async function play(){
 if(film.error)return notice('无法载入演示。仍可做题，或点下方蓝色按钮进入实验。');
 if(ended||film.currentTime>=end()-.075||film.currentTime<current.start-.01){
   if(film.readyState)film.currentTime=current.start+.026;
   ended=false;
 }
 try{await film.play();monitor();}catch(e){
  if(e.name!=='AbortError')notice('暂时不能播放，请再点一次播放键。');
 }
}
const toggle=()=>film.paused?play():film.pause();
function notice(msg){$('issue').hidden=false;$('issue').textContent=msg;}
function mute(){
 film.muted=!film.muted;
 setIcon('sound',film.muted?'mute':'sound',film.muted?'打开声音':'静音');
}
function full(){
 if(document.fullscreenElement)document.exitFullscreen();
 else if($('screen').requestFullscreen)$('screen').requestFullscreen().catch(()=>notice('浏览器未开放全屏，可以使用窗口播放。'));
 else film.webkitEnterFullscreen?.();
}
function metadata(){
 if(seeked){film.currentTime=current.start+.04;seeked=false;}
 tick();
}
film.onloadedmetadata=metadata;
film.onplay=monitor;
film.onpause=()=>{cancelAnimationFrame(raf);tick();};
film.onseeked=()=>film.paused?tick():monitor();
film.onended=()=>{ended=true;tick();};
// Magnify a local part of the live video without changing its aspect or
// covering the instruction. Dragging pans independently of the time slider.
let enlarged=false,offsetX=0,offsetY=0,down,moved=false,panTimer;
function zoomScale(){
 return !projection&&i===12&&matchMedia('(max-width:650px)').matches&&!document.fullscreenElement?1.36:(current.scale||2);
}
function pan(x,y){
 const scale=zoomScale(),limit=(scale-1)/2;
 offsetX=Math.max(-limit,Math.min(limit,x));
 offsetY=Math.max(-limit,Math.min(limit,y));
 film.style.transform=enlarged?`translate(${offsetX*100}%,${offsetY*100}%) scale(${scale})`:'';
}
function setZoom(value){
 enlarged=value;
 $('screen').classList.toggle('zoomed',value);
 setIcon('zoom',value?'wide':'zoom',value?'恢复全图':'局部放大，拖动查看');
 $('zoom').setAttribute('aria-pressed',String(value));
 $('screen').classList.toggle('vise',!projection&&i===12);
 const [x,y]=current.focus,k=zoomScale();pan((.5-x)*k,(.5-y)*k);
 clearTimeout(panTimer);
 $('pan-tip').hidden=!value;
 if(value)panTimer=setTimeout(()=>$('pan-tip').hidden=true,1800);
}
$('zoom').onclick=()=>setZoom(!enlarged);
function reframe(){if(enlarged&&!projection&&i===12)setZoom(true);}
matchMedia('(max-width:650px)').addEventListener('change',reframe);
document.addEventListener('fullscreenchange',reframe);
const frame=$('frame');
frame.onpointerdown=e=>{
 moved=false;
 if(!enlarged)return;
 down={id:e.pointerId,x:e.clientX,y:e.clientY,a:offsetX,b:offsetY};
 frame.setPointerCapture(e.pointerId);
};
frame.onpointermove=e=>{
 if(!down||e.pointerId!==down.id||!enlarged)return;
 const dx=e.clientX-down.x,dy=e.clientY-down.y;
 if(Math.hypot(dx,dy)>5)moved=true;
 if(moved)pan(down.a+dx/frame.clientWidth,down.b+dy/frame.clientHeight);
};
frame.onpointercancel=frame.onlostpointercapture=frame.onpointerup=()=>{down=null;};
frame.onclick=()=>{if(!moved)toggle();};
film.onerror=()=>notice('无法载入演示。请确认视频文件完整，或直接点下方蓝色按钮进入实验。');
$('play').onclick=toggle;
$('sound').onclick=mute;
$('full').onclick=full;
$('rate').onchange=()=>film.playbackRate=Number($('rate').value);
seek.oninput=()=>{
 if(!film.readyState)return;
 ended=false;
 film.currentTime=current.start+Math.min(current.duration-.09,current.duration*seek.value/1000);
 tick();
};
$('contents').onclick=e=>{const el=e.target.closest('[data-row]');if(el)choose(+el.dataset.row);};
picker.onchange=()=>choose(+picker.value);
for(const b of document.querySelectorAll('[data-go]'))b.onclick=()=>choose((i+Number(b.dataset.go)+rows.length)%rows.length);
$('choices').onclick=e=>{
 const el=e.target.closest('[data-choice]');if(!el)return;
 film.pause();answers.set(i,+el.dataset.choice);paintFeedback();
};
document.addEventListener('click',e=>{if(e.target.closest('a'))film.pause();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)film.pause();});
document.addEventListener('fullscreenchange',()=>setIcon('full',document.fullscreenElement?'shrink':'full',document.fullscreenElement?'退出全屏':'全屏'));
document.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey||e.target.matches('input,textarea,select,button,a,summary'))return;
 if(e.key===' '){e.preventDefault();toggle();}
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
    e.preventDefault();seek.value=+seek.value+(e.key==='ArrowRight'?1:-1)*1000/current.duration;seek.oninput();
 }
 if(e.key.toLowerCase()==='m')mute();
 if(e.key.toLowerCase()==='z')setZoom(!enlarged);
 if(e.key.toLowerCase()==='f')full();
});
setIcon('sound','sound','静音');
setIcon('full','full','全屏');
show(i);
if(film.readyState)metadata();
if(film.error)film.onerror();
})();
