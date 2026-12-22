import {Vector3} from 'three';
const V=(...a)=>new Vector3(...a);
const pts=arr=>arr.map(p=>p.join(',')).join(' ');
const line=(start,end)=>`<line x1="${start[0]}" y1="${start[1]}" x2="${end[0]}" y2="${end[1]}" stroke="#335f9e" stroke-width="1.2"/>`;

function viseGap(s,local,w){
  // Fixed jaw plane Z = –124. Relative to it the other plane moves by gap.
  const a=-124,b=a+s.value;
  const p=local(V(4,73,a)),q=local(V(4,73,b));
  const cx=(p[0]+q[0])/2,cy=(p[1]+q[1])/2;
  const label=s.value.toFixed(1)+' mm';
  const arc=[];
  // From the square drive end (–Z), increasing world Z rotation is clockwise.
  const turn=s.turnDirection||1;
  for(let i=0;i<=32;i++){
    const t=Math.PI*(.05+turn*i*.047);
    arc.push(local(V(20*Math.cos(t),16+20*Math.sin(t),-197)));
  }
  const above=cy<(w<550?85:92);
  const tx=cx,ty=s.cut?Math.max(22,cy-16):above?cy+22:cy-17;
  return `<defs><marker id="turnArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto-start-reverse"><path d="M0 0 10 5 0 10Z" fill="#cc6803"/></marker></defs>
   <polyline points="${pts(arc)}" stroke="#fff" stroke-width="5" opacity=".89" fill="none"/>
   <polyline points="${pts(arc)}" stroke="#cc6803" stroke-width="2.5" fill="none" marker-end="url(#turnArrow)"/>
   ${line(local(V(4,60,a)),p)}${line(local(V(4,60,b)),q)}${line(p,q)}
   <circle cx="${p[0]}" cy="${p[1]}" r="2" fill="#205de0"/><circle cx="${q[0]}" cy="${q[1]}" r="2" fill="#205de0"/>
   <rect x="${tx-37}" y="${ty-12}" width="74" height="24" rx="6" fill="#fff" stroke="#9db9ef"/>
   <text x="${tx}" y="${ty+4}" text-anchor="middle" fill="#2055ba" font-size="12" font-weight="600">${label}</text>`;
}
export function callout(s,local,w){
  if(s.preview||s.mode==='inspect')return '';
  if(s.mode==='operate'&&s.data.key==='vice')return viseGap(s,local,w);
  const {key}=s.data;
  if(key==='vice')return '';
  const hinge=key==='hinge',d=hinge?45:35;
  const a=local(hinge?V(0,-d,0):V(0,0,-d)),b=local(hinge?V(0,d,0):V(0,0,d));
  return `<polyline points="${pts([a,b])}" stroke="#fff" stroke-width="3" stroke-opacity=".62" fill="none"/>
    <polyline points="${pts([a,b])}" stroke="#2462cb" stroke-width="1.45" stroke-dasharray="11 4 2 4" fill="none"/>`;
}
