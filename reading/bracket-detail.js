// Exact front detail, in model coordinates; only dimension captions are
// scaled for the print copy. Never substitute a mesh thickness estimate.
export function clearanceDiagram(p,percent=100){
  const k=percent/100;
  const mm=value=>percent===100?String(value):String(+(value*k).toFixed(4));
  const caption=(raw,expression)=>percent===100?expression:raw+' × '+percent+'%';
  const px=7.65,cx=121,cy=124,r=p.r*px,b=p.bore/2*px,y=cy+(p.h-p.t)*px;
  const dimension=(start,end,top,label,value,formula)=>{
    const m=(start+end)/2,col=value===1?'#bc430b':'#195ebc';
    return `<path d="M${cx} ${start}V${end}" stroke="${col}" stroke-width="4"/>
     <g stroke="${col}" fill="none" stroke-width="1.65"><path d="M${cx} ${m}H236L249 ${top}H268"/>
     <circle cx="${cx}" cy="${m}" r="2.2" fill="${col}"/></g>
     <text x="278" y="${top-6}" fill="#162f4d" font-size="17" font-weight="600">${label}</text>
     <text x="278" y="${top+22}" fill="${col}" font-size="23" font-weight="700">${mm(value)} mm</text>
     <text x="278" y="${top+46}" fill="#385779" font-size="16">${formula}</text>`;
  };
  return `<svg class="br-cut" viewBox="0 0 456 260" role="img" aria-label="方案 ${p.code} 主视局部。孔顶余厚 ${mm(p.roof)} 毫米，孔底距板面 ${mm(p.under)} 毫米" style="display:block;width:100%;height:auto;font-family:'Segoe UI','Microsoft YaHei',sans-serif">
    <rect x="6" y="5" width="444" height="250" rx="10" fill="#f5f9ff"/>
    <path d="M${cx-r} ${y}V${cy}a${r} ${r} 0 0 1 ${2*r} 0V${y}H${cx-r}Z" fill="#d1e4fe" stroke="#153a6b" stroke-width="2"/>
    <path d="M18 ${y}H${cx+r}V244H18Z" fill="#bad5f5"/>
    <path d="M18 ${y}H${cx+r}V244" stroke="#153a6b" fill="none" stroke-width="2"/>
    <circle cx="${cx}" cy="${cy}" r="${b}" fill="#fff" stroke="#153a6b" stroke-width="2"/>
    <path d="M15 ${cy}H229M${cx} 12V240" stroke="#6b86a5" stroke-dasharray="12 4 2 4" fill="none"/>
    <text x="${cx}" y="${cy-12}" text-anchor="middle" font-weight="650" font-size="18" fill="#133f70">⌀${mm(p.bore)}</text>
    <text x="21" y="${y+18}" fill="#234a72" font-size="15">板面</text>
    ${dimension(cy-r,cy-b,47,'孔顶到外弧',p.roof,
       caption(p.roof,`${p.r} − ${p.bore/2}`))}
    ${dimension(cy+b,y,169,'孔底到板面',p.under,
       caption(p.under,`${p.h} − ${p.bore/2} − ${p.t}`))}
  </svg>`;
}
