// Follow exactly the point solved in the exercise. onMovingSheet is shared
// with the chapter 3 WebGL lesson and rotates H and W about their hinges.
import {onMovingSheet,worldPoint,planeKeys,lettering} from './trihedron.js';

const origin={x:0,y:0,z:0},extent=6;
const X={...origin,x:extent},Y={...origin,y:extent},Z={...origin,z:extent};
const planes={
 front:[origin,X,{...X,z:extent},Z],
 side:[origin,Y,{...Y,z:extent},Z],
 top:[origin,X,{...X,y:extent},Y]
};
const palette={front:'#1b59bd',side:'#9352b9',top:'#007c6c'};
const norm=p=>p.map(x=>+x.toFixed(3));
export function foldGeometry(point,t){
 const ratio=Math.min(1,Math.max(0,t));
 // Start in a true isometric view, then bring the eye square to V as the
 // boards finish unfolding. Axonometric directions stay mutually orthogonal
 // in space. At 90° all three image points lie on the same drawing plane.
 const yaw=(1-ratio)*Math.PI/4,pitch=(1-ratio)*Math.asin(1/Math.sqrt(3));
 const s=Math.sin(yaw),c=Math.cos(yaw),a=Math.sin(pitch),b=Math.cos(pitch);
 const eye=([x,y,z])=>[x*c+z*s,-x*s*a-y*b+z*c*a];
 const flat={};
 const mark=eye(worldPoint(point));
 const all=[mark];
 for(const v of planeKeys){
   const at=p=>eye(onMovingSheet(p,v,ratio));
   const corners=planes[v].map(at);
   flat[v]={corners,p:at(point),at};all.push(...corners);
 }
 const span=Math.max(4,...all.map(p=>Math.abs(p[1])));
 const scale=136/span;
 const toPage=([u,v])=>norm([280+u*scale,174+v*scale]);
 const sheets={};
 for(const v of planeKeys){
   const f=flat[v];
   sheets[v]={corners:f.corners.map(toPage),mark:toPage(f.p),map:q=>toPage(f.at(q))};
 }
 return {sheets,space:toPage(mark),scale,ratio};
}
const plot=pts=>pts.map(q=>q.join(',')).join(' ');
const path=(pts,stroke,w=2,dashes='')=>`<polyline points="${plot(pts)}" stroke="${stroke}" stroke-width="${w}" fill="none" stroke-dasharray="${dashes}"/>`;
const text=(x,y,name,fill,fs=20,anchor='middle')=>`<text x="${x}" y="${y}" text-anchor="${anchor}" style="font-size:${fs}px;fill:${fill}">${name}</text>`;
const dot=([x,y],color,role,r=6)=>`<circle data-projection="${role}" cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="white" stroke-width="2"/>`;
export function foldingDrawing(q,letter,t){
 const {sheets,space,ratio}=foldGeometry(q,t);
 const segments=[],dots=[],captions=[],show=ratio<.08,laid=ratio>.985;
 const names={front:'V 主',side:'W 左',top:'H 俯'};
 let out='';
 const O=sheets.front.corners[0];
 for(const v of planeKeys){
   const {corners}=sheets[v],color=palette[v];
   out+=`<polygon data-plane="${v}" points="${plot(corners)}" stroke="${color}" stroke-width="1.65" fill="${color}" fill-opacity=".065"/>`;
   const [o,u,,w]=corners;
   for(let i=1;i<extent;i++){
     const a=(x,y)=>norm([0,1].map(j=>o[j]+(u[j]-o[j])*x/extent+(w[j]-o[j])*y/extent));
     out+=path([a(i,0),a(i,6)],color+'33',.8)+path([a(0,i),a(6,i)],color+'33',.8);
   }
   for(let i=0;i<4;i++)segments.push([corners[i],corners[(i+1)%4]]);
 }
 const V=sheets.front,W=sheets.side,H=sheets.top;
 const key=letter.toLowerCase(),suffix={front:'′',side:'″',top:''};
 const tags=[['X',V.corners[1],-16,6],['Z',V.corners[3],0,-9],
   [ratio<.02?'Y':'Y<tspan dy="4" font-size="75%">W</tspan>',W.corners[1],22,6]];
 if(ratio>=.02)tags.push(['Y<tspan dy="4" font-size="75%">H</tspan>',H.corners[3],0,22]);
 const axes=[[O,V.corners[1]],[O,V.corners[3]],[O,H.corners[3]],[O,W.corners[1]]];
 for(const a of axes)out+=path(a,'#293f5c',2.15);
 for(const [id,[x,y],dx,dy] of tags)out+=text(x+dx,y+dy,id,'#263f5b',17);
 out+=text(264,192,'O','#344864',17);
 if(laid){
   const f=V.mark,h=H.mark,s=W.mark,c=[s[0],h[1]];
   const e=[W.corners[1][0],H.corners[3][1]];
   out+=path([O,e],'#788da4',1.35,'7 3 1 3')+text(e[0]+23,e[1]+2,'45°','#566e89',16);
   for(const [l,color] of [[[f,h],palette.front],[[f,s],palette.side],[[h,c,s],palette.top]]){
     out+=path(l,color,2.3,'6 4');segments.push([l[0],l[1]]);
   }
   out+=dot(c,palette.top,'turn',4.4);
 }
 for(const v of planeKeys){
   const {mark,corners}=sheets[v],color=palette[v];
   if(show){
     const rays=[space,mark];segments.push(rays);
     out+=path(rays,color,2.1,'6 4');
   }
   const corner=corners[2];
   const labelX=v==='side'?corner[0]+33:corner[0]-32;
   out+=text(v==='top'?labelX-15:labelX,corner[1]+5,names[v],color,18);
   dots.push(mark);
   captions.push([mark,key+suffix[v],color]);
 }
 for(const v of planeKeys)out+=dot(sheets[v].mark,palette[v],v);
 if(show){
   dots.push(space);
   const [x,y]=space,dir=q.x>=q.y?-1:1;
   out+=path([space,[x+dir*28,y+4]],'#ad5609',1.3)+text(x+dir*39,y+11,letter,'#9c4606');
   out+=dot(space,'#ef830a','space',7.5);
 }
 const place=lettering(560,344,20,dots,segments,[[250,190,34]],O);
 for(const [p,name,color] of captions){
   const {x,y,len,far}=place(p,name);
   if(far)out+=path([p,[x+len/2,y-6]],color,1.1);
   out+=text(x,y,name,color,20,'start');
 }
 return out;
}

export function pointControl(dialog,svg){
 const button=dialog.querySelector('[data-cmd=fold]');
 const range=dialog.querySelector('.cb-fold input');
 const output=dialog.querySelector('.cb-fold output');
 let frame=0,start=0,target=0,from=0,value=0,owner;
 function stop(){
   cancelAnimationFrame(frame);frame=0;
 }
 function display(v){
   value=v;
   const q=owner.n===3?owner.q:owner.q.goal;
   const letter=owner.n===3?'A':'P';
   const angle=Math.round(v*90);
   range.value=String(angle);
   range.style.setProperty('--cb-fill',angle/90*100+'%');
   range.setAttribute('aria-valuetext',angle+' 度');
   output.textContent=angle+'°';
   svg.innerHTML=foldingDrawing(q,letter,v);
   button.textContent=frame?'暂停':v>.5?'折回空间':'展开三面';
   dialog.querySelector('#cb-task').innerHTML=`<strong>${letter}（${q.x}，${q.y}，${q.z}）</strong>${angle===90?'主视图看 X、Z，俯视图看 X、Y，左视图看 Y、Z。':
      angle===0?'从空间点沿虚线看向三个投影面。拖动下方滑杆，跟着三个投影点看。':'正面 V 保持不动，水平面 H 向下转，侧面 W 向右转。'}`;
 }
 function step(now){
   const t=Math.min(1,Math.max(0,(now-start)/1450));
   if(t===1){stop();display(target);return;}
   display(from+(target-from)*t*t*(3-2*t));
   frame=requestAnimationFrame(step);
 }
 function animate(){
   if(!owner)return;
   if(frame){stop();display(value);return;}
   from=value;target=value>.5?0:1;
   if(matchMedia('(prefers-reduced-motion: reduce)').matches){display(target);return;}
   start=performance.now();frame=requestAnimationFrame(step);
 }
 range.addEventListener('input',()=>{stop();if(owner)display(Number(range.value)/90);});
 return {stop,animate,init(s){
   stop();owner=s;value=s?.n===3?1:0;
   if(owner){
     range.style.setProperty('--cb-fill',value*100+'%');
     range.value=String(value*90);range.setAttribute('aria-valuetext',value*90+' 度');
     output.textContent=value*90+'°';button.textContent=value?'折回空间':'展开三面';
   }
 }};
}
