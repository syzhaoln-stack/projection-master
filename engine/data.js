// IDs are stable deep links. Tags come from the revised teaching assembly.
// The six groups are an observation sequence, not a maintenance procedure.
export const groups=[
  {id:'fan',name:'风扇总成',short:'风扇',anchor:[1.07,.76,0],
    tags:['fan','spinner','ogv','contain','fanDress','boostR','boostS','boostC','braceFront','rollFront'],
    clue:'从进气口向里看，先找直径最大的一圈叶片。',
    role:'风扇推动空气，一部分进入核心机，另一部分沿外涵道绕过核心机。这一组还包括后方的低压压气机。',
    projection:'左视图里最大的一圈叶片，在主视图和俯视图中都靠近进气端。'},
  {id:'hpc',name:'高压压气机',short:'压气机',anchor:[2.25,.32,0],offset:.738,
    tags:['hpcC','hpcR','hpcS','hpcVanes','hpcShell','hpShaft','hpSeat'],
    clue:'沿轴线向右，找燃烧室前的一排排短叶片。',
    role:'动叶和静叶交替排列，逐级提高空气压力。高压涡轮通过高压轴带动这里的转子。',
    projection:'主、俯视图中的叶排沿轴向依次排列，从进气端看，这些叶排会重叠。'},
  {id:'fire',name:'环形燃烧室',short:'燃烧室',anchor:[2.91,.37,.05],offset:1.54,
    tags:['fire','fireCase'],
    clue:'在压气机和涡轮之间找两个蓝色截面，一个在轴上方，一个在下方。',
    role:'两个剖面属于同一个环形空间。压缩空气在这里与燃油混合、燃烧，形成流向涡轮的高温燃气。',
    projection:'从进气端看，燃烧室围成一整圈。沿轴剖开，同一个环会被切到两次。'},
  {id:'hpt',name:'高压涡轮',short:'高压涡轮',anchor:[3.24,-.37,0],offset:2.36,
    tags:['hptC','hptR','hptS'],
    clue:'紧挨燃烧室出口，找到最先接触高温燃气的涡轮。',
    role:'高压涡轮从燃气中取得能量，经高压轴带动高压压气机。它与后方的低压涡轮分属两套转子。',
    projection:'沿轴向看，两套涡轮的投影相叠。回到主视图，紧靠燃烧室的是高压涡轮。'},
  {id:'lpt',name:'低压涡轮',short:'低压涡轮',anchor:[3.86,.44,0],offset:5.14,
    tags:['rear','lptR','lptS','lptC','lpShaft','lpSeat'],
    clue:'在尾部找较长的一组叶排，再沿中心的细轴向前追踪。',
    role:'低压涡轮通过长轴带动前方的风扇和低压压气机。这根轴从高压轴内部穿过。',
    projection:'主、俯视图都能看到细长的低压轴。左视图中，长轴沿视线投影，长度看不出来。'},
  {id:'drive',name:'附件传动',short:'附件传动',anchor:[1.16,-1.05,.12],
    tags:['drive'],
    clue:'看风扇机匣下方，找偏离发动机中心轴的传动装置。',
    role:'附件传动向发动机附件传递动力。试着转到进气端，比较它与同轴叶轮的位置。',
    projection:'主、左视图能看出它在中心轴下方，俯视图帮助判断它相对中心线的前后位置。'}
];
export const views={section:'纵剖',exterior:'外观',explode:'六组分解',views:'三视图'};
export const skin=new Set(['inlet','pylon','cowl','nozzle','reverser']);
const skip=new Set(['loom','hpcShell','trunks','hpShaft','hpSeat','hptC','hptS','hpcVanes','rollFront']);
const low=new Set(['fan','spinner','boostR','lptR','lpShaft']);
const high=new Set(['hpcR','hptR','hpShaft']);
export const groupOf=tag=>groups.find(g=>g.tags.includes(tag));
export const rotor=tag=>low.has(tag)?1:high.has(tag)?2:0;
export const needsSolid=s=>s.view!=='section'||s.overlay==='rotors';

// The fan is our fixed visual datum. Only the group being placed interpolates;
// later groups remain separated. This exercise deliberately skips fasteners.
export function assemblyStep(join,progress=0){
  const active=join>=1&&join<=groups.length;
  const part=active?groups[join]?.id||'':'';
  return {join:active?join:0,progress:part?progress:0,part,spread:1,solo:false,overlay:'',labels:!active};
}
export function separation(s,id){
  if(s.view!=='explode'||s.solo)return 0;
  if(!s.join)return s.spread;
  const i=groups.findIndex(g=>g.id===id);
  return i<s.join?0:i===s.join?1-s.progress:1;
}
export function initialState(query){
  const view=Object.hasOwn(views,query.get('view'))?query.get('view'):'section';
  const part=groups.find(g=>g.id===query.get('part'))?.id||'';
  const overlay=view==='section'&&['flow','rotors'].includes(query.get('overlay'))?query.get('overlay'):'';
  const gap=query.has('spread')?Number(query.get('spread')):100;
  const join=Number(query.get('join'));
  const progress=Number(query.get('progress'));
  const exercise=view==='explode'&&Number.isInteger(join)&&join>0&&join<=groups.length?
    assemblyStep(join,progress>0&&progress<100?progress/100:0):{};
  return {join:0,progress:0,view,part,overlay,bare:view==='exterior'&&query.get('bare')==='1',
    solo:!!part&&query.get('solo')==='1'&&!overlay,
    spread:Number.isFinite(gap)?Math.max(0,Math.min(1,gap/100)):1,
    labels:true,speed:1,playing:false,time:0,...exercise};
}
export function setLink(u,s){
  const q=u.searchParams;
  q.set('mode','assembly');q.set('kit','leap1c');
  if(s.view!=='section')q.set('view',s.view);
  if(s.part&&!s.join)q.set('part',s.part);
  if(s.solo)q.set('solo','1');
  if(s.view==='section'&&s.overlay)q.set('overlay',s.overlay);
  if(s.view==='exterior'&&s.bare)q.set('bare','1');
  if(s.join){
    q.set('join',s.join);
    if(s.progress)q.set('progress',Math.min(99,Math.round(s.progress*100)));
  }else if(s.view==='explode')q.set('spread',Math.round(s.spread*100));
  return u;
}

// In the running cutaway only complete rotor rows may turn. The longitudinal
// section through the shafts and the casing must stay in the cutting plane.
export function shows(s,{tag,shared,solid,part,spool}){
  const cut=s.view==='section';
  const movingRow=s.overlay==='rotors'&&spool>0&&!tag.endsWith('Shaft');
  if(!shared&&solid!==(!cut||movingRow))return false;
  if(s.solo&&s.part!==part)return false;
  if(s.view==='exterior'&&s.bare&&skin.has(tag))return false;
  if(s.view==='explode'&&(!part||skip.has(tag)))return false;
  return true;
}
export function tint(s,{tag,part,spool}){
  if(s.overlay==='rotors'&&spool)return spool===1?'low':'high';
  if(!s.part||s.solo)return '';
  if(s.part===part)return 'picked';
  if(s.view==='views'||s.view==='exterior')return 'ghost';
  if(s.view==='section'&&skin.has(tag))return 'veil';
  return '';
}
