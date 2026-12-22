// Manufacturer specifications are separate from classroom process suggestions.
// Max hotend/bed temperatures are equipment limits, never target temperatures.
export const sources={
  filament:'https://cdn1.bambulab.com/filament/filament-guide/250123/filament-guide-en.pdf',
  profiles:'https://github.com/bambulab/BambuStudio/tree/master/resources/profiles/BBL/filament',
  layer:'https://help.prusa3d.com/article/layers-and-perimeters_1748',
  safety:'https://www.cdc.gov/niosh/bulletin/2024/safe-3d-printing.html',
  surface:'https://help.prusa3d.com/article/print-surface-preparation_686951',
  geometry:'https://help.prusa3d.com/article/support-material_1698'
};
export const brands = {
  bambu:{name:'拓竹',en:'Bambu Lab',slicer:'Bambu Studio',
    link:'https://bambulab.com/zh-cn/download/studio',
    supportLink:'https://wiki.bambulab.com/en/software/bambu-studio/support-painting',
    steps:['在「准备」中选实际机型、喷嘴、打印板和耗材，导入零件。','在「工艺 → 支撑」启用支撑，选择普通或树状，核对阈值和「仅在热床上」。','要限制范围时，选中零件后用「支撑绘制」标出强制或屏蔽区，核对自动或手动类型。','切片单盘。在「预览」按线型查看支撑、接触面和悬空起点。']},
  creality:{name:'创想三维',en:'Creality',slicer:'Creality Print',
    link:'https://www.creality.com/download',supportLink:'https://wiki.creality.com/zh/software/creality-print/parameter-support',
    steps:['在「准备」选择机型、实际喷嘴与耗材，导入零件。','在工艺的「支撑」开启生成，选择普通或树状，并核对范围与阈值。','选中零件，用支撑绘制标记需支撑和排除的位置。','执行切片，在预览中沿层滑动，查看支撑顶部和孔内能否拆除。']},
  prusa:{name:'Prusa',en:'Prusa Research',slicer:'PrusaSlicer',
    link:'https://www.prusa3d.com/page/prusaslicer_424/',supportLink:'https://help.prusa3d.com/article/paint-on-supports_168584',
    steps:['导入零件，选打印机、喷嘴、耗材与打印预设。','在打印设置「支撑材料」开启支撑，核对网格或有机样式、悬垂阈值和平台限制。','用「绘制支撑」设置强化区或屏蔽区。只按标记生成时选择仅支撑强化区域。','立即切片，在预览中按特征类型查看接触层和拆除空间。']}
};
const BBL=[0.2,0.4,0.6,0.8];
const cn='https://cdn1.bambulab.com/documentation/quick-start-f507128172bdf/';
function device(brand,name,bed,hotend,bedMax,enclosed,nozzles,layerRange,url) {
  return {brand,name,bed,hotend,bedMax,enclosed,nozzles,layerRange,url};
}
export const devices={
  a1:device('bambu','A1',[256,256,256],300,100,false,BBL,null,
    cn+'Quick%20start%20guide%20-%20A1-%E4%B8%AD%E6%96%87.pdf#page=22'),
  mini:device('bambu','A1 mini',[180,180,180],300,80,false,BBL,null,
    cn+'Quick%20start%20guide%20-%20A1%20mini-%E4%B8%AD%E6%96%87.pdf#page=14'),
  p1s:device('bambu','P1S',[256,256,256],300,100,true,BBL,null,
    'https://cdn1.bambulab.com/documentation/quick-start-59b0cefdc0fc4/P1S/English%20version-Quick%20Start%20Guide%20for%20P1S.pdf#page=13'),
  p2s:device('bambu','P2S',[256,256,256],300,110,true,BBL,null,
    'https://blog.bambulab.com/the-icon-redefined-meet-the-p2s-a-completely-reengineered-version-of-the-ultra-productive-p1-series/'),
  ke:device('creality','Ender-3 V3 KE',[220,220,240],300,100,false,[0.4],[.1,.35],
    'https://www.creality.com/support/creality-ender-3-v3-ke'),
  k1c:device('creality','K1C',[220,220,250],300,100,true,[0.4],[.1,.35],
    'https://www.creality.com/uk/products/k1c-carbon-3d-printer'),
  mk4s:device('prusa','MK4S',[250,210,220],290,120,false,[0.4],[.05,.30],
    'https://www.prusa3d.com/en/product/original-prusa-mk4s-3d-printer/'),
  core:device('prusa','CORE One+',[250,220,270],290,120,true,[0.4],[.05,.30],
    'https://www.prusa3d.com/product/prusa-core-one-12/')
};

export const surfaces={textured:'纹理 PEI',smooth:'光面 PEI'};
export function bedReference(cfg){
  return (cfg.surface==='smooth'&&materials[cfg.material].smooth)||materials[cfg.material].bed;
}
export const materials={
  pla:{name:'PLA',product:'PLA Basic',tip:'课堂展示和外形验证，易观察孔、槽与层纹。',nozzle:[190,230],bed:[55,65],temp:220,plate:55,density:1.26,price:80,speed:60},
  petg:{name:'PETG',product:'PETG HF',tip:'适合有韧性需求的样件。先按线材要求干燥，留意拉丝。',nozzle:[230,260],bed:[65,85],smooth:[60,80],temp:245,plate:70,density:1.28,price:95,speed:55},
  tpu:{name:'TPU',product:'TPU 95A HF',tip:'弹性试件。用匹配的外置进料路径，确认干燥与送料兼容性。',nozzle:[220,240],bed:[35,35],temp:230,plate:35,density:1.22,price:160,speed:28},
  abs:{name:'ABS',product:'ABS',tip:'易翘曲。需适配的封闭环境、源头排风及实验室防护。',nozzle:[240,280],bed:[90,100],temp:260,plate:95,density:1.04,price:95,speed:50}
};
export const nozzlePresets = {
  0.2:[0.06,0.10,0.14], 0.4:[0.12,0.20,0.28], 0.6:[0.18,0.30,0.40], 0.8:[0.24,0.40,0.56]
};
export const qualityLabels=['精细','标准','快速'];
export const supportNames={off:'关闭',normal:'普通',tree:'树状'};
export const defaults = Object.freeze({
  device:'a1', surface:'textured', nozzle:0.4, material:'pla', layer:0.2, walls:3, fill:15, temp:220, plate:55,
  speed:60, price:80, scale:100, pose:'base', spin:0, threshold:45, support:'normal',
  plateOnly:false, brim:0, marks:[], unit:1
});
export function layerRange(cfg){
  const spec=devices[cfg.device].layerRange;
  const max=Math.min(spec?.[1]??1,Math.floor(cfg.nozzle*79)/100);
  return [Math.max(spec?.[0]??0.05,Math.round(cfg.nozzle*15)/100),max];
}
export function updateProfile(cfg,field,value){
  const c={...cfg,[field]:value};
  if(field==='material'){
    const m=materials[value]; c.temp=m.temp;c.plate=m.plate;c.price=m.price;c.speed=m.speed;
  }
  if(field==='device' && !devices[value].nozzles.includes(c.nozzle)) c.nozzle=.4;
  if(c.nozzle!==cfg.nozzle){
    const q=nozzlePresets[cfg.nozzle].indexOf(cfg.layer);
    c.layer=nozzlePresets[c.nozzle][q<0?1:q];
  }
  if(['pose','spin','scale','unit'].includes(field)&&cfg[field]!==value)c.marks=[];
  if(['device','nozzle'].includes(field)){
    const [min,max]=layerRange(c); c.layer=Math.max(min,Math.min(max,c.layer));
  }
  return c;
}
export function maxScale(mesh,cfg){
  const bed=devices[cfg.device].bed;
  return Math.floor(Math.min(...mesh.size.map((s,j)=>(bed[j]-(j<2?2*cfg.brim+4:0))/Math.max(1e-8,s)*cfg.scale))*10)/10;
}

export function checks(mesh,assessment,support,cfg){
  const d=devices[cfg.device], m=materials[cfg.material], [min,max]=layerRange(cfg);
  const errors=[],warnings=[],notes=[];
  const bed=bedReference(cfg);
  const used=mesh.size.map((v,j)=>v+(j<2?2*cfg.brim:0));
  const overflow=used.map((n,i)=>n>d.bed[i]+1e-4?'XYZ'[i]:'').filter(Boolean);
  if(overflow.length) errors.push(overflow.join('、')+' 方向超出成型范围。可缩小比例、换方向或更换机型。');
  else if(used.some((v,i)=>i<2 && v>d.bed[i]-4)) warnings.push('零件靠近平台边界，请核对夹具、擦嘴和禁印区。');
  if(!mesh.health.closed)errors.push(`网格有 ${mesh.health.open} 条开边、${mesh.health.invalid} 条异常边。请先修复封闭实体并检查体积。`);
  if(mesh.health.shells>1)warnings.push(`网格含 ${mesh.health.shells} 个独立壳体，请检查相交、悬空与装配间隙。`);
  if(mesh.health.reversed)notes.push('已统一翻转网格绕向，请在切片器检查内外表面。');
  if(!d.nozzles.includes(cfg.nozzle))errors.push('所选喷嘴不在设备收录范围内。');
  if(cfg.layer<min-1e-6 || cfg.layer>max+1e-6)errors.push(`层高超出本页建议范围 ${min.toFixed(2)}–${max.toFixed(2)} mm，请匹配喷嘴。`);
  if(Math.min(...mesh.size)<cfg.nozzle || mesh.size[2]<cfg.layer)errors.push('外廓小于喷嘴或单层高度，请先核对单位和比例。');
  if(cfg.temp>d.hotend || cfg.plate>d.bedMax) errors.push('设定温度超过热端或热床上限，需降低设定或更换设备。');
  if(cfg.temp<m.nozzle[0] || cfg.temp>m.nozzle[1] || cfg.plate<bed[0] || cfg.plate>bed[1])warnings.push('设定温度超出示例耗材参考范围，请核对实际线材和打印板预设。');
  if(cfg.material==='petg'&&cfg.surface==='smooth')warnings.push('PETG 在光面 PEI 上可能粘附过强。按板材说明使用胶棒作隔离层，或换用适配的纹理板。');
  if(cfg.material==='abs' && !d.enclosed) {
    if(d.brand==='bambu')errors.push('拓竹 A1 系列不推荐 ABS。请改用 PLA、PETG 或匹配的封闭机型。');
    else warnings.push('当前是开放机型。使用 ABS 需另行核实封箱、通风和厂家预设。');
  }
  if(cfg.material==='tpu' && cfg.nozzle<.4)errors.push('此 TPU 95A HF 示例不适用 0.2 mm 喷嘴。请换用 0.4 mm 或更大喷嘴，核对送料预设。');
  if(mesh.health.closed && assessment.footprint<mesh.size[0]*mesh.size[1]*.03)warnings.push('首层平面接触很少，优先换平面朝下，再考虑加裙边（Brim）。');
  if(assessment.area>.05 && cfg.support==='off')warnings.push('有朝下的悬垂面，支撑已关闭。检查桥接跨度和孔顶。');
  if(cfg.support!=='off' && support.unreachable)warnings.push('部分悬垂被下方实体挡住，仅从平台竖直生长无法到达。请检查内孔或放开范围。');
  if(cfg.support!=='off' && support.limited)warnings.push('穿透层次过多，已跳过支撑采样与支撑耗材估计。请在切片器查看。');
  else if(cfg.support!=='off' && assessment.area>.05 && !support.columns.length)warnings.push('示意网格没有采到可用支撑点，请在切片器放大检查。');
  if(cfg.marks.length)warnings.push('手绘标记只写入工艺单，请在切片器内按图重画。');
  if(cfg.fill===0)warnings.push('空心内部的顶层可能跨距过大，检查封顶路径。');
  return {errors,warnings,notes,overflow,fit:!overflow.length};
}

// A low-cost planning estimate, not the slicer's measured filament or time.
// Shell volume uses projected surface-normal components to distinguish caps.
// Attenuation approximates opposing walls merging in thin features.
export function estimate(mesh,assessment,support,cfg){
  const m=materials[cfg.material], h=mesh.size[2];
  const layers=Math.max(1,Math.ceil(h/cfg.layer-1e-6));
  const lineWidth=cfg.nozzle*1.1;
  const sideThickness=cfg.walls*lineWidth;
  const capThickness=Math.max(3,Math.ceil(.8/cfg.layer))*cfg.layer;
  let cap=0;
  const {v,t}=mesh;
  for(let i=0;i<t.length;i+=3) {
    const a=3*t[i],b=3*t[i+1],c=3*t[i+2];
    cap+=Math.abs((v[b]-v[a])*(v[c+1]-v[a+1])-(v[c]-v[a])*(v[b+1]-v[a+1]))/2;
  }
  const rawShell=cap*capThickness+Math.max(0,mesh.area-cap)*sideThickness;
  const shell=mesh.volume*(1-Math.exp(-rawShell/Math.max(1e-6,mesh.volume)));
  const supportVol=cfg.support==='off'?0:support.volume*(cfg.support==='tree'?.105:.16);
  const brimVol=cfg.brim*2*(mesh.size[0]+mesh.size[1]+cfg.brim*2)*cfg.layer;
  const total=shell+(mesh.volume-shell)*cfg.fill/100+supportVol+brimVol;
  const grams=total*m.density/1000;
  const filament=total/(Math.PI*.875**2)/1000;
  const minutes=total/(lineWidth*cfg.layer*cfg.speed)*1.28/60+layers*1.3/60;
  return {layers,grams,minutes,cost:grams*cfg.price/1000,filament,capThickness,sideThickness,supportGrams:supportVol*m.density/1000};
}
export function formatTime(mins){
  if(!Number.isFinite(mins))return '—';
  const n=Math.max(1,Math.round(mins));
  return n<60? n+' 分':Math.floor(n/60)+' 时 '+String(n%60).padStart(2,'0')+' 分';
}
export const fmt=(n,d=1)=>Number.isFinite(n)?String(Number(n.toFixed(d))):'—';
export const formatSize=size=>size.map(n=>fmt(n,2)).join(' × ')+' mm';
