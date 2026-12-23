import {hiddenStrokes} from '../reading/hidden-strokes.js';
import {matchedSheet} from './drawing-sheet.js';
import {planFor} from '../reading/bracket.js';
import {clearanceDiagram} from '../reading/bracket-detail.js';
import {btn,glyph,field,row,note,link,badge,tab,flow,option,sourceTag,swatches,swatchNames} from './ui.js';
import {caseChooser,lessonLaunch} from './cases.js';
import {fitControls} from '../assembly/fit-diagram.js';
import {clearances} from '../assembly/dimensions.js';
import {referenceIndex,referenceText} from './observations.js';
import {slots,specimenLog,feelOptions} from './fit.js';
import {icon,machineIcon} from './icons.js';
import {brands,devices,materials,surfaces,bedReference,layerRange,maxScale,fmt,formatSize,sources} from './profiles.js';
import {examples,escapeText as esc,recordFor,promptFor,comparisonRows} from './files.js';
import {AI_SHARED_DEFAULT} from '../ai-edit-protocol.js';

export function dialogs(id,s){
  const c=s.cfg,d=devices[c.device],b=brands[d.brand];
  switch(id){
    case 'cases':return ['切片案例 · 预录路径',caseChooser(s),'wide'];
    case 'fits':return ['孔轴试配 · 选择轴径',fitIntro(s)];
    case 'trial':return ['实测与试配记录',trial(s),'wide'];
    case 'library':return ['选择零件',gallery(s),'wide'];
    case 'devices':return ['选择打印机',deviceList(s)];
    case 'spec':case 'temperatures':return ['设备与耗材参数',specs(s)];
    case 'poses':return ['六向摆放对比',poses(s)];
    case 'source':return ['尺寸与网格检查',sourcePanel(s)];
    case 'drawings':return [s.part.before?'切前切后 · 同尺度三视图':'三视图对照',drawings(s),'wide'];
    case 'challenge':return ['先预测，再核对',challenge(s)];
    case 'compare':return ['方案对比',savedComparison(s)];
    case 'color':return ['模型示意色',`<div class="pigments">${Object.entries(swatches).map(([id,color])=>btn('pigment',`<i style="background:${color}"></i>${swatchNames[id]}`,'',s.color===id?'chosen':'',`data-id="${id}"`)).join('')}</div><p class="desc">只改变屏幕颜色，导出时不指定线材颜色。</p>`];
    case 'support-help':return [b.slicer+' 支撑方法',`<ol>${b.steps.map(n=>'<li>'+n+'</li>').join('')}</ol>
      <p>在本站先选支撑类型，拖动阈值，然后转到零件底面，选择「加强」或「屏蔽」并点选位置。支持只从平台生长时，要检查孔内上方是否够得到。</p>
      ${note('立柱和枝条表示支撑意图，未计算接触路径、最小间距和避碰。局部标记需在切片器重画。')}
      <div class="source-links">${link(b.supportLink,'支撑操作')}${link(sources.geometry,'阈值定义')}</div>`];
    case 'summary':return ['当前工艺单',comparisonRows(recordFor(s)).map(([k,v])=>row(k,esc(v))).join('')+badge(s)+btn('report','导出工艺单 HTML','download','primary')];
    case 'estimates':return ['这些数是怎样得到的',`
      <p>层数按外廓高度除以层高向上取整。截面取每层中间高度，顶层只取剩余厚度。真实首层、支撑层和变层高会改变层数。</p>
      <p>体积来自闭合网格。按喷嘴直径的 1.1 倍近似线宽，以壁圈、封顶厚度和填充率估算外壳与内芯。支撑按采样柱包络的 16%（普通）或 10.5%（树状）粗估。</p>
      <p>用料以示例密度 ${materials[c.material].density} g/cm³ 和单价 ¥${c.price}/kg 计算。用体积除以线宽、层高和参考线速度的乘积，再计入 28% 走位余量和每层 1.3 秒换层开销。这些是课堂假设。</p>
      ${note('未计入喷嘴流量上限、加速度、预热、换料、校准与完整路径。请在目标机型切片器中核对。')}
      ${link(sources.profiles,'耗材密度与预设')}`];
    case 'custom-layer':return ['自定义层高',field(s,'layer','层高',...layerRange(c),.01,'mm')+
      `<p>当前喷嘴直径 ${c.nozzle} mm，教学层高范围 ${layerRange(c).map(n=>n.toFixed(2)).join('–')} mm。层高越小，曲面台阶通常越细，层数也越多。</p>`+btn('dismiss','完成','','primary')];
    case 'measure':return ['试制后测量',`<p>待零件冷却后，测量当前摆放方向的外廓。保留带正负号的尺寸偏差，作为下一次试制的依据。</p>
       <div class="measure-form">${s.mesh.size.map((n,i)=>`<label class="field"><span>${'XYZ'[i]} 目标　${fmt(n,2)} mm</span><div><input data-measure="${i}" aria-label="实测 ${'XYZ'[i]}" value="${s.measurements[i]??''}" type="number" min="0" max="9999" step=".01" placeholder="输入实测值"><small>mm</small></div></label><output data-delta="${i}"></output>`).join('')}</div>
       ${note('偏差 = 实测值 − 模型值。孔径、支撑痕迹和肋根连通性还要单独检查。')}
       ${btn('save-measure','下载测量记录 CSV','download','primary')}`];
    case 'ai':if(AI_SHARED_DEFAULT){
      const info=recordFor(s);
      return ['AI 助教 · 复核打印方案',`<div class="classroom-review">
        <strong>${esc(info.model)} · ${esc(d.name)} · ${esc(info.material)} · ${c.layer.toFixed(2)} mm</strong>
        <img class="ai-preview" alt="准备发送的打印视图" data-collage>
        <label for="pl-prompt">想问什么？</label>
        <textarea id="pl-prompt" rows="3" maxlength="2000">这个零件哪些地方可能需要支撑？请结合摆放方向，告诉我先在切片预览里看哪里。</textarea>
        <label class="classroom-attach"><input type="checkbox" data-send-picture checked>附上上方复核图</label>
        <details><summary>查看一同发送的打印参数</summary><pre data-review-facts>${esc(comparisonRows(info).map(pair=>pair.join('　')).join('\n')+'\n路径来源　'+(info.slice?.source||'未切片，时间和用料是估算值'))}</pre></details>
        <p class="desc">无需密钥。点发送后，问题、打印参数和勾选的复核图将交给 DeepSeek。请勿提交保密图纸。</p>
        <div class="classroom-actions">${btn('review','发送给 AI','ai','primary','disabled')}${btn('photo','保存复核图','download','plain-wide')}</div>
        <div data-ai-note role="status" aria-live="polite">正在准备复核图…</div>
      </div>`];
    }
    return ['AI 助教 · 复核打印方案',`<p>把本次的摆放、三视图和切片信息整理成审阅材料。可先编辑问题，连同视图交给支持看图的模型。</p>
      <img class="ai-preview" alt="当前视图与三视图" data-collage>
      <textarea id="pl-prompt" aria-label="复核问题" rows="7" maxlength="5200">${esc(promptFor(recordFor(s)))}</textarea>
      <div class="file-actions">${btn('copy','复制问题','copy','plain-wide')}${btn('photo','保存复核图','download','plain-wide')}</div>
      <p class="desc">${s.cap.ai?'点击下方按钮才会把上方问题和复核图发送给 OpenAI。请先检查图纸保密要求。':'当前未配置本机 OpenAI 服务，可把问题和复核图手动交给 GPT-6.3 Astra。网页不会自动上传。'}</p>
      ${s.cap.ai?btn('review','发送给 GPT-6.3 Astra','ai','primary'):''}<pre data-ai-note></pre>`];
    case 'navigation':return ['切换学习场景',`<div class="pl-menu">${flow('lab','第 3 章 · 投影基础')}${flow('compound','第 5 章 · 组合体')}${flow('explore','模型与三视图')}${btn('cases','切片案例','layers')}${flow('assembly','装配实验')}${flow('vice','原版虎钳')}${flow('quiz','空间练习')}${btn('help','使用指南','help')}</div>`];
    case 'help':return ['从读图到试制',`${lessonLaunch}<ol><li><b>核对形体。</b> 点击零件名换教材模型或导入文件。对照三视图，确认孔、槽、单位与尺寸。</li>
      <li><b>换个方向。</b> 使用 A / B 摆放对比。拖动模型只改变观察方向，切换落板面才会改变打印方向。</li>
      <li><b>选机与支撑。</b> 选择实际设备和耗材，检查喷嘴与层高。观察悬垂面，试着添加或减少支撑。</li>
      <li><b>回看每一层。</b> 播放分层或拖动层尺观察孔顶和截面。可读取切片路径并与几何估算比较。</li>
      <li><b>交给切片器。</b> 下载几何和工艺单，重新套用实际机型配置。冷却取件后测量并记录偏差。</li></ol>
      <p>左键拖动旋转，滚轮缩放，右键平移。手机单指旋转、双指缩放。选中画布后可用方向键旋转，Home 复位。</p>
      <div class="file-actions">${btn('challenge','试一道题','help','plain-wide')}${btn('dismiss','开始操作','','primary')}</div>`];
    default:return ['提示',''];
  }
}

function gallery(s){
 return `<div class="file-actions">${btn('import','导入本地零件','upload','plain-wide')}${btn('plan-read','恢复方案','folder','plain-wide')}</div>
 <p class="desc">STEP / STL / 3MF / OBJ / GLB / GLTF · 本地解析，保留原尺寸。STL 和 OBJ 需确认单位。</p>
 <div class="quick-more-row">${btn('fits','试打孔轴配合样件','measure','mini')}${flow('assembly','去装配实验选零件')}</div>
 <div class="pl-gallery">${examples.map(p=>btn('example',`<div><img alt="" data-thumb="${p.id}" ${s.thumbs[p.id]?'src="'+s.thumbs[p.id]+'"':''}></div>
  <b>${p.name}</b><small>${sourceTag(p)}</small>`,'',s.part.id===p.id?'chosen':'',`data-id="${p.id}"`)).join('')}</div>
 <p class="desc">教材模型供教学试制。原图未标全的尺寸使用示例比例，可在“尺寸依据”中查看。</p>`;
}
function deviceList(s){
 const c=s.cfg,selected=s.brand||devices[c.device].brand;
 return `<div class="segment brand-tabs">${Object.entries(brands).map(([id,b])=>tab('brand',b.name,id===selected,`data-brand="${id}"`)).join('')}</div>
 <div class="machine-list">${Object.entries(devices).filter(([,d])=>d.brand===selected).map(([id,d])=>{
   const fit=s.mesh.size.every((n,k)=>n+(k<2?2*c.brim:0)<=d.bed[k]+1e-4);
   return btn('device',`${machineIcon(id,d.enclosed)}<span><b>${brands[d.brand].name} ${d.name}</b><small>${d.bed.join(' × ')} mm　·　${d.enclosed?'封闭':'开放'}</small><small>热端 ≤ ${d.hotend} °C　热床 ≤ ${d.bedMax} °C</small></span>
   <em class="${fit?'yes':'no'}">${fit?'尺寸可放入':'尺寸超限'}</em>${icon(c.device===id?'check':'right')}`,'',c.device===id?'chosen':'',`data-id="${id}"`);
 }).join('')}</div><p class="desc">仅比较标称成型空间与外廓（含 Brim）。夹具和禁印区以切片器为准。设备选择用于规划，不连接打印机。</p>`;
}
function specs(s){
 const d=devices[s.cfg.device],b=brands[d.brand],m=materials[s.cfg.material],r=layerRange(s.cfg);
 return `<div class="spec-title">${machineIcon(s.cfg.device,d.enclosed)}<div><h3>${b.name} ${d.name}</h3><small>${d.enclosed?'封闭式':'开放式'} · 1.75 mm 线材 · ${b.slicer}</small></div></div>
  ${row('标称成型空间',formatSize(d.bed))}${row('收录喷嘴直径',d.nozzles.join(' / ')+' mm')}
  ${d.layerRange?row('厂商标注层高',d.layerRange.join('–')+' mm'):''}
  ${row('当前喷嘴的教学层高范围',r.map(v=>v.toFixed(2)).join('–')+' mm')}
  <p class="desc">本页采用低于喷嘴直径 80% 的教学上限，同时收紧到已知设备范围内。实际以喷嘴和切片预设为准。</p>
  <div class="segment" role="group" aria-label="打印板表面">${Object.entries(surfaces).map(([k,v])=>option(s,'surface',k,v)).join('')}</div>
  <table><thead><tr><th>温度项</th><th>设备上限</th><th>耗材参考</th><th>当前值</th></tr></thead>
  <tbody><tr><td>喷嘴</td><td>${d.hotend} °C</td><td>${m.nozzle.join('–')} °C</td><td>${s.cfg.temp} °C</td></tr>
  <tr><td>热床</td><td>${d.bedMax} °C</td><td>${[...new Set(bedReference(s.cfg))].join('–')} °C</td><td>${s.cfg.plate} °C</td></tr></tbody></table>
  <p class="desc">按 Bambu ${m.product} 和${surfaces[s.cfg.surface]} 板举例。${s.cfg.material==='tpu'?'35 °C 取自 Bambu Studio 的 TPU 基础预设。':''}其他品牌、配方和板材可能不同。上限不能用作目标值。</p>
  <div class="field-pair">${field(s,'temp','喷嘴设定',150,350,1,'°C')}${field(s,'plate','热床设定',0,150,1,'°C')}</div>
  ${badge(s)}
  <p class="desc">资料核对日期 2026-12-22</p>
  <div class="source-links">${link(d.url,'设备规格')}${link(sources.filament,'耗材指南')}${link(sources.profiles,'材料预设')}${link(sources.layer,'层高依据')}${link(sources.surface,'打印板处理')}${link(sources.safety,'通风与安全')}</div>
  <div class="file-actions">${btn('devices','换设备','print','plain-wide')}${btn('dismiss','完成','','primary')}</div>`;
}
function poses(s){
 const best=s.poses.slice().sort((a,b)=>a.score-b.score)[0];
 return `<p class="desc">按当前 ${s.cfg.threshold}° 阈值比较。悬垂投影是朝下风险面在水平面上投影的累计值，重叠区域会重复计入，不能直接推算支撑克数。</p>
  <table class="pose-table"><thead><tr><th>朝下的面</th><th>悬垂 mm²</th><th>接触 mm²</th><th>高 mm</th></tr></thead>
  <tbody>${s.poses.map(p=>`<tr class="${p.id===s.cfg.pose?'current-pose':''}"><td>${option(s,'pose',p.id,p.label.slice(0,-2)+icon('right',14))}</td><td>${fmt(p.area)}</td><td>${fmt(p.contact)}</td><td>${fmt(p.height)}${p.fits?'':' !'}</td></tr>`).join('')}</tbody></table>
  ${note(`可先试「${best.label}」。按空间、平面接触及悬垂初筛，还要考虑受力方向、孔的圆度、外观与拆支撑空间。感叹号标出外廓超限。`)}
  <p class="desc">平面接触仅统计落在平台上的平面三角形，不含 Brim、圆弧首层或支撑。切换摆放会清除手绘标记和旧路径。</p>
  <div class="file-actions">${btn('pin','保存当前方案','pin','plain-wide')}${s.pin?btn('compare','查看对比','compare','primary'):btn('challenge','课堂挑战','help','plain-wide')}</div>`;
}
export function drawingSvg(a,label,frame=null,overlay=''){
 const [x,,w]=a.viewBox.split(/[ ,]+/).map(Number);
 const shapes=(key,attrs)=>(key==='hiddenPathData'?hiddenStrokes(a):a[key]||[]).map(path=>`<path d="${esc(path)}" vector-effect="non-scaling-stroke" ${attrs}/>`).join('');
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${esc(frame?frame.join(' '):a.viewBox)}" role="img" aria-label="${label}">
   <g fill="none" stroke="#1e3756" stroke-width="1.65" ${a.horizontalMirrored?'transform="translate('+(2*x+w)+' 0) scale(-1 1)"':''}>
   ${overlay}${shapes('hiddenPathData','stroke-width="1" stroke-dasharray="5 3"')}${shapes('visiblePathData','')}
   ${shapes('centerlinePathData','stroke="#526e8c" stroke-width="1" stroke-dasharray="11 3 1 3"')}</g></svg>`;
}
function drawings(s){
 const p=s.part;
 return `${p.projections?matchedSheet(s,drawingSvg,tab):note('导入零件可在“模型与三视图”中展开查看，点击实体表面可联动高亮。')}
  ${s.part.adaptation?note(esc(s.part.adaptation)):''}
  ${p.trial?btn('desk',p.trial==='after'?'回到试切预览':'回组合体继续调刀','back','primary','data-desk="compound"'):btn('desk','打开模型与三视图'+icon('next'),'','primary','data-desk="explore"')}`;
}
function sourcePanel(s){
 const p=s.part;
 return `<h3>${esc(p.name)}</h3><p>${esc(p.id==='file'?'文件几何，不包含图纸公差检查。':p.figure+(p.page?' · 教材第 '+p.page+' 页':''))}</p>
  <p>${esc(p.dimensionStatus)}</p>${planFor(p.id)?clearanceDiagram(planFor(p.id),s.cfg.scale):''}${p.units==='教学比例'?note('教学重构按内核 1 单位对应打印副本 1 mm。只用于课堂演示和试制，不作生产尺寸依据。'):''}
  ${p.adaptation?note(esc(p.adaptation))+btn('join','在模型上看肋板接合处','eye','plain-wide'):''}
  ${p.unitChoice?`<h4>原文件的 1 单位代表</h4><div class="segment">${[[1,'毫米'],[10,'厘米'],[25.4,'英寸'],[1000,'米']].map(([n,t])=>option(s,'unit',n,t)).join('')}</div>`:''}
  ${p.assembly?fitControls(p.assembly,p.gap):''}
  ${p.items?`<h4>分件尺寸 · 初始排盘</h4>${p.items.map(item=>row(esc(item.name),formatSize(item.size))+(item.note?`<p class="desc">${esc(item.note)}</p>`:'')).join('')}
  <p class="desc">各件最小外廓间距 14 mm。扣除两侧底边后余 ${fmt(14-s.cfg.brim*2,2)} mm，还需在切片器检查支撑及打印头避让。</p>`:''}
  ${row(p.items?'原始整盘外廓':'原始外廓',formatSize(p.mesh.size.map(n=>n*s.cfg.unit)))}${row('当前打印外廓',formatSize(s.mesh.size))}
  ${row('三角面数',s.mesh.t.length/3)}${row('边界 / 异常边',s.mesh.health.open+' / '+s.mesh.health.invalid)}
  ${row('网格体积',s.mesh.health.closed?fmt(s.mesh.volume/1000,3)+' cm³':'需修复')}
  ${p.items?'':field(s,'scale','等比缩放',.1,2000,.1,'%')}
  <p class="desc">外廓按网格测量，曲面离散后可能与原图有微小差异。网格检查无法排除所有自交、薄壁或装配间隙问题。缩放也改变孔径和配合。</p>
  ${!p.items&&s.check.overflow.length?btn('auto-fit','按平台等比缩放','measure','plain-wide'):''}${badge(s)}
  <div class="source-confirm">${btn('dismiss','确认尺寸','','primary')}</div>`;
}
function challenge(s){
 const a=s.poses[0],b=s.poses[2],same=Math.abs(a.area-b.area)<.05;
 const correct=same?'tie':a.area<b.area?'base':'front';
 return `<h3>保持设备和尺寸不变，哪个方向的悬垂投影更小？</h3>
  <p>想象第一个悬空的截面出现在哪里，再想想它下面有没有材料接住。</p>
  <div class="segment">${[['base','A 底面朝下'],['front','B 正面朝下'],['tie','两者相近']].map(([id,t])=>tab('answer',t,s.answer===id,`data-id="${id}"`)).join('')}</div>
  ${s.answer?note((s.answer===correct?'判断正确。':'再看一下朝下的面。')+` A 的悬垂投影 ${fmt(a.area)} mm²、接触 ${fmt(a.contact)} mm²。B 对应 ${fmt(b.area)} mm² 和 ${fmt(b.contact)} mm²。悬垂更少不一定更稳。`,s.answer===correct?'good':'warn')+
   '<p>再试一次。比较两个方向的孔轴与层面的关系，判断哪种更方便拆支撑。用相同参数分别切片，核对时间、用料和孔顶路径。</p>'+btn('challenge-check','看悬垂位置','eye','primary'):''}`;
}
function savedComparison(s){
 const r=recordFor(s),a=s.pin,b=comparisonRows(r);
 return `<table><thead><tr><th>比较项</th><th>已保存</th><th>当前</th></tr></thead><tbody>
   ${comparisonRows(a).map(([label,val],i)=>`<tr class="${val!==b[i][1]?'diff':''}"><td>${label}</td><td>${esc(val)}</td><td>${esc(b[i][1])}</td></tr>`).join('')}
   <tr><td>切片用料</td><td>${a.slice?.grams??'—'} g</td><td>${r.slice?.grams??'—'} g</td></tr>
   <tr><td>切片时长</td><td>${esc(a.slice?.time||'—')}</td><td>${esc(r.slice?.time||'—')}</td></tr>
   </tbody></table><p class="desc">切片数据应在相同切片器与预设下比较。外部文件独立显示。</p>
   <div class="file-actions">${btn('pin','更新对比起点','pin','plain-wide')}${btn('restore','恢复已保存的参数','reset','primary')}</div>`;
}

function fitIntro(s){
 const d=s.part.assembly==='pulley'||s.part.specimen===8?8:6;
 return `<p>先打印一块试板和一根销轴。四个孔用凹点数量区分，与孔对应的单边径向间隙依次为 0.20、0.30、0.35、0.40 mm。</p>
   <div class="file-actions">${[6,8].map(n=>btn('specimen',n===6?'Ø6 · 合页':'Ø8 · 滑轮','measure',n===d?'primary':'plain-wide',`data-dia="${n}"`)).join('')}</div>
   ${note('将沿用当前设备、耗材、喷嘴和层高。按原大、竖孔、无支撑准备。实测结果仅用于同材料、朝向和工艺的试配参考。')}
   <p>打印后从大孔开始试插。先清掉首层毛边，不要用力压入。测量轴外径与孔内径，观察孔口是否椭圆或缩径。</p>`;
}
function trial(s){
 const d=s.part.specimen,r=specimenLog(d,s.trial.axis,s.trial.holes,s.trial.feel);
 return `<p><b>${referenceText(d,s.part.reference)}</b>　从 4 个凹点试到 1 个凹点。单边径向间隙 =（孔径 − 轴径）÷ 2。负值提示可能干涉，孔轴椭圆或表面粗糙也会影响结果。</p>
 <label class="field"><span>销轴外径 · 名义 Ø${d}</span><div><input type="number" step=".01" min=".01" max="20" placeholder="输入实测轴径" data-test-axis value="${r.actualPin??''}" inputmode="decimal"><small>mm</small></div></label>
 <small data-axis-delta></small>
 <div class="fit-record">
 ${r.slots.map((q,i)=>`<div class="${i===referenceIndex(d,s.part.reference)?'match-fit':''}"><span><b>${q.dots} 个凹点</b>　Ø${q.diameter.toFixed(2)}<small>名义单边 ${q.gap.toFixed(2)} mm</small><small data-hole-delta="${i}"></small></span>
  <label class="field"><div><input type="number" step=".01" min=".01" max="20" aria-label="${q.dots} 个凹点实测孔径" data-hole="${i}" placeholder="实测孔径" value="${q.measured??''}" inputmode="decimal"><small>mm</small></div></label>
  <select aria-label="${q.dots} 个凹点试插结果" data-feel="${i}">${feelOptions.map(x=>`<option value="${x}" ${q.feel===x?'selected':''}>${x||'试插结果'}</option>`).join('')}</select>
  <output data-gap="${i}"></output></div>`).reverse().join('')}
 </div>
 <div class="apply-result"><span>选用单边间隙，生成对应的${d===6?'合页':'滑轮'}整盘</span>
   <div class="fit-options">${clearances.map((v,i)=>`<button type="button" data-action="fit-option" data-gap="${v}" aria-pressed="${i===referenceIndex(d,s.part.reference)}"><b>${v.toFixed(2)} mm</b><small>${i+1} 个凹点</small></button>`).reverse().join('')}</div></div>
 <p data-trial-status role="status" class="desc"></p>
 <p class="desc">蓝底行对应${d===6?'合页轴套':'滑轮轴孔'}。试板的孔轴垂直于平台。横放的孔还受顶部下垂影响，不能直接套用本次结果。更改材料和工艺后应重新试打。</p>
 <div class="source-links"><a download="试板-Ø${d}.step" href="./specimens/${d}-plate.step">试板 STEP ${icon('download',14)}</a><a download="销轴-Ø${d}.step" href="./specimens/${d}-pin.step">销轴 STEP ${icon('download',14)}</a></div>
 <div class="file-actions">${btn('fits','更换轴径','measure','plain-wide')}${btn('trial-save','下载记录 CSV','download','primary')}</div>`;
}
