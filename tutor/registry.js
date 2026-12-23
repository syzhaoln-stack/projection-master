// The active controller owns its lesson facts. A nested viewer overrides the
// workbench behind it. The hinge lesson can add its step to either workbench.
const providers = [];
let overlay = null;
export function registerTutor(read, {priority=10, pause}={}) {
  const item = {read, priority, pause};
  providers.push(item);
  providers.sort((a,b)=>b.priority-a.priority);
  return () => { const i = providers.indexOf(item); if(i>=0) providers.splice(i,1); };
}
export function setTutorLesson(describe) { overlay=describe; }
export function currentLesson(source, pause=false) {
  for(const provider of providers) {
    const card = provider.read(source);
    if(!card) continue;
    if(pause && provider.pause) {
      provider.pause(source);
      return currentLesson(source);
    }
    return overlay?.(card) || card;
  }
  return {key:'welcome',title:'现代机械制图',step:'选择学习任务',goal:'选择章节、模型、打印或装配任务，从观察一个特征开始。'};
}
export const visible = node => !!node?.isConnected && !!node.getClientRects().length && getComputedStyle(node).visibility!=='hidden';
export const textOf = (root,selector) => root?.querySelector(selector)?.textContent.trim().replace(/\s+/g,' ') || '';
