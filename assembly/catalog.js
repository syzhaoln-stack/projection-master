import {extractionMotion, motionProgress, motionTime, operationAtGap} from '../vice-src/mechanics.js';

export const models={
  vice:{title:'机用虎钳',level:'进阶',count:15,base:'fixed_body_01',camera:[1.5,.94,1.1],focus:[0,29,-84],
    principle:'螺旋传动',description:'从丝杠方头端看，顺时针夹紧。丝杠原位旋转，螺母与活动钳身每圈移动 4 mm。',
    limit:'开度 0–55 mm 为演示范围，临近端点会停在限位处。原始 CAD 用于读图与运动观察，不提供承力虎钳的打印方案。',
    operation:{min:0,max:55,initial:39.3424367949351,step:.1,delta:4,unit:'mm',name:'钳口开度',less:'夹紧一圈',more:'松开一圈'}},
  hinge:{title:'平开合页',level:'入门',count:3,base:'left_leaf',camera:[.65,.52,1.55],focus:[0,0,0],
    principle:'转动副',description:'两片合页的轴套交错，穿入销轴后，页片可绕销轴转动。',
    limit:'两片平展时为 0°，可向内折转至 105°。孔径 6.6 mm、轴径 6 mm，单边径向间隙 0.3 mm。先试打配合样件。',
    operation:{min:0,max:105,initial:0,step:1,delta:30,unit:'°',name:'折转角',less:'展开 30°',more:'折起 30°'}},
  pulley:{title:'定滑轮',level:'基础',count:4,base:'clevis',camera:[1.12,.63,1.28],focus:[0,-5,0],
    principle:'轴向限位',description:'轮体绕轴转动，轴头和开口止动片限制轴向移动。观察轮槽与两侧支架的间隙。',
    limit:'槽轮可轴向游动 ±1.5 mm。止动片可沿开口脱出，不模拟弹性锁止。仅作无载演示，禁止用于起吊或承重。',
    operation:{min:0,max:360,initial:0,step:1,delta:90,unit:'°',name:'轮体转角',less:'反转 90°',more:'正转 90°'}}
};

const parts={
 fixed_body_01:['固定钳身','作为定位基准，观察底部导轨与两端的丝杠支承孔。','base'],
 square_nut_01:['方块螺母','从下方托入导轨，使螺孔对准两端支承孔。穿入丝杠前需要临时托住。','brass'],
 washer_gb97_16_01:['后端垫圈','先对正后支承孔并临时扶住。实际装配也可先套在丝杠上，再一起送入。','steel'],
 lead_screw_01:['丝杠','从后端送入 162 mm，再旋入 58 mm（14.5 圈）。最后对准前端销孔。','dark'],
 washer_gb97_12_01:['前端垫圈','从前端套入小垫圈，贴近前支承面。注意与后端大垫圈区分。','steel'],
 ring_01:['挡环','沿丝杠端部推入，将挡环上的径向孔对准丝杠销孔。','brass'],
 pin_01:['定位销','从上向下穿入已对齐的销孔，将挡环固定在丝杠上。','dark'],
 jaw_plate_01:['固定钳口板','从上方进入钳口间隙，再平移贴紧固定钳身的安装面。','steel'],
 jaw_screw_m8_03:['固定侧 M8 · 左','将左侧螺钉旋入固定钳口板。两颗同规格螺钉先后不限。','dark','fixed'],
 jaw_screw_m8_04:['固定侧 M8 · 右','将右侧螺钉旋入固定钳口板。每圈轴向进给 1.25 mm。','dark','fixed'],
 moving_body_01:['活动钳身','从上方套住方块螺母，沿导轨落座，使顶部孔与螺母对齐。','slide'],
 jaw_plate_02:['活动钳口板','先下落避开固定钳口，再移向活动钳身，校准两个安装孔。','steel'],
 jaw_screw_m8_01:['活动侧 M8 · 左','先降入两钳口之间，再沿左孔轴线旋入。两颗螺钉可互换顺序。','dark','moving'],
 jaw_screw_m8_02:['活动侧 M8 · 右','先降入两钳口之间，再沿右孔轴线旋入。每圈轴向进给 1.25 mm。','dark','moving'],
 retaining_screw_01:['顶部螺钉','从上方旋入，连接活动钳身和方块螺母。完成后试着转一圈丝杠。','dark'],
 left_leaf:['固定页片','两段轴套相隔 20.7 mm，给活动页片的中间轴套留出位置。','base'],
 right_leaf:['活动页片','从右侧插入中间轴套。上下轴向间隙各 0.45 mm，单边径向间隙 0.30 mm。','slide'],
 hinge_pin:['带头销轴','对齐三个轴孔，小端朝下穿入。销头留在顶部，翻转时销轴仍可能滑出。','brass'],
 clevis:['U 形轮座','观察支架两耳上同轴的通孔。两内侧面相距 17 mm。','base'],
 wheel:['槽轮','从上方放入槽轮，两侧轴向间隙各 1.5 mm。扶住轮体，将轮毂孔对准轮座孔。','brass'],
 axle:['轮轴（带槽）','轴头留在前面，限位槽露在后支架外。轴孔单边径向间隙 0.35 mm。','steel'],
 stop_clip:['开口止动片','从上方滑入轴尾槽。开口宽 6.7 mm，大于槽径 6.3 mm，不能自行锁紧。','coral']
};
export const meta=Object.fromEntries(Object.entries(parts).map(([id,[name,tip,finish,pair]])=>[id,{id,name,tip,finish,pair}]));
const path=(id,axis,length,label)=>({id,axisWorld:axis,totalDistance_m:length/1000,motion:'linear',instanceIds:[id],label});
const courses={
  hinge:[path('right_leaf',[1,0,0],43,'向右移出活动页片'),path('hinge_pin',[0,1,0],72,'向上抽出销轴')],
  pulley:[path('wheel',[0,1,0],48,'向上移出槽轮'),path('axle',[0,0,1],46,'向前抽出轮轴'),path('stop_clip',[0,1,0],22,'向上取出止动片')]
};
export function assemblyOrder(model,mechanism){
  const raw=model==='vice'?[...mechanism.disassembly.steps].reverse():courses[model];
  return raw.map(step=>({...step,key:step.instanceIds[0]}));
}
export function newProgress(model){
  return {build:[],take:[],value:models[model].operation.initial,mode:'build'};
}
export function ordered(steps,mode){
  return mode==='take'?[...steps].reverse():steps;
}
// A fastener pair on one jaw face is interchangeable, but the pair on
// the opposite face belongs to a different step and approach direction.
export function available(steps,history,mode='build'){
  const left=ordered(steps,mode).filter(x=>!history.includes(x.key));
  const first=left[0];
  if(!first)return [];
  const family=meta[first.key].pair;
  return family?left.filter(x=>meta[x.key].pair===family):[first];
}
export function restoreProgress(model,steps,data={}){
  const next=newProgress(model),op=models[model].operation;
  for(const mode of ['build','take']){
    const history=next[mode];
    if(!Array.isArray(data?.[mode]))continue;
    for(const id of data[mode].slice(0,steps.length)){
      if(!available(steps,history,mode).some(s=>s.key===id))break;
      history.push(id);
    }
  }
  if(['build','take','operate'].includes(data?.mode))next.mode=data.mode;
  if(Number.isFinite(data?.value))next.value=Math.min(op.max,Math.max(op.min,data.value));
  return next;
}
export function duration(step){
  // Straight moves are slow enough to see. Threaded phases keep the original
  // six revolutions per second ceiling, including during reverse playback.
  return step.motion==='helicalThenLinear'?motionTime(step,1):.95;
}
export function poseAt(step,amount){
  const t=Math.min(1,Math.max(0,amount));
  const p=step.motion==='helicalThenLinear'?motionProgress(step,t*duration(step)):t*t*(3-2*t);
  const result=extractionMotion(step,p);
  return {...result,offset:result.offset.map(m=>m*1000),mm:result.distance*1000};
}
export function motionAt(model,mechanism,value){
  const op=models[model].operation,amount=Math.max(op.min,Math.min(op.max,value));
  if(model==='vice'){
    const {turns,angle,delta}=operationAtGap(mechanism,amount);
    return {turns,angle,mm:delta*1000,axis:[0,0,1],
      pivot:mechanism.joints.find(j=>j.id==='lead_screw_rotation').pivotWorld_m.map(m=>m*1000),
      rotation:mechanism.groups.leadScrewRotor,translation:mechanism.groups.movingSlide};
  }
  const h=model==='hinge';
  return {turns:amount/360,angle:(h?-1:1)*amount*Math.PI/180,mm:0,
    axis:h?[0,1,0]:[0,0,1],pivot:[0,0,0],rotation:[h?'right_leaf':'wheel'],translation:[]};
}
export const demoKey=model=>'drawing-assembly-v1-'+model;
