import {laidOut,lettering,markName} from './trihedron.js';

export const faces=['front','side','top'];
const axes={front:['x','z'],side:['y','z'],top:['x','y']};
const basicColor='#155cb7',alternateColor='#7053a7',highlight='#d36305';
const P=laidOut;
const asPoint=([x,y])=>x.toFixed(2)+','+y.toFixed(2);
export const pointOn=(p,v)=>v==='front'?{...p,y:0}:v==='top'?{...p,z:0}:{...p,x:0};
export const lerp=(p,q,t)=>Object.fromEntries(['x','y','z'].map(k=>[k,(1-t)*p[k]+t*q[k]]));
export function lettersOf(entities,formation){
  const map={};
  for(const e of formation?entities.slice(0,1):entities){
    e.points.forEach((point,i)=>{
      const letter=formation?'ABC'[i]:e.pointLabels?.[i]||(e.type==='point'?e.label:null);
      if(letter)map[letter]=point;
    });
  }
  return map;
}
export function trace(entities,formation,letter){
  const point=lettersOf(entities,formation)[letter];
  if(!point)return [];
  return formation?[[point,entities.at(-1).points['ABC'.indexOf(letter)]]]:
    faces.map(v=>[point,pointOn(point,v)]);
}
function polyline(points,color,width=2,dash='',rest=''){
  return `<polyline fill="none" points="${points.map(asPoint).join(' ')}" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${dash||'none'}" ${rest}/>`;
}
function text([x,y],value,fill='#3c5571',anchor='start',size=13,cls=''){
  return `<text class="${cls}" x="${x}" y="${y}" text-anchor="${anchor}" style="font:650 ${size}px 'Segoe UI','Microsoft YaHei UI',sans-serif;fill:${fill};paint-order:stroke;stroke:white;stroke-width:3px;stroke-linejoin:round">${value}</text>`;
}
function dot([x,y],color,r=4,rest=''){
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="white" stroke-width="1.4" ${rest}/>`;
}
function arrow(a,b,color){
  const length=Math.hypot(a[0]-b[0],a[1]-b[1]);
  if(length<12)return '';
  const angle=Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI;
  return `<path d="M-7 -3.2 L0 0 -7 3.2" stroke-linejoin="round" stroke="${color}" fill="none" stroke-width="1.7" transform="translate(${b[0]} ${b[1]}) rotate(${angle})"/>`;
}
function diagram(pts,color,width=2,dash='',fill=true){
  if(pts.length===1)return dot(pts[0],color);
  const pair=pts.flatMap(a=>pts.map(b=>({a,b,l:Math.hypot(b[0]-a[0],b[1]-a[1])}))).sort((a,b)=>b.l-a.l)[0];
  if(pair.l<1)return dot(pair.a,color,4.5);
  if(pts.length===2)return polyline(pts,color,width,dash);
  const [a,b,c]=pts;
  if(Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))<1e-6)return polyline([pair.a,pair.b],color,width,dash);
  return `<polygon points="${pts.map(asPoint).join(' ')}" stroke="${color}" stroke-width="${width}" stroke-dasharray="${dash||'none'}" fill="${fill?color:'none'}" fill-opacity=".08" stroke-linejoin="round"/>`;
}
function formationGraphic({state,analysis,active,t},v,w,h){
  const original=analysis.entities[0].points,image=analysis.entities.at(-1).points;
  const center=analysis.entities.find(e=>e.label==='S')?.points[0];
  const small=w<240||h<140;
  const orth=state.projectionType==='orthographic',front=v==='front';
  const project=p=>P(p,v);
  const cloud=[...original,...image,...(!front&&center?[center]:[])].map(project);
  const unpack=i=>cloud.map(p=>p[i]);
  const lo=[Math.min(...unpack(0)),Math.min(...unpack(1))],hi=[Math.max(...unpack(0)),Math.max(...unpack(1))];
  const reserveX=v==='top'?(small?43:70):0,reserveY=v==='side'?(small?13:23):0;
  const padX=small?14:28,padY=small?13:21;
  const k=Math.max(1,Math.min((w-padX*2-reserveX)/(hi[0]-lo[0]||1),(h-padY*2-reserveY)/(hi[1]-lo[1]||1)));
  const map=p=>project(p).map((n,i)=>((i?h:w)-(i?-reserveY:reserveX))*.5+(n-(lo[i]+hi[i])*.5)*k);
  const obj=original.map(map),shadow=image.map(map);
  let art='',letters='';
  const fs=small?11:13;
  if(!front){
    const edge=shadow[0],top=v==='top';
    const bar=top?[[7,edge[1]],[w-9,edge[1]]]:[[edge[0],reserveY+8],[edge[0],h-7]];
    art+=polyline(bar,'#98acbf',1.65);
    original.forEach((p,i)=>{
      const a=map(center||p),b=shadow[i],c=obj[i];
      art+=polyline([a,b],'#668090',1.4,'4 4')+arrow(c,b,'#597084');
    });
    if(center)art+=dot(map(center),'#6240a0',4)+text([map(center)[0]+3,map(center)[1]-4],'S','#5a4196','start',fs);
    const caption=(pt,label,col)=>text(top?[w-5,pt[1]+4]:[Math.min(w-17,Math.max(19,pt[0])),small?12:18],label,col,top?'end':'middle',fs);
    letters+=caption(edge,'投影面','#425a78');
    letters+=caption(obj[0],'物体',basicColor);
    if(orth&&state.evaluated){
      const [a,b]=edge;
      const s=small?6:10;
      const sign=top?(obj[0][0]>w/2?-1:1):1;
      art+=polyline([[a+sign*s,b],[a+sign*s,b+(top?s:-s)],[a,b+(top?s:-s)]],'#118470',1.7);
    }
  }
  if(front){
    // Where both boundaries coincide, show one shared boundary and a
    // single caption in the header. No duplicated labels on the triangle.
    art+=diagram(obj,basicColor,orth?3.4:2);
    art+=diagram(shadow,highlight,orth?2:2.1,orth?'7 5':'',!orth);
  }else{
    art+=diagram(obj,basicColor,2.8)+diagram(shadow,highlight,2.9);
  }
  const i='ABC'.indexOf(active),a=obj[i],b=shadow[i];
  if(a&&b){
    const q=map(lerp(original[i],image[i],t));
    art+=polyline([a,q],highlight,2.1)+dot(q,highlight,4.2);
    if(front)letters+=text([Math.min(w-16,a[0]+7),Math.max(12,a[1]+(a[1]<h/2?-6:9))],active,basicColor,'start',fs);
  }
  return art+letters;
}

function linesOf(entities,project){
  return entities.flatMap(e=>e.type==='point'?[]:e.points.slice(e.type==='plane'?0:1).map((p,i)=>[project(p),project(e.points[e.type==='plane'?(i+1)%3:0])]));
}
function spaceGraphic({state,analysis,active},v,w,h){
  const isPoint=state.lessonId==='point',left=v!=='side';
  const small=w<245||h<135,fs=small?12:15;
  const [min,max]=isPoint?[-1.9,1.95]:[-.18,2.36];
  const k=Math.max(1,Math.min((w-(small?38:57))/(max-min),(h-(small?26:42))/(max-min)));
  const middle=(min+max)/2;
  const x0=w*.5+(left?1:-1)*middle*k,y0=h*.5+(v==='top'?-1:1)*middle*k;
  const project=p=>{const [x,y]=P(p,v);return [x0+x*k,y0+y*k];};
  let art='';
  const [long,high]=axes[v];
  const ends=[[left?11:w-11,y0],[x0,v==='top'?h-7:7]];
  art+=polyline([[left?w-6:6,y0],ends[0]],'#afc0d2',1.1)+arrow([x0,y0],ends[0],'#839aad');
  art+=polyline([[x0,v==='top'?5:h-5],ends[1]],'#afc0d2',1.1)+arrow([x0,h*.5],ends[1],'#839aad');
  art+=text([left?6:w-5,Math.max(11,y0-5)],long.toUpperCase(),'#586f91',left?'start':'end',fs);
  art+=text([x0-6,v==='top'?h-6:13],high.toUpperCase(),'#586f91','end',fs);
  const xyz=lettersOf(analysis.entities,false);
  const positions=Object.values(xyz).map(project);
  const lines=linesOf(analysis.entities,project);
  if(xyz[active]){
    const [u,z]=project(xyz[active]);
    art+=polyline([[x0,z],[u,z],[u,y0]],'#bf7228',1.4,'4 3');
  }
  return art+geometry(analysis.entities,xyz,active,v,project,lettering(w,h,fs,positions,lines),fs);
}
function geometry(entities,xyz,active,v,project,place,fs){
  const merged=[];
  let art='',dots='';
  for(const entity of entities){
    const color=entity.tone?alternateColor:basicColor;
    art+=diagram(entity.points.map(project),color,fs<=12?1.9:2.4);
  }
  for(const letter of Object.keys(xyz).sort()){
    const pt=project(xyz[letter]);
    const group=merged.find(g=>Math.hypot(g.pt[0]-pt[0],g.pt[1]-pt[1])<.01);
    if(group)group.ids.push(letter);else merged.push({ids:[letter],pt});
  }
  for(const {pt,ids} of merged){
    const selected=ids.includes(active);
    const secondary=entities.some(e=>e.tone&&ids.some(id=>e.label===id||e.pointLabels?.includes(id)));
    const color=selected?'#a44800':secondary?alternateColor:'#183855';
    const s=markName(ids,v,xyz),p=place(pt,s);
    const info=ids.join('');
    if(p.far)dots+=polyline([pt,[p.x+p.len/2,p.y-fs*.37]],'#8093aa',.8);
    dots+=`<g data-lab-mark="${info}" data-mark-view="${v}" role="button" aria-label="追踪 ${info}" style="cursor:pointer">${dot(pt,selected?highlight:secondary?alternateColor:basicColor,selected?5:3.6)}${text([p.x,p.y],s,color,'start',fs)}<circle cx="${pt[0]}" cy="${pt[1]}" r="11" fill="transparent"/></g>`;
  }
  return art+dots;
}
export function drawBook(svg,{state,analysis,active}){
  const w=svg.clientWidth,h=svg.clientHeight;
  if(w<5||h<5)return;
  svg.setAttribute('viewBox','0 0 '+w+' '+h);
  const small=h<310||w<445,fs=small?13:16;
  const center=[Math.round(w/2),Math.round(h/2)];
  const [x,y]=center;
  const r=Math.max(20,Math.min(y-(small?19:26),x-16));
  const extent=state.lessonId==='point'?2.17:2.44;
  const k=r/extent;
  const at=v=>point=>laidOut(point,v).map((n,i)=>center[i]+n*k);
  const xyz=lettersOf(analysis.entities,false);
  const xy=faces.flatMap(v=>Object.values(xyz).map(at(v)));
  const border=small?11:16;
  const axisX=[[border,y],[w-border,y]],axisZ=[[x,border],[x,h-border]];
  const lines=faces.flatMap(v=>linesOf(analysis.entities,at(v))).concat([axisX,axisZ]);
  const axisColor='#8499b1';
  const axes=[[[x-border,y-6],'O'],[[border,y-7],'X'],[[x+8,border+5],'Z'],[[w-border-20,y-7],'Yᴡ'],[[x+8,h-border],'Yʜ']];
  const zones=axes.map(([[a,b]])=>[a,b,fs]);
  let ink=polyline(axisX,axisColor,1.16)+polyline(axisZ,axisColor,1.16);
  for(const end of [...axisX,...axisZ])ink+=arrow(center,end,axisColor);
  for(const [point,name] of axes)ink+=text(point,name,'#415b7a','start',fs-1);
  const scale=small?.88:.9;
  if(xyz[active]){
    const [f,s,b]=faces.map(v=>at(v)(xyz[active]));
    const corner=[s[0],b[1]],c=Math.max(r*scale,Math.abs(s[0]-x)+4);
    const sign=s[0]>=x?1:-1;
    const end=[x+c*sign,y+c*sign];
    ink+=polyline([center,end],'#9eb4c8',1.1,'7 3 1 3');
    ink+=text([end[0]+4,end[1]-5],'45°','#607895','start',fs-1);
    ink+=polyline([s,f,b],'#437bba',1.55,'5 4');
    ink+=polyline([b,corner,s],'#0b8a7b',1.65,'5 4');
    ink+=dot(corner,'#0f897d',3.6);
    lines.push([s,f],[f,b],[b,corner],[corner,s]);
  }
  const place=lettering(w,h,fs,xy,lines,zones,center);
  for(const v of faces)ink+=geometry(analysis.entities,xyz,active,v,at(v),place,fs);
  svg.innerHTML=ink;
}
export function drawViews(dom,context){
  const {state,analysis,question}=context;
  if(state.lessonId!=='projection')drawBook(dom.book,context);
  const formation=state.lessonId==='projection';
  const expected=new Set((question?.answer||[]).filter(a=>faces.includes(a)));
  const meta=formation?{front:'看轮廓',side:'看投射线',top:'看方向'}:{front:'长 × 高',side:'宽 × 高',top:'长 × 宽'};
  let width=Infinity,height=Infinity;
  for(const svg of Object.values(dom.views)){
    width=Math.min(width,svg.clientWidth);height=Math.min(height,svg.clientHeight);
  }
  for(const v of faces){
    const svg=dom.views[v];
    const verified=state.evaluated&&(expected.size?expected.has(v):formation?v==='side':true);
    dom.viewCards[v].classList.toggle('evidence',verified);
    dom.viewMeta[v].textContent=state.evaluated&&!formation&&analysis.viewMeta?.[v]||meta[v];
    if(!svg.clientWidth||!svg.clientHeight)continue;
    const w=formation?svg.clientWidth:width,h=formation?svg.clientHeight:height;
    svg.setAttribute('viewBox','0 0 '+w+' '+h);
    svg.innerHTML=(formation?formationGraphic:spaceGraphic)(context,v,w,h);
  }
}
