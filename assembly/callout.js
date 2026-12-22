import {Vector3} from 'three';
const V=(...a)=>new Vector3(...a);
const pts=arr=>arr.map(p=>p.join(',')).join(' ');
const line=(start,end)=>`<line x1="${start[0]}" y1="${start[1]}" x2="${end[0]}" y2="${end[1]}" stroke="#335f9e" stroke-width="1.2"/>`;


// A section viewed from +X shows the square nut between z = gap−115
// and z = gap−77. Its midpoint translates with the slide. The screw
// stays on the centerline, so only its angular position changes.
function lectureLabels(s,local,w,h){
  if(!s.board||h<284)return '';
  const nut=local(V(0,6,s.value-96)),shaft=local(V(4,15,-129));
  const font=Math.min(40,Math.max(15,Math.min(w*.025,h*.063)));
  if(shaft[0]-nut[0]<font*1.45||nut[0]<8||shaft[0]>w-8)return '';
  const y=Math.min(h-.9*font,Math.max(nut[1],shaft[1])+Math.max(2.65*font,w*.066));
  if(y<Math.max(nut[1],shaft[1])+font*1.5||Math.min(nut[1],shaft[1])<42)return '';
  const label=([x,a],dx,name,color)=>{
    const cx=Math.min(w-2.55*font,Math.max(2.55*font,x+dx));
    return `<g data-lecture-tag>
    <path d="M${x} ${a} L${cx} ${y-font*.92}" stroke="white" stroke-width="${font*.21}"/>
    <path d="M${x} ${a} L${cx} ${y-font*.92}" stroke="${color}" stroke-width="${font*.09}"/>
    <circle cx="${x}" cy="${a}" r="${font*.19}" stroke="white" stroke-width="${font*.07}" fill="${color}"/>
    <rect x="${cx-2.37*font}" y="${y-.87*font}" width="${4.74*font}" height="${font*1.63}" rx="${font*.3}" fill="#ffffff" stroke="${color}"/>
    <text x="${cx}" y="${y+.31*font}" font-weight="600" font-size="${font}" text-anchor="middle" fill="${color}">${name}</text></g>`;
  };
  return label(nut,-font*2.4,'螺母平移','#995006')+label(shaft,font*2.4,'丝杠转动','#2054a9');
}

function viseGap(s,local,w,h){
  // Fixed jaw plane Z = –124. Relative to it the other plane moves by gap.
  const a=-124,b=a+s.value;
  const p=local(V(4,73,a)),q=local(V(4,73,b));
  const cx=(p[0]+q[0])/2,cy=(p[1]+q[1])/2;
  const label=s.value.toFixed(2)+' mm';
  const arc=[];
  // From the square drive end (–Z), increasing world Z rotation is clockwise.
  const turn=s.turnDirection||1;
  for(let i=0;i<=32;i++){
    const t=Math.PI*(.05+turn*i*.047);
    arc.push(local(V(20*Math.cos(t),16+20*Math.sin(t),-197)));
  }
  // Viewed edge-on the rotation projects to a straight line. Suppress
  // this degenerate arrow and leave the operating dial in view.
  const c=local(V(0,16,-197)),u=local(V(20,16,-197)),v=local(V(0,36,-197));
  const x=u[0]-c[0],y=u[1]-c[1],X=v[0]-c[0],Y=v[1]-c[1];
  const turnVisible=Math.abs(x*Y-y*X)>Math.max(10,.13*Math.max(x*x+y*y,X*X+Y*Y));
  const above=cy<(w<550?85:92);
  const k=s.board?Math.min(4,Math.max(1.55,Math.min(w/397,cy/39))):1;
  const tx=s.board?Math.max(k*42+4,Math.min(w-42*k-4,cx)):cx;
  const ty=s.cut?Math.max(s.board&&w<710?47+12*k:14*k+8,cy-16*k):above?cy+22:cy-17;
  return `<defs><marker id="turnArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto-start-reverse"><path d="M0 0 10 5 0 10Z" fill="#cc6803"/></marker></defs>
   <g visibility="${turnVisible?'visible':'hidden'}"><polyline points="${pts(arc)}" stroke="#fff" stroke-width="5" opacity=".89" fill="none"/>
   <polyline points="${pts(arc)}" stroke="#cc6803" stroke-width="2.5" fill="none" marker-end="url(#turnArrow)"/></g>
   ${line(local(V(4,60,a)),p)}${line(local(V(4,60,b)),q)}${line(p,q)}
   <circle cx="${p[0]}" cy="${p[1]}" r="2" fill="#205de0"/><circle cx="${q[0]}" cy="${q[1]}" r="2" fill="#205de0"/>
   <g transform="translate(${tx} ${ty}) scale(${k}) translate(${-tx} ${-ty})">
   <rect x="${tx-42}" y="${ty-12}" width="84" height="24" rx="6" fill="#fff" stroke="#9db9ef"/>
   <text x="${tx}" y="${ty+4}" text-anchor="middle" fill="#2055ba" font-size="12" font-weight="600">${label}</text></g>${lectureLabels(s,local,w,h)}`;
}
export function callout(s,local,w,h=0){
  if(s.preview||s.mode==='inspect')return '';
  if(s.mode==='operate'&&s.data.key==='vice')return viseGap(s,local,w,h);
  const {key}=s.data;
  if(key==='vice')return '';
  const hinge=key==='hinge',d=hinge?45:35;
  const a=local(hinge?V(0,-d,0):V(0,0,-d)),b=local(hinge?V(0,d,0):V(0,0,d));
  return `<polyline points="${pts([a,b])}" stroke="#fff" stroke-width="3" stroke-opacity=".62" fill="none"/>
    <polyline points="${pts([a,b])}" stroke="#2462cb" stroke-width="1.45" stroke-dasharray="11 4 2 4" fill="none"/>`;
}
