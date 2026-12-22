import {spec as p,dimensions,clearances,fitNotice} from './dimensions.js';

// A one-dimensional chain of the actual axial intervals. Vertical positions
// separate labels only. This is intentionally not a section of the solids.
export function axialAxis(key,gap){
  const d=dimensions(key,gap),hinge=key==='hinge';
  const [end,outer,inner]=hinge?[p.hingeSpan/2,p.fixedEnd,p.movingEnd]:[p.earOuter,p.earInner,p.wheelHalf];
  const u=a=>250+a*208/end;
  const labels=hinge?['固定轴套','活动轴套','固定轴套']:['后耳板','槽轮','前耳板'];
  const span=(a,b,i)=>{
    const mid=u((a+b)/2);
    return `<rect x="${u(a)}" width="${u(b)-u(a)}" y="65" height="31" fill="${i===1?'#e4efff':'#f0f4f9'}" stroke="#2d4460" stroke-width="1.4"/>
      <text x="${mid}" y="86" fill="#182f52" font-weight="bold">${labels[i]}</text>
      <text x="${mid}" y="123">${+(b-a).toFixed(2)}</text>
      <path d="M${u(a)} 98v17m0 -6H${u(b)} M${u(b)} 98v17" stroke="#5a7896" fill="none"/>`;
  };
  const annot=dir=>{
    const x=u(dir*(inner+outer)/2),left=u(dir===1?inner:-outer),w=(outer-inner)*208/end;
    return `<path stroke="#cc6914" stroke-width="1.4" d="M${x} 39V60"/>
      <circle cx="${x}" cy="61" r="2.4" fill="#cc6914"/>
      <rect x="${left}" width="${w}" y="65" height="31" fill="#ffbb72"/>
      <text font-weight="bold" x="${x}" y="31" fill="#a74a0a">间隙 ${d.axial.toFixed(2)}</text>`;
  };
  return `<figure class="fit-graph"><figcaption>装配坐标 · 沿 ${hinge?'Y 轴从下到上':'Z 轴从后到前'}读轴向尺寸　·　mm</figcaption>
  <svg viewBox="0 0 500 144" role="img" aria-label="${labels.join('、')}，两处轴向间隙各 ${d.axial} 毫米">
  <g text-anchor="middle" font-size="17" fill="#385573">${span(-end,-outer,0)}${span(-inner,inner,1)}${span(outer,end,2)}
  ${annot(-1)}${annot(1)}</g></svg>
  <p>${hinge?'轴套总跨距 60 mm。销杆长 61.3 mm，销头厚 3.7 mm，头径 Ø10.8 mm。':'两耳内距 17 mm。槽轮宽 14 mm，名义轴向游动范围为 ±1.50 mm。'}</p></figure>`;
}
export function fitControls(key,gap){
  const d=dimensions(key,gap);
  return `<section class="fit-config">
    <h4>单边径向间隙 <small>mm</small></h4>
    <div class="fit-options">${clearances.map((v,i)=>`<button type="button" data-action="fit-option" aria-pressed="${d.gap===v}" data-gap="${v}">
      <b>${v.toFixed(2)}</b><small>${i+1} 点孔</small></button>`).join('')}</div>
    <p>${fitNotice(d)} 更换间隙只改孔径，图中轴向尺寸保持不变。试板上对应 ${d.hole} 个凹点。</p>
    ${axialAxis(key,d.gap)}
    <p>${key==='hinge'?'页厚 4 mm，安装通孔 Ø6 mm，柱形沉孔 Ø9.3 mm、深 1.2 mm。销轴竖直打印时注意层间强度，可在单件试制里比较卧放。':'限位槽宽 2.1 mm，槽径 Ø6.3 mm，止动片厚 1.4 mm，开口宽 6.7 mm。横向耳孔还需检查下垂和支撑残留。'}</p>
  </section>`;
}
