import {plans} from '../reading/bracket.js';
import {specimenLog,specimenCsv} from './fit.js';
import {stepPath} from '../assembly/dimensions.js';
import {normal,prepareMesh} from './geometry.js';
import {brands,devices,materials,surfaces,supportNames,formatSize,formatTime,fmt} from './profiles.js';
import {POSES} from './geometry.js';
import {archiveEntries} from './archive.js';
import {zipSync,strToU8,strFromU8,unzlibSync} from 'three/addons/libs/fflate.module.js';
import catalog from '../textbook-mechanical-contract.json' with { type:'json' };

export const examples=['textbook51','textbook55','textbook56','textbookFlange','textbookKeyedShaft',
  'textbookValveAdapter','textbookObliqueCylinder','textbookSlotCylinder'].map(id=>catalog.models.find(d=>d.id===id)).concat(plans);
export const escapeText=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function partFromSource(entry,source){
  const {renderMesh:{faces},projections,facts}=source;
  if(!facts?.passed || facts.solidCount!==1) throw new Error('实体校核未通过，请返回制图检查。');
  const mesh=prepareMesh(faces.vertices,faces.triangles);
  return {...entry,mesh,projections,facts,unit:1,adaptation:facts.printAdaptation||''};
}
const cache=new Map();
export function getExample(id){
  const entry=examples.find(d=>d.id===id);
  if(!entry) return Promise.reject(new Error('没有找到该教材模型。'));
  if(!cache.has(id))cache.set(id,fetch(new URL('./parts/'+id+'.bin',document.baseURI))
    .then(async res=>{
      if(!res.ok) throw new Error('请重新构建网页，以载入教材零件。');
      const data=JSON.parse(strFromU8(unzlibSync(new Uint8Array(await res.arrayBuffer()))));
      return partFromSource(entry,data);
    }).catch(err=>{cache.delete(id);throw err;}));
  return cache.get(id);
}

export function stlBytes(mesh){
  const {v,t}=mesh;
  const bytes=new Uint8Array(84+t.length/3*50);
  const data=new DataView(bytes.buffer);
  bytes.set(strToU8('Mechanical Drawing Lab | millimeters | Z up | geometry only'));
  data.setUint32(80,t.length/3,true);
  let at=84;
  for(let i=0;i<t.length;i+=3){
    const a=t[i]*3,b=t[i+1]*3,c=t[i+2]*3;
    const n=normal(v,a,b,c),len=Math.hypot(...n)||1;
    for(const x of n){data.setFloat32(at,x/len,true);at+=4;}
    for(const j of [a,b,c])for(let k=0;k<3;k++){data.setFloat32(at,v[j+k],true);at+=4;}
    at+=2;
  }
  return bytes;
}

export function threeMF(mesh,name,bed=[200,200,200],items){
  const {v,t}=mesh;
  const xml=['<?xml version="1.0" encoding="UTF-8"?>',
    '<model unit="millimeter" xml:lang="zh-CN" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">',
    '<metadata name="Application">Mechanical Drawing Lab</metadata>','<resources>'];
  const objects=items||[{name,start:0,offset:0,vertices:v.length/3,faces:t.length/3}];
  const builds=[];
  for(const [index,item] of objects.entries()){
    const {start,offset,vertices,faces}=item,id=index+1;
    // Flattened mesh keeps face order under every approved pose and spin.
    // Store each independent body in bed-local coordinates.
    xml.push(`<object id="${id}" type="model" name="${escapeText(item.name)}"><mesh><vertices>`);
    for(let i=3*start;i<3*(start+vertices);i+=3)xml.push(`<vertex x="${v[i]}" y="${v[i+1]}" z="${v[i+2]}"/>`);
    xml.push('</vertices><triangles>');
    for(let i=3*offset;i<3*(offset+faces);i+=3){
      const a=t[i]-start,b=t[i+1]-start,c=t[i+2]-start;
      if(Math.min(a,b,c)<0||Math.max(a,b,c)>=vertices)throw new Error('分件三角面索引越界，请重新加载模型。');
      xml.push(`<triangle v1="${a}" v2="${b}" v3="${c}"/>`);
    }
    xml.push('</triangles></mesh></object>');
    builds.push(`<item objectid="${id}" transform="1 0 0 0 1 0 0 0 1 ${bed[0]/2} ${bed[1]/2} 0"/>`);
  }
  xml.push('</resources><build>',...builds,'</build></model>');
  return zipSync({
    '[Content_Types].xml':strToU8('<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'),
    '_rels/.rels':strToU8('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'),
    '3D/3dmodel.model':strToU8(xml.join(''))
  },{level:5});
}

export function recordFor(s) {
  const {part,mesh,cfg,faces,support,metrics,check}=s;
  const d=devices[cfg.device],m=materials[cfg.material];
  return {
    format:'mechanical-print-lab/1', model:part.name, id:part.id, drawing:part.figure,
    sourceKey:part.key, sourceUnitMm:cfg.unit, component:part.component, radialClearanceMm:part.gap, objects:part.items?.map(({id,name,size,pose,note})=>({id,name,size,pose,note})), assembly:part.assembly, spinDegrees:90*cfg.spin, poseAxes:POSES.find(p=>p.id===cfg.pose).axes,
    dimensionalBasis:part.dimensionStatus, printAdaptation:part.adaptation, sizeMm:mesh.size,
    sourceParameters:part.parametersUsed, device:d.name, brand:brands[d.brand].name,
    material:m.product, settings:cfg, estimated:metrics,
    pose:POSES.find(p=>p.id===cfg.pose).label,
    overhangProjectedMm2:faces.area,plateContactMm2:faces.footprint,
    supportPreviewCount:cfg.support==='off'?0:support.columns.length,health:mesh.health,checks:check,
    slice:s.paths?{...s.paths.summary,source:s.paths.recorded?'教学预录切片':s.paths.local?'本机通用切片':'外部文件，未核对匹配'}:null,
    measuredMm:s.measurements,
    trial:part.specimen?specimenLog(part.specimen,s.trial?.axis,s.trial?.holes,s.trial?.feel):undefined,
    scope:'仅供教具试制。基础 3MF / STL 只含摆放后的几何。另在目标切片器中设置机型、耗材和支撑，复核单位及路径。'
  };
}
export function comparisonRows(info){
  const c=info.settings,d=devices[c.device],e=info.estimated;
  return [
    ['零件',info.model],...(info.radialClearanceMm?[['单边径向间隙',info.radialClearanceMm.toFixed(2)+' mm']]:[]),['摆放',info.pose+' · 平台旋转 '+c.spin*90+'°'],['外廓',formatSize(info.sizeMm)],
    ['设备',info.brand+' '+d.name],['缩放 / 底边',fmt(c.scale)+'% · '+fmt(c.brim)+' mm'],['喷嘴',c.nozzle+' mm'],['材料',info.material],
    ['层高',c.layer.toFixed(2)+' mm'],['估算层数',e.layers+' 层'],['壁圈 / 填充',c.walls+' 圈 · '+c.fill+'%'],
    ['打印板',surfaces[c.surface]],['喷嘴 / 热床',c.temp+' / '+c.plate+' °C'],['参考线速度',c.speed+' mm/s'],
    ['支撑',supportNames[c.support]+(c.support==='off'?'':(c.plateOnly?' · 仅平台':' · 所有表面')+' · '+c.threshold+'°')],
    ['悬垂投影',fmt(info.overhangProjectedMm2)+' mm²'],['平面接触',fmt(info.plateContactMm2)+' mm²'],
    ['估算用料',info.health.closed?fmt(e.grams)+' g · '+fmt(e.filament,2)+' m':'待修复'],
    ['估算时间',info.health.closed?formatTime(e.minutes):'—'],['估算料费',info.health.closed?'¥ '+e.cost.toFixed(2):'—']
  ];
}
export function promptFor(info) {
  const plan=plans.find(p=>p.id===info.id);
  const addition=plan?'第 13 章原始 STEP 体积 '+plan.volume.toFixed(2)+' mm³。示例为板厚 '+plan.t+' mm、孔高 '+plan.h+' mm。请先根据同心圆和板面基准核对孔顶余厚与孔底到板面距离。区分实心件质量和切片耗材。':'';
  const safety='请只做教学分析。先区分模型数据、估算与未知项，不给出未经验证的设备指令或机器代码。';
  return `我正在用《现代机械制图》练习 FDM 打印。请对照附图和参数，解释孔轴与成层方向的关系，指出最值得检查的悬垂、平台接触和拆支撑问题。给出一项可验证的修改，告诉我在 ${brands[devices[info.settings.device].brand].slicer} 的哪一层或哪个视图核对。${safety}${addition}
${comparisonRows(info).map(row=>row.join('  ')).join('\n')}
尺寸依据  ${info.dimensionalBasis}  ${info.printAdaptation||''}
支撑标记  ${info.settings.marks.length} 处。检查结果  ${[...info.checks.errors,...info.checks.warnings].join(' / ')||'几何初筛未发现明显问题，须复核切片'}
${info.slice?'路径来源及切片器摘要  '+JSON.stringify(info.slice):'未提供正式切片数据。'}`;
}
export function reportHTML(s,photo){
  const r=recordFor(s), c=r.settings, d=devices[c.device], b=brands[d.brand];
  const esc=escapeText;
  const lines=comparisonRows(r).map(([k,v])=>`<div><span>${k}</span><b>${esc(v)}</b></div>`).join('');
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${esc(r.model)} · 试制工艺单</title><style>
  *{box-sizing:border-box}body{font:14px/1.65 "Microsoft YaHei",sans-serif;color:#182a42;margin:auto;padding:24px;max-width:990px}h1,h2,p{margin:6px 0}h2{font-size:16px;margin-top:20px}header{color:#235ee7;font-weight:bold;border-bottom:2px solid;padding-bottom:8px}section{display:grid;grid-template-columns:1fr 1fr;gap:22px;margin:16px 0}img{display:block;width:100%;max-height:370px;object-fit:contain;background:#eff3f8}aside{display:grid;grid-template-columns:1fr 1fr;gap:0 12px}aside div{display:flex;flex-direction:column;padding:4px 0;border-top:1px solid #d9e1eb}span,footer{font-size:12px;color:#526982}button{float:right}ol{padding-left:20px}small{overflow-wrap:anywhere}a{color:#235ee7}footer{margin-top:18px}
  @media(max-width:650px){section{grid-template-columns:1fr}}@media print{button{display:none}body{padding:0;font-size:12px}@page{size:A4;margin:12mm}}
  </style><header>现代机械制图　 /　 FDM 教具试制 <button onclick="window.print()">打印或另存 PDF</button></header>
  <h1>${esc(r.model)} · 试制工艺单</h1><p>${esc(r.drawing)}　${esc(r.dimensionalBasis)}　${esc(r.printAdaptation)}</p>
  <section><div><img src="${photo}" alt="当前摆放"><p>${esc(r.scope)}</p>
  ${r.objects?`<h2>分件尺寸 · 初始排盘</h2>${r.objects.map(item=>`<p>${esc(item.name)}　${formatSize(item.size)}<br>${esc(item.note)}</p>`).join('')}<p>外廓间距 14 mm，扣除两侧底边后余 ${fmt(14-2*c.brim,2)} mm。</p>`:''}
  <h2>切片前复核</h2><p>${esc([...r.checks.errors,...r.checks.warnings,...r.checks.notes].join(' ')||'初筛未发现明显问题，仍需检查打印板禁区与实际切片。')}</p>
  <p>等比缩放 ${c.scale}%　Brim ${c.brim} mm　耗材假设 ¥${c.price}/kg</p>
  <p>手绘支撑标记（坐标原点为摆放后外廓底面中心，单位 mm）</p>
  <small>${esc(c.marks.map(m=>(m.add?'加强':'屏蔽')+' ['+[m.x,m.y,m.z].map(x=>fmt(x,2)).join(', ')+'] R'+fmt(m.radius,2)).join(' · ')||'无')}</small>
  ${r.sourceParameters?'<p>例题参数</p><small>'+esc(JSON.stringify(r.sourceParameters))+'</small>':''}
  </div><aside>${lines}</aside></section>
  ${r.slice?'<h2>另附路径数据</h2><p>'+esc(r.slice.source+' · '+r.slice.label+' · '+r.slice.layers+' 个挤出高度 · '+(r.slice.time||'未标注时长')+' · '+(r.slice.grams!=null?r.slice.grams+' g':'未标注质量'))+'</p>':''}
  ${r.trial?'<h2>孔轴试配记录</h2><p>名义轴径 '+r.trial.diameter+' mm，实测 '+(r.trial.actualPin??'未填')+' mm。单边径向间隙为直径差的一半。</p>'+
    r.trial.slots.map(q=>'<p>'+q.dots+' 个凹点 · 孔径 '+q.diameter.toFixed(2)+' mm · 实测孔径 '+(q.measured??'—')+' mm · 实测径向间隙 '+(q.radial??'—')+' mm · '+esc(q.feel||'待试装')+'</p>').join(''):''}
  ${r.measuredMm?.some(Boolean)?'<p>实测外廓（XYZ，mm） '+[0,1,2].map(i=>r.measuredMm[i]??'—').join(' × ')+'</p>':''}
  <h2>转入 ${b.slicer}</h2><ol>${b.steps.map(x=>'<li>'+esc(x)+'</li>').join('')}</ol>
  <p>□ 核对单位和首层　　□ 确认通风与设备防护　　□ 冷却取件和拆支撑　　□ 测量孔径、外廓，记录偏差</p>
  <footer>估算采用等层高、简化外壳与填充体积，不含预热、擦嘴、换料和机型运动限制。悬垂投影按面累加，未扣除可桥接区。<br>
  <a href="${d.url}">设备资料</a>　<a href="${b.supportLink}">支撑说明</a>　${new Date().toLocaleString('zh-CN')}</footer></html>`;
}
export function saveAs(name,bytes,type='application/octet-stream'){
  const file=bytes instanceof Blob?bytes:new Blob([bytes],{type}), href=URL.createObjectURL(file);
  const a=document.createElement('a');a.href=href;a.download=name.replace(/[\\/:*?"<>|\x00-\x1f]/g,'_');
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),60000);
}
// Geometry in the design coordinate frame is kept separate from the posed,
// scaled STL/3MF so the originals can be measured or edited in CAD.
export function designSteps(part){
  if(examples.some(p=>p.id===part.id))return [[part.name,'./parts/'+part.id+'.step']];
  if(part.specimen)return [['四孔试板','./specimens/'+part.specimen+'-plate.step'],
    ['配合销轴','./specimens/'+part.specimen+'-pin.step']];
  if(part.assembly){
    const parts=part.items||[{id:part.component,name:part.name}];
    return parts.map(p=>[p.name,stepPath(part.assembly,p.id,part.gap)]);
  }
  return [];
}
export async function getDesignFiles(part){
  const files=designSteps(part);
  if(!files.length)return {};
  const entries=await Promise.all(files.map(async([name,url])=>{
    const r=await fetch(url);
    if(!r.ok)throw new Error('STEP 原件载入失败，请重新构建或单独导出 3MF。');
    const bytes=new Uint8Array(await r.arrayBuffer());
    if(!strFromU8(bytes.subarray(0,16)).startsWith('ISO-10303-21'))throw new Error('未读到 STEP 原件，请检查构建资源。');
    return ['设计坐标 STEP/'+name+'.step',bytes];
  }));
  return Object.fromEntries(entries);
}
export function packKit(s,photo,originals={}){
  const plan=recordFor(s);
  return zipSync({
    ...originals,
    ...(Object.keys(originals).length?{'设计坐标 STEP/使用说明.txt':strToU8('本文件夹使用教具建模坐标，尺寸为毫米，未应用网页打印缩放和落板姿态。多件套保留装配位置，导入同一文档可对照配合。打样请打开外层的排盘 3MF，按工艺单在目标软件中重新切片。')}:{}),
    'part.3mf':threeMF(s.mesh,s.part.name,devices[s.cfg.device].bed,s.part.items),'part-mm.stl':stlBytes(s.mesh),
    '工艺单.html':strToU8(reportHTML(s,photo)),
    '方案.json':strToU8(JSON.stringify(plan,null,2)),
    ...(plan.trial?{'孔轴试配.csv':strToU8(specimenCsv(plan))}:{}),
    '读图与支撑复核.txt':strToU8(promptFor(plan))
  },{level:5});
}
export function unpackGcode(bytes){
  const files=archiveEntries(bytes).filter(f=>/^(Metadata\/)?[^/]+\.gcode$/i.test(f.name));
  if(!files.length)throw new Error('未找到可读路径，请导入已切片的单盘 .gcode.3mf 或文本 G-code。');
  if(files.length>1)throw new Error('请只导出一块打印板的 G-code。');
  if(files[0].size>48*1024*1024)throw new Error('压缩包内路径超过 48 MB。');
  return strFromU8(files[0].read());
}
