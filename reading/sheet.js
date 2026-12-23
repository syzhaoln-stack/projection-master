import {hiddenStrokes} from './hidden-strokes.js';
import {sheetLayout,drawingFrames,pointsOnSheet,letters,names} from './projection.js';
import {icon} from '../print/icons.js';
import {projectionInk} from './face-map.js';
import {cutInk} from './cutter-model.js';
import {dragOnSheet,toolTarget,holeGuide} from './cutter-sheet.js';
import {plotDrill,keyboardPlace} from './locate-point.js';

const path=pts=>pts.map(([x,y],i)=>(i%2?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)).join(' ');
const seq=points=>points.map(p=>p.join(',')).join(' ');
function guide(points,cls=''){
  return `<polyline class="rd-guide ${cls}" points="${seq(points)}"/>`;
}
function arrow([x,y],[u,v],cls){
  const span=Math.hypot(u-x,v-y);
  if(span<30)return '';
  const angle=Math.atan2(v-y,u-x)*180/Math.PI;
  return `<path class="rd-arrow ${cls}" d="M-6 -3.8 2 0 -6 3.8" fill="none" stroke-width="2" stroke-linejoin="round" transform="translate(${x+(u-x)*.56} ${y+(v-y)*.56}) rotate(${angle})"/>`;
}
function dot([x,y],visible,edge=false){
  return `<g class="rd-pin ${visible?'':'behind'}" transform="translate(${x} ${y})">
    <circle r="6.3" fill="white" opacity=".88"/><circle r="4.2" stroke-width="2" stroke="#a64b00" fill="${visible?'#ff9b18':'white'}" />
    <text x="8" y="${edge?10:-7}" fill="#a04400" paint-order="stroke" stroke="white" stroke-width="3" font-size="12" font-weight="750">P</text></g>`;
}
function drawKey(boxes,small,corner){
  const {top:t,side:s}=boxes;
  const left=s.left,top=t.top,span=s.width;
  const c=small?11:12;
  // Keep the angle away from both legs of the transfer line and the turn.
  const offset=Math.min(18,Math.max(14,span*.16));
  const stops=[.72,.35,.52,.12];
  const candidates=stops.flatMap(k=>[
    [left+k*span,top+k*span+offset+6],
    [left+k*span+offset+7,top+k*span-4]
  ]).filter(([x,y])=>x>left+7&&x<=left+span-7&&y>=top+12&&y<top+span-1);
  const [tx,ty]=candidates.find(([x,y])=>!corner||
    (Math.abs(y-corner[1]-4)>12||x>corner[0]+15)&&(Math.abs(x-corner[0])>15||y>corner[1]+16))||
    candidates[0]||[left+span/2,top+span/2+10];
  return `<path d="M${left} ${top}l${span} ${span}" fill="none" stroke="#b7c8dc" stroke-width="1.2" stroke-dasharray="7 3 1 3"/>
   <text x="${tx}" y="${ty}" text-anchor="end" font-size="${c}" fill="#5f7492" stroke="white" stroke-width="5" paint-order="stroke">45°</text>`;
}
export function createSheet(host,pick,onFocus){
  const svg=host.querySelector('svg'),actions=host.querySelector('.rd-view-buttons');
  let layout,source,selection,surface,evidence,drill,cut,active='',focus='',guides='all',hidden=true,strike=false,practice=false,scale=1;
  function render(){
    const w=host.clientWidth,h=host.clientHeight;
    if(!source||!w||!h)return;
    layout=sheetLayout(cut?.frames||drawingFrames(source),w,h,focus,{tool:!!cut&&!cut.after});
    const {boxes,scale:k}=layout,small=w<490||h<300;
    scale=k;
    svg.setAttribute('viewBox','0 0 '+w+' '+h);
    svg.setAttribute('width',w);svg.setAttribute('height',h);
    let labels='',ink='',color='',pins='',grid='',targets='';
    const pos=selection?pointsOnSheet(layout,selection.point):{};
    if(!focus&&guides!=='off'&&selection){
      const {front:f,top:t,side:s}=pos;
      if(guides==='all'||guides==='height')grid+=guide([f,s],'by-height');
      if(guides==='height')grid+=arrow(f,s,'by-height');
      if(guides==='all'||guides==='length')grid+=guide([f,t],'by-length');
      if(guides==='length')grid+=arrow(f,t,'by-length');
      if(guides==='all'||guides==='width'){
        const corner=[s[0],t[1]];
        grid+=drawKey(boxes,small,corner);
        grid+=guide([t,corner,s],'by-width');
        if(guides==='width')grid+=arrow(t,corner,'by-width')+arrow(corner,s,'by-width');
        grid+=`<circle cx="${s[0]}" cy="${t[1]}" r="3" fill="#068773"/>`;
      }
    }
    if(drill&&!drill.done){
      const exercise=plotDrill(drill,boxes,pos,guide);
      grid=exercise.grid+(drill.target==='front'?'':drawKey(boxes,small,[pos.side[0],pos.top[1]]));
      pins=exercise.pin;
    }else if(drill?.done==='demo'){
      pins=plotDrill(drill,boxes,pos,guide).pin;
    }
    for(const [view,b] of Object.entries(boxes)){
      const missing=drill?.target===view&&!drill.done;
      const item=source.projections[view];
      const transform=`translate(${b.x} ${b.y}) scale(${k})`;
      const renderPath=(className,list=[])=>list.map(d=>`<path class="${className}" d="${d}" vector-effect="non-scaling-stroke"/>`).join('');
      const selected=drill?drill.target===view:active===view&&!focus;
      const title=names[view],detail={front:'从前向后',side:'从左向右',top:'从上向下'}[view];
      const compact=b.width<158;
      if(cut&&!cut.after&&cut.image)color+='<g data-tool-layer="'+view+'" transform="'+transform+'">'+cutInk(cut.image,view)+holeGuide(cut,view)+'</g>';
      if(cut&&!cut.after&&cut.image)targets+=toolTarget(cut,view,transform);
      const pickedFace=surface?.views?.[view];
      const displayed=Boolean(pickedFace)&&surface.kind!=='feature';
      if(pickedFace)color+=`<g transform="${transform}">${projectionInk(pickedFace,view,small)}</g>`;
      const muted=!focus&&guides!=='off'&&guides!=='all'&&
        ({length:'side',height:'top',width:'front'})[guides]===view;
      const heightLine=pos.top&&view==='top'&&['all','length'].includes(guides);
      const rightCollision=heightLine&&pos.top[0]-b.left>b.width-28;
      const titleWidth=rightCollision&&b.width>119?b.width-29:b.width;
      let top=Math.max(2,b.top-layout.label+1);
      // A narrow end view still needs room for its complete result.
      // Extend labels to the outside so they never cover the adjacent view.
      const tight=displayed&&(small||titleWidth<185);
      let rowWidth=displayed?Math.max(Math.min((w-16)/2,tight?139:185),titleWidth):small?Math.max(85,titleWidth):titleWidth;
      let left=displayed||small?Math.max(3,Math.min(w-rowWidth-4,view==='side'?b.left:b.left+b.width-rowWidth)):b.left;
      if(displayed&&!focus&&view!=='top'){
        // A wide front view and narrow end view can steal one another's
        // button space. Reserve a separate strip for each, keeping the
        // projection scale and the drawing positions untouched.
        const least=b=>Math.min((w-16)/2,small||b.width<185?139:185);
        const split=Math.max(least(boxes.front)+8,Math.min(w-least(boxes.side)-8,
          (boxes.front.left+boxes.front.width+boxes.side.left)/2));
        if(view==='front'){
          rowWidth=Math.min(rowWidth,split-8);
          left=Math.max(4,Math.min(left,split-rowWidth-4));
        }else{
          rowWidth=Math.min(rowWidth,w-split-8);
          left=Math.min(w-rowWidth-4,Math.max(left,split+4));
        }
      }
      if(layout.rail){
        rowWidth=layout.rail-12;
        top=Math.max(0,Math.min(h-26,b.top+b.height/2-13));
        left=view==='side'?b.left+b.width+8:b.left-rowWidth-8;
      }
      const rail=layout.rail?'rd-side-label'+(w<360?' rd-short-label':''):'';
      labels+=`<div class="rd-view-label ${selected?'focus':''} ${tight?'rd-narrow':''} ${rail}" style="left:${left}px;top:${top}px;width:${rowWidth}px" data-view="${view}">
        <button data-r="match" data-v="${view}" title="${detail}看，点击把实体转到${title}方向"><b>${letters[view]}</b>${title}${displayed?'<small class="face-result">'+pickedFace.title+'</small>':compact||titleWidth<158?'':'<small>'+detail+'</small>'}</button>
        <button data-r="focus" data-v="${view}" aria-label="${focus?'显示三张图':'放大'+title}" title="${focus?'显示三张图':'单独放大'}">${icon(focus?'shrink':'full',small?13:15)}</button>
      </div>`;
      if(selection?.line&&!missing){
        color+=`<path d="${path(selection.line.views[view].map(b.map))}" fill="none" stroke="#ffaf36" stroke-width="${small?4.6:6}" stroke-linecap="round" opacity="${muted?.18:.72}"/>`;
      }
      if(selection&&!missing)pins+=`<g opacity="${muted?.25:1}">${dot(pos[view],selection.visible[view],pos[view][1]-b.top<14)}</g>`;
      ink+=`<g data-drawing="${view}" opacity="${muted?.36:1}" transform="${transform}" fill="none">
        ${hidden?renderPath('rd-hidden',hiddenStrokes(item)):''}${renderPath('rd-center',item.centerlinePathData)}${renderPath('rd-outline',item.visiblePathData)}
      </g>`;
    }
    if(!focus&&cut&&!cut.after){
      const a=boxes.side,b=boxes.top,x=a.left+a.width/2,y=b.top+b.height/2;
      const sw=small?32:47;
      grid+='<g transform="translate('+(x-sw)+' '+y+')" font-size="'+(small?11:13)+'" font-weight="550" fill="#765027" pointer-events="none">'+
         '<rect x="0" y="-16" width="16" height="11" rx="2" fill="#ffd56a"/><text x="21" y="-6">待切材料</text>'+
         '<path d="M0 11H16" fill="none" stroke="#ae6504" stroke-width="1.8" stroke-dasharray="4 2"/><text x="21" y="15">切刀轮廓</text></g>';
    }
    if(!focus&&!grid&&!drill&&!surface&&!cut){
      const b=boxes.top,a=boxes.side;
      if(a.width>84&&b.height>46){
        grid=`<g fill="#7084a0" font-weight="500" font-size="${small?11:14}" text-anchor="middle">
          <text x="${a.left+a.width/2}" y="${b.top+b.height/2-5}">第一角画法</text>
          <text x="${a.left+a.width/2}" y="${b.top+b.height/2+15}" font-size="${small?10:12}">三图同尺度</text>
        </g>`;
      }
    }
    if(surface&&!focus){
      const a=boxes.side,b=boxes.top;
      const x=a.left+.5*a.width,y=b.top+.5*b.height;
      if(surface.kind==='feature'&&b.height>=30){
        grid+=`<g transform="translate(${x} ${y})" text-anchor="middle" font-size="${small?11:13}" fill="#146b62">
         <rect x="-8" y="-25" rx="2" width="16" height="9" fill="#9ee6da" stroke="#1b9f8f"/><text y="0">构件范围</text><text y="17">含遮挡部分</text></g>`;
      }else if(b.height>=30)grid+=`<g font-size="${small?10.8:13}" fill="#385972" pointer-events="none" transform="translate(${x-(small?25:34)} ${y})">
        <rect x="0" y="-14" width="14" height="9" rx="2" fill="#65d4be" stroke="#15a98d"/>
        <rect x="0" y="6" width="14" height="9" rx="2" fill="#d0f4ed" stroke="#73c2b4"/>
        <text x="20" y="-5">可见</text><text x="20" y="15">被挡住</text>
      </g>`;
    }
    if(evidence==='flange'&&boxes.top){
      const b=boxes.top,[cx,cy]=b.map([0,0]),r=75*k;
      grid+=`<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#0c8170" stroke-width="1.6" stroke-dasharray="5 3"/>`;
      for(const x of [-1,1])for(const y of [-1,1]){
        const x0=cx+x*r/Math.SQRT2,y0=cy+y*r/Math.SQRT2;
        pins+=`<circle cx="${x0}" cy="${y0}" r="${small?3.3:4.2}" fill="#07866f" stroke="white" stroke-width="1.5"/>`;
      }
    }
    // A dashed guide needs contrast over a black edge in the placement exercise.
    if(drill&&!drill.done)svg.innerHTML=color+ink+grid+pins;
    else svg.innerHTML=color+grid+ink+pins+targets;
    actions.innerHTML=labels;
    host.dataset.single=focus;
    if(drill&&!drill.done){
      svg.setAttribute('tabindex','0');
      svg.setAttribute('aria-label','在'+names[drill.target]+'里点出 P 的位置，方向键移动，按住 Shift 微调，按回车核对。');
    }else{
      svg.removeAttribute('tabindex');
      svg.setAttribute('aria-label',cut&&!cut.after?'拖动黄区移动切刀。黄色虚线是切刀轮廓，实心黄区是待切材料。':'第一角三视图。点图中的面或棱，查看它在实体上的位置。');
    }
    host.classList.toggle('rd-thick',strike);
    host.classList.toggle('rd-testing',practice);
  }
  const observer=new ResizeObserver(render);observer.observe(host);
  dragOnSheet(svg,()=>cut);
  svg.addEventListener('click',e=>{
    if(!layout||cut)return;
    const r=svg.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
    if(drill){
      if(drill.done)return;
      const b=layout.boxes[drill.target],r=e.pointerType==='touch'?12:7;
      if(x<b.left-r||x>b.left+b.width+r||y<b.top-r||y>b.top+b.height+r){pick('');return;}
      pick(drill.target,b.inverse([x,y]),r/scale);
      return;
    }
    for(const [v,b] of Object.entries(layout.boxes)){
      if(x>=b.left-4&&x<=b.left+b.width+4&&y>=b.top-3&&y<=b.top+b.height+4){
        pick(v,b.inverse([x,y]),(e.pointerType==='touch'?10:5.2)/scale,e.shiftKey?'point':surface?'face':'auto');
        break;
      }
    }
  });
  host.addEventListener('dblclick',e=>{
    if(drill||e.target.closest('[data-tool-drag]')||e.target!==svg&&!svg.contains(e.target))return;
    if(!layout)return;
    const r=svg.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
    const view=Object.entries(layout.boxes).find(([,b])=>x>b.left&&x<b.left+b.width&&y>b.top&&y<b.top+b.height);
    if(view)onFocus(view[0]);
  });
  return {
    refresh(settings){
      ({source,selection,surface,evidence,drill,active,focus,guides,hidden,strike,practice,cut}=settings);
      render();
    },
    updateTool(){
      if(!cut||cut.after)return;
      for(const item of svg.querySelectorAll('[data-tool-layer]')){
        const view=item.dataset.toolLayer;
        item.innerHTML=cutInk(cut.image,view)+holeGuide(cut,view);
        svg.querySelector('[data-tool-drag="'+view+'"]')?.setAttribute('d',cut.image.outline[view]);
      }
    },
    nudge(key,fine){
      if(!drill||drill.done||!layout)return;
      const {q,radius}=keyboardPlace(layout.boxes,drill,key,scale,fine);
      pick(drill.target,q,radius);
    },
    projectPoint(p){return layout?pointsOnSheet(layout,p):null;}
  };
}
