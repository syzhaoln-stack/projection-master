import {Vector3} from 'three';
import {groups} from './data.js';
import {screenPoint} from './projection.js';

export function callouts(root){
  const lines=root.querySelector('.jet-leaders');
  const items=groups.map((g,i)=>{
    const b=document.createElement('button');
    b.type='button';b.dataset.jet='part';b.dataset.value=g.id;
    b.setAttribute('aria-label','定位'+g.name);
    b.innerHTML=`<b>0${i+1}</b><span>${g.short}</span>`;
    root.appendChild(b);
    return {g,b,top:[0,2,4].includes(i)};
  });
  return function update(s,tile,locate){
    const {w,h}=tile;
    root.hidden=!s.labels||s.solo||s.view==='views'||s.view==='exterior'||!!s.overlay;
    if(root.hidden)return;
    const tiny=w<480||h<290;
    root.classList.toggle('compact',tiny);
    const shown=[];
    for(const item of items){
      const {g,b}=item;
      const a=new Vector3(...g.anchor);
      if(g.id==='hpc'&&s.view!=='explode')a.y=-.32;
      if(g.id==='drive'&&s.view==='explode')a.set(1.29,-.976,.56);
      const [px,py]=screenPoint(locate(g.id,a),tile);
      b.hidden=px<1||py<1||px>w-1||py>h-1;
      b.setAttribute('aria-pressed',String(s.part===g.id));
      if(!b.hidden)shown.push({...item,px,py,r:b.offsetWidth/2});
    }
    const edge=tiny?8:16;
    let svg='';
    // Resolve competing labels along two rails without moving the anchors.
    for(const top of [true,false]){
      const row=shown.filter(item=>item.top===top).sort((a,b)=>a.px-b.px);
      let prev=edge;
      const gap=Math.max(6,Math.min(36,(w-row.reduce((v,item)=>v+item.r*2,0)-2*edge)/4));
      for(const item of row){
        item.x=Math.max(item.px,prev+item.r);
        prev=item.x+item.r+gap;
      }
      let next=w-edge;
      for(const item of row.reverse()){
        const {px,py,b,r}=item;
        const x=Math.min(item.x,next-r);
        next=x-r-gap;
        const y=top?edge+b.offsetHeight/2:h-edge-b.offsetHeight/2;
        b.style.transform=`translate(${x-r}px,${y-b.offsetHeight/2}px)`;
        const q=top?1:-1;
        const bend=y+q*Math.min(Math.abs(py-y)*.4,b.offsetHeight*.9);
        svg+=`<g class="${s.part===item.g.id?'on':''}"><path d="M${x},${y}V${bend}L${px},${py}"/><circle cx="${px}" cy="${py}" r="3.6"/></g>`;
      }
    }
    lines.innerHTML=svg;
  };
}
