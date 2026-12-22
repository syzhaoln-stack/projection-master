import {laidOut} from './trihedron.js';
import {plans,bracketViews} from './bracket.js';

// All companions share a 560 × 344 student sheet. User positions are snapped
// in drawing units, independently of pixel ratio and the fitted SVG size.
const line=(d,k='edge',extra='')=>`<path d="${d}" class="cb-${k}" ${extra}/>`;
const label=(x,y,str,k='text',anchor='middle')=>`<text x="${x}" y="${y}" text-anchor="${anchor}" class="cb-${k}">${str}</text>`;
const point=(x,y,k='pt',r=6)=>`<circle cx="${x}" cy="${y}" r="${r}" class="cb-${k}"/>`;
const rect=(x,y,w,h,k='edge')=>line(`M${x} ${y}h${w}v${h}h-${w}Z`,k);
const cross=(x,y,r)=>line(`M${x-r} ${y}h${2*r}M${x} ${y-r}v${2*r}`,'center');
const mark=(id,s)=>`<g data-mark="${id}">${s}</g>`;
const guide=(d,cl='help')=>line(d,cl);
const note=(x,y,t)=>label(x,y,t,'note');
const range=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const round=n=>Math.round(n*100)/100;
const group=(transform,s)=>`<g transform="${transform}">${s}</g>`;
const plot=arr=>arr.map(x=>x.map(round).join(' ')).join(' L');
const dim=(x,y,a,b)=>line(`M${x} ${y}L${a} ${b}`,'dim','marker-start="url(#cb-arr)" marker-end="url(#cb-arr)"');
const clamp=(n,min,max)=>Math.max(min,Math.min(max,Math.round(n)));
export function pointerValue(n,[x,y]){
 if(n===3&&x>=274&&x<=430&&y>=35&&y<=190)return {y:clamp((x-286)/22,0,6),z:clamp((180-y)/22,0,6)};
 if(n===12&&x>=64&&x<=444&&y>=32&&y<=272)return {x:10*clamp((x-78)/44,0,8),y:10*clamp((262-y)/44,0,5)};
 return null;
}
const grid=(x,y,columns,rows,h)=>range(rows+1,i=>line(`M${x} ${y-i*h}h${h*columns}`,'grid'))+
 range(columns+1,i=>line(`M${x+i*h} ${y}v-${h*rows}`,'grid'));

function hole(q,p,help,done){
 // The dimensionless sketch always shows the frontal and plan views at the same scale.
 const axis=Boolean(q.goal.pick==='center');
 const side='M230 51v84M330 51v84',center='M280 40v108';
 return label(88,93,'主视图')+label(88,260,'俯视图')+rect(151,51,258,84)+rect(151,188,258,134)+
  point(280,255,'edge',50)+cross(280,255,68)+line(axis?side:center,axis?'hidden':'center')+
  (help?guide(axis?'M280 151v45':'M230 135v120M330 135v120')+note(483,213,axis?'找中心':'对孔口'):'')+
  (!done?line(axis?center:side,'wash'):'')+line(axis?center:side,p.pick||'blank')+
  (!done?label(483,101,'待补','orange'):'');
}

export function isoPoint(x,y,z){return [(y-x)*Math.sqrt(3)/2,(x+y)/2-z];}
function step(q,p,help){
 const pt=(x,y,z)=>{const [a,b]=isoPoint(x,y,z);return [154+a*4.1,133+b*4.1];};
 function block(x,y,z,l,w,h,tone){
  const a=pt(x,y,z+h),b=pt(x+l,y,z+h),c=pt(x+l,y+w,z+h),d=pt(x,y+w,z+h);
  return line('M'+plot([b,c,pt(x+l,y+w,z),pt(x+l,y,z)])+'Z',tone+'1')+
   line('M'+plot([d,c,pt(x+l,y+w,z),pt(x,y+w,z)])+'Z',tone+'2')+
   line('M'+plot([a,b,c,d])+'Z',tone+'3');
 }
 const y=251-6*q.base,z=y-p.rise*6,t=251-6*q.total;
 return block(0,0,0,32,44,q.base,'base')+(p.rise?block(6,10,q.base,20,24,p.rise,'cap'):'')+
  label(118,314,'叠加成形')+rect(345,y,162,q.base*6,'base1')+(p.rise?rect(388,z,76,p.rise*6,'cap1'):'')+
  guide(`M322 ${t}h210`)+note(428,33,`目标 ${q.total} mm`)+
  label(425,y+6+3*q.base,`底板 ${q.base}`)+label(427,282,`总高 ${p.rise+q.base} mm`,'blue')+
  (help?line(`M353 ${t}h10M358 ${t}V${y}m-5 0h10`,'active'):'');
}
function missingPoint(q,p,help,done){
 const map=(obj,v)=>{const [x,y]=laidOut(obj,v);return [286+x*22,180+y*22];};
 const [x,z]=map(q,'front'),[,y]=map(q,'top'),[u,w]=map(p,'side'),[r]=map(q,'side');
 return grid(154,180,12,6,22)+grid(154,312,6,6,22)+
  line('M74 180H474M286 16V328','axes')+
  label(74,171,'X')+label(480,171,'Y<tspan dy="4" font-size="75%">W</tspan>')+label(304,24,'Z')+label(309,330,'Y<tspan dy="4" font-size="75%">H</tspan>')+label(267,201,'O')+
  label(103,54,'V 主','blue')+label(474,54,'W 左','blue')+label(103,301,'H 俯','blue')+
  guide('M286 180l132 132','center')+label(443,311,'45°')+
  guide(`M${x} ${z}V${y}`)+point(x,z,'given')+point(x,y,'given')+
  label(x-19,z-10,'a′','blue')+label(x-17,y+19,'a','blue')+
  (help||done?guide(`M${x} ${z}H${r}`,'alt')+guide(`M${x} ${y}H${r}V${z}`,'green')+point(r,y,'greenpt',4):'')+
  point(u,w,'ring',11)+point(u,w)+label(u+21,w-10,'a″','orange');
}
function cut(q,p,help,done){
 const keys=['A','B','C'],coords=[[164,248],[250,334],[336,248]];
 const end=[q.leftHigh?37:99,68,q.leftHigh?99:37];
 return label(76,98,'主视图')+label(76,255,'俯视图')+
  line(`M164 132V${end[0]}L336 ${end[2]}V132Z`)+line('M250 26V142','center')+
  point(250,248,'edge',86)+cross(250,248,92)+
  coords.map(([x,y],i)=>{
   const a=keys[i],selected=p.pick===a;
   return mark(a,((help||done||selected)?guide(`M${x} ${y}V${end[i]}`,selected?'help':'faint')+
    point(x,end[i],selected?'pt':'given',selected?7:5):'')+point(x,y,'area',22)+point(x,y,selected?'pt':'given',selected?9:6)+
    label(x+[ -22,23,22 ][i],y+6,a,selected?'orange':'blue'));
  }).join('')+
  label(443,44,'斜截线')+line(`M407 38h-26L286 ${q.leftHigh?81:55}`,'thin','marker-end="url(#cb-cut)"')+
  (p.pick?note(448,244,'已选 '+p.pick):'');
}
const slotPath=(low,narrow=false)=>{
 const x=narrow?53:36,w=144-2*x,y=low?112:0,h=low?-50:50;
 return `M0 ${y}h${x}v${h}h${w}v${-h}h${x}V${112-y}H0Z`;
};
function slot(q,p,help,done){
 const y=q.lower?117:105;
 return label(152,37,'V　主视图')+label(420,37,'W　左视图')+
  rect(50,55,204,112)+line(`M50 ${y}h204`,'hidden')+
  rect(50,190,204,144)+line('M50 226h204M50 298h204',q.lower?'hidden':'edge')+
  label(151,270,'H　俯视图','blue')+(!done&&p.pick?label(417,266,'待核对','orange'):'')+
  (p.pick?group('translate(348 55)',line(slotPath(p.pick==='low',p.pick==='small'),'edge')):
    rect(348,55,144,112,'placeholder')+label(420,124,'?','question'))+
  ((help||done)?guide(`M254 ${y}h242`,'alt')+guide('M348 190l144 144','center')+
    guide('M254 226H384V47M254 298H456V47','green')+point(384,226,'greenpt',4)+point(456,298,'greenpt',4):'');
}
export function slotThumb(id){return `<svg aria-hidden="true" viewBox="-6 -6 156 124">${line(slotPath(id==='low',id==='small'),'edge')}</svg>`;}

function section(q,p,help,done){
 const left='M0 0H52V48H72V150H0Z',right='M190 0H138V48H118V150H190Z',
  voids='M52 0H138V48H118V150H72V48H52Z';
 const part=(key,d)=>mark(key,line(d,p[key]?'hatch':done?'face':'unfilled'));
 const turn=g=>q.reverse?group('translate(0 150) scale(1 -1)',g):g;
 const a=x=>line(`M${x} 111V75`,'cut','marker-end="url(#cb-cut)"');
 const front=rect(0,0,190,150)+point(95,75,'edge',23)+point(95,75,q.reverse?'hidden':'edge',43);
 return label(140,36,'俯视图')+label(417,36,'A—A')+
   group('translate(45 98)',front+line('M95 -14v178M-25 75h240','center')+
     line('M-25 75h18M197 75h18','solid')+a(-20)+a(210)+label(-20,134,'A')+label(210,134,'A')+
     (help?line('M2 75H51M139 75H188','wash'):''))+
   group('translate(322 98)',turn(part('c',voids)+part('l',left)+part('r',right)+line('M72 48H118','edge'))+
      line('M95 -14v178','center'))+
   label(140,305,'阶梯通孔')+
   (done?note(417,305,'孔内留白'):label(417,305,'待核对 · 点区域','orange'));
}

function array(q,p,help,done,blocked,checked){
 const h=i=>[219+112*Math.cos(i*2*Math.PI/p.count-Math.PI/2),172+112*Math.sin(i*2*Math.PI/p.count-Math.PI/2)];
 const a=h(0),b=h(1),t=Math.PI*2/p.count,c=[219+75*Math.sin(t),172-75*Math.cos(t)];
 return point(219,172,'edge',149)+point(219,172,'edge',43)+cross(219,172,159)+
  point(219,172,'center',112)+
  range(p.count,i=>{
   const [x,y]=h(i);
   return point(x,y,'face',17)+cross(x,y,23);
  })+
  guide('M'+plot([a,[219,172],b]))+line(`M219 97A75 75 0 0 1 ${plot([c])}`,'active')+
  label(463,99,'相邻夹角')+label(463,145,done||checked?round(360/p.count)+'°':'? °','measure')+
  note(463,223,`目标 ${360/q.count}°`)+
  (help?label(461,268,'360° ÷ 孔数','blue'):'');
}
function keyway(q,p,help){
 const x=q.pitch*7,w=q.width*7,left=280-x,right=280+x,a=280-7*p.total,b=280+7*p.total;
 return line(`M${left} ${178-w}h${2*x}a${w} ${w} 0 0 1 0 ${2*w}h-${2*x}a${w} ${w} 0 0 1 0 ${-2*w}Z`)+
  line(`M${left-w-14} 178H${right+w+14}M${left} ${178-w-10}v${2*w+20}M${right} ${178-w-10}v${2*w+20}`,'center')+
  line(`M${a} 178V46M${b} 178V46`,'ext')+dim(a,57,b,57)+label(280,42,''+p.total,'blue')+
  label(276,314,'键槽俯视局部　单位 mm')+
  (help?line(`M${left-w} 178h${w}M${right} 178h${w}`,'wash')+
     note(left-w*.5,258,'R'+q.width/2)+note(right+w*.5,258,'R'+q.width/2):'')+
   point(left,178,'given',4)+point(right,178,'given',4);
}
function clearance(q,p,help,done,blocked,checked){
 const base=p.pick||0,gap=base/200,shaft=q.shaft;
 const radius=shaft*14,outer=radius+gap*28;
 const y=166-radius-gap*14;
 const axis=point(174,166,'cap3',radius)+cross(174,166,159)+label(174,175,`轴 ⌀${shaft}`,'measure');
 if(!base)return axis+label(438,131,'请先选孔径','blue')+label(438,172,'再看单侧间隙')+label(438,262,'单位 mm');
 return point(174,166,'hatch',149)+point(174,166,'white',outer)+axis+
  point(174,y,'call',25)+line(`M199 ${y}H334L365 87`,'thin')+
  label(442,51,'单侧放大')+rect(365,81,150,46,'hatch')+label(442,110,'孔壁')+
  rect(365,127+gap*192,150,54,'cap3')+label(442,161+gap*192,'销轴')+
  dim(389,127,389,127+gap*192)+label(456,134+gap*96,done||checked?gap.toFixed(2):'?','blue')+
  (help?note(442,294,'两侧平分差值'):label(442,294,'单位 mm'));
}
function hinge(q,p,help,done,blocked){
 const shift=p.offset*15;
 const sleeve=(y,center=false)=>{
  const k=center?'cap3':'base1',dx=center?shift:0;
  return group(`translate(${dx} ${y})`,
   rect(center?324:76,9,160,36,k)+rect(236,0,26,54,k)+rect(298,0,26,54,k)+
   rect(262,0,36,54,'bore'));
 };
 const y=done?297:blocked?163:86;
 return sleeve(102)+sleeve(163,true)+sleeve(224)+
   label(153,136,'左叶')+label(403+shift,197,'右叶')+label(153,258,'左叶')+
   line('M280 12V316','center')+
   (help||shift?line(`M${280+shift} 143v94`,'axis-pin'):'')+
   `<g class="cb-pin ${done?'insert':blocked?'halt':''}" style="transform:translateY(${y}px)">${rect(267,-195,26,195,'metal')+rect(256,-211,48,16,'metal')}</g>`+line('M280 11V315','help')+
   (done?note(404,56,'销轴已到位'):label(313,51,'销轴','orange','start')+guide('M307 61v25l-5 -6m5 6l5 -6'))+
   (blocked&&!done?point(280+Math.sign(shift)*8,163,'alert',8)+label(427,119,shift>0?'孔偏右 · 向左移':'孔偏左 · 向右移','warn')+line(`M429 126h-53L${280+Math.sign(shift)*8} 163`,'collision'):'')+
   label(283,335,'沿轴线示意','text');
}
function spatial(q,p,help){
 const origin=[280,162],at=(x,y,z)=>isoPoint(x,y,z).map((v,i)=>origin[i]+v*28);
 const X=at(5.9,0,0),Y=at(0,5.9,0),Z=at(0,0,5.35);
 const A=at(p.x,0,0),B=at(p.x,p.y,0),C=at(p.x,p.y,p.z);
 return range(6,i=>line('M'+plot([at(i,0,0),at(i,5,0)])+'M'+plot([at(0,i,0),at(5,i,0)]),'grid'))+
   [X,Y,Z].map(p=>line('M'+plot([origin,p]),'axes','marker-end="url(#cb-cut)"')).join('')+
   range(5,i=>line('M'+plot([[-5,0],[5,0]].map(([dx])=>[280+dx,162-(i+1)*28])),'thin')+
      point(...at(i+1,0,0),'given',2.5)+point(...at(0,i+1,0),'given',2.5))+
   label(118,261,'X')+label(442,261,'Y')+label(300,29,'Z')+label(260,146,'O')+
   (help?guide('M'+plot([origin,at(q.goal.x,0,0),at(q.goal.x,q.goal.y,0),at(q.goal.x,q.goal.y,q.goal.z)]),'faint'):'')+
   line('M'+plot([origin,A]),'axis-x')+line('M'+plot([A,B]),'axis-y')+line('M'+plot([B,C]),'axis-z')+
   point(...C)+label(C[0]+17,Math.max(19,C[1]-8),'P','orange')+label(455,58,`(${p.x}, ${p.y}, ${p.z})`,'measure');
}
function cad(q,p,help){
 const xy=({x,y})=>[78+x*4.4,262-y*4.4],a=xy(q),b=xy(p),d=xy(q.goal);
 return grid(78,262,8,5,44)+line('M78 15V262H475','axes')+label(59,26,'Y')+label(485,271,'X')+
   range(9,i=>label(78+44*i,288,''+i*10,'tick'))+range(5,i=>label(57,225-i*44,''+10*(i+1),'tick'))+
   (help?guide('M'+plot([a,[d[0],a[1]],d]),'green'):'')+
   line('M'+plot([a,b]),'active')+point(...a,'given')+label(a[0]-14,a[1]-10,'A','blue')+
   point(...b)+label(b[0]+12,b[1]-14,'B','orange')+
   label(268,329,`@${p.x-q.x},${p.y-q.y}　→　B（${p.x}，${p.y}）`,'blue');
}

function audit(q,p,help,done){
 const length=q.mode==='end',plan=plans[done?(length?2:1):0];
 const view=bracketViews(plan).front,s=6.4,x=79,y=259;
 const world=(xx,zz)=>[x+s*xx,y-s*zz];
 const [cx,cy]=world(plan.x,plan.h);
 const right=x+plan.length*s,top=y-s*plan.t;
 const arc=world(plan.x+plan.r*.707,plan.h+plan.r*.707);
 return group(`translate(${x} ${y}) scale(${s})`,view.visiblePathData.map(d=>line(d,'profile')).join(''))+
   label(146,45,`方案 ${plan.code} · 主视`,'blue')+point(cx,cy,'given',4)+
   line(`M${cx} ${cy}V293M${x} ${y}V293`,'thin')+
   dim(x,285,cx,285)+label((x+cx)/2,278,'43','blue')+
   line(`M${x} ${top}H35M${x} ${y}H35`,'thin')+
   dim(41,top,41,y)+label(22,(top+y)/2+7,''+plan.t,'blue')+
   (length?line('M'+plot([arc,[460,48],[484,48]]),'thin')+label(502,53,'R'+plan.r,'blue')+
     (help?guide(`M${right} ${cy}V319`):'')+
     (done?dim(x,313,right,313)+label((x+right)/2,334,'52','blue'):''):
     line(`M${cx} ${cy}H521M${right} ${y}H521M${right+12} ${top}h37`,'thin')+
     dim(469,cy,469,top)+label(452,(cy+top)/2+7,'13','blue')+
     dim(512,cy,512,y)+label(536,(cy+y)/2+7,''+plan.h,'blue')+
     (help?line(`M475 ${cy}V${top}M475 ${top}V${y}`,'wash'):''))
   +label(461,338,'单位 mm','tick');
}
const draw=[null,hole,step,missingPoint,cut,slot,section,array,keyway,clearance,hinge,spatial,cad,audit];
export function figure(n,q,p,{help=false,done=false,blocked=false,checked=false}={}){
 return `<defs>
    <marker id="cb-arr" markerWidth="9" markerHeight="6" refX="8" refY="3" orient="auto-start-reverse"><path d="M0 0L9 3 0 6Z" fill="#2059c4"/></marker>
    <marker id="cb-cut" markerWidth="7" markerHeight="4" refX="7" refY="2" orient="auto"><path d="M0 0L7 2 0 4Z" fill="#172d4c"/></marker>
    <pattern id="cb-hatch" patternUnits="userSpaceOnUse" width="12" height="12"><rect width="12" height="12" fill="#f4f8ff"/><path d="M-1 1L1 -1M0 12L12 0M11 13L13 11" stroke-width="1.35" stroke="#40587b"/></pattern>
   </defs>${draw[n](q,p,help,done,blocked,checked)}`;
}
