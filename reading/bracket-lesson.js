import {plans,bracketViews,mass} from './bracket.js';
import {clearanceDiagram} from './bracket-detail.js';
import {registerTutor} from '../tutor/registry.js';
import {diagram as captureDiagram,pictures} from '../tutor/pictures.js';
import {icon} from '../print/icons.js';

const task=(name,point,view,look,question,options,answer,hint,why)=>({name,point,view,look,question,options,answer,hint,why});
const [a]=plans;
export const bracketLessons={
 textbook13A:[
  task('从孔口找对应线',[43,0,27],'front','看主视图中孔圆的最高点。按“高平齐”找到左视图上方的孔虚线。',
    '孔中心距底面 19 mm，孔径 16 mm。孔顶距底面多少？',['11 mm','27 mm','35 mm'],1,
    '从孔中心到孔顶经过一个半径。','孔半径是 8 mm，孔顶距底面 19 + 8 = 27 mm。'),
  task('斜肋在哪一侧',[a.tangent[0]/2,16,(a.tangent[1]+6)/2],'top','从斜边跟到俯视图。斜肋投影形成一条 6 mm 宽的窄带。',
    '斜肋与底板的哪个面齐平？',['前侧面','后侧面'],1,
    '俯视图中，靠近主视图的长边是底板后缘。','俯视图中的窄带贴着后缘。左视图中的肋板在左边，也靠后。')
 ],
 textbook13B:[
  task('板厚变化与孔中心',[43,0,31],'front','底板厚度由 6 增至 10 mm，要求孔中心高出板面 13 mm。切回 A，再看两条孔虚线的位置。',
    '模拟建议称孔中心仍距底面 19 mm。按给定条件应是多少？',['19 mm','23 mm','27 mm'],1,
    '先找量取起点。改动的是板厚，保持不变的是从板面量出的距离。','孔中心距底面 10 + 13 = 23 mm。孔圆和两条孔虚线都应上移 4 mm。'),
  task('材料增加了多少',[18,0,10],'front','打开“对照方案”查看体积，用同一种材料比较两个方案的实心质量。',
    '从 A 到 B，新增的实心体积最接近多少？',['490 mm³','4 897 mm³','22 937 mm³'],1,
    '找两次 STEP 体积测量的差值。','B 比 A 约多 4 897.10 mm³。打印用料还与填充、支撑和外壁路径有关。')
 ],
 textbook13C:[
  task('核对孔顶余厚',[43,0,27],'front','孔径仍为 16 mm，外弧半径缩到 9 mm。放大主视图，看孔顶和顶部外弧之间还剩多厚。',
    '孔顶到外圆弧最高点的距离是多少？',['1 mm','5 mm','9 mm'],0,
    '内、外圆弧同心。比较半径，不要直接减直径。','9 − 16 ÷ 2 = 1 mm。孔底距板面也只有 1 mm，打印前要单独检查这两处。'),
  task('右端跟着外弧走',[52,0,14],'front','孔中心距左端 43 mm，底板右端和耳板外侧齐平。观察主、俯视图右边界是否一起收短。',
    '如果沿用 56 mm 的底板，右端会多出多少？',['不变','4 mm','8 mm'],1,
    '从孔中心向右量一个外圆弧半径。','总长应为 43 + 9 = 52 mm。若仍用 56 mm，就会多出 4 mm。')
 ]
};
const fixed=n=>Number(n).toFixed(2);
export function reviewText(p){
 return `请核对第 13 章耳板支座方案 ${p.code}。单位为 mm，孔径 16，孔心距左端 43，底板厚 ${p.t}，孔心距底面 ${p.h}，外弧 R${p.r}。底板右端与耳板齐平，外弧与孔同心。
先写出基准，再分别推导总长、总高、孔顶余厚、孔底到板面的距离。在三视图中各指出一处可核对的证据。若只凭图无法判断，请标为待核实。
原始 STEP 体积为 ${fixed(p.volume)} mm³。按假设密度 7.85 g/cm³ 估算实心钢件理论质量。请区分实心质量、FDM 切片的耗材估算和实测质量，不推定承载能力。`;
}
function diagram(p){
 const {visiblePathData}=bracketViews(p).front;
 const svg=`<svg viewBox="-3 -41 74 49" role="img" aria-label="方案 ${p.code} 主视图，孔中心高 ${p.h} 毫米">
   <rect x="0" y="-${p.t}" width="${p.length}" height="${p.t}" fill="#d7e7ff"/>
   <g stroke="#163560" stroke-linecap="round" stroke-linejoin="round" stroke-width=".54" fill="none">
     ${visiblePathData.map(d=>`<path d="${d}"/>`).join('')}
   </g>
   <path d="M26 -${p.h}H61M43 2V-38" fill="none" stroke="#486889" stroke-width=".27" stroke-dasharray="3 1 .5 1"/>
   <path d="M43 -${p.t}v-${p.under}" stroke="${p.under===1?'#cb3300':'#e59012'}" stroke-width="1.4"/>
   <path d="M43 -${p.height}v${p.roof}" stroke="${p.roof===1?'#cb3300':'#e59012'}" stroke-width="1.4"/>
   <g class="br-dim" stroke="#215dc6" stroke-width=".37" fill="none"><path d="M-1 0h63m-2 0V-${p.h}m-1 0h2"/></g>
   <text x="62" y="-${p.h/2}" text-anchor="start" fill="#12449c">${p.h}</text>
   <text x="28" y="5.5" text-anchor="middle" fill="#334e75">总长 ${p.length}</text>
 </svg>`;
 return `<figure>${svg}</figure>`;
}
export function bracketComparison(root,onPlan,onPrint){
 const detail=document.createElement('dialog');
 detail.setAttribute('class','rd-help br-detail');
 root.append(detail);
 function enlarge(z){
    zoomed=z;
    detail.innerHTML=`<header><strong>方案 ${z.code} · 主视局部</strong><button type="button" aria-label="关闭局部放大" autofocus>${icon('close')}</button></header>
    <div class="rd-intro"><p>沿孔中心的竖线看。孔半径是 16 ÷ 2 = 8 mm。</p>
    ${clearanceDiagram(z)}
    <p>顶部用外弧半径减孔半径。底部从孔中心高 ${z.h} mm 减去孔半径和底板厚 ${z.t} mm。</p></div>
    <footer><small>省略后方斜肋和部分底板</small><button type="button">看清了</button></footer>`;
    for(const b of detail.querySelectorAll('button'))b.onclick=()=>detail.close();
    detail.showModal();
 }
 const modal=document.createElement('dialog');
 modal.className='br-comparison';
 modal.setAttribute('aria-label','第 13 章三种方案对照');
 root.append(modal);
 let p=a,metal='steel';
 let zoomed;
 registerTutor(()=>{
    if(!modal.open&&!detail.open)return;
    const local=detail.open,current=local?zoomed:p;
    return {key:'bracket:'+current.code+':'+local,title:'第 13 章 · 耳板支座对照',
      step:local?'主视局部 · 核对孔边尺寸':'比较三种方案',selection:'方案 '+current.code,
      goal:'以底面为共同基准。核对孔顶余厚、孔底至板面距离和实心质量。',
      rows:[...(local?[current]:plans).map(z=>['方案 '+z.code,z.dimensionStatus+' 孔底距板面 '+z.under+' mm，体积 '+z.volume.toFixed(2)+' mm³。']),
        ['质量计算',!local?(metal==='steel'?'钢 7.85':'铝 2.70')+' g/cm³，实心质量不等于切片用料':'']],
      capture:local?()=>pictures(()=>captureDiagram(detail.querySelector('.rd-intro svg'),'孔边放大')):null,
      suggestions:['孔顶余厚是怎么算的？','哪两个尺寸的基准不同？','怎样核对这个设计？']};
 },{priority:55});
 const $=s=>modal.querySelector(s);
 const totals=()=>{
   const density=metal==='steel'?7.85:2.70;
   const grams=plans.map(x=>mass(x,density));
   $('.br-formula').innerHTML=`<strong>${p.code} 的实心质量</strong>　${fixed(p.volume)} ÷ 1000 × ${density.toFixed(2)} ≈ <b>${fixed(mass(p,density))} g</b>
    <p>体积从 mm³ 换成 cm³，再乘假设密度 ${density.toFixed(2)} g/cm³。切片用料需另看喷嘴、外壁、填充和支撑。</p>`;
   for(const b of modal.querySelectorAll('[data-metal]'))b.setAttribute('aria-pressed',b.dataset.metal===metal);
   for(const [i,el] of Array.from(modal.querySelectorAll('.br-mass')).entries()){
     el.innerHTML=`<i style="width:${100*grams[i]/Math.max(...grams)}%"></i><b>${fixed(grams[i])} g</b>`;
   }
 };
 function show(x){
   p=x;
   const details=entries=>entries.map(([name,key])=>`<div class="br-row ${key}"><span>${name}</span>${plans.map(q=>
      `<b class="${q===p?'now':''} ${(key==='roof'||key==='under')&&q.roof===1?'thin':''}">${key==='volume'?fixed(q[key]):q[key]}</b>`).join('')}</div>`).join('');
   modal.innerHTML=`<header><div><strong>三种方案，同一底面</strong><small>第 13 章　配套 STEP · 孔径均为 ⌀16 · 单位 mm</small></div>
     <button data-br="close" aria-label="关闭方案对照">${icon('close')}</button></header>
    <div class="br-main" tabindex="0"><div class="br-head"><span>主视图<br>同一比例</span>${plans.map(z=>`<button data-br-plan="${z.code}" aria-pressed="${z===p}">方案 ${z.code}${diagram(z)}</button>`).join('')}</div>
    ${details([['底板厚度','t'],['孔中心高','h'],['外弧半径','r'],['总长','length'],['总高','height'],['孔顶余厚','roof'],['孔底距板面','under'],['体积 mm³','volume']])}
    <div class="br-alert"><span><b>${p.code} 的孔顶余厚</b>　${p.r} − 16 ÷ 2 = ${p.roof} mm</span><button data-br="detail">局部放大 · ${p.code}</button></div>
    <div class="br-toggle"><b>实心件理论质量</b><button data-metal="steel">钢</button><button data-metal="al">铝</button></div>
    <div class="br-row"><span>质量 g</span>${plans.map(()=>'<div class="br-mass"></div>').join('')}</div>
    <div class="br-formula"></div>
    <details><summary>用 AI 复核 · 可复制问题</summary>
    <textarea aria-label="核图问题" readonly rows="6">${reviewText(p)}</textarea>
    <button data-br="copy">复制复核问题</button> <small>仅复制文字，未向外发送。打印准备中还可导出复核图。</small></details></div>
    <button type="button" class="br-scroll" data-br="more">↓ 查看理论质量和复核问题</button>
    <footer><a href="./parts/${p.id}.step" download="第13章_方案${p.code}.step">${icon('download',15)} STEP 原件</a>
    <button data-br="print">打印 ${p.code}</button><button data-br="read">看 ${p.code} 三视图</button></footer>`;
   totals();
   if(!modal.open)modal.showModal();
   else $('.br-head [aria-pressed=true]').focus({preventScroll:true});
   const frame=$('.br-main'),more=$('.br-scroll');
   const refresh=()=>more.hidden=frame.scrollTop+frame.clientHeight>=frame.scrollHeight-3;
   frame.onscroll=refresh;
   size.disconnect();size.observe(frame);size.observe($('.br-formula'));
   refresh();
 }
 const size=new ResizeObserver(()=>{if(modal.open)$('.br-main')?.onscroll?.();});
 modal.addEventListener('close',()=>{if(!modal.open)size.disconnect();});
 modal.addEventListener('click',async event=>{
   const button=event.target.closest('button');
   if(!button)return;
   const {brPlan,metal:value,br}=button.dataset;
   if(brPlan)return show(plans.find(z=>z.code===brPlan));
   if(value){metal=value;totals();return;}
   if(br==='detail')return enlarge(p);
   if(br==='more')return $('.br-toggle').scrollIntoView({block:'start'});
   if(br==='copy'){
     try{await navigator.clipboard.writeText($('textarea').value);button.textContent='已复制';}
     catch{$('textarea').select();button.textContent='文字已选中，请复制';}
     return;
   }
   modal.close();
   if(br==='read'||br==='print'){
     await onPlan(p);
     if(br==='print')onPrint(p);
   }
 });
 return {modal,show,enlarge,detail};
}
