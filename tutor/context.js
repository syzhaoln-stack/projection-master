// Only explicitly selected lesson fields cross the wire. Never walk the page,
// serialize the application state, or read arbitrary form/storage values.
const clean = (value, limit = 160) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, limit);
const objects = new WeakMap();
let serial = 0;
// A local identity distinguishes two imports even if their names and sizes
// are the same. No file name, path or geometry hash belongs in a chat id.
export function localIdentity(object) {
  if(!object || typeof object!=='object')return '';
  if(!objects.has(object))objects.set(object,++serial);
  return 'local-'+objects.get(object);
}
export const labels = (...values) => values.flat().filter(v => v !== '' && v != null && v !== false).join(' · ');
export const onOff = flag => flag ? '开' : '关';
export const viewNames = {front:'主视图', top:'俯视图', side:'左视图', left:'左视图', all:'三视图'};
export const viewName = key => viewNames[key] || key;
export const projection = ['主视图与俯视图长对正，主视图与左视图高平齐，俯视图与左视图宽相等。主视图从前向后看，左视图从左向右看，俯视图从上向下看。','投影形状和可见性要分别判断。绿色是选中对象的投影范围，黑色工程线表达轮廓及线型。实形也可能被遮挡。资料未给出遮挡物时，不指定是哪个构件遮挡。'];

export function lessonContext(card) {
  const original = card.original || {};
  const facts = {...original.modelFacts};
  const title = clean(card.title || original.label || '现代机械制图');
  const step = clean(card.step || facts.currentStep?.label || '观察当前模型');
  const goal = clean(card.goal || facts.currentStep?.description || '', 1000);
  const selection = clean(card.selection || facts.selectedComponent?.label);
  const rows = (card.rows || []).map(([k,v]) => [clean(k, 50),clean(v, 700)]).filter(([k,v])=>k && v);
  const guard = card.challenge ? '未提交的练习。只提示观察方法，给一个引导问题。不得提供答案、选项编号、正确位置、标准图或代做步骤。' : '';
  const body = rows.map(([k,v])=>k+'：'+v).join('\n');
  facts.type = clean(card.type || facts.type || '机械制图教学');
  facts.currentStep = {label:step, ...(goal && {description:goal})};
  if (card.selection && selection) facts.selectedComponent = {label:selection, ...(card.detail && {description:clean(card.detail,1000)})};
  if (card.projection?.length) facts.projectionNotes = card.projection;
  facts.summary = [body,facts.summary].filter(Boolean).join('\n').slice(0,4000) || step;
  const key = clean(card.key || original.targetId || title, 138);
  const targetId = original.targetId || 'lesson:'+key;
  const description = [guard,original.description || '当前仅提供学习指导，不代替学生操作，changes 为空。',card.guidance].filter(Boolean).join(' ').slice(0,1200);
  const suggestions = card.suggestions || (card.challenge
    ? ['给我一个提示，先别说答案', '我该从哪条线开始看？', '怎样检查我的判断？']
    : ['我现在该做什么？', '这一步为什么这样做？', '我怎么检查自己做对了？']);
  return {targetId, label:title, description, modelFacts:facts,
    parameters:original.parameters || [], conversationId:original.stage ? original.conversationId+':'+original.stage.index : original.conversationId || targetId,
    example:original.example || suggestions[0],
    lesson:{step,goal,rows,selection,suggestions,challenge:!!card.challenge,canCapture:!!card.capture,privateSource:!!card.privateSource}};
}
