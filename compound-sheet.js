// All positions in this overlay are CSS pixels. The three original SVGs
// remain the source of truth for the drawing and its export geometry.
const keys=['front','side','top'];

export function fitView(frame, box) {
  const [x,y,w,h]=frame;
  const scale=Math.min(box.width/w,box.height/h);
  const left=box.x+(box.width-w*scale)/2-x*scale;
  const top=box.y+(box.height-h*scale)/2-y*scale;
  return {scale,at:(u,v)=>[left+u*scale,top+v*scale]};
}

// Each extension must touch a real feature. For example the high point of a
// rounded upright is on its axis, far inside the right edge of the base.
// Kernel millimetres are mapped to drawing (length, -height, depth).
export function exposedLimits(bounds,lines) {
  const {x,y,width,height}=bounds.front;
  const {x:depth,width:span}=bounds.side;
  const extrema=[[x,x+width],[y,y+height],[depth,depth+span]];
  const edges=extrema.map((pair,axis)=>pair.map(value=>{
    const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    let closest=Infinity;
    for(let i=0;i<lines.length;i+=3){
      const q=[lines[i],-lines[i+2],-lines[i+1]];
      const error=Math.abs(q[axis]-value);
      if(error>closest+1e-5)continue;
      if(error<closest-1e-5){
        closest=error;min.fill(Infinity);max.fill(-Infinity);
      }
      for(let j=0;j<3;j++){
        min[j]=Math.min(min[j],q[j]);
        max[j]=Math.max(max[j],q[j]);
      }
    }
    // A tessellated crown may straddle the analytical top without a
    // vertex there. Use the midpoint of its nearest supporting chord.
    // Exact flat faces still use their ends, never their centre.
    if (closest>1e-5) {
      const chordMin=[Infinity,Infinity,Infinity],chordMax=[-Infinity,-Infinity,-Infinity];
      for(let i=0;i+5<lines.length;i+=6){
        const a=[lines[i],-lines[i+2],-lines[i+1]];
        const b=[lines[i+3],-lines[i+5],-lines[i+4]];
        if([a,b].some(q=>Math.abs(q[axis]-value)>closest+1e-5))continue;
        for(let j=0;j<3;j++){
          const mid=(a[j]+b[j])/2;
          chordMin[j]=Math.min(chordMin[j],mid);
          chordMax[j]=Math.max(chordMax[j],mid);
        }
      }
      if(Number.isFinite(chordMin[0]))return {min:chordMin,max:chordMax};
    }
    return {min,max};
  }));
  return {...bounds,edges};
}

export function alignmentSegments({front:f,side:s,top:t},bounds,point) {
  const {x,y,width,height}=bounds.front;
  const {x:depth,width:span}=bounds.side;
  const length=[],elevation=[],transfer=[];
  const xs=point?[point[0]]:[x,x+width];
  const ys=point?[point[1]]:[y,y+height];
  const ds=point?[point[2]]:[depth,depth+span];
  const [byX,byY,byD]=bounds.edges;
  xs.forEach((u,i)=>{
    const edge=byX[i];
    length.push([f.at(u,point?point[1]:edge.max[1]),t.at(u,point?point[2]:edge.min[2])]);
  });
  ys.forEach((v,i)=>{
    const edge=byY[i];
    elevation.push([f.at(point?point[0]:edge.max[0],v),s.at(point?point[2]:edge.min[2],v)]);
  });
  for (let i=0;i<ds.length;i++){
    const d=ds[i],edge=byD[i];
    const a=t.at(point?point[0]:edge.max[0],d);
    const b=s.at(d,point?point[1]:edge.max[1]);
    transfer.push([a,[b[0],a[1]],b]);
  }
  const start=[s.at(depth,0)[0],t.at(0,depth)[1]];
  const end=[s.at(depth+span,0)[0],t.at(0,depth+span)[1]];
  return {length,elevation,transfer,start,end};
}

function drawingBounds(overlay,projections){
  const temp=overlay.ownerDocument.createElementNS(overlay.namespaceURI,'path');
  temp.setAttribute('visibility','hidden');
  overlay.append(temp);
  const bounds={};
  for(const key of keys){
    temp.setAttribute('d',projections[key].visiblePathData.join(' '));
    bounds[key]=temp.getBBox();
  }
  temp.remove();
  return bounds;
}

function guideDrawing({length,elevation,transfer,start,end}){
  const series=(items,cls)=>items.map(points=>`<polyline class="${cls}" points="${points.map(p=>p.join(',')).join(' ')}"/>`).join('');
  const [x,y]=start,[u,v]=end;
  const diagonal=`<path d="M${x-5} ${y-5} L${u+5} ${v+5}" class="turn-line"/>`;
  const turn=transfer.map(([,p])=>`<circle cx="${p[0]}" cy="${p[1]}" r="3.2"/>`).join('');
  const offset=Math.min(27,Math.max(15,(u-x)/4));
  const midX=(x+u)/2,midY=(y+v)/2;
  // Keep the annotation in the unused half of the depth-transfer square.
  const pos=transfer.length===1 && transfer[0][1][0]<midX ? 1 : -1;
  return diagonal+series(length,'by-length')+series(elevation,'by-height')+series(transfer,'by-depth')+turn+
    `<text x="${midX+pos*offset}" y="${midY-pos*offset+4}">45°</text>`;
}

export function setupCompoundSheet(board,onResize,options){
  if(!board)return null;
  const panel=board.parentElement,svg=board.querySelector('.sheet-guides');
  const scaleLabel=panel.querySelector('.sheet-scale');
  const guide=panel.querySelector('[data-sheet-action="guides"]');
  const zooms=Array.from(panel.querySelectorAll('[data-zoom-view]'));
  const slots=Object.fromEntries(keys.map(k=>[k,board.querySelector('.compound-view-card.'+k+' .compound-view-image')]));
  let show=new URLSearchParams(board.ownerDocument.location.search).get('guides')==='1';
  let focus='',source,modelBounds,edgePoints,point,frameId=0;
  const workspace=panel.closest('.compound-workspace');
  const controls=Array.from(panel.closest('#compound-shell').querySelectorAll('[data-scroll-view]'));
  function choosePanel(key){
    workspace.dataset.mobilePanel=key;
    workspace.scrollTop=0;
    for(const button of controls)button.setAttribute('aria-pressed',String(button.dataset.scrollView===key));
    schedule();
  }
  for (const button of controls)button.addEventListener('click',()=>choosePanel(button.dataset.scrollView),options);
  workspace.addEventListener('click',event=>{
    if(event.target.closest('[data-open-sheet]')){
      choosePanel('paper');
      controls.find(button=>button.dataset.scrollView==='paper')?.focus({preventScroll:true});
    }
  },options);
  choosePanel(show?'paper':'model');
  function paint(){
    frameId=0;
    const aligned=!!source && board.classList.contains('is-scale-aligned');
    const enabled=show&&aligned&&!focus;
    const base=board.getBoundingClientRect();
    const boxes={};
    for(const k of keys){
      const slot=slots[k].getBoundingClientRect();
      if(!source||!slot.width||!slot.height)continue;
      boxes[k]=fitView(source[k].frame||source[k].viewBox.split(/\s+/).map(Number),{
        x:slot.left-base.left,y:slot.top-base.top,width:slot.width,height:slot.height
      });
    }
    const sizes=Object.values(boxes).map(b=>b.scale);
    const common=aligned && sizes.length===3 && Math.max(...sizes)-Math.min(...sizes)<.01;
    const draw=enabled&&common&&!!edgePoints?.length;
    guide.disabled=!!focus||!common||!edgePoints?.length;
    guide.setAttribute('aria-pressed',String(draw));
    board.classList.toggle('has-guides',draw);
    panel.classList.toggle('has-guides',draw);
    scaleLabel.textContent=focus?'单图放大':common?'三图同尺度':'三视图';
    panel.querySelector('.sheet-instruction').innerHTML=draw?
      '<b>长对正</b><b>高平齐</b><b>宽相等</b>':focus?'点图名返回三图':'点图名可放大';
    if(draw){
      modelBounds??=exposedLimits(drawingBounds(svg,source),edgePoints);
      svg.innerHTML=guideDrawing(alignmentSegments(boxes,modelBounds,point));
    }else if(svg.firstChild)svg.replaceChildren();
    onResize();
  }
  function schedule(){
    if(!frameId)frameId=requestAnimationFrame(paint);
  }
  const observer=new ResizeObserver(schedule);
  observer.observe(board);
  for(const slot of Object.values(slots))observer.observe(slot);
  options?.signal?.addEventListener('abort',()=>{observer.disconnect();cancelAnimationFrame(frameId);},{once:true});
  function zoom(name=''){
    focus=name;
    if(focus)board.dataset.focus=focus;
    else delete board.dataset.focus;
    for(const button of zooms){
      const zoomed=button.dataset.zoomView===focus;
      button.setAttribute('aria-pressed',String(zoomed));
      const action=zoomed?'返回三图对照':'放大'+button.querySelector('strong').textContent;
      button.setAttribute('aria-label',action);button.title=action;
    }
    schedule();
  }
  for(const button of zooms)button.addEventListener('click',()=>zoom(focus?'':button.dataset.zoomView),options);
  guide.addEventListener('click',()=>{show=!show;schedule();},options);
  board.ownerDocument.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||e.defaultPrevented||!focus||!board.getClientRects().length)return;
    // Each Escape closes just the topmost layer. Dismissing the demo keeps the enlarged view.
    if(board.ownerDocument.querySelector('dialog[open]')||board.ownerDocument.fullscreenElement||
       getComputedStyle(board).visibility==='hidden')return;
    const previous=zooms.find(b=>b.dataset.zoomView===focus);
    zoom();previous.focus({preventScroll:true});
  },options);
  zoom();
  return {
    zoom,
    refresh(projections,display,picked,edgeLines){
      if(source!==projections||edgeLines!==edgePoints)modelBounds=null;
      edgePoints=edgeLines;
      source=projections;
      point=picked?[picked[0]*10,-picked[1]*10,picked[2]*10]:null;
      for(const [key,on] of [['hidden-lines',display.showHidden],['bold-edges',display.boldEdges]]){
        const button=panel.querySelector('[data-sheet-action="'+key+'"]');
        button.setAttribute('aria-pressed',String(!!on));
        panel.classList.toggle(key,!!on);
      }
      schedule();
    }
  };
}
