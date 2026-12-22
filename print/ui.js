import {chapterLink} from '../reading/chapter-entry.js';
import {icon,logo} from './icons.js';
import {devices,materials,supportNames,fmt,formatTime,formatSize} from './profiles.js';
import {escapeText as esc} from './files.js';
import {pathColors,pathLabels} from './toolpath.js';
import {referenceText} from './observations.js';
import {slots} from './fit.js';
import {layerZ} from './scene.js';

export const steps=['准备','支撑','切片','导出'];
export const modes={solid:['实体','cube'],risk:['悬垂','angle'],support:['支撑','support'],layers:['分层','layers'],paths:['路径','isom']};
export const swatches={blue:'#3375ed',teal:'#079d98',amber:'#f9891f',graphite:'#495669',white:'#f4f4f6'};
export const swatchNames={blue:'钴蓝',teal:'青绿',amber:'橙黄',graphite:'石墨',white:'象牙白'};
export const btn=(a,t,ic='',cls='',attr='')=>`<button type="button" data-action="${a}" class="${cls}" ${attr}>${ic?icon(ic):''}${t}</button>`;
export const glyph=(act,ic,cap,cls='',attr='')=>btn(act,'',ic,'glyph '+cls,`aria-label="${cap}" title="${cap}" ${attr}`);
export const link=(url,title)=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${title}${icon('external',13)}</a>`;
export const row=(label,output)=>`<div class="kv"><span>${label}</span><strong>${output}</strong></div>`;
export const tab=(action,label,active,attrs='')=>btn(action,label,'',active?'chosen':'',`aria-pressed="${active}" ${attrs}`);
export const option=(s,k,value,label)=>tab('set',label,s.cfg[k]===value,`data-field="${k}" data-value="${value}"`);
export const field=(s,k,label,min,max,step=1,unit='')=>`<label class="field"><span>${label}</span><div><input type="number" inputmode="decimal" min="${min}" max="${max}" step="${step}" value="${s.cfg[k]}" data-edit="${k}" aria-label="${label}"><small>${unit}</small></div></label>`;
export const group=(title,body,extra='')=>`<section class="pg"><div class="pg-title"><h3>${title}</h3>${extra}</div>${body}</section>`;
export const note=(text,tone='')=>`<div class="note ${tone}">${icon(tone==='good'?'check':tone?'warning':'info',16)}<span>${text}</span></div>`;
export const flow=(mode,label)=>btn('desk',label,'','',`data-desk="${mode}"`);
export const sourceTag=p=>p.id==='file'?'本地文件':p.id==='modified'?p.figure.split(' · ')[0]+' · '+(p.trial==='after'?'待确认':p.trial==='before'?'未切除':'改参副本'):p.figure.split(' · ')[0];
export const badge=s=>s.check.errors.length?note(esc(s.check.errors[0]),'bad'):s.check.warnings.length?note(esc(s.check.warnings[0]),'warn'):'';
export const shell=()=>`
 <header class="pl-header">
  <div class="pl-logo">${logo}<strong>现代机械制图</strong>${chapterLink}</div>
  <nav class="pl-nav" aria-label="课程导航">
    ${flow('lab','投影基础')}${flow('compound','组合体')}${flow('explore','模型与三视图')}
    ${btn('home','3D 打印','','current','aria-current="page"')}
    ${flow('assembly','装配实验')}${flow('quiz','空间练习')}
  </nav>
  <div class="pl-actions">${btn('drawings','对比三视图','views','compact-compare')}${btn('cases','课堂演示','layers','case-entry')}${glyph('help','help','使用指南')}${btn('ai','AI 助教','ai','pl-assist')}${btn('navigation','课程','grid','compact-nav')}</div>
 </header>
 <div class="pl-body">
  <main class="pl-stage">
    <div class="pl-scene">
      <svg data-dims width="100%" height="100%" aria-hidden="true"></svg>
      <svg data-cube viewBox="0 0 88 88" aria-label="点击方位切换观察方向"></svg>
      <svg data-axis viewBox="0 0 84 84" aria-hidden="true"></svg><div data-scale-bar></div>
      <div class="view-tools"></div><div data-legend></div><div data-join></div>
      <div class="working" role="status" hidden>正在读取零件…</div>
    </div>
    <div class="pl-stage-top">
      <div class="subject"></div><div class="view-modes" aria-label="切换观察内容"></div>
      <div class="stage-actions">${btn('import','导入','upload','soft-btn')}${glyph('expand','full','专注观察')}</div>
    </div>
    <div class="pl-dock"></div>
  </main>
  <aside class="pl-inspector" aria-label="打印流程">
    <nav class="pl-steps" aria-label="打印步骤"></nav><div class="pl-scroll"></div><div class="pl-next"></div>
  </aside>
 </div>
 <footer class="pl-status"></footer>
 <dialog class="pl-dialog"><header><h2></h2>${glyph('dismiss','close','关闭')}</header><div class="dialog-main"></div></dialog>
 <div role="status" aria-live="polite" class="pl-toast" hidden></div>
 <input type="file" hidden id="pl-model-file" accept=".obj,.stl,.step,.stp,.glb,.gltf,.3mf">
 <input type="file" hidden id="pl-path-file" accept=".gcode,.gco,.gcode.3mf,.3mf">
 <input type="file" hidden id="pl-plan-file" accept=".json">`;
export function titleFor(s){
 const p=s.part,lesson=document.documentElement.classList.contains('lesson-active');
 const title=lesson?(p.specimen?'Ø6 孔轴试样':'合页 · 整盘'):p.name;
 return `<div class="eyebrow">${esc(sourceTag(p))}<i></i>${s.mode==='paths'?(s.paths.recorded?'预录路径':s.paths.local?'本机通用路径':'外部路径 · 未核对匹配'):(p.items?'整盘外廓　':'')+esc(formatSize(s.mesh.size))}</div>
  <h1>${btn(lesson?'source':'library',`<span>${esc(!lesson&&s.mode==='paths'&&!s.paths.local?s.paths.summary.label:title)}</span>${lesson?'':icon('down',19)}`,'','',`title="${lesson?'尺寸依据':'更换零件'}" aria-haspopup="dialog"`)}</h1>
  <div class="subject-links">${btn('library','换零件','grid','swap')}${s.previous&&p.specimen?btn('previous','回原件','back'):btn('drawings',p.before?'对比三视图':'三视图','views')}${btn('source',p.adaptation?'打印副本':p.id==='file'?'单位与比例':'尺寸依据','info')}</div>`;
}
export const modeBar=s=>Object.entries(modes).filter(([key])=>key!=='paths'||s.paths).map(([key,[label,ic]])=>
  tab('view-mode',icon(ic,16)+label,key===s.mode,`data-modekey="${key}"`)).join('');
export const viewTools=s=>glyph('fit','home','复位视角')+glyph('fit-plate','isom','查看整个平台')+'<i></i>'+
  glyph('in','zoomIn','放大')+glyph('out','zoomOut','缩小')+'<i></i>'+
  (!['paths','layers'].includes(s.mode)?glyph('dims','ruler','外廓尺寸',s.dims?'chosen':'',`aria-pressed="${s.dims}"`):glyph('top','views','俯视截面'))+
  glyph('xray','eye','透视内部',s.xray?'chosen':'',`aria-pressed="${s.xray}"`)+
  btn('color',`<i style="background:${swatches[s.color]}"></i>`,'','glyph color-dot','title="更换示意颜色" aria-label="更换示意颜色"');
export function legend(s){
 if(s.brush)return `<div class="legend-text">点击悬垂面${s.brush==='add'?'增加':'屏蔽'}支撑　${btn('brush-end','完成')}</div>`;
 const items=s.mode==='paths'?pathLabels.map((t,i)=>[pathColors[i],t]).filter((_,i)=>s.showKinds[i]&&s.paths.summary.kindCounts[i]):
  s.mode==='layers'?[[swatches[s.color],'轮廓'],['#10a4a8','填充示意'],...(s.cfg.support==='off'?[]:[['#ed8936','支撑示意']])]:
  s.mode==='risk'?[['#ff7838',`悬垂面 · 与水平面夹角小于 ${s.cfg.threshold}°`]]:
  s.mode==='support'&&s.overlay&&s.paths?.local?[...[2,3].filter(i=>s.paths.summary.kindCounts[i]).map(i=>[pathColors[i],i===2?'切片支撑':'底边等']),...(s.showRisk?[['#ff6633','悬垂面']]:[])]:
  s.mode==='support'?[['#ed8936',s.cfg.support==='off'?'支撑已关闭':supportNames[s.cfg.support]+'支撑示意'],...(s.showRisk?[['#ff6633','悬垂面']]:[])]:[];
 return items.map(([color,t])=>`<span><i style="background:${color}"></i>${t}</span>`).join('');
}
export const stepNav=s=>steps.map((label,i)=>btn('step',`<b>${i+1}</b>${label}`,'',s.step===i?'now':s.step>i?'past':'',`data-i="${i}" ${s.step===i?'aria-current="step"':''}`)).join('');
export function statusBar(s){
 const demo=s.mode==='support'&&!s.overlay;
 const path=!demo&&(s.mode==='paths'||s.paths?.local)&&s.paths?.summary;
 const numbers=path?`<span>${s.paths.recorded?'PrusaSlicer 预录':s.paths.local?'PrusaSlicer 通用切片':'外部路径'}</span> ${icon('layers',14)} ${path.layers} 个高度　
  ${icon('weight',14)} ${path.grams!=null?fmt(path.grams,2)+' g':'—'}　${icon('time',14)} ${esc(path.time||'—')}`:null;
 const msg=s.check.errors.length?'需调整 '+s.check.errors.length+' 项':s.check.warnings.length?'有 '+s.check.warnings.length+' 项提醒':'外廓在成型范围内';
 return `<div class="status-one ${s.check.errors.length?'error':s.check.warnings.length?'caution':''}"><i></i>${msg}</div>
    ${btn('summary',`<span>${devices[s.cfg.device].name}</span><i></i>${materials[s.cfg.material].name}<i></i>${s.cfg.layer.toFixed(2)} mm<i></i>${supportNames[s.cfg.support]}支撑`)}
    <span class="spacer"></span>
    ${btn('estimates',numbers||`<span>${demo?'支撑示意 · 粗估':'几何估算'}</span> ${icon('layers',14)} ${s.metrics.layers} 层　${icon('weight',14)} ${s.mesh.health.closed?fmt(s.metrics.grams)+' g':'—'}　${icon('time',14)} 切片后查看`)}
    <span class="attribution">大连交通大学 · 赵诗宇</span>`;
}
export function dock(s){
 if(['layers','paths'].includes(s.mode)){
   const path=s.mode==='paths',max=s.byLine?s.paths.layers[s.layer-1].order.length:path?s.paths.layers.length:s.metrics.layers;
   return `<div class="playback${path?' has-path':''}">
    <div class="play-row"><span class="measure-title">${icon('layers',17)}${s.byLine?'挤出顺序':path?'挤出路径':'分层预览'}</span>
    ${s.byLine?`<span class="height-count">高度 ${s.layer}/${s.paths.layers.length}</span>`:''}<span data-level></span><span class="spacer"></span>${path?btn('by-line',s.byLine?'按层看':'逐线看','',s.byLine?'mini active-line':'mini','aria-pressed="'+s.byLine+'" title="在当前高度按顺序播放挤出段"'):''}${btn('single',s.single?'累积显示':'只看单层','','mini')}${btn('rate',s.rate+'×','','mini rate')}</div>
    <div class="range-row">${glyph('play',s.playing?'pause':'play',s.playing?'暂停':'播放','play')}
    ${glyph('layer-prev','prev',s.byLine?'上一段':'上一层')}<input aria-label="${s.byLine?'当前挤出段':'当前层'}" type="range" min="1" max="${max}" value="${s.layer}" id="pl-level">
    ${glyph('layer-next','skip',s.byLine?'下一段':'下一层')}<label class="level-value">${s.byLine?'段 ':''}<input aria-label="${s.byLine?'跳到挤出段':path?'跳到挤出高度序号':'跳到层'}" id="pl-layer-number" type="number" min="1" max="${max}" value="${s.layer}"> / ${max}</label></div>
   </div>`;
 }
 if(s.part.specimen){
    return `<div class="fit-dock">
      <div>${btn('fits','Ø'+s.part.specimen+' 孔轴试样 '+icon('down',14),'','dock-heading')}
      <span>${referenceText(s.part.specimen,slots(s.part.specimen)[s.activeHole]?.gap)}</span>${btn('trial','试配记录','measure','mini')}</div>
      <div>${slots(s.part.specimen).map((q,i)=>tab('hole',`<small>${'●'.repeat(q.dots)}</small><b>${q.gap.toFixed(2)}</b>`,s.activeHole===i,`data-i="${i}" aria-label="${q.dots} 个凹点，单边间隙 ${q.gap.toFixed(2)} mm"`)).join('')}</div>
    </div>`;
 }
 if(s.part.items)return `<div class="tray-dock">
   <div class="inline-row">${btn('source','分件尺寸 '+icon('down',14),'','dock-heading')}<span class="spacer"></span>${btn('spin','旋转 90°','rotate','mini')}${btn('desk','回到装配','back','mini','data-desk="assembly"')}</div>
   <div class="tray-names">${s.part.items.map(item=>`<span>${esc(item.name)}</span>`).join('')}</div></div>`;
 const a=s.poses[0],b=s.poses.find(p=>p.id===(s.cfg.pose==='base'?'front':s.cfg.pose));
 const max=Math.max(a.area,a.contact,b.area,b.contact,1);
 const meter=(n,label)=>`<span class="ab-bar" aria-label="${label} ${fmt(n,1)} 平方毫米"><b>${fmt(n,n<10?1:0)}</b><i><em style="width:${100*n/max}%"></em></i></span>`;
 const pose=(p,letter)=>tab('set',`<span class="ab-label"><strong>${letter}</strong>${p.label}</span>${meter(p.area,'悬垂投影')}${meter(p.contact,'平面接触')}`,p.id===s.cfg.pose,`data-field="pose" data-value="${p.id}"`);
 return `<div class="compare-dock">
    <div class="compare-keys"><span>${btn('poses','摆放对比'+icon('down',14),'','dock-heading')}${glyph('challenge','help','课堂挑战')}</span>
    <span>悬垂投影 <small>${s.cfg.threshold}° · mm²</small></span><span>平面接触 <small>mm²</small></span></div>
    ${pose(a,'A')}${pose(b,b.id==='front'?'B':String.fromCharCode(67+['back','right','left','flip'].indexOf(b.id)))}
 </div>`;
}
export const levelText=s=>s.byLine
 ? `Z = ${fmt(layerZ(s),3)} mm · ${pathLabels[s.paths.layers[s.layer-1].order[s.line-1]]}<small> · 第 ${s.line} 段</small>`
 : s.mode==='paths'
 ? `<small>第 ${s.layer} 个</small> Z = ${Number.isInteger(layerZ(s))?layerZ(s).toFixed(1):fmt(layerZ(s),3)} mm ${s.paths.local?'<small>· 约在模型第 '+Math.min(s.metrics.layers,Math.max(1,Math.ceil(layerZ(s)/s.cfg.layer-1e-6)))+' 层</small>':''}`
 : `<small>层顶</small> Z = ${Math.min(s.mesh.size[2],s.layer*s.cfg.layer).toFixed(2)} mm <small>· 层中截面 ${fmt(layerZ(s),3)} mm</small>`;
