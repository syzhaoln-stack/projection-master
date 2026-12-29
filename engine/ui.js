import {icon} from '../print/icons.js';
import {groups,views} from './data.js';

const button=(action,label,ic='',value='',css='',tip='')=>
  `<button type="button" data-jet="${action}" class="${css}" data-value="${value}" ${tip?'aria-label="'+tip+'" title="'+tip+'"':''}>${ic?icon(ic,17):''}${label}</button>`;
const tool=(id,ic,label)=>button(id,'',ic,'','jet-tool',label);
const opt=(id,label,ic)=>button(id,label,ic,'','jet-opt');
const pics=import.meta.glob('../assets/leap1c/*.webp',{eager:true,query:'?url',import:'default'});

export function shell(tabs){
  return `<main class="jet-work" aria-label="涡扇发动机交互模型">
    <div class="jet-top">
      <div class="jet-identity"><span>C919 · 涡扇发动机</span>
        <h1><button type="button" data-action="models" aria-haspopup="dialog">LEAP-1C ${icon('down',18)}</button></h1>
      </div>
      <div class="jet-modes" role="group" aria-label="观察方式">
        ${['exterior','section','explode','views'].map(v=>button('view',views[v],({exterior:'box',section:'compare',explode:'layers',views:'views'})[v],v)).join('')}
      </div>
    </div>
    <div class="jet-field">
      <div class="jet-anchors"><svg class="jet-leaders" aria-hidden="true"></svg></div>
      <div class="jet-sheet" hidden>
        <span>主视图</span><span>左视图</span><span>俯视图</span><span>轴测图</span>
        <svg class="jet-guides" aria-hidden="true"></svg>
      </div>
      <svg class="jet-flight" hidden aria-hidden="true"><path/></svg>
      <button type="button" class="jet-target" data-jet="place" aria-label="装入当前部件" hidden>${icon('plus',20)}</button>
      <div class="jet-wait" role="status"><span></span>${button('retry','重新加载','reset')}</div>
    </div>
    <div class="jet-base">
      <div class="jet-sub">
        <div class="jet-caption"></div>
        <div class="jet-tools" role="group" aria-label="相机">
          ${button('inlet','进气端','','','jet-angle')+button('side','正侧面','','','jet-angle')}
          ${tool('out','zoomOut','缩小')+tool('in','zoomIn','放大')+tool('home','reset','复位视角')}
        </div>
      </div>
      <div class="jet-dock">
        <div class="jet-playback">
          ${button('play','运转','play','','jet-blue')+tool('step','skip','前进一小步')}
          ${button('speed','1×','','','jet-rate','切换演示速度')}
        </div>
        <div class="jet-motion">
          ${opt('rotors','双转子','rotate')+opt('flow','气流','support')}
        </div>
        ${opt('bare','移除短舱','layers')}
        <div class="jet-range">${button('spread','合拢','layers','','jet-blue')}
          <label><span>分解程度</span><input type="range" min="0" max="100" step="1" value="100" aria-label="分解程度"><output>100%</output></label>
        </div>
        <div class="jet-projection">${button('clearPoint','清除选点','reset')+opt('axes','中心线','plus')}</div>
        ${opt('labels','标注','pin')}
        ${button('exercise','逐组装回','steps','','jet-opt')}
        <div class="jet-placement" hidden>
          ${button('leave','退出练习','back')+button('undo','上一步')}
          <span class="jet-count"></span>${button('place','装入','play','','jet-blue')}
        </div>
      </div>
    </div>
  </main>
  <aside class="jet-guide" aria-label="部件观察">
    <div class="jet-kits" role="group" aria-label="选择装配体">${tabs}</div>
    <div class="jet-aside-top"><h2>六大部件</h2>${button('all','看整体','box')}</div>
    <div class="jet-cards">${groups.map((g,i)=>{
      const url=pics[`../assets/leap1c/${g.id}.webp`];
      return button('part',`<small>0${i+1}</small>${url?`<img src="${url}" draggable="false" alt="">`:''}<span>${g.name}</span>`,'',g.id,'jet-part');
    }).join('')}</div>
    <section class="jet-info" aria-live="polite">
      <div class="jet-kind"></div><h3></h3><p></p><div class="jet-note"></div>
    </section>
    <div class="jet-continue">${button('solo','单独看','goal')+button('next','从风扇开始','right','','jet-blue')}</div>
    <div class="jet-disclaimer">教学简化模型 · 仅示意结构与相对运动</div>
  </aside><img class="jet-float" hidden alt="">`;
}
export function help(){
  return ['飞机引擎 · 观察指南',`<div class="jet-help">
    <h3>先看纵剖</h3><p>点“从风扇开始”或任选一个部件。蓝色表示选中的部件，拖动模型可以旋转，滚轮或双指可以缩放。点“复位视角”回到起点。键盘聚焦模型后，按 Home 复位，空格播放或暂停，右方向键单步前进。</p>
    <h3>看它怎么动</h3><p>“双转子”用青色表示低压转子，橙色表示高压转子。按“运转”慢放，按步进键逐次比较。两者按 1∶2 相对速度演示。气流模式用点迹区分内、外涵道，燃烧室下游的橙色点代表热燃气。</p>
    <h3>把部件分开看</h3><p>拖动分解滑块，观察各组的位置关系。此时省略短舱、部分罩壳和管线等结构，便于观察同轴关系。“单独看”保留当前观察方式。要看该组完整外形，切换到“外观”。</p>
    <h3>试着逐组装回</h3><p>在“六组分解”中点“逐组装回”。风扇总成作为基准，依次点蓝框部件，或将它拖入模型中的虚线圈。进度保存在当前网址里。顺序用于练习辨认空间位置。</p>
    <h3>用三视图核对位置</h3><p>按第一角画法布置。点图中表面，四个橙点表示同一个空间点，背面被遮挡的点也会标出。主、俯视图长对正，主、左视图高平齐，俯、左视图宽相等。</p>
    <p>基于 LEAP-1C 教学模型。分组与动作仅供读图学习，不代表真实的拆装工序、运行数据或流场计算，不可作为制造或维修依据。</p>
  </div>`];
}
