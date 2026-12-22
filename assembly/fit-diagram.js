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
  return `<figure class="fit-graph"><figcaption>装配坐标 · 沿 ${hinge?'Y 轴展开，左为下端，右为上端':'Z 轴展开，左为后端，右为前端'}　·　mm</figcaption>
  <svg viewBox="0 0 500 144" role="img" aria-label="${labels.join('、')}，两处轴向间隙各 ${d.axial} 毫米">
  <g text-anchor="middle" font-size="17" fill="#385573">${span(-end,-outer,0)}${span(-inner,inner,1)}${span(outer,end,2)}
  ${annot(-1)}${annot(1)}</g></svg>
  <p>${hinge?'轴套总跨距 60 mm。销杆长 61.3 mm，销头厚 3.7 mm，头径 Ø10.8 mm。':'两耳内距 17 mm。槽轮宽 14 mm，名义轴向游动范围为 ±1.50 mm。'}</p></figure>`;
}

// Looking along the shaft in the first view (+Y or +Z), then along a
// diameter. Clearance is exaggerated. These are not dimensioned outlines.
export function fitSketch(key,gap,value=0){
  const d=dimensions(key,gap),h=key==='hinge';
  const r=18+d.gap*29,space=13;
  const axle=h?'#c0852c':'#62748c',fixed='#165bc2',moving=h?'#99beeb':'#d6a447';
  // The hinge's Y axis is upright in the assembly. Show the centered
  // moving knuckle between two fixed ones, with the head at the top.
  const hingeView=()=>`<g>
    <rect x="206" width="19" y="30" height="91" rx="2" fill="${axle}"/>
    <rect x="199" width="33" y="27" height="6" rx="2" fill="${axle}"/>
    <path d="M215.5 25V124" stroke="white" stroke-dasharray="9 3 2 3"/>
    ${[55,92].map(y=>`<path d="M177 ${y}h26m25 0h26" stroke="#ffbb78" stroke-width="7"/>
      <path d="M169 ${y}h35m23 0h35" stroke="#a84606" stroke-dasharray="3 3" fill="none"/>`).join('')}
    ${[[35,17,'固定'],[59,29,'活动'],[96,17,'固定']].map(([y,b,label],i)=>`<path fill="${i===1?moving:fixed}" d="M177 ${y}h25v${b}h-25zm52 0h25v${b}h-25z"/>
     <text x="289" y="${y+b/2+5.5}" font-size="14.5" fill="#3c5876">${label}</text>`).join('')}
  </g>`;
  const x=231,half=h?30:35;
  const lower=x-half-space,upper=x+half+space;
  const body=(a,b,fill)=>`<rect x="${a}" y="42" width="${b-a}" height="17" rx="1.5" fill="${fill}"/>
    <rect x="${a}" y="91" width="${b-a}" height="17" rx="1.5" fill="${fill}"/>`;
  const mark=a=>`<path d="M${a} 32v86" stroke="#bd5706" stroke-width="1.5" stroke-dasharray="3 3"/>`;
  const radial=d.gap.toFixed(2),axial=d.axial.toFixed(2);
  return `<svg viewBox="0 0 332 151" role="img" aria-label="沿轴看，销轴与孔壁的单边径向间隙 ${radial} 毫米。侧面看，居中时每侧轴向间隙 ${axial} 毫米。" class="asm-fit-sketch">
    <g text-anchor="middle" font-size="15" font-weight="600" fill="#334c67">
      <text x="68" y="18">单边径向</text><text x="231" y="18">每侧轴向</text>
      <circle cx="68" cy="75" r="41" fill="${moving}"/>
      <circle cx="68" cy="75" r="${r}" fill="#ffcf91"/>
      <circle cx="68" cy="75" r="18" fill="${axle}" stroke="#384456"/>
      <path d="M100 75h8" transform="rotate(${h?value:-value} 68 75)" stroke="#193c6b" stroke-width="4" data-fit-rotor/>
      <path d="M68 94V${75+r}m-3 -1h6M65 94h6M68 ${75+r}V123" stroke="#aa4802" fill="none" stroke-width="1.6"/>
      ${h?hingeView():`
      <rect x="${lower}" width="${space}" y="42" height="66" fill="#ffcf91"/>
      <rect x="${x+half}" width="${space}" y="42" height="66" fill="#ffcf91"/>
      <rect x="133" width="196" y="64" height="22" rx="2" fill="${axle}"/>
      ${body(141,lower,fixed)}${body(x-half,x+half,moving)}${body(upper,321,fixed)}
      <path d="M131 75h200" stroke="#fff" stroke-dasharray="12 4 2 4"/>
      ${mark(lower+space/2)}${mark(upper-space/2)}`}
      <g fill="#98410c" font-size="18"><text x="68" y="143">${radial} mm</text><text x="231" y="143">${axial} mm</text></g>
    </g>
  </svg>`;
}

export function fitControls(key,gap,angle=null){
  const d=dimensions(key,gap);
  return `<section class="fit-config">
    <h4>单边径向间隙 <small>mm</small></h4>
    <div class="fit-options">${clearances.map((v,i)=>`<button type="button" data-action="fit-option" aria-pressed="${d.gap===v}" data-gap="${v}">
      <b>${v.toFixed(2)}</b><small>${i+1} 点孔</small></button>`).join('')}</div>
    <p>${fitNotice(d)} 更换间隙只改孔径，图中轴向尺寸保持不变。试板上对应 ${d.hole} 个凹点。</p>
    ${angle===null?'':`<div class="asm-fit-detail">${fitSketch(key,d.gap,angle)}<p>橙色间隙已放大。深蓝固定，${key==='hinge'?'浅蓝页片':'金色槽轮'}绕轴转动。按居中位置示意。</p></div>`}
    ${axialAxis(key,d.gap)}
    <p>${key==='hinge'?'页厚 4 mm，安装通孔 Ø6 mm，柱形沉孔 Ø9.3 mm、深 1.2 mm。销轴竖直打印时注意层间强度，可在单件试制里比较卧放。':'限位槽宽 2.1 mm，槽径 Ø6.3 mm，止动片厚 1.4 mm，开口宽 6.7 mm。横向耳孔还需检查下垂和支撑残留。'}</p>
  </section>`;
}
