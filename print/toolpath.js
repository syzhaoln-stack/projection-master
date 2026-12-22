// Read-only visualization of FFF paths. No command is executed or relayed.
// The parser retains extrusion segments, not travel, start/end scripts or heat.
export const pathColors=['#1868d9','#12a3a5','#ed8436','#7655bc'];
export const pathLabels=['轮廓','填充','支撑','底边等'];
function feature(text){
  if(/support|支撑/i.test(text))return 2;
  if(/skirt|brim|raft|tower|prime/i.test(text))return 3;
  if(/infill|solid|bridge|skin|fill|surface|填充/i.test(text))return 1;
  return 0;
}
export function parseToolpath(text,label='外部切片'){
  if(text.includes('\0') || text.startsWith('GCDE'))throw new Error('需要文本 G-code，请在切片器中关闭二进制 G-code。');
  let x=0,y=0,z=0,e=0,relative=false,relativeE=false,unit=1,kind=0,plane=17;
  let count=0,skipped=0,unsupported=0,extruded=0,grams=null,time='',spool=0;
  const extrusion=[0,0,0,0];
  const recorded=new Map(),bounds=[Infinity,Infinity,-Infinity,-Infinity];
  function segment(ax,ay,bx,by,h){
    if(![ax,ay,bx,by,h].every(n=>Number.isFinite(n)&&Math.abs(n)<1e5)||h<0||Math.hypot(ax-bx,ay-by)<1e-6) return;
    if(++count>850000)throw new Error('挤出路径超过 85 万段，请先导出一个较小的单盘样例。');
    const level=Math.round(h*1000)/1000;
    let layer=recorded.get(level);
    if(!layer){
      if(recorded.size>=12000)throw new Error('层数过多，暂不支持连续螺旋或非平面切片。');
      layer=[[],[],[],[]];layer.order=[];recorded.set(level,layer);
    }
    layer.order.push(kind);
    layer[kind].push(ax,ay,bx,by);
    bounds[0]=Math.min(bounds[0],ax,bx);bounds[1]=Math.min(bounds[1],ay,by);
    bounds[2]=Math.max(bounds[2],ax,bx);bounds[3]=Math.max(bounds[3],ay,by);
  }
  for(let start=0;start<text.length;){
    let end=text.indexOf('\n',start);if(end<0)end=text.length;
    const line=text.slice(start,end).trim();start=end+1;
    if(!line)continue;
    const sep=line.indexOf(';'),comment=sep>=0?line.slice(sep+1).trim():'';
    if(comment){
      let m=comment.match(/^(?:FEATURE|TYPE)\s*:\s*(.*)/i);if(m)kind=feature(m[1]);
      m=comment.match(/^(?:total )?filament used\s*\[g\]\s*[:=]\s*([\d., ]+)/i);
      if(m)grams=m[1].split(',').reduce((sum,n)=>sum+(Number(n)||0),0);
      m=comment.match(/(?:estimated printing time(?: \(normal mode\))?|total estimated time|model printing time)\s*[:=]\s*([\dhms .]+)/i);
      if(m)time=m[1].trim().slice(0,64);
      if(/^TIME:\d+/i.test(comment)&&!time)time=Math.round(parseInt(comment.slice(5),10)/60)+' min';
    }
    if(sep===0)continue;
    const cmd=(sep>0?line.slice(0,sep):line).replace(/^N\d+\s*/i,'').toUpperCase();
    const head=cmd.match(/^([GMT])(\d+)(?![\d.])/);
    if(!head)continue;
    const code=head[1]+Number(head[2]);
    if(code==='G90'||code==='G91'){relative=code==='G91';continue;}
    if(code==='M82'||code==='M83'){relativeE=code==='M83';continue;}
    if(code==='G20'||code==='G21'){unit=code==='G20'?25.4:1;continue;}
    if(['G17','G18','G19'].includes(code)){plane=+head[2];continue;}
    if(code[0]==='T'){if(+head[2]!==spool)unsupported++;spool=+head[2];continue;}
    if(!['G0','G1','G2','G3','G92'].includes(code))continue;
    const p={};
    for(const hit of cmd.matchAll(/([XYZEIJR])\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))/g))p[hit[1]]=Number(hit[2])*unit;
    if(code==='G92'){x=p.X??x;y=p.Y??y;z=p.Z??z;e=p.E??e;continue;}
    const next=(old,n,rel=relative)=>n===undefined?old:rel?old+n:n;
    const xx=next(x,p.X),yy=next(y,p.Y),zz=next(z,p.Z),ee=next(e,p.E,relativeE);
    const arc=code==='G2'||code==='G3';
    if(ee>e+1e-8 && (arc || xx!==x || yy!==y)){
      extruded+=ee-e;extrusion[kind]+=ee-e;
      if(arc && plane===17 && p.R===undefined && (p.I!==undefined || p.J!==undefined)){
        const cx=x+(p.I||0),cy=y+(p.J||0),r=Math.hypot(x-cx,y-cy);
        const a=Math.atan2(y-cy,x-cx);let sweep=Math.atan2(yy-cy,xx-cx)-a;
        if(code==='G2' && sweep>=0)sweep-=Math.PI*2;
        if(code==='G3' && sweep<=0)sweep+=Math.PI*2;
        const steps=Math.min(512,Math.max(4,Math.ceil(Math.abs(sweep)*r/.4)));
        let prevX=x,prevY=y;
        for(let k=1;k<=steps;k++) {
          const angle=a+sweep*k/steps;
          const ax=k===steps?xx:cx+Math.cos(angle)*r,ay=k===steps?yy:cy+Math.sin(angle)*r;
          segment(prevX,prevY,ax,ay,zz);prevX=ax;prevY=ay;
        }
      } else if(arc){skipped++;}else segment(x,y,xx,yy,zz);
    }
    x=xx;y=yy;z=zz;e=ee;
  }
  if(time)time=time.replace(/(\d+)\s*h/gi,'$1 时').replace(/(\d+)\s*m(?:in)?/gi,'$1 分').replace(/(\d+)\s*s/gi,'$1 秒');
  if(!recorded.size)throw new Error('没有找到含挤出量的分层路径，请导出普通 FDM 文本 G-code。');
  const layers=[...recorded].sort((a,b)=>a[0]-b[0]).map(([z,paths])=>({z,order:Uint8Array.from(paths.order),paths:paths.map(points=>Float32Array.from(points))}));
  return {layers,bounds,summary:{label,layers:layers.length,grams,time,segments:count,skipped,toolChanges:unsupported,
    featureGrams:grams!=null&&extruded?extrusion.map(v=>+(grams*v/extruded).toFixed(3)):null,
    kindCounts:pathLabels.map((_,i)=>layers.reduce((n,l)=>n+l.paths[i].length/4,0)),
    extrusionMm:Math.round(extruded),supportLayers:layers.filter(l=>l.paths[2].length).length,
    size:[bounds[2]-bounds[0],bounds[3]-bounds[1],layers.at(-1).z]}};
}
