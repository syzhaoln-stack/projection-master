// The CAD kernel reports every projected edge, even if several edges
// coincide in the drawing. Drawing the same dash pattern in both directions
// fills its gaps. Build one interval per hidden stroke and let visible edges
// take precedence. Keep the raw HLR result for geometry checks and picking.
const cache=new WeakMap();
const epsilon=1e-5;
const fmt=n=>+n.toFixed(7);
const key=coords=>coords.map(n=>Math.round(n/epsilon)).join(',');
const count={M:2,L:2,H:1,V:1,A:7,Q:4,C:6};

// Only for the line, Bézier and arc commands produced by our CAD drawings.
// Keep unsupported paths untouched instead of silently dropping their ink.
function segments(d){
  const tokens=d.match(/[+-]?(?:\d*\.?\d+)(?:e[+-]?\d+)?|[a-z]/gi)||[];
  const pieces=[];
  let p=[0,0],start=p,cmd='';
  for(let i=0;i<tokens.length;){
    if(/^[a-z]$/i.test(tokens[i]))cmd=tokens[i++];
    const op=cmd.toUpperCase(),relative=cmd!==op;
    if(op==='Z'){
      pieces.push({op:'L',a:p,b:start});p=start;cmd='';continue;
    }
    const n=count[op];
    if(!n||tokens.length-i<n)return null;
    const args=tokens.slice(i,i+n).map(Number);
    i+=n;
    if(!args.every(Number.isFinite))return null;
    if(relative){
      for(let j=op==='A'?5:0;j<n;j++)args[j]+=p[op==='V'?1:op==='H'?0:(n-j)%2];
    }
    const q=op==='H'?[args[0],p[1]]:op==='V'?[p[0],args[0]]:args.slice(-2);
    if(op==='M'){start=q;cmd=relative?'l':'L';}
    else if('LHV'.includes(op))pieces.push({op:'L',a:p,b:q});
    else pieces.push({op,a:p,b:q,mid:args.slice(0,-2)});
    p=q;
  }
  return pieces;
}

function curveKey({op,a,b,mid}){
  const reverse=a[0]>b[0]||a[0]===b[0]&&a[1]>b[1];
  if(reverse){
    [a,b]=[b,a];
    if(op==='A')mid=[...mid.slice(0,4),1-mid[4]];
    if(op==='C')mid=[...mid.slice(2),...mid.slice(0,2)];
  }
  return op+key([...a,...mid,...b]);
}
function merge(intervals){
  const result=[];
  for(const [a,b] of intervals.sort((u,v)=>u[0]-v[0])){
    const last=result.at(-1);
    if(last&&a<=last[1]+epsilon)last[1]=Math.max(last[1],b);
    else result.push([a,b]);
  }
  return result;
}
function* uncovered(hidden,visible){
  const mask=merge(visible);
  for(let [a,b] of merge(hidden)){
    for(const [lo,hi] of mask){
      if(lo>=b)break;
      if(hi<=a)continue;
      if(lo>a+epsilon)yield [a,lo];
      a=Math.max(a,hi);
      if(a>=b)break;
    }
    if(b>a+epsilon)yield [a,b];
  }
}
export function hiddenStrokes(view){
  const {hiddenPathData:hidden=[],visiblePathData:visible=[]}=view;
  if(!hidden.length)return [];
  const cached=cache.get(view);
  if(cached?.hidden===hidden&&cached.visible===visible)return cached.paths;
  const lines=new Map(),curves=new Map(),paths=[];
  for(const [layer,data] of [['hidden',hidden],['visible',visible]]){
    for(const d of data){
      const parts=segments(d);
      if(!parts){if(layer==='hidden')paths.push(d);continue;}
      for(const seg of parts){
        const {a,b,op,mid}=seg;
        if(op!=='L'){
          const k=curveKey(seg);
          if(layer==='visible')curves.delete(k);
          else if(!curves.has(k))curves.set(k,seg);
          continue;
        }
        const dx=b[0]-a[0],dy=b[1]-a[1];
        const len=Math.hypot(dx,dy);
        if(len<epsilon)continue;
        const dir=dx<0||(!dx&&dy<0)?-1:1;
        const x=dir*dx/len,y=dir*dy/len,c=x*a[1]-y*a[0];
        const k=key([x,y,c]);
        let row=lines.get(k);
        if(!row){
          if(layer==='visible')continue;
          row={x,y,c,visible:[],hidden:[]};
          lines.set(k,row);
        }
        const u=row.x*a[0]+row.y*a[1],v=row.x*b[0]+row.y*b[1];
        row[layer].push([Math.min(u,v),Math.max(u,v)]);
      }
    }
  }
  for(const {x,y,c,visible:solid,hidden:dash} of lines.values()){
    const point=t=>fmt(t*x-c*y)+' '+fmt(t*y+c*x);
    for(const [a,b] of uncovered(dash,solid))paths.push('M '+point(a)+' L '+point(b));
  }
  // Keep each continuous arc or spline in a single SVG path, otherwise
  // each short Bézier span restarts the dash pattern at a filled dash.
  let end=null;
  for(const {a,b,mid,op} of curves.values()){
    const command=` ${op} ${mid.join(' ')} ${b.join(' ')}`;
    if(end&&Math.hypot(a[0]-end[0],a[1]-end[1])<=epsilon*1.1){
      paths[paths.length-1]+=command;
    }else paths.push('M '+a.join(' ')+command);
    end=b;
  }
  cache.set(view,{hidden,visible,paths});
  return paths;
}
