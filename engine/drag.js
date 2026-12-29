// Only the current card owns a gesture. Taps and the keyboard use the same
// placement handler, including when the target has scrolled out of view.
export function placementDrag(root,place,hint){
  const deck=root.querySelector('.jet-cards'),ghost=root.querySelector('.jet-float');
  const target=root.querySelector('.jet-target');
  let drag=null,blockClick=false;
  const inside=e=>{
    const r=target.getBoundingClientRect();
    return !target.hidden&&Math.hypot(e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2)<Math.max(32,r.width);
  };
  deck.addEventListener('pointerdown',e=>{
    const card=e.target.closest('.jet-part.to-place');
    if(!card||!e.isPrimary||e.button!==0)return;
    drag={card,id:e.pointerId,x:e.clientX,y:e.clientY,active:false};
    card.setPointerCapture(e.pointerId);
  });
  deck.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.id)return;
    if(!drag.active){
      if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7)return;
      drag.active=true;ghost.src=drag.card.querySelector('img').src;ghost.hidden=false;
    }
    ghost.style.left=e.clientX+'px';ghost.style.top=e.clientY+'px';
    target.classList.toggle('near',inside(e));
  });
  function clear(){
    drag=null;ghost.hidden=true;target.classList.remove('near');
  }
  function finish(e){
    if(!drag||e.pointerId!==drag.id)return;
    const active=drag.active;
    clear();
    if(!active)return;
    blockClick=true;setTimeout(()=>blockClick=false,0);
    if(e.type==='pointerup'&&inside(e))place();
    else hint('松手前对准虚线圈，或直接点蓝框部件。');
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])deck.addEventListener(name,finish);
  deck.addEventListener('click',e=>{if(blockClick)e.stopPropagation();},true);
  return clear;
}
