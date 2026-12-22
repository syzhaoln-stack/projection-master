import {faces,lettersOf} from './basic-board.js';
import {lettering,onMovingSheet} from './trihedron.js';

const ink=(x,y,content,color,size=13)=>`<text x="${x}" y="${y}" stroke="#f5f9ff" stroke-width="3.5" stroke-linejoin="round" paint-order="stroke" fill="${color}" font-size="${size}" font-weight="700">${content}</text>`;
const dot=([x,y],fill)=>`<circle cx="${x}" cy="${y}" fill="${fill}" stroke="white" stroke-width="1.4" r="4.3"/>`;
const names={front:'V',side:'W',top:'H'};
const tones=['#184fa3','#714393'];
export function spatialLegend({w,h,xy,world,analysis,selected,unfold,formation}){
  const xyz=lettersOf(analysis.entities,formation),fs=w<500?13:15;
  const locations=Object.values(xyz).map(xy);
  const boundaries=analysis.entities.filter(e=>e.type!=='point'&&e.tone!=='guide').flatMap(e=>e.points.slice(e.type==='plane'?0:1).map((p,i)=>[xy(p),xy(e.points[e.type==='plane'?(i+1)%3:0])]));
  const moving=(p,v)=>world(onMovingSheet(p,v,unfold));
  let labels='';
  if(formation){
    const light=analysis.entities.find(e=>e.label==='S');
    if(light){const [x,y]=xy(light.points[0]);labels+=ink(x+8,y-5,'S','#704195',fs);}
  }
  const boxes=[];
  if(!formation){
    const axes=[[[0,0,0],'O'],[[-2.55,0,0],'X'],[[0,2.55,0],'Z']];
    const coord={x:0,y:2.55,z:0};
    for(const [v,id] of unfold>.035?[['side','Yᴡ'],['top','Yʜ']]:[['side','Y']]){
      axes.push([onMovingSheet(coord,v,unfold),id]);
    }
    const axisPlace=lettering(w,h,fs,locations,boundaries,boxes);
    for(const [end,id] of axes){
      const at=world(end),p=axisPlace(at,id);
      labels+=ink(p.x,p.y,id,'#405c76',fs-1);
    }
    for(const v of faces){
      const p={x:2.33,y:2.33,z:2.33};
      const [x,y]=moving(p,v);
      if(!locations.some(([a,b])=>Math.hypot(a-x,b-y)<18)&&!boxes.some(([a,b])=>Math.hypot(a-x,b-y)<19))
        labels+=ink(x-5,y+3,names[v],'#4c728f',fs-1);
    }
  }
  const place=lettering(w,h,fs,locations,boundaries,boxes);
  if(unfold<.02){
    for(const [letter,point] of Object.entries(xyz)){
      const [x,y]=xy(point),p=place([x,y],letter);
      const color=tones[Number(analysis.entities.some(e=>e.tone&&e.tone!=='guide'&&(e.pointLabels?.includes(letter)||e.label===letter)))];
      if(p.far)labels+=`<path d="M${x} ${y} L${p.x+p.len/2} ${p.y-fs*.37}" stroke="${color}" opacity=".65"/>`;
      labels+=ink(p.x,p.y,letter,color,fs);
    }
    if(!formation&&xyz[selected]&&(w>=500||locations.length===1)){
      const pts=faces.map(v=>moving(xyz[selected],v));
      const mark=lettering(w,h,fs,locations.concat(pts),boundaries,boxes);
      pts.forEach((pt,i)=>{
        if(locations.some(([u,z])=>Math.hypot(pt[0]-u,pt[1]-z)<8))return;
        const caption=selected.toLowerCase()+['′','″',''][i];
        const p=mark(pt,caption);
        labels+=ink(p.x,p.y,caption,'#924300',fs);
      });
    }
    if(analysis.entities.some(e=>e.label==='α')){
      const triangle=analysis.entities.find(e=>e.label==='α');
      const middle=triangle.points.map(xy).reduce(([u,v],[x,y])=>[u+x/3,v+y/3],[0,0]);
      const p=place(middle,'α');
      if(p.far)labels+=`<path d="M${middle.join(' ')} L${p.x+p.len/2} ${p.y-fs*.38}" stroke="#35679d" stroke-width="1"/>`;
      labels+=ink(p.x,p.y,'α','#234d8d',fs+1);
    }
  }else if(!formation&&xyz[selected]){
    const pts=faces.map(v=>moving(xyz[selected],v));
    if(unfold>.99){
      const [f,s,b]=pts,corner=[s[0],b[1]],o=world([0,0,0]);
      labels+=`<path d="M${s.join(' ')} L${f.join(' ')} L${b.join(' ')}" fill="none" stroke="#437bba" stroke-width="1.35" stroke-dasharray="5 4"/>
      <path d="M${b.join(' ')} L${corner.join(' ')} L${s.join(' ')}" fill="none" stroke="#138875" stroke-width="1.4" stroke-dasharray="5 4"/>
      <path d="M${o.join(' ')} L${world([2.45,-2.45,0]).join(' ')}" stroke="#9eb4c8" stroke-width="1.1" stroke-dasharray="7 3 1 3"/>`;
    }
    const placeSheet=lettering(w,h,fs,pts,[],boxes);
    for(const [i,pt] of pts.entries()){
      const caption=selected.toLowerCase()+['′','″',''][i],p=placeSheet(pt,caption);
      labels+=dot(pt,'#e07a07')+ink(p.x,p.y,caption,'#a34c00',fs);
    }
  }
  return labels;
}
