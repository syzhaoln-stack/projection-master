// A model, the lab and the exercise drawer can finish loading in any order.
// Preserve an open exercise when the underlying scene writes its own URL.
export function sceneURL(base=location.href){
 const u=new URL(base),n=Number(u.searchParams.get('chapter')),b=u.searchParams.get('variant')==='b';
 u.search='';
 if(Number.isInteger(n)&&n>=1&&n<=13){
   u.searchParams.set('chapter',n);
   if(b)u.searchParams.set('variant','b');
 }
 return u;
}
