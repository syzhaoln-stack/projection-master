// Capture only known teaching canvases or locally generated, visible SVG
// diagrams. No DOM screenshot service, file picker values or page chrome.
export function photo(source,label,limit=1024) {
  const w=source?.videoWidth || source?.naturalWidth || source?.width;
  const h=source?.videoHeight || source?.naturalHeight || source?.height;
  if(!w||!h) return null;
  const canvas=document.createElement('canvas');
  const ratio=Math.min(1,limit/Math.max(w,h));
  canvas.width=Math.max(1,Math.round(w*ratio));canvas.height=Math.max(1,Math.round(h*ratio));
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(source,0,0,canvas.width,canvas.height);
  return {label,dataUrl:canvas.toDataURL('image/jpeg',.9)};
}
export async function diagram(svg,label='当前图样') {
  if(!svg || !svg.getClientRects().length)return null;
  const box=svg.getBoundingClientRect();
  if(!box.width||!box.height)return null;
  const copy=svg.cloneNode(true);
  const nodes=copy.querySelectorAll('*');
  svg.querySelectorAll('*').forEach((element,i)=>{
    const style=getComputedStyle(element);
    const dest=nodes[i];
    if(element.matches('foreignObject,script,style,iframe,video,audio') || style.display==='none'||style.visibility==='hidden'){dest.remove();return;}
    for(const prop of ['fill','stroke','stroke-width','stroke-dasharray','stroke-linecap','stroke-linejoin','opacity','fill-opacity','stroke-opacity','font','font-size','font-weight','text-anchor','dominant-baseline','color','vector-effect']){
      dest.style.setProperty(prop,style.getPropertyValue(prop));
    }
  });
  copy.removeAttribute('style');
  const scale=Math.min(2,1200/Math.max(box.width,box.height));
  if(!copy.getAttribute('viewBox'))copy.setAttribute('viewBox',`0 0 ${box.width} ${box.height}`);
  copy.setAttribute('width',Math.ceil(box.width*scale));copy.setAttribute('height',Math.ceil(box.height*scale));
  const img=new Image();
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(copy));
  await img.decode();
  return photo(img,label,1200);
}
export async function pictures(...captures) {
  const items=await Promise.allSettled(captures.map(async read=>read()));
  return items.filter(item=>item.status==='fulfilled'&&item.value).map(item=>item.value);
}
export function readingPictures(scene,root) {
  return pictures(
    ()=>photo(scene.picture(),'实体与当前观察方向'),
    ()=>diagram(root.querySelector('.rd-sheet > svg'),'当前投影图及标记')
  );
}
