import {btn,glyph,group,option,field,row,note,link,badge,tab} from './ui.js';
import {icon,machineIcon} from './icons.js';
import {brands,devices,materials,surfaces,supportNames,nozzlePresets,qualityLabels,layerRange,maxScale,formatTime,fmt,formatSize,sources} from './profiles.js';
import {designSteps,escapeText as esc} from './files.js';
import {POSES} from './geometry.js';
import {pathLabels,pathColors} from './toolpath.js';
const heading=(title,act='reset',label='重置',ic='reset')=>`<div class="step-title"><h2>${title}</h2>${btn(act,label,ic,'mini')}</div>`;
const toggle=(key,label,val,kind='ui')=>`<label class="switch"><span>${label}</span><input type="checkbox" data-${kind}="${key}" ${val?'checked':''}><i></i></label>`;
const fit=s=>!s.part.items&&s.check.overflow.length?btn('auto-fit','等比缩至 '+fmt(maxScale(s.mesh,s.cfg))+'% 以适配平台','measure','plain-wide'):'';
const range=(s,k,label,min,max,suffix)=>`<div class="inline-row"><label for="pl-${k}">${label}</label><input id="pl-${k}" type="range" data-edit="${k}" min="${min}" max="${max}" value="${s.cfg[k]}" style="--p:${(s.cfg[k]-min)*100/(max-min)}%"><output>${s.cfg[k]}${suffix}</output></div>`;

function setupPanel(s){
 const c=s.cfg,d=devices[c.device],b=brands[d.brand],m=materials[c.material];
 const machine=btn('devices',`<div class="machine-img">${machineIcon(c.device,d.enclosed)}</div><span><b>${b.name} ${d.name}</b><small>${d.bed.join(' × ')} mm</small></span>${icon('down',17)}`,'','machine','aria-haspopup="dialog"');
 const heights=nozzlePresets[c.nozzle].map((n,i)=>option(s,'layer',n,`<b>${n.toFixed(2)}</b><small>${qualityLabels[i]}</small>`)).join('');
 return heading('打印准备')+
   (s.part.assembly?btn('source','配合尺寸 · 单边 '+s.part.gap.toFixed(2)+' mm','measure','plain-wide'):'')+
   (s.part.specimen?note('试板 62 × 22 × 6 mm，销头 Ø13 mm，销轴总高 16 mm。点选单边间隙，找对应孔。')+btn('trial','试配记录与 STEP','measure','plain-wide'):'')+
   group('打印设备',machine+`<div class="inline-row"><label>喷嘴直径</label><div class="segment mini-seg">${d.nozzles.map(v=>option(s,'nozzle',v,v.toFixed(1))).join('')}</div><span>mm</span></div>`,btn('spec','规格与限制','info','link-btn'))+
   group('打印材料',`<div class="segment materials">${Object.entries(materials).map(([id,item])=>option(s,'material',id,item.name)).join('')}</div>
    <p class="desc">${m.tip}</p>
    <div class="thermals">${btn('temperatures',icon('heat')+'喷嘴 <b>'+c.temp+' °C</b>')}<i></i>${btn('temperatures',icon('bed')+'热床 <b>'+c.plate+' °C</b>')}</div>`,btn('temperatures',surfaces[c.surface]+' · 温度','','link-btn'))+
   group('层高 <small>mm</small>',`<div class="segment qualities">${heights}</div>
    ${nozzlePresets[c.nozzle].includes(c.layer)?'':'<p class="desc">自定义层高 '+c.layer.toFixed(2)+' mm</p>'}
    ${range(s,'fill','填充密度',0,100,'%')}
    <details data-fold="process" ${s.fold.process?'open':''}><summary>更多工艺参数</summary>
    <div class="field-pair">${field(s,'layer','层高',...layerRange(c),.01,'mm')}${field(s,'walls','壁圈数',1,10,1,'圈')}
    ${field(s,'speed','线速度',5,250,1,'mm/s')}${field(s,'price','耗材单价',0,2000,1,'元/kg')}
    ${s.part.items?'':field(s,'scale','等比缩放',.1,2000,.1,'%')}${field(s,'brim','底边宽度',0,20,.5,'mm')}</div>
    <p class="desc">${s.part.items?'多件排盘按原大输出，底边请小于 7 mm。':'仅对打印副本等比缩放。底边（Brim）计入平台占用。'}</p></details>`,btn('custom-layer','自定义','','link-btn'))+
   fit(s)+(s.part.id==='file'?btn('source','核对导入单位与尺寸','ruler','plain-wide'):'')+
   `<div class="quick-more-row">${btn('plan-read','读取方案','folder','mini')}${btn('fits','孔轴试配','measure','mini')}${btn('estimates','估算依据','info','mini')}</div>`;
}
function recordedSettings(s){
 const c=s.cfg;
 return group('预录参数 · 只读',`<div class="recorded-settings">
    ${row('支撑类型',supportNames[c.support])}
    ${c.support==='off'?'':row('悬垂阈值',c.threshold+'°')+row('支撑起点',c.plateOnly?'仅从打印平台':'平台或模型表面')}
    ${toggle('showRisk','高亮悬垂面',s.showRisk)}
    <p class="desc">调参数后请重切。手绘标记须在切片软件中重画。</p></div>`);
}
function supportPanel(s){
 const c=s.cfg,brand=brands[devices[c.device].brand];
 return (s.part.items?heading('摆放与支撑','source','分件尺寸','ruler')+
   group('固定方向',`<p class="desc">${s.part.assembly==='hinge'?'轴套端面间隙各 0.45 mm，约合 '+fmt(.45/c.layer,2)+' 层。检查上轴套下方的支撑会不会碰到配合面。':'各件按原大分开摆放。核对孔顶和接触面。'}</p>
   <div class="tray-options">${btn('spin','平台旋转 90°','rotate','mini')}${s.part.assembly==='hinge'?btn('source','装配 Y 轴 → 打印 Z 轴','','link-btn'):''}</div>`):
   heading('摆放与支撑','poses','比较方向','compare')+
   group('落板方向',`<div class="segment orient">${POSES.map(p=>option(s,'pose',p.id,p.label)).join('')}</div>
    <div class="inline-row">${btn('spin','平台旋转 90°','rotate','mini')}<span class="spacer"></span><b>${c.spin*90}°</b></div>`,btn('challenge','先猜一猜','','link-btn')))+
   (s.paths?.local?group('支撑与底边',`<div class="segment">${tab('overlay','几何示意',!s.overlay,'data-value="demo"')}${tab('overlay','切片结果',s.overlay,'data-value="read"')}</div>
      <p class="desc">${s.overlay?`${s.paths.recorded?'预录 · 只读':'本机通用切片'}，${s.paths.summary.supportLayers} 个挤出高度含支撑。底边 ${c.brim} mm。${s.paths.recorded?'点「几何示意」试调参数。':'未应用手绘标记。'}`:'只示意支撑位置，不绘制底边。改动参数会移除旧路径，需要重新切片。'}</p>`):
     s.cap.slice?`<div class="overlay-button">${btn('slice-support',s.busy?'正在切片…':'切片检查支撑与底边','layers','plain-wide emph',s.busy||s.check.errors.length?'disabled':'')}</div>`:'')+
   (s.paths?.recorded&&s.overlay?recordedSettings(s):group('支撑类型',`<div class="segment">${Object.entries(supportNames).map(([id,name])=>option(s,'support',id,name)).join('')}</div>
    <p class="desc">${s.overlay?'显示 PrusaSlicer 返回的支撑和底边路径。更改参数后需重新切片。':c.support==='tree'?'枝状分叉，适合分散的接触点。示意枝条不做避碰，请看实际路径。':c.support==='normal'?'下方连续托举，适合成片的悬空底面。橙色立柱示意受托位置。':'仍可查看悬垂面，留意孔顶和桥接。'}</p>
    ${range(s,'threshold','悬垂阈值',15,75,'°')}
    <p class="desc">与水平面夹角越小越悬空。调大阈值会选中更多朝下的面。</p>
    ${c.support!=='off'?toggle('plateOnly','仅从打印平台生成',c.plateOnly,'edit'):''}
    ${toggle('showRisk','高亮悬垂面',s.showRisk)}`,btn('support-help','添加方法','help','link-btn'))+
    (c.support!=='off'?group('局部支撑标记',`<div class="segment">${tab('brush-add',icon('brush',16)+' 加强',s.brush==='add')}${tab('brush-del',icon('eraser',16)+' 屏蔽',s.brush==='del')}${btn('brush-undo','撤销','reset','',c.marks.length?'':'disabled')}</div>
    <p class="desc">旋转后选工具，点按朝下的面。已标记 ${c.marks.length} 处，按“完成”恢复旋转。需在 ${brand.slicer} 重画。</p>`,btn('under','看底面','','link-btn')):''))+
    btn('support-help','在 '+brand.slicer+' 中加支撑','steps','plain-wide');
}
function slicingPanel(s){
 const e=s.metrics,c=s.cfg,b=brands[devices[c.device].brand],p=s.paths?.summary,local=s.cap.slice,own=s.paths?.local;
 const compare=p?`<div class="insight"><table><thead><tr><th>供核对</th><th>几何估算</th><th>${s.paths.recorded?'预录切片':own?'通用切片':'外部文件'}</th></tr></thead>
   <tbody><tr><td>分层</td><td>${e.layers} 层</td><td>${p.layers} 个高度</td></tr>
   <tr><td>用料</td><td>${s.mesh.health.closed?fmt(e.grams,1)+' g':'—'}</td><td>${p.grams!=null?fmt(p.grams,2)+' g':'未提供'}</td></tr>
   <tr><td>时间</td><td>${s.mesh.health.closed?formatTime(e.minutes):'—'}</td><td>${esc(p.time||'未提供')}</td></tr></tbody></table></div>
   <p class="desc">${esc(p.label)}${own?'，未套用 '+devices[c.device].name+' 厂商预设':''} · ${p.supportLayers} 个高度有支撑。支撑可以独立分层，挤出高度数会与模型层数不同。首层、壁线和加减速也会影响时间与耗材。</p>
   ${p.featureGrams?`<p class="desc">按各类挤出量分摊　主体 ${fmt(p.featureGrams[0]+p.featureGrams[1],2)} g · 支撑 ${fmt(p.featureGrams[2],2)} g · 底边等 ${fmt(p.featureGrams[3],2)} g</p>`:''}
   ${own?'':note('未核实外部文件是否对应当前零件和机型。请先比对尺寸。','warn')}
   ${p.skipped||p.toolChanges?note(`略过 ${p.skipped} 段不支持的圆弧，检测到 ${p.toolChanges} 次工具切换，路径仅供参考。`,'warn'):''}`:'';
 const details=p?`<div class="path-spec"><h4>按线型显示</h4>
  ${s.byLine?'<p class="desc">金色指针沿当前高度的挤出顺序移动。略过空行程，圆弧会分段。播放速度只供观察。</p>':''}
  <div class="features">${pathLabels.map((n,i)=>`<label><input type="checkbox" data-kind="${i}" ${p.kindCounts[i]?(s.showKinds[i]?'checked':''):'disabled'}><i style="background:${pathColors[i]}"></i>${n}${!p.kindCounts[i]?' (0)':''}</label>`).join('')}</div>
  <div class="quick-more-row">${btn('drop-path','返回模型分层','back','mini')}${btn('pin','保存对比','pin','mini')}</div></div>`:'';
 return heading('切片核对','cases','切片案例','layers')+
  (s.paths?.recorded?`<div class="replay-info">预录案例　${btn('cases','换一组','compare','mini')}${s.returnCase?btn('return-case','回原方案','back','mini'):''}</div>`:'')+
  (p?group(own?'切片与估算':'独立文件参考',compare+details):group('几何估算',`<div class="stats"><div><span>等层高</span><b>${e.layers} 层</b></div>
    <div><span>用料</span><b>${s.mesh.health.closed?fmt(e.grams)+' g':'—'}</b></div>
    <div><span>时间</span><b>切片后查看</b></div>
    <div><span>料费</span><b>${s.mesh.health.closed?'¥ '+e.cost.toFixed(2):'—'}</b></div></div>
    <p class="desc">按 ${c.layer.toFixed(2)} mm 等层高粗估，工时和用料可能与切片相差较大。层尺显示层顶，截面取层中。</p>
    <div class="quick-more-row">${btn('top','俯视截面','isom','mini')}${btn('pin','保存对比','pin','mini')}</div>`))+
  group('实际切片路径',`
    ${!local?btn('cases','播放预录切片案例','layers','plain-wide emph'):''}
    ${local?btn('slice',s.busy?'正在切片…':'在本机切片核对','layers','plain-wide emph',s.busy||s.check.errors.length?'disabled':''):''}
    <p class="desc">${local?'本机 PrusaSlicer 通用配置，用于比较。未套用厂商机型预设或手绘标记，不提供上机指令。':'从 '+b.slicer+' 或其他切片器载入单盘 .gcode 或 .gcode.3mf。仅预览，不下发。'}</p>
    ${btn('path-read','载入切片文件','upload','plain-wide')}
    <p class="desc">只读查看文本 G-code 的挤出段，支持常见直线和 XY 平面 I/J 圆弧。省略空移、加热与机床脚本。</p>`)+
    (s.pin?btn('compare','查看保存的方案','compare','plain-wide'):'');
}
function exportPanel(s){
 const c=s.cfg,d=devices[c.device],b=brands[d.brand],block=s.check.errors.length?'disabled':'';
 return heading('导出与试制','summary','工艺单','steps')+
  group('打印前检查',`
    ${row('当前模型',esc(s.part.name))}${row('摆放后外廓',formatSize(s.mesh.size))}
    ${row('目标设备',b.name+' '+d.name)}${row('材料与层高',materials[c.material].name+' · '+c.layer.toFixed(2)+' mm')}
    ${row('网格边界',s.mesh.health.closed?'闭合 · '+s.mesh.health.shells+' 个壳体':'待修复')}
    ${s.check.errors.map(msg=>note(esc(msg),'bad')).join('')}${s.check.warnings.map(msg=>note(esc(msg),'warn')).join('')}
    ${!block&&!s.check.warnings.length?note('通过基本几何和范围检查，请继续核对机型切片。','good'):''}
    ${fit(s)}<p class="desc">${esc(s.part.dimensionStatus)}　${esc(s.part.adaptation)}</p>`)+
  group('选择导出文件',`<p class="desc">3MF 和 STL 只含完成摆放的几何。温度、支撑和标记另存工艺单，须在目标切片器中设置。</p>
    <div class="file-grid">${btn('3mf',s.part.items?'分件 3MF · 毫米':'3MF · 毫米','download','',block)}${btn('stl','STL · 毫米','download','',block)}
    ${btn('report','打印工艺单','steps')}${btn('json','方案 JSON','save')}</div>
    ${designSteps(s.part).length?`<details><summary>设计坐标 STEP · 试制包已包含</summary>
      <p class="desc">按原设计坐标和尺寸保存，未应用打印摆放或缩放。</p>
      <div class="source-links">${designSteps(s.part).map(([name,url])=>`<a href="${url}" download="${esc(name)}.step">${esc(name)} ${icon('download',14)}</a>`).join('')}</div></details>`:''}`)+
  group('交给 '+b.slicer,`<ol>${b.steps.map(step=>'<li>'+step+'</li>').join('')}</ol>
    <p class="desc">在具备通风与源头控制的环境试制。待平台与零件冷却后取件，拆除支撑，测量关键尺寸。</p>
    <div class="quick-more-row">${link(b.link,'切片软件')}${link(sources.safety,'通风与安全')}</div>`)+
  (s.part.specimen?btn('trial','孔轴试配记录','measure','plain-wide'):'')+btn('measure','记录试制偏差','ruler','plain-wide');
}
export const inspector=s=>[setupPanel,supportPanel,slicingPanel,exportPanel][s.step](s);
export function nextBar(s){
 const blocked=s.step===3 && s.check.errors.length;
 return (s.step!==3?badge(s):'')+`<div class="step-actions">${s.step?glyph('prev-step','back','上一步'):''}
  ${btn('next-step',s.step===3?(blocked?'返回调整参数':icon('download')+'下载试制包 ZIP'):[ '摆放与支撑','预览分层','检查与导出'][s.step]+icon('next'),'','primary')}</div>`;
}
