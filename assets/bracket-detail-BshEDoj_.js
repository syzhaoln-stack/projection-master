var e=Object.freeze([`obj`,`stl`,`glb`,`gltf`,`step`,`stp`]),t=Object.freeze({linearUnit:`millimeter`,linearDeflectionType:`bounding_box_ratio`,linearDeflection:.001,angularDeflection:.5});function n(e=``){let t=String(e).split(/[?#]/,1)[0],n=t.lastIndexOf(`.`);return n>=0?t.slice(n+1).toLowerCase():``}function r(e){let t=String(e||``).toLowerCase();return t===`step`||t===`stp`}function i(e,t=[]){if(e==null)return t;if(ArrayBuffer.isView(e)){for(let n of e)t.push(Number(n));return t}if(Array.isArray(e)){for(let n of e)i(n,t);return t}return t.push(Number(e)),t}function a(e){if(!e?.success)throw Error(`STEP 文件解析失败。`);if(!Array.isArray(e.meshes)||e.meshes.length===0)throw Error(`STEP 文件中没有可显示的实体网格。`);let t=[],n=[],r=!0,a=0;for(let o of e.meshes){let e=i(o?.attributes?.position?.array);if(!e.length||e.length%3!=0)continue;let s=i(o?.attributes?.normal?.array),c=s.length===e.length,l=i(o?.index?.array),u=e.length/3,d=l.length?l:Array.from({length:u},(e,t)=>t);for(let i of d){let a=Number(i);if(!Number.isInteger(a)||a<0||a>=u)throw Error(`STEP 网格包含无效的顶点索引。`);let o=a*3;t.push(e[o],e[o+1],e[o+2]),c?n.push(s[o],s[o+1],s[o+2]):r=!1}a+=1}if(!t.length||t.length%9!=0)throw Error(`STEP 文件未生成有效的三角网格。`);return{positions:new Float32Array(t),normals:r&&n.length===t.length?new Float32Array(n):null,meshCount:a,triangleCount:t.length/9}}function o(e,t=100){let n=t/100,r=e=>String(t===100?e:+(e*n).toFixed(4)),i=(e,n)=>t===100?n:e+` × `+t+`%`,a=7.65,o=e.r*a,s=e.bore/2*a,c=124+(e.h-e.t)*a,l=(e,t,n,i,a,o)=>{let s=(e+t)/2,c=a===1?`#bc430b`:`#195ebc`;return`<path d="M121 ${e}V${t}" stroke="${c}" stroke-width="4"/>
     <g stroke="${c}" fill="none" stroke-width="1.65"><path d="M121 ${s}H236L249 ${n}H268"/>
     <circle cx="121" cy="${s}" r="2.2" fill="${c}"/></g>
     <text x="278" y="${n-6}" fill="#162f4d" font-size="17" font-weight="600">${i}</text>
     <text x="278" y="${n+22}" fill="${c}" font-size="23" font-weight="700">${r(a)} mm</text>
     <text x="278" y="${n+46}" fill="#385779" font-size="16">${o}</text>`};return`<svg class="br-cut" viewBox="0 0 456 260" role="img" aria-label="方案 ${e.code} 主视局部。孔顶余厚 ${r(e.roof)} 毫米，孔底距板面 ${r(e.under)} 毫米" style="display:block;width:100%;height:auto;font-family:'Segoe UI','Microsoft YaHei',sans-serif">
    <rect x="6" y="5" width="444" height="250" rx="10" fill="#f5f9ff"/>
    <path d="M${121-o} ${c}V124a${o} ${o} 0 0 1 ${2*o} 0V${c}H${121-o}Z" fill="#d1e4fe" stroke="#153a6b" stroke-width="2"/>
    <path d="M18 ${c}H${121+o}V244H18Z" fill="#bad5f5"/>
    <path d="M18 ${c}H${121+o}V244" stroke="#153a6b" fill="none" stroke-width="2"/>
    <circle cx="121" cy="124" r="${s}" fill="#fff" stroke="#153a6b" stroke-width="2"/>
    <path d="M15 124H229M121 12V240" stroke="#6b86a5" stroke-dasharray="12 4 2 4" fill="none"/>
    <text x="121" y="112" text-anchor="middle" font-weight="650" font-size="18" fill="#133f70">⌀${r(e.bore)}</text>
    <text x="21" y="${c+18}" fill="#234a72" font-size="15">板面</text>
    ${l(124-o,124-s,47,`孔顶到外弧`,e.roof,i(e.roof,`${e.r} − ${e.bore/2}`))}
    ${l(124+s,c,169,`孔底到板面`,e.under,i(e.under,`${e.h} − ${e.bore/2} − ${e.t}`))}
  </svg>`}export{r as a,n as i,t as n,a as o,e as r,o as t};