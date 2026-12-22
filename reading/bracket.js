// Chapter 13, Table 13-3. The three supplied STEP bodies use mm, with the
// front at y=0 and the common bottom datum z=0. Never deform a mesh to fake
// changes between plans: each has its own checked solid.
export function bracketProfile(t,h,r){
 const x=43,bore=16,depth=22,web=6;
 const d=h-t,k=x*x+d*d,normal=Math.sqrt(k-r*r);
 const tangent=[x-(r*r*x+d*r*normal)/k,h+(x*r*normal-r*r*d)/k];
 return {x,h,t,r,bore,depth,web,tangent,length:x+r,height:h+r};
}
function plan(code,t,h,r,volume,sha256){
 const {x,bore,depth,web,tangent}=bracketProfile(t,h,r);
 return {
  id:'textbook13'+code,name:'耳板支座 · '+code,figure:'方案 '+code+' · 第 13 章',chapter:13,code,
  units:'mm',t,h,r,x,bore,depth,web,volume,sha256,tangent,
  length:x+r,height:h+r,roof:r-bore/2,under:h-t-bore/2,
  dimensionStatus:`第 13 章配套 STEP 原件 ${code}。板厚 ${t} mm，孔中心距底面 ${h} mm，孔径 16 mm，外圆弧 R${r}，孔顶余厚 ${r-8} mm。尺寸用于教学。`,
  note:'同一底面和比例。核对底面、板面和孔中心三个基准。'
 };
}
export const plans=[
 plan('A',6,19,13,18039.80978561,'e0c4cc6e607676e8d23ada4b20772d231924248c4c20b8225d838a3063d2c5d9'),
 plan('B',10,23,13,22936.90712114,'fcf188a67524f0da7202dffd1c619a537ac035d4516fb8b8dd96e4a7f73eedd5'),
 plan('C',10,19,9,14857.10984200,'9c18e9d6e40b835e236221fd470dec6a6f2f4a92df2ddff6eb012a7b507427d7')
];
export const planFor=id=>plans.find(entry=>entry.id===id);
export const mass=(p,rho)=>p.volume*rho/1000;
const compact=n=>+n.toFixed(7);
export function bracketViews(p){
 const {x,h,t,r,length:L,height:H,depth:D,web}=p,[tx,tz]=p.tangent.map(compact);
 const X=x-r,W=D-web;
 const path=(cameraPlane,frame,solid,dash,centers)=>({
  cameraPlane,frame,viewBox:frame.join(' '),horizontalMirrored:false,
  visiblePathData:solid,hiddenPathData:dash,centerlinePathData:centers,
  visiblePaths:solid.length,hiddenPaths:dash.length,centerlinePaths:centers.length
 });
 // Analytic silhouettes derived from the checked edges. The original
 // drawings suppress smooth junctions at the web tangent and fillet.
 const front=path('front',[-3,-39,62,42],[
    `M0 0V-${t}L${tx} -${tz}M0 -${t}H${X}V-${h}A${r} ${r} 0 0 1 ${L} -${h}V0`,
    `M0 0H${L}`,
    `M51 -${h}a8 8 0 1 0 -16 0a8 8 0 1 0 16 0Z`
  ],[],[`M${X-2} -${h}H${L+2}M43 -${H+2}V-${h-10}`]);
 const side=path('right',[-25,-39,28,42],[
    `M-22 0V-${H}H0V0ZM-22 -${t}H0M-${W} -${t}V-${tz}`
  ],[`M-22 -${h-8}H0M-22 -${h+8}H0`],[`M-24 -${h}H2`]);
 const top=path('bottom',[-3,-25,62,28],[
    `M0 -6V-22H${L}V0H6A6 6 0 0 1 0 -6ZM0 -16H${tx}M${X} -16V0`
  ],['M35 -22V0M51 -22V0'],['M43 -24V2']);
 return {front:{...front,sheetView:'front'},side:{...side,sheetView:'side'},top:{...top,sheetView:'top'}};
}
