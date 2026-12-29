import {groups,views} from './data.js';
import {photo} from '../tutor/pictures.js';

export const intro={
  section:['沿着气流读纵剖','先找进气口的大风扇，再沿中心轴向右看。点模型上的编号或部件卡片，把名称和位置对上。','点“气流”，看空气经过风扇后怎样分成两路。'],
  exterior:['从进气端看整机','拖动模型，分清进气口、上方的吊挂和尾部喷口。点“移除短舱”，再看被遮住的机匣和附件。','选一个部件，外层会淡化，便于对照它在整机中的位置。'],
  explode:['看六组部件怎样合拢','拖动“分解程度”滑块，观察五组同轴部件如何靠拢。再找出唯一偏离中心轴的一组。','为了看清内部，分解图省去了短舱、部分罩壳和管线。'],
  views:['在三张图里找同一点','先点右下角轴测图中的模型表面。观察另外三张图的橙点，检查主、俯视图长对正，主、左视图高平齐。','再看俯视图和左视图，比较同一点到两条中心线的距离。']
};
const overlays={
  rotors:['哪根轴带动风扇？','点“运转”，沿青色长轴从风扇追到低压涡轮。再找橙色高压转子，对比两组叶片的转动。','1∶2 为相对速度示意。剖开的轴保留在原位置，方便比较内外套接关系。'],
  flow:['两路空气在哪里分开？','跟着蓝色点迹看外涵道。再找绿色点迹，观察它们流过压气机、进入燃烧室，再变成橙色向后流。','点迹示意流动路径，颜色不代表实际温度。']
};
export function teaching(s){
  const i=groups.findIndex(g=>g.id===s.part),g=groups[i];
  if(s.join){
    if(!g)return {title:'六组部件已合拢',step:'已装 6 / 6',goal:'现在看一遍纵剖，找到穿过高压轴内部的低压长轴。',
      note:'试着说出风扇、压气机和两组涡轮之间的传动关系。'};
    const why=[
      '以风扇总成为基准，把高压压气机沿中心线移到风扇后方。',
      '把环形燃烧室放到压气机出口，让两者的中心线对齐。',
      '高压涡轮靠近燃烧室出口，在它后方留出低压涡轮的位置。',
      '观察低压涡轮前方的长轴，留意它如何穿过前面的各组部件。',
      '最后看中心线之外。附件传动装在风扇机匣下方。'
    ];
    return {title:'装入'+g.name,step:`已装 ${s.join} / 6`,goal:why[s.join-1],
      note:'点蓝框卡片或将它拖入虚线圈。这里练习部件定位，顺序仅供教学。'};
  }
  if(!g){
    if(s.view==='exterior'&&s.bare)return {title:'短舱下有什么？',step:'裸机观察',
      goal:'看风扇后方裸露的管路，沿机匣找到下侧的附件。点“装回短舱”，比较前后轮廓。',
      note:'点“附件传动”可单独定位这组偏离主轴的部件。'};
    const [title,goal,note]=overlays[s.overlay]||intro[s.view];
    return {title,goal,note,step:views[s.view]+'观察'};
  }
  const step=`部件 ${i+1} / 6`;
  if(s.view==='views')return {title:g.name,step,goal:g.projection,
    note:'点选中部件的表面，四个橙点会同时定位，遮挡处也会标出。'};
  if(s.solo)return {title:g.name,step,goal:g.role,note:g.projection};
  if(s.view==='exterior')return {title:g.name,step,goal:'蓝色标出'+g.name+'的位置。其余部件已淡化，可切到纵剖检查内部关系。',note:g.role};
  if(s.view==='explode')return {title:g.name,step,
    goal:g.id==='drive'?'来回拖动滑块，看这组部件怎样从风扇下方移出。':g.id==='fan'?'以蓝色风扇总成为基准，拖动滑块看压气机向它靠近。':'拖动滑块，观察蓝色部件沿轴线移动时与相邻部件的位置关系。',note:g.role};
  return {title:g.name,step,goal:g.clue,note:g.role};
}
export function engineCard(s,stage,hasPoint){
  const g=groups.find(a=>a.id===s.part);
  const {title,step,goal,note}=teaching(s);
  const detail=s.join?`逐组装回 · 已装 ${s.join} / 6`:s.solo?'单独观察':s.overlay==='flow'?'气流路径':s.overlay==='rotors'?'双转子分色':
    s.view==='exterior'&&s.bare?'已移除短舱':s.view==='explode'?'已分开 '+Math.round(s.spread*100)+'%':s.view==='views'&&hasPoint?'已选表面点':'';
  const suggestions=s.join?['怎样判断装入位置？','哪些部件共用中心线？','怎样在纵剖里检查位置？']:s.view==='views'?['这几张图从哪个方向看？','怎样用这个点检查投影？','俯视图和左视图怎么对应？']:
    s.view==='explode'?['这几组为什么要同轴？','怎样找出附件传动？','合拢时要观察哪里？']:
    s.overlay==='flow'?['内外涵道在哪里分开？','橙色点迹代表什么？','燃烧室是哪一段？']:
    g?['这个部件有什么用？','怎么在三视图中找到它？','它和哪些部件配合？']:
    ['先从哪里开始读图？','怎么看出两套转子？','风扇由谁带动？'];
  return {area:'assembly',key:['assembly','leap1c',s.view,s.part,s.overlay,s.join,s.solo?'solo':''].join(':'),
    title:'装配实验 · LEAP-1C 飞机引擎',step:[views[s.view],g?.name,detail].filter(Boolean).join(' · '),
    goal:title+'。'+goal,selection:g?.name,detail:note,
    rows:[['当前任务',step],['视角',stage.description()],['观察方式',detail||views[s.view]],
      ...(s.join?[
        ['已定位',groups.slice(0,s.join).map(p=>p.name).join('、')],
        ['下一步',g?'点击蓝框里的'+g.name+'或拖入虚线圈，已移动 '+Math.round(s.progress*100)+'%':'沿纵剖核对部件位置']
      ]:[]),
      ['范围',s.solo?'只看'+g.name:'风扇总成、高压压气机、环形燃烧室、高压涡轮、低压涡轮、附件传动'],
      ['演示',s.view==='views'?'第一角画法，三张正投影同一比例':s.view==='explode'?'六组分解，省略部分外壳与管线':
        (s.playing?'播放':'暂停')+' · '+s.speed+' 倍速'],
      ['颜色',s.overlay==='rotors'?'青色低压转子，橙色高压转子。相对转速 1∶2，仅作示意':
        s.overlay==='flow'?'蓝色外涵、绿色内涵、橙色热燃气':s.view==='views'?'橙点标出同一个空间点，遮挡时也显示':'蓝色定位所选部件']],
    suggestions,guidance:'紧扣当前画面。可用外观、纵剖、六组分解、三视图和部件卡。此为简化教学模型，不提供实机维修工序、制造尺寸或运行数值。气流为点迹示意。剖开的轴静止以显示嵌套，完整叶排演示转动。',
    capture:()=>[photo(stage.snapshot(),'LEAP-1C · '+views[s.view]+(g?' · '+g.name:''))].filter(Boolean)};
}
