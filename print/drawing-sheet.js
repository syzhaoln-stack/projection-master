import {orient,assessFaces,POSES} from './geometry.js';
import {fmt} from './profiles.js';
import {escapeText as esc} from './files.js';

// Intervals along the same axis must occupy identical screen distances
// even if removing material changed the bounding box of the solid.
export function commonFrames(...sets){
 const intervals={length:[],depth:[],height:[]};
 const axes={front:['length','height'],side:['depth','height'],top:['length','depth']};
 for(const p of sets.filter(Boolean))for(const [view,[u,v]] of Object.entries(axes)){
   const a=p[view];
   const [x,y,w,h]=a.frame||a.viewBox.split(/[ ,]+/).map(Number);
   intervals[u].push(x,x+w);intervals[v].push(y,y+h);
 }
 const axis=k=>[Math.min(...intervals[k]),Math.max(...intervals[k])];
 return Object.fromEntries(Object.entries(axes).map(([name,[u,v]])=>{
   const [x,x1]=axis(u),[y,y1]=axis(v);
   return [name,[x,y,x1-x,y1-y]];
 }));
}

export function trialAreas({part,cfg,faces}){
 if(!part.before)return null;
 const mesh=orient(part.before.mesh,cfg.pose,cfg.scale*cfg.unit/100,cfg.spin);
 const before=assessFaces(mesh,cfg.threshold);
 const read=m=>({area:m.area,footprint:m.footprint});
 return {before:read(before),after:read(faces)};
}
function compare(s){
 const {before,after}=trialAreas(s);
 const pose=POSES.find(x=>x.id===s.cfg.pose).label;
 const cell=(phase,m,key)=>`<td data-phase="${phase}" data-area="${key}">${fmt(m[key])}</td>`;
 const row=(label,key)=>`<tr><th scope="row">${label}</th>${cell('before',before,key)}${cell('after',after,key)}</tr>`;
 return `<div class="cut-evidence">
   <table><caption>${pose} · ${fmt(s.cfg.threshold)}° 阈值 · mm²</caption>
   <thead><tr><th scope="col">同一摆放</th><th scope="col" data-phase="before">切前</th><th scope="col" data-phase="after">切后</th></tr></thead>
   <tbody>${row('悬垂投影','area')}${row('平面接触','footprint')}</tbody></table>
   <p>悬垂投影按风险面累加，重叠处会重复计入。实际支撑请看切片。</p>
 </div>`;
}

function mark(ink,phase,v){
 if(!ink)return '';
 const before=phase==='before',entry=ink.after[v],path=before?ink.before[v]:entry?.path;
 if(!path)return '';
 const line=!before&&['line','curve'].includes(entry.kind);
 const color=before?'#ffb50b':'#15bea1';
 return `<path data-paper-mark="${v}" d="${esc(path)}" fill="${line?'none':color}"
   fill-rule="nonzero" stroke="${color}" stroke-linejoin="round" stroke-linecap="round"
   stroke-width="${line?6:.8}" vector-effect="non-scaling-stroke" opacity="${(before||line) ? .64 : .42}"/>`;
}

export function matchedSheet(s,draw,tab){
 const p=s.part.projections,ref=s.part.before?.projections;
 const ink=ref&&s.part.studyInk;
 const frame=commonFrames(p,ref);
 const a=frame.front[2],b=frame.side[2],ratio=(a+b)/(frame.front[3]+frame.top[3]);
 function view(id,letter,label){
   const layer=(q,key)=>`<div data-paper-ink="${key}" ${key==='before'?'hidden':''}>${draw(q[id],label,frame[id],mark(ink,key,id))}</div>`;
   return `<figure data-paper-view="${id}"><figcaption><i>${letter}</i>${label}</figcaption>${ref?layer(ref,'before'):''}${layer(p,'after')}</figure>`;
 }
 const head=ref?`<div class="paper-switch">
   <div role="group" aria-label="切换图纸">
     ${tab('paper-state','切前',false,'data-value="before"')}
     ${tab('paper-state','切后',true,'data-value="after"')}
   </div><span>此处只切换图纸，打印仍用切后件。</span>
 </div>`:`<div class="paper-caption"><strong>${esc(s.part.name)}</strong><span>图纸方向固定，不随打印摆放旋转。</span></div>`;
 return `<section class="trial-paper" data-phase="after">
   ${head}
   <div class="paper-board">
     <div class="paper-views" style="grid-template-columns:minmax(0,${a}fr) minmax(0,${b}fr);--aspect:${ratio}">
       ${view('front','V','主视图')}${view('side','W','左视图')}${view('top','H','俯视图')}
       <aside>${ink?`<span class="paper-key" data-paper-ink="before" hidden>待切材料</span>
          <span class="paper-key" data-paper-ink="after">${esc(ink.name)}</span>
          <button type="button" data-action="paper-mark">隐藏标色</button>`:'第一角画法<br>三图同尺度'}</aside>
     </div>
   </div>
   ${ref?compare(s):`<p class="paper-summary">${esc(s.part.note||s.part.dimensionStatus||'')}</p>`}
 </section>`;
}
