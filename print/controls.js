// Number inputs commit on blur. Preserve the next button/input during that
// blur, otherwise replacing the whole inspector loses its pending click.
export function updateControls(host,markup,keep=false){
  if(!keep){host.innerHTML=markup;return;}
  const tmp=document.createElement('template');
  tmp.innerHTML=markup;
  reconcile(host,tmp.content);
}
function reconcile(parent,template){
  let old=parent.firstChild;
  for(const next of Array.from(template.childNodes)){
    if(!old){parent.append(next);continue;}
    const sibling=old.nextSibling;
    if(old.nodeName!==next.nodeName){old.replaceWith(next);}
    else if(old.nodeType===Node.TEXT_NODE){
      if(old.nodeValue!==next.nodeValue)old.nodeValue=next.nodeValue;
    }else if(!old.isEqualNode(next)){
      const open=old.tagName==='DETAILS'?old.open:null;
      for(const a of Array.from(old.attributes)){
        if(!next.hasAttribute(a.name))old.removeAttribute(a.name);
      }
      for(const a of Array.from(next.attributes)){
        if(old.getAttribute(a.name)!==a.value)old.setAttribute(a.name,a.value);
      }
      if(old.tagName==='INPUT'&&old!==document.activeElement){
        old.value=next.value;old.checked=next.checked;
      }
      if(open!==null)old.open=open;
      reconcile(old,next);
    }
    old=sibling;
  }
  while(old){const rest=old.nextSibling;old.remove();old=rest;}
}

// A fading edge only appears for a panel with content left to scroll.
export function showScrollHint(panel){
  let requested=false;
  function schedule(){
    if(requested)return;
    requested=true;
    requestAnimationFrame(()=>{
      requested=false;
      panel.classList.toggle('scroll-more',panel.scrollHeight-panel.clientHeight-panel.scrollTop>6);
    });
  }
  new MutationObserver(schedule).observe(panel,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});
  new ResizeObserver(schedule).observe(panel);
  panel.addEventListener('scroll',schedule,{passive:true});
  schedule();
}
