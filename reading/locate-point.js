import {project,names} from './projection.js';

// Coordinate names in screen order (horizontal, vertical). Store answers in
// model space, so resizing the page never changes a placed or graded point.
const pairs={front:['length','height'],side:['width','height'],top:['length','width']};
const what={length:'长对正',width:'宽相等',height:'高平齐'};
const noun={length:'长度',width:'宽度',height:'高度'};
const advice={
 front:'从俯视图取长度，从左视图取高度。两条辅助线在哪里相交？',
 side:'从主视图取高度，再把俯视图的宽度沿 45° 线转过来。',
 top:'从主视图取长度，再把左视图的宽度沿 45° 线转过来。'
};
export const createDrill=(target='side')=>({
 target,guess:null,radius:0,hint:'',checked:false,done:'',mistakes:0
});
export function attempt(d,point){
 const actual=project(point,d.target);
 const [x,y]=[d.guess[0]-actual[0],d.guess[1]-actual[1]];
 const ok=Math.hypot(x,y)<=d.radius;
 const axis=Math.abs(x)>Math.abs(y)?0:1;
 const wrong=pairs[d.target][axis],other=pairs[d.target][1-axis];
 const direction=axis===0?(x<0?'向右':'向左'):(y<0?'向下':'向上');
 const lead=Math.abs(axis===0?y:x)<=d.radius*.66?noun[other]+'已对齐。':'先看'+noun[wrong]+'。';
 const comparison=axis===0?'左右':'上下';
 const reference={length:'蓝色竖线',height:'紫色横线',width:'绿色折线'}[wrong];
 return {ok,wrong,angle:axis===0?(x<0?0:180):(y<0?90:-90),
   text:lead+'用“'+what[wrong]+'”核对'+comparison+'位置。',
   guide:lead+'对照'+reference+direction+'调整落点。'};
}
export function prompt(d){
 const rules=pairs[d.target];
 const check=d.checked&&d.guess?d.result:null;
 const solved=d.done==='ok';
 return {title:d.done?(solved?'找对了':'作图演示')+' · '+names[d.target]:'在'+names[d.target]+'里点出 P 的位置',
   line:d.done?advice[d.target].replace('。两条辅助线在哪里相交？','。交点就是 P。'):
    (check&&d.hint===check.wrong?check.guide:check?.text)||(d.hint?advice[d.target]:d.guess?'可重新点选，或用方向键微调。核对后查看作图依据。':'对照另外两张图，在蓝框里点一下，再点“核对位置”。'),
   options:rules.map((key,i)=>[key,what[key],i])};
}
export function plotDrill(d,boxes,pos,guide){
 const b=boxes[d.target],{side:s,top:t,front:f}=pos;
 let grid='',pin='';
 if(!d.done){
   grid+=`<rect data-target="${d.target}" rx="5" x="${b.left-4}" y="${b.top-3}" width="${b.width+8}" height="${b.height+6}" fill="#eff6ff" fill-opacity=".55" stroke="#4077d1" stroke-dasharray="5 3" stroke-width="1.5"/>`;
   if(d.hint==='length')grid+=guide(d.target==='front'?[t,[t[0],b.top]]:[f,[f[0],b.top+b.height]],'by-length');
   if(d.hint==='height')grid+=guide(d.target==='front'?[s,[b.left,s[1]]]:[f,[b.left+b.width,f[1]]],'by-height');
   if(d.hint==='width'){
     const turn=[s[0],t[1]];
     grid+=guide(d.target==='side'?[t,turn,[s[0],b.top]]:[s,turn,[b.left,t[1]]],'by-width');
   }
 }
 if(d.guess&&d.done!=='ok'){
   const [x,y]=b.map(d.guess);
   const color=d.checked?'#b4372e':'#174dcc';
   const error=!d.done&&d.checked&&d.result;
   let arrow='';
   if(error&&error.wrong===d.hint){
     const axis=error.angle%180===0?0:1;
     const delta=Math.abs(pos[d.target][axis]-[x,y][axis]);
     // Aim at an alignment line. Do not reveal the unknown second coordinate.
     const length=Math.min(38,delta-1);
     if(length>9){
       const head=Math.min(5,(length-4)/2);
       arrow=`<g class="rd-correct-dir" transform="rotate(${error.angle})" fill="none" stroke-linecap="round">
         <path d="M5 0H${length}" stroke="#fff" stroke-width="4"/>
         <path d="M5 0H${length}" stroke-dasharray="4 3" stroke-width="2"/>
         <path d="M${length-head} ${-head}l${head} ${head} -${head} ${head}" stroke-width="2.2" stroke-linejoin="round"/></g>`;
     }
   }
   const symbol=error?`<circle class="rd-placed" r="4" fill="${color}" stroke="white" stroke-width="1.5"/>`:
     '<circle r="7.5"/><path d="M-12 0h24M0 -12v24"/>';
   pin=`<g class="rd-guess" transform="translate(${x} ${y})" fill="white" fill-opacity=".94" stroke="${color}" stroke-width="1.9">
      ${symbol}${arrow}</g>`;
 }
 return {grid,pin};
}
export function keyboardPlace(boxes,drill,k,scale,fine){
 const b=boxes[drill.target],p=drill.guess?b.map(drill.guess):[b.left+b.width/2,b.top+b.height/2];
 const step=fine?1:5;
 p[0]=Math.max(b.left,Math.min(b.left+b.width,p[0]+(k==='ArrowRight'?step:k==='ArrowLeft'?-step:0)));
 p[1]=Math.max(b.top,Math.min(b.top+b.height,p[1]+(k==='ArrowDown'?step:k==='ArrowUp'?-step:0)));
 return {q:b.inverse(p),radius:6/scale};
}
