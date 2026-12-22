// Each short case is an original companion exercise, independent of the
// dimensions of any textbook reconstruction or imported CAD file.
const chapter=(name,small,title,more,href)=>({name,small,title,more,href});
export const chapters=[
 chapter('机械制图的基本知识','图线','孔的轮廓用什么线','看轮盘三视图','?mode=explore&model=textbookFlange&stage=2&face=1'),
 chapter('形体形状的由来与三维建模','特征建模','从底板叠出凸台','分步构造支座','?mode=compound&model=textbook51&stage=1&face=1'),
 chapter('工程图的投影基础','点的投影','补出 A 的侧面投影','展开投影面','?mode=lab&lesson=point'),
 chapter('基本体截切与相贯','斜截圆柱','找出截交线的最高点','看斜截面投影','?mode=explore&model=textbookObliqueCylinder&stage=1&face=1'),
 chapter('组合体投影图','补第三视图','判断通槽开口','动手切底槽','?mode=compound&model=textbook55&stage=3&cut=1'),
 chapter('图样的基本表达方法','剖视图','给剖到的材料画剖面线','看虎钳剖视','?mode=assembly&kit=vice&cut=1&board=1'),
 chapter('零件建模','圆周阵列','沿分布圆均布安装孔','核对轮盘孔组','?mode=explore&model=textbookFlange&stage=1'),
 chapter('零件图','尺寸标注','量出圆头键槽总长','找轴上的键槽','?mode=explore&model=textbookKeyedShaft&stage=1&face=1'),
 chapter('标准件与常用件','销和销联接','给销轴留出试配间隙','看孔轴试片','?mode=print&model=fit6'),
 chapter('装配体建模与装配图','合页装配','把销轴穿过两片合页','动手装合页','?mode=assembly&kit=hinge'),
 chapter('轴测投影图','正等轴测','沿三条轴找到空间点','回到空间点','?mode=lab&lesson=point'),
 chapter('计算机绘图基础','坐标作图','从起点画到指定位置','回看点的投影','?mode=lab&lesson=point'),
 chapter('人工智能辅助工程制图','AI 核图','核对一条改图建议','对照原实体','?mode=explore&model=textbook13B')
];
const num=(key,label,min,max,step=1,unit='')=>({key,label,min,max,step,unit});
const length=(key,label,min,max,step=1)=>num(key,label,min,max,step,'mm');
const compare=(x,lo,hi)=>x<0?lo:hi;
export function coaching(q,values){
  // A learner may press Hint after choosing the right size. A directional
  // correction for a value already on target would mislead them.
  if(matches(values,q.goal))return q.signal;
  if(q.choices&&!q.multi&&!values.pick)return q.signal;
  return typeof q.hint==='function'?q.hint(values):q.hint;
}
export const matches=(values,goal)=>Object.keys(goal).every(k=>goal[k]===values[k]);
export function exercise(n,alternate=false){
 const v=Boolean(alternate);
 switch(n){
 case 1:return {
  task:v?'橙色位置表示孔的回转轴线。选一种线型，补在主视图上。':'圆孔上下贯通。孔壁在主视方向被挡住，选一种线型补图。',
  choices:[['solid','粗实线'],['hidden','细虚线'],['center','细点画线']],
  start:{pick:''},goal:{pick:v?'center':'hidden'},
  hint:v?'这是孔的对称位置，想想它和真实的轮廓有什么不同。':'先沿着俯视图的孔口往上找。隔着一层材料，还能直接看到孔壁吗？',
  signal:v?'只看孔的中心，轴线要略伸出轮廓。':'沿圆的左右两端向上对齐，找孔的两条不可见轮廓线。',
  why:v?'细点画线标出回转轴线，略超出轮廓。轴线不代表材料边界。':'孔壁的不可见轮廓用细虚线。俯视图能直接看见孔口，画粗实线。'
 };
 case 2:{
  const base=v?10:8,total=v?22:24;
  return {base,total,task:`底板厚 ${base} mm。调整凸台的拉伸高度，使零件总高达到 ${total} mm。`,
   fields:[length('rise','凸台高度',0,24,2)],start:{rise:6},goal:{rise:total-base},
   hint:({rise})=>compare(base+rise-total,'总高还不够。凸台从底板的顶面开始。','总高偏大。底板厚度已经占了一部分。'),
   signal:'看侧边的两段高度。底板厚度加凸台高度，应到达虚线。',
   why:`从底板顶面拉伸 ${total-base} mm，和底板厚度相加得到 ${total} mm。`};
 }
 case 3:{
  const y=v?2:4,z=v?5:3,x=v?4:5;
  return {x,y,z,task:'已知 a′ 和 a。点右上网格，或调 Y、Z，把 a″ 移到对应位置。每格 1 单位。',
    start:{y:1,z:1},goal:{y,z},fields:[num('y','Y 宽',0,6),num('z','Z 高',0,6)],
    hint:p=>p.z!==z?'先找高度。a″ 和 a′ 必须在同一水平线上。':'高度已经对上。把 a 的宽度沿 45° 线转到右上方。',
    signal:'从 a′ 向右找同一高度，再从 a 沿绿色折线找同一宽度。',
    why:`侧面投影保留 Y 和 Z。a″ 在 O 右侧 ${y} 格、上方 ${z} 格，X 不参与。`};
 }
 case 4:return {
  leftHigh:v,task:'斜平面把圆柱切开。点俯视图上的 A、B 或 C，选出截交线上的最高点。',
  start:{pick:''},choices:[['A','A 点'],['B','B 点'],['C','C 点']],goal:{pick:v?'A':'C'},
  hint:'俯视图保留平面位置。先去主视图找高度，再把位置对回来。',
  signal:'沿每条竖向辅助线向上看，哪条与斜截线的交点最高？',
  why:'主视图中斜截面积聚成线段。最高端与俯视图圆周上的点长对正。'
 };
 case 5:return {
  lower:v,task:'槽沿长度方向切通。根据主、俯视图选择左视图，检查开口方向和槽宽。',
  choices:[['low','下开口'],['small','窄槽'],['high','上开口']],start:{pick:''},goal:{pick:v?'low':'high'},
  hint:p=>p.pick==='small'?'看看俯视图中两条槽边的间距。左视图要保留同样的宽度。':'从上往下看，槽口两条边用的是实线还是虚线？',
  signal:'先把槽宽转到左视图，槽底的高度再对准主视图的虚线。',
  why:v?'顶面把槽挡住了，俯视图中槽边画虚线。左视图向下开口。':'从上方能看见槽边，俯视图中画实线。左视图的顶边必须断开。'
 };
 case 6:return {
  reverse:v,task:'沿 A—A 剖开，剖切面通过孔轴线。点选右图中需要画剖面线的区域，可多选。',
  choices:[['l','左区'],['c','中区'],['r','右区']],multi:true,
  start:{l:false,c:false,r:false},goal:{l:true,c:false,r:true},
  hint:p=>p.c?'中间是一段阶梯通孔。剖切平面穿过空腔时，能切到材料吗？':'沿剖切线从一端走到另一端，经过了几段材料？',
  signal:'对照左图着色的两段。孔壁以内留空，同一零件的剖面线方向和间距一致。',
  why:'剖到的两侧材料画同向、等距的细实线。通孔和扩大孔都是空腔，保持空白。'
 };
 case 7:{
  const count=v?6:4;
  return {count,task:`在同一圆周上均匀排孔。调节阵列总数，使相邻孔的圆心角为 ${360/count}°。`,
   start:{count:3},goal:{count},fields:[num('count','孔的总数',2,10,1,'个')],
   hint:p=>p.count<count?'当前相邻孔离得太远，试着增加孔数。':'当前相邻孔离得太近，试着减少孔数。',
   signal:'一圈共 360°，等分后的每一个扇区对应一个孔。',
   why:`360° ÷ ${count} = ${360/count}°。阵列数包含最初的那个孔，摆到一整圈时不能重复计数。`};
 }
 case 8:{
  const width=v?8:6,pitch=v?16:14;
  return {width,pitch,task:`槽宽 ${width} mm，两端圆弧中心距 ${pitch} mm。把上方尺寸线调到键槽两端。`,
   start:{total:pitch},goal:{total:pitch+width},fields:[length('total','键槽全长',10,30)],
   hint:p=>p.total>pitch+width?'尺寸界线已越过圆头，往回收一点。':'要从最左端量到最右端。每端比圆弧中心多长一段？',
   signal:'两端各加一个半径。把两段半径合起来，刚好等于槽宽。',
   why:`总长 = ${pitch} + ${width/2} + ${width/2} = ${pitch+width} mm。这里练习总长读法，槽深还需另一视图表示。`};
 }
 case 9:{
  const shaft=v?8:6,gap=v ? .35 : .3;
  return {shaft,gap,href:`?mode=print&model=fit${shaft}`,
   task:`打印试片销轴直径 ${shaft} mm。选一个孔，让同轴时每侧留 ${gap.toFixed(2)} mm。`,
   choices:[40,60,70,80].map(k=>[k,'⌀'+(shaft+k/100).toFixed(1)]),start:{pick:0},goal:{pick:Math.round(gap*200)},
   hint:p=>p.pick<gap*200?'间隙偏小。孔比轴多出的直径要分给两侧。':'间隙偏大。减小孔径，检查一侧空隙。',
   signal:'用孔径减轴径，再除以 2。放大的间隙只用于观察。',
   why:`目标孔径为 ${shaft} + 2 × ${gap.toFixed(2)} = ${(shaft+gap*2).toFixed(2)} mm。这里是打印试配名义值，不代替标准公差和实测。`};
 }
 case 10:return {
  after:'销轴已穿过三段轴套。观察两片页片绕同一条轴线转动的条件。',
  base:v?-2:3,task:'两片合页已经交错。左右移动中间轴套，再按“穿入销轴”检查三段孔是否同轴。',
  start:{offset:v?-2:3},goal:{offset:0},fields:[num('offset','轴套偏移',-4,4,1,'格')],verify:'穿入销轴',
  hint:p=>p.offset<0?'中间孔偏左，销轴会碰到右侧孔壁。把轴套向右移。':'中间孔偏右，销轴会碰到左侧孔壁。把轴套向左移。',
  signal:'蓝色中心线和橙色中心线重合后，销轴才有连续的插入路径。',
  why:'两片合页的轴套交错且三段孔同轴，销轴才能直线穿入。实际还要检查间隙和轴向限位。'
 };
 case 11:{
  const goal=v?{x:2,y:4,z:3}:{x:4,y:2,z:3};
  return {task:`从 O 出发。按 X、Y、Z 依次移动，让点 P 到达（${goal.x}，${goal.y}，${goal.z}）。每格 1 单位。`,
   start:{x:0,y:0,z:0},goal,fields:['x','y','z'].map(k=>num(k,k.toUpperCase(),0,5)),
   hint:p=>p.x!==goal.x?'先找向左下伸出的 X 轴，量第一段。':p.y!==goal.y?'沿平行于 Y 轴的方向，向右下量第二段。':'最后平行于 Z 轴向上，量出高度。',
   signal:'正等轴测图的三条轴互成 120°。三轴按同一简化比例量取。',
   why:'从 O 沿 X、再平行 Y、最后平行 Z 定位 P。折线表示量取顺序，不是实体轮廓。'
  };
 }
 case 12:{
  const x=v?20:10,y=v?20:10,goal=v?{x:50,y:40}:{x:50,y:30};
  return {x,y,task:`从 A（${x}，${y}）画到 B（${goal.x}，${goal.y}）。用相对坐标输入位移，或点图上终点。单位 mm。`,
   start:{x:x+10,y},goal,fields:[num('x','ΔX',0,80,10),num('y','ΔY',0,50,10)],
   hint:p=>p.x!==goal.x?'横向位移以 A 为起点。终点横坐标减起点横坐标。':'横坐标已对齐。注意这张平面图中 Y 向上为正。',
   signal:'从起点向右量 ΔX，再向上量 ΔY。图旁实时显示终点的绝对坐标。',
   why:`绝对坐标为（${goal.x}，${goal.y}）。从 A 起，相对坐标写作 @${goal.x-x},${goal.y-y}，两种方法到达同一点。`};
 }
 case 13:return {
  task:v?'课堂模拟建议：方案 C 把外弧改为 R9，底板总长仍为 56 mm。孔心距左端 43 mm，底板右端要与耳板齐平，请修正总长。':
   '课堂模拟建议：板厚从 6 增至 10 mm，孔中心距底面仍为 19 mm。要求孔心始终高出板面 13 mm，请修正孔高。',
  mode:v?'end':'plate',href:'?mode=explore&model=textbook13'+(v?'C':'B'),
  fields:[v?length('answer','总长',48,60):length('answer','孔心距底面',15,27)],
  start:{answer:v?56:19},goal:{answer:v?52:23},
  hint:v?'从孔中心到右端相差一个外圆弧半径。缩小半径时，右端会跟着动吗？':'把“孔心距底面”拆成板厚和“孔心距板面”两段。',
  signal:v?'用 43 加新外半径，核对右边是否仍能齐平。':'改变了板厚，量孔高的起点却仍是底面。两段相加才能得到新孔高。',
  why:v?'C 的底板应收短到 43 + 9 = 52 mm。孔径仍为 16 mm，孔顶只剩 1 mm。':'B 的孔高为 10 + 13 = 23 mm。只有从底板上表面量，才仍然是 13 mm。'
 };
 default:throw new RangeError('Unknown chapter');
 }
}
