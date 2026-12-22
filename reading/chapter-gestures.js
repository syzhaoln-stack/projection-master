// One action at the point of use. The brief names the target but never
// reveals the multiple-choice answer or the requested unknown dimension.
export function chapterCue({n,q,b,stage,values}){
 const [action,goal]=({
   1:['在下方选线型',b?'主视图的橙线标记孔的回转轴线。':'圆孔上下贯通。补出主视图中看不见的孔壁。'],
   2:['上下拖动凸台',`底板厚 ${q.base} mm。让零件总高达到 ${q.total} mm。`],
   3:['点右上方格', '把 a″ 放到对应位置。每格 1 单位，宽度看 a，高度看 a′。'],
   4:['点圆周上的 A、B 或 C','对照主视图，找斜截线上最高的点。'],
   5:['在下方选左视图','槽沿长度方向切通。对照上、下两图，判断开口朝向和槽宽。'],
   6:['点右图的分区','沿 A—A 剖开，给剖到的材料画剖面线。可多选，再点一次可取消。'],
   7:['拖动孔数滑杆',`让安装孔沿同一圆周均布，相邻孔的圆心角为 ${360/q.count}°。`],
   8:['左右拖动尺寸线端点',`槽宽 ${q.width} mm，圆心距 ${q.pitch} mm。让尺寸线对准键槽两端。`],
   9:['在下方选孔径',`销轴直径 ${q.shaft} mm。同轴试配时，每侧应留 ${q.gap?.toFixed(2)} mm。`],
   10:['左右拖动右叶','让中间孔与上、下两孔同轴，再按“穿入销轴”。'],
   11:['点轴上刻度',`从 O 沿 X、Y、Z 依次量取，让 P 到达（${q.goal.x}，${q.goal.y}，${q.goal.z}）。每格 1 单位。`],
   12:['在网格点选终点',`从 A（${q.x}，${q.y}）画到 B（${q.goal.x}，${q.goal.y}）。下方显示相对位移，单位 mm。`],
   13:b?['拖动底板右端','外弧改为 R9，孔心距左端 43 mm。原长 56 mm，修正底板总长，使右端与耳板齐平。']:
      ['上下拖动孔心','板厚由 6 改为 10 mm，原孔高为 19 mm。调整孔高，使孔心仍高出板面 13 mm。']
 })[n];
 const label=stage?(q.after||goal):goal;
 return stage?label:`<strong>${action}</strong>${label}`;
}

const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export function fieldFromDrag(n,q,start,dx,dy,side=1){
 const field=q.fields?.[0];
 if(!field)return null;
 let by;
 switch(n){
   case 2:by=-dy/6;break;
   case 8:by=dx*side/7;break;
   case 10:by=dx/15;break;
   case 13:by=(q.mode==='end'?dx:-dy)/6.4;break;
   default:return null;
 }
 const {key,min,max,step}=field;
 return {[key]:clamp(start[key]+Math.round(by/step)*step,min,max)};
}
export function chapterGestures(svg,{current,move,select,pointerValue}){
 let drag=null;
 const read=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
 function locate(e){
  const s=current();
  const {x,y}=read(e);
  const patch=pointerValue(s.n,[x,y]);
  if(patch)return patch;
  if(!drag?.grid)return null;
  // While held, pin a point at the nearest edge even if the pointer
  // overshoots the small paper grid on a phone.
  return s.n===3?pointerValue(3,[clamp(x,286,418),clamp(y,48,180)]):
    pointerValue(12,[clamp(x,78,430),clamp(y,42,262)]);
 }
 svg.addEventListener('pointerdown',e=>{
  const s=current();
  if(!s||s.stage||drag||e.button!==0||!e.isPrimary)return;
  const grip=e.target.closest('[data-grip]'),grid=[3,12].includes(s.n)&&locate(e);
  if(!grip&&!grid)return;
  e.preventDefault();
  const {x,y}=read(e);
  drag={id:e.pointerId,s,start:s.values,x,y,grid,side:Number(grip?.dataset.grip)||1};
  svg.setPointerCapture(e.pointerId);
  svg.classList.add('cb-dragging');
  if(grid)move(grid,drag);
 });
 function update(e){
  if(!drag||e.pointerId!==drag.id||current()!==drag.s)return;
  const {x,y}=read(e),{s,start,grid,side}=drag;
  move(grid?locate(e):fieldFromDrag(s.n,s.q,start,x-drag.x,y-drag.y,side),drag);
 }
 const finish=e=>{
  if(drag?.id!==e.pointerId)return;
  if(e.type==='pointerup')update(e);
  drag=null;svg.classList.remove('cb-dragging');
 };
 svg.addEventListener('pointermove',update);
 for(const type of ['pointerup','pointercancel','lostpointercapture'])svg.addEventListener(type,finish);
 svg.addEventListener('click',e=>{
  const s=current();
  if(!s||s.stage)return;
  const mark=e.target.closest('[data-mark]');
  if(mark)return select(mark.dataset.mark);
  const dot=e.target.closest('[data-coordinate]');
  if(dot)return move({[dot.dataset.coordinate]:Number(dot.dataset.value)});
 });
}
