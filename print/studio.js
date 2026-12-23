import {sceneURL} from '../reading/chapter-link.js';
import './drawing-sheet.css';
import {shell,modeBar,viewTools,titleFor,legend,stepNav,statusBar,dock,levelText,btn} from './ui.js';
import {recordedConfig,recordedSource,loadRecording,hingeRecording} from './cases.js';
import {modelId,clearances} from '../assembly/dimensions.js';
import {updateControls,showScrollHint} from './controls.js';
import {inspector,nextBar} from './inspector.js';
import {dialogs,drawingSvg} from './dialogs.js';
import {icon} from './icons.js';
import {createScene} from './scene.js';
import {makeThumbnailRenderer} from './surface.js';
import {orient,assessFaces,previewSpacing,supportMap,comparePoses} from './geometry.js';
import {devices,defaults,updateProfile,estimate,maxScale,checks,fmt} from './profiles.js';
import {acceptSelection,importPart,validateRecord,meshKey} from './transfer.js';
import {examples,getExample,recordFor,stlBytes,threeMF,reportHTML,packKit,getDesignFiles,saveAs,unpackGcode} from './files.js';
import {loadTrial,observations,renderTrial,saveTrial,referenceIndex} from './observations.js';
import {specimenCsv} from './fit.js';
import {parseToolpath} from './toolpath.js';
import {AI_SHARED_DEFAULT,AIEditError,requestEditPlan} from '../ai-edit-protocol.js';

const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const fresh=()=>structuredClone(defaults);
const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));

export function createPrintLab(root,drawing){
  root.innerHTML=shell();
  const $=sel=>root.querySelector(sel),panel=$('.pl-scroll'),modal=$('dialog'),sceneHost=$('.pl-scene');
  showScrollHint(panel);
  let editing=false;
  const s={cfg:fresh(),part:null,step:0,mode:'solid',layer:1,thumbs:{},measurements:[],paths:null,
    byLine:false,line:1,single:false,showRisk:false,overlay:false,showKinds:[true,true,true,true],dims:true,xray:false,brush:null,color:'blue',
    rate:1,fold:{},cap:{},playing:false,showJoin:false,pin:null};
  let waitId=0,job=0,timer,animation,modalKey='',preview='',pending,thumbsStarted=false;
  const notice=(msg)=>{
    const toast=$('.pl-toast');toast.hidden=false;toast.textContent=msg;
    clearTimeout(timer);timer=setTimeout(()=>toast.hidden=true,4600);
  };
  const viewport=createScene(sceneHost,{mark:mark=>{
    if(!mark)return notice('请点击有空间的朝下面，可先退出标记，转到底面再点。');
    if(s.cfg.marks.length>=100)return notice('最多 100 个标记，请撤销部分标记。');
    setField('marks',[...s.cfg.marks,mark]);
  },onCamera:isBed=>root.classList.toggle('is-bed',isBed)});
  const maxLayer=()=>s.mode==='paths'&&s.paths?s.paths.layers.length:s.metrics.layers;
  const end=()=>s.byLine?s.paths.layers[s.layer-1].order.length:maxLayer();
  const nowAt=()=>s.byLine?s.line:s.layer;
  function levels(){
    const slider=$('#pl-level');if(!slider)return;
    slider.value=nowAt();
    slider.style.setProperty('--p',(nowAt()-1)/Math.max(1,end()-1)*100+'%');
    $('#pl-layer-number').value=nowAt();$('[data-level]').innerHTML=levelText(s);
  }
  function stop(){
    if(animation)cancelAnimationFrame(animation);
    animation=0;s.playing=false;
    const play=$('[data-action="play"]');
    if(play){play.innerHTML=icon('play');play.title='播放';play.setAttribute('aria-label','播放');}
  }
  function seek(to,manual=true){
    if(manual)stop();
    s[s.byLine?'line':'layer']=clamp(Math.round(to||1),1,end());levels();viewport.refreshLayers();
  }
  function play(){
    if(s.playing)return stop();
    if(!['paths','layers'].includes(s.mode))view('layers');
    if(nowAt()>=end())seek(1);
    s.playing=true;
    const b=$('[data-action=play]');b.innerHTML=icon('pause');b.title='暂停';b.setAttribute('aria-label','暂停');
    let last=performance.now();
    function tick(now){
      if(!s.playing)return;
      if(s.byLine){
        const dt=Math.max(16,Math.min(220,12000/end()/s.rate));
        if(now-last>=dt){
          seek(s.line+Math.max(1,Math.round(end()*s.rate*Math.min(now-last,120)/12000)),false);
          last=now;
        }
      }else if(now-last>=Math.max(s.mode==='paths'?80:40,95/s.rate)){
        const skip=Math.max(1,Math.round(maxLayer()*s.rate/170));
        seek(s.layer+skip,false);last=now;
      }
      if(nowAt()>=end())return stop();
      animation=requestAnimationFrame(tick);
    }
    animation=requestAnimationFrame(tick);
  }
  function cancel(){
    job++;pending?.abort();pending=null;s.busy=false;
  }
  function compute(newMesh=true){
    const c=s.cfg,d=devices[c.device];
    if(newMesh)s.mesh=orient(s.part.mesh,c.pose,c.scale*c.unit/100,c.spin);
    s.faces=assessFaces(s.mesh,c.threshold);
    s.poses=comparePoses(s.part.mesh,{...c,scale:c.scale*c.unit},d.bed.map((v,i)=>v-(i<2?2*c.brim:0)));
    s.support=supportMap(s.mesh,s.faces,{plateOnly:c.plateOnly,marks:c.marks,
      spacing:previewSpacing(s.mesh,c.nozzle,!!s.part.items),gap:c.layer});
    s.metrics=estimate(s.mesh,s.faces,s.support,c);
    s.check=checks(s.mesh,s.faces,s.support,c);
    if(s.part.id==='textbook13C'){
      s.check.warnings.unshift(`方案 C 的孔顶余厚和孔底到板面的距离均为 1 mm。缩放后约 ${(c.scale/100).toFixed(2)} mm。点“尺寸依据”看位置，切片时检查两处路径。`);
    }
    if(s.part.items){
      s.check.warnings=s.check.warnings.filter(m=>!m.startsWith('网格含 '+s.part.items.length+' 个独立壳体'));
      if(c.scale!==100||c.pose!=='base')s.check.errors.push('多件排盘需保持原大和指定方向。');
      if(c.brim>=7)s.check.errors.push('零件最小间距为 14 mm，双侧底边将接触。请将底边调到 7 mm 以下。');
    }
    s.layer=clamp(s.layer,1,maxLayer());
  }
  function display({refit=false,top=false,partial=false}={}){
    stop();
    if(!s.part)return;
    const scroll=top?0:panel.scrollTop;
    const focused=document.activeElement;
    const inputKey=focused?.getAttribute('data-edit');
    const actionKey=focused?.dataset.action;
    const match=el=>['action','field','value','i','modekey','view'].every(k=>el.dataset[k]===focused.dataset[k]);
    const oldFocus=focused?.matches(':focus-visible')&&root.contains(focused);
    root.dataset.view=s.mode;root.dataset.stage=s.step;
    root.classList.toggle('trial-copy',!!s.part.trial);
    root.classList.toggle('with-trial-paper',!!s.part.before);
    $('.pl-nav [data-desk=compound]').textContent=s.part.trial?'回组合体':'组合体';
    root.classList.toggle('brushing',!!s.brush);
    $('.subject').innerHTML=titleFor(s);
    $('.view-modes').innerHTML=modeBar(s);
    $('.view-tools').innerHTML=viewTools(s);
    $('[data-legend]').innerHTML=legend(s);
    $('[data-join]').innerHTML=s.showJoin?btn('join-off','橙色为肋顶延长区 · 关闭','close'):'';
    $('.pl-dock').innerHTML=dock(s);levels();
    if(!partial){
      $('.pl-steps').innerHTML=stepNav(s);updateControls(panel,inspector(s),editing);
      $('.pl-next').innerHTML=nextBar(s);panel.scrollTop=scroll;
    }
    $('.pl-status').innerHTML=statusBar(s);
    if(oldFocus&&!modal.open&&!editing&&!partial){
      const el=inputKey?panel.querySelector('[data-edit="'+inputKey+'"]'):actionKey?[...root.querySelectorAll('[data-action]')].find(match):null;
      el?.focus({preventScroll:true});
    }
    viewport.update(s,{refit});
    if(!partial&&root.dataset.course)root.dispatchEvent(new Event('lessonstate'));
  }
  async function usePart(part,config){
    if(!part.key)part.key=await meshKey(part.mesh);
    if(part.specimen&&!s.part?.specimen&&s.part)s.previous={part:s.part,cfg:structuredClone(s.cfg)};
    if(!part.specimen)s.previous=null;
    s.part=part;s.cfg=config||{...s.cfg,pose:part.defaultPose||'base',spin:0,unit:1,scale:100,marks:[],
      ...(part.specimen?{brim:0,support:'off'}:part.assembly?{brim:part.assembly==='hinge'?4:2,support:'normal',plateOnly:false}:{})};
    s.trial=part.specimen?loadTrial(part.specimen,s.cfg):null;
    s.activeHole=part.specimen?(clearances.includes(part.reference)?clearances.indexOf(part.reference):referenceIndex(part.specimen)):null;
    s.returnCase=null;s.showJoin=false;s.overlay=false;s.paths=null;s.pin=null;s.measurements=[];s.answer=null;
    s.step=0;s.mode='solid';s.brush=null;s.xray=false;s.single=false;s.byLine=false;s.layer=1;
    compute();display({refit:true,top:true});
    if(part.specimen)viewport.fit('test');
    const u=sceneURL();u.searchParams.set('mode','print');
    if(part.id.startsWith('textbook')||part.specimen)u.searchParams.set('model',part.id);
    if(part.assembly)u.searchParams.set('model',modelId(part));
    if(!document.documentElement.classList.contains('lesson-active'))history.replaceState(null,'',u);
  }
  async function loading(get,config){
    stop();cancel();close();const id=++waitId;
    $('.working').hidden=false;root.classList.add('loading');
    try {
      const part=await get();
      if(!part.key)part.key=await meshKey(part.mesh);
      if(id!==waitId)return;
      await usePart(part,config);
    }finally{
      if(id===waitId){$('.working').hidden=true;root.classList.remove('loading');}
    }
  }
  function recordLink(id){
    if(document.documentElement.classList.contains('lesson-active'))return;
    const url=id?sceneURL():new URL(location.href);
    if(id){url.searchParams.set('mode','print');url.searchParams.set('case',id);}
    else{
      if(!url.searchParams.has('case'))return;
      url.searchParams.delete('case');url.searchParams.set('model',modelId(s.part));
    }
    history.replaceState(null,'',url);
  }
  async function watchCase(id){
    const config=recordedConfig(id);
    const saved=s.returnCase||(!s.part?null:{part:s.part,cfg:structuredClone(s.cfg),pin:s.pin,
      measurements:s.measurements,trial:s.trial,activeHole:s.activeHole,paths:s.paths,previous:s.previous,
      step:s.step,mode:s.mode,layer:s.layer,line:s.line,byLine:s.byLine,single:s.single,
      overlay:s.overlay,showKinds:[...s.showKinds],color:s.color,dims:s.dims,xray:s.xray});
    let path,chosen;
    await loading(async()=>{
      chosen=await acceptSelection(recordedSource(id));
      path=await loadRecording(id,chosen);
      return chosen;
    },config);
    if(s.part!==chosen||s.cfg!==config)return;
    s.paths=path;s.overlay=true;s.returnCase=saved;s.showKinds=[true,true,true,true];
    s.topic=id==='layer12'||id==='layer28'?1:chosen.assembly?2:id==='baseline'?s.topic||0:0;
    recordLink(id);
    view('paths');
  }
  async function open(selection){
    root.classList.remove('focus-mode');
    if(selection?.type==='case')return watchCase(selection.id);
    if(selection?.type==='geometry' && selection.geometry?.userData.printZUp && selection.geometry.userData.printSource===s.part?.id && selection.name===s.part?.name){
      display();viewport.resize();return;
    }
    if(!s.part||selection&&(selection.type!=='example'||s.part.id!==selection.id)){
      const sel=selection||{type:'example',id:'textbook51'};
      await loading(()=>acceptSelection(sel));
      if(sel.trial==='before')notice('这是切前件。回组合体点“看切后”可换成切后件。');
      if(sel.trial==='after')notice('已带入试切副本。回组合体可继续调刀或确认切除。');
      if(sel.type==='geometry'||sel.type==='assembly')dialog('source');
    }else{display();viewport.resize();}
  }
  function setField(k,v,live=false){
    if(s.cfg[k]===v && k!=='pose')return;
    if(s.part.items&&(k==='scale'&&v!==100||k==='pose'&&v!=='base')){
      notice('多件排盘保持原大和指定方向。可在平台上旋转。');display();return;
    }
    const shape=['pose','scale','unit','spin'].includes(k);
    const old=s.cfg;
    const stale=!!s.paths;
    invalidate();s.cfg=updateProfile(old,k,v);
    if(s.part.specimen)s.trial=loadTrial(s.part.specimen,s.cfg);
    if(shape){s.showJoin=false;s.measurements=[];s.brush=null;}
    if(k==='support'||k==='plateOnly'||k==='marks' || k==='threshold'&&s.mode!=='risk')s.mode='support';
    if(k==='support'&&v==='off'){s.brush=null;s.mode='risk';}
    if(k==='threshold'||shape)s.answer=null;
    compute(shape);
    display({partial:live,refit:shape?'keep':k==='device'&&!s.check.fit?'plate':false});
    if(shape&&old.marks.length&&!s.cfg.marks.length)notice('摆放或比例已改变，原支撑标记已清除。');
    else if(stale)notice('设置已变化，旧路径已移除，请重新切片。');
  }
  function invalidate(){
    cancel();recordLink(null);s.paths=null;s.overlay=false;s.byLine=false;
    if(s.mode==='paths')s.mode='layers';
  }
  function view(mode,step=true){
    if(mode==='paths'&&!s.paths)return;
    const fromPath=s.mode==='paths';
    s.mode=mode;s.byLine=false;s.brush=null;s.showJoin=false;s.xray=false;s.single=false;
    if(step)s.step=mode==='solid'?0:mode==='layers'||mode==='paths'?2:1;
    if(['layers','paths'].includes(mode))s.layer=Math.max(1,Math.ceil(maxLayer()*.57));
    display({top:step,refit:fromPath!== (mode==='paths')?'keep':false});
  }
  function step(i){
    s.step=clamp(i,0,3);
    view(['solid','support',s.paths?'paths':'layers','solid'][s.step],false);panel.scrollTop=0;
  }
  let reviewJob=null;
  function stopReview(){reviewJob?.abort();reviewJob=null;}
  function close(){stopReview();if(modal.open)modal.close();modalKey='';}
  async function thumbnails(){
    if(thumbsStarted)return;thumbsStarted=true;
    let r;
    try{
      r=makeThumbnailRenderer();
      for(const item of examples){
        const part=await getExample(item.id);
        const url=r.render(part.mesh,true);s.thumbs[item.id]=url;
        const img=$('[data-thumb="'+item.id+'"]');if(img)img.src=url;
        await nextFrame();
      }
    }finally{r?.dispose();}
  }
  function dialog(id,keep=false){
    stopReview();
    stop();const body=$('.dialog-main');
    const scroll=keep?body.scrollTop:0;
    modalKey=id;
    if(id==='devices'&&!keep)s.brand=devices[s.cfg.device].brand;
    const [title,content,cls]=dialogs(id,s);
    $('.pl-dialog h2').textContent=title;updateControls(body,content,keep&&editing);modal.classList.toggle('wide',cls==='wide');
    if(!modal.open)modal.showModal();body.scrollTop=scroll;
    if(id==='library')thumbnails().catch(()=>notice('缩略图载入失败，仍可按名称选件。'));
    if(id==='measure')measure();
    if(id==='trial')trial();
    if(id==='ai'){
      const image=$('[data-collage]');
      preview='';
      collage().catch(()=>viewport.photo()).then(url=>{
        if(modalKey!=='ai'||!image.isConnected)return;
        preview=url;image.src=url;
        if(AI_SHARED_DEFAULT){
          $('[data-action="review"]').disabled=false;
          $('[data-ai-note]').textContent='';
        }
      }).catch(()=>{
        if(!image.isConnected||!AI_SHARED_DEFAULT)return;
        image.hidden=true;
        const attach=$('[data-send-picture]');attach.checked=false;attach.disabled=true;
        $('[data-action="review"]').disabled=false;
        $('[data-ai-note]').textContent='复核图未能生成，可只发送问题和参数。';
      });
    }
  }
  function trial(){renderTrial(root,s);}
  function measure(){
    for(const el of root.querySelectorAll('[data-measure]')){
      const i=Number(el.dataset.measure),n=el.valueAsNumber;
      s.measurements[i]=Number.isFinite(n)&&n>0?n:null;
      const delta=n-s.mesh.size[i];
      $('[data-delta="'+i+'"]').textContent=s.measurements[i]?'偏差 '+(delta>=0?'+':'')+delta.toFixed(2)+' mm':'';
    }
  }
  async function collage(){
    const p=s.part.projections;
    const img=async data=>{const a=new Image();a.src=data;await a.decode();return a;};
    const canvas=document.createElement('canvas');canvas.width=1560;canvas.height=930;
    const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,1560,930);
    const draw=(a,x,y,w,h)=>{
      const scale=Math.min(w/a.naturalWidth,h/a.naturalHeight);
      const dw=a.naturalWidth*scale,dh=a.naturalHeight*scale;
      ctx.drawImage(a,x+(w-dw)/2,y+(h-dh)/2,dw,dh);
    };
    draw(await img(viewport.photo()),0,45,p?1020:1560,850);
    ctx.font='bold 24px Microsoft YaHei';ctx.fillStyle='#152845';ctx.fillText(s.part.name+'  ·  打印摆放',30,36);
    if(p)for(const [i,[k,label]] of [['front','主视图'],['top','俯视图'],['side','左视图']].entries()){
      ctx.fillText(label+' · 原观察方向',1050,35+i*300);
      const svg=drawingSvg(p[k],label).replace('<svg ','<svg width="490" height="240" ');
      draw(await img('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)),1030,48+i*300,490,240);
    }
    return canvas.toDataURL('image/jpeg',.91);
  }

  async function showPath(text,label,local=false,overlay=false){
    const p=parseToolpath(text,label);
    recordLink(null);p.local=local;
    if(local)p.origin=devices[s.cfg.device].bed.slice(0,2).map(n=>n/2);
    s.paths=p;s.showKinds=[true,true,true,true];s.overlay=!!local;
    if(overlay){s.step=1;s.showRisk=false;view('support',false);}
    else{s.step=2;view('paths');}
  }
  async function slice(overlay=false){
    if(s.busy||s.check.errors.length)return;
    cancel();const token=job;s.busy=true;
    const ctrl=new AbortController();pending=ctrl;
    display();
    try{
      const c=s.cfg;
      const args=Object.fromEntries(['nozzle','layer','fill','walls','temp','plate','speed','brim','threshold','support','plateOnly','material','device'].map(k=>[k,c[k]]));
      const res=await fetch('./_print/slice',{method:'POST',signal:ctrl.signal,headers:{
        'Content-Type':'application/octet-stream','X-Lab-Options':JSON.stringify(args),'X-Local-Print':'1'
      },body:stlBytes(s.mesh)});
      const text=await res.text();
      if(job!==token)return;
      if(!res.ok)throw new Error(text.slice(0,220));
      s.busy=false;await showPath(text,'PrusaSlicer · 通用切片',true,overlay);
    }catch(err){
      if(job===token){s.busy=false;display();notice('切片未完成。'+err.message);}
    }finally{if(job===token)pending=null;}
  }
  async function review(button){
    if(button.disabled||reviewJob)return;
    if(AI_SHARED_DEFAULT){
      const out=$('[data-ai-note]'),question=$('#pl-prompt'),attach=$('[data-send-picture]');
      const instruction=question.value.trim();
      if(!instruction){question.focus();out.textContent='请先输入一个问题。';return;}
      const controller=reviewJob=new AbortController();
      const pictures=!!(attach.checked&&preview);
      question.readOnly=true;button.disabled=true;attach.disabled=true;
      out.textContent=pictures?'正在对照复核图和参数…':'正在核对打印参数…';
      try{
        const answer=await requestEditPlan({
          mode:'shared',signal:controller.signal,instruction,
          context:{targetId:'print:review',label:'3D 打印方案复核',parameters:[],
            description:'用简明中文回答打印与制图问题。先说需要观察的部位，再给一项学生能亲自验证的操作。标明估算和未知项。不要生成机器指令，不要替用户确认打印安全。',
            modelFacts:{type:'FDM 打印教学',summary:$('[data-review-facts]').textContent}},
          images:pictures?[{label:'当前摆放与可用的三视图',dataUrl:preview}]:[]
        });
        if(reviewJob===controller)out.textContent=answer.summary;
      }catch(e){
        if(reviewJob!==controller)return;
        out.textContent=e instanceof AIEditError?e.message:'暂时无法复核，请稍后重试。';
        if(pictures)out.textContent+=' 也可以取消附图后重试。';
      }finally{
        if(reviewJob===controller){
          reviewJob=null;question.readOnly=false;button.disabled=false;attach.disabled=!preview;
          out.scrollIntoView({block:'nearest'});
        }
      }
      return;
    }
    if(!preview)return;
    const out=$('[data-ai-note]');out.textContent='正在复核图形与参数…';button.disabled=true;
    try{
      const res=await fetch('./_print/review',{method:'POST',headers:{'Content-Type':'application/json','X-Local-Print':'1'},
        body:JSON.stringify({prompt:$('#pl-prompt').value,image:preview})});
      out.textContent=await res.text();out.scrollIntoView({block:'nearest'});
    }catch{out.textContent='服务未连接，可复制问题并保存复核图。';}
    finally{button.disabled=false;}
  }
  const currentName=()=>s.part.name+(s.part.gap?'_单边'+s.part.gap.toFixed(2):'')+'_'+devices[s.cfg.device].name+'_'+s.cfg.layer.toFixed(2)+'mm';
  async function download(k){
    const n=currentName();
    if(['3mf','stl','zip'].includes(k)&&s.check.errors.length)return notice('请先处理检查中的错误。');
    if(k==='3mf')saveAs(n+'.3mf',threeMF(s.mesh,s.part.name,devices[s.cfg.device].bed,s.part.items),'model/3mf');
    if(k==='stl')saveAs(n+'.stl',stlBytes(s.mesh),'model/stl');
    if(k==='json')saveAs(n+'.json',JSON.stringify(recordFor(s),null,2),'application/json');
    if(k==='report')saveAs(n+'_工艺单.html',reportHTML(s,viewport.photo()),'text/html;charset=utf-8');
    if(k==='zip'){
      const shot=viewport.photo();
      const snapshot={...s,cfg:structuredClone(s.cfg),trial:structuredClone(s.trial),measurements:[...s.measurements]};
      const original=await getDesignFiles(snapshot.part);
      saveAs(n+'_试制包.zip',packKit(snapshot,shot,original),'application/zip');
    }
    if(k==='save-measure'){
      const csv=['轴向,目标 mm,实测 mm,偏差 mm',...s.mesh.size.map((val,i)=>{
        const n=s.measurements[i];
        return ['XYZ'[i],val.toFixed(3),n??'',n?(n-val).toFixed(3):''].join(',');
      })].join('\r\n');
      saveAs(n+'_测量.csv','\uFEFF'+csv,'text/csv;charset=utf-8');
    }
    if(k==='photo' && preview){
      const a=document.createElement('a');a.href=preview;a.download='打印复核图.jpg';a.click();
    }
  }
  async function handleFile(file,kind){
    if(!file)return;
    close();
    if(kind==='path'||/\.g(co|code)(\.3mf)?$/i.test(file.name)){
      if(file.size>48*1024*1024)throw new Error('请提供 48 MB 内的文本 G-code 或单盘压缩文件。');
      cancel();
      const id=job;
      const text=file.name.toLowerCase().endsWith('.3mf')?unpackGcode(new Uint8Array(await file.arrayBuffer())):await file.text();
      if(id===job)await showPath(text,file.name);
      return;
    }
    if(root.dataset.course){
      notice('项目课使用同一套合页。退出项目课后即可换模型或恢复其他方案。');return;
    }
    if(kind==='plan'||file.name.toLowerCase().endsWith('.json')){
      if(file.size>192*1024)throw new Error('方案文件过大。');
      const record=JSON.parse(await file.text());
      const part=record.id==='assembly'?await acceptSelection({type:'kit',key:record.assembly,id:record.component,gap:record.radialClearanceMm}):/^fit[68]$/.test(record.id)?await acceptSelection({type:'specimen',diameter:+record.id.slice(3)}):examples.some(p=>p.id===record.id)?await getExample(record.id):s.part;
      if(!part.key)part.key=await meshKey(part.mesh);
      const cfg=validateRecord(record,part);
      await loading(()=>part,cfg);
      if(part!==s.part)return;
      const result=observations(record,part.specimen);
      s.measurements=result.measurements;
      if(part.specimen){s.trial=result.trial;saveTrial(part.specimen,cfg,s.trial);}
      notice('已恢复方案、支撑标记和测量记录。');
      return;
    }
    await loading(()=>importPart(file));dialog('source');
  }
  function error(err){
    const message=err instanceof SyntaxError?'文件内容无法读取，请检查格式。':err.message||'操作未完成，请重试。';
    if(modal.open){
      let p=$('[data-failure]');
      if(!p){p=document.createElement('p');p.dataset.failure='';$('.dialog-main').prepend(p);}
      p.textContent=message;
    }else notice(message);
  }
  async function click(button){
    const a=button.dataset.action,{id,field,value}=button.dataset;
    if(!s.part||!a)return;
    if(['cases','devices','spec','temperatures','custom-layer','poses','source','library','support-help','challenge','compare',
      'fits','trial','estimates','summary','help','ai','navigation','color','measure','drawings'].includes(a))return dialog(a);
    if(['3mf','stl','json','report','zip','photo','save-measure'].includes(a))return download(a);
    switch(a){
      case 'paper-mark':{
        const paper=button.closest('.trial-paper');
        const plain=paper.classList.toggle('plain-ink');
        button.textContent=plain?'显示标色':'隐藏标色';
        break;
      }
      case 'paper-state':{
        // This is a reading aid. Never replace the printable mesh, its
        // current settings, or an already computed slice when switching.
        const paper=button.closest('.trial-paper');
        if(!paper||!['before','after'].includes(value))break;
        paper.dataset.phase=value;
        for(const el of paper.querySelectorAll('[data-paper-ink]'))el.toggleAttribute('hidden',el.dataset.paperInk!==value);
        for(const el of paper.querySelectorAll('[data-action=paper-state]'))el.setAttribute('aria-pressed',String(el.dataset.value===value));
        break;
      }
      case 'dismiss':close();break;
      case 'case-tab':s.topic=+button.dataset.i;dialog('cases',true);break;
      case 'watch-case':await watchCase(id);break;
      case 'return-case':{
        const saved=s.returnCase;
        if(!saved)break;
        await loading(()=>saved.part,saved.cfg);
        if(s.part===saved.part){
          Object.assign(s,saved);
          if(s.paths?.recorded)recordLink(s.paths.recorded);
          display({refit:true});
        }
        break;
      }
      case 'home':step(0);break;
      case 'previous':if(s.previous)await loading(()=>s.previous.part,s.previous.cfg);break;
      case 'specimen':await loading(()=>acceptSelection({type:'specimen',diameter:+button.dataset.dia}));break;
      case 'fit-option':{
        const key=s.part.assembly||(s.part.specimen===6?'hinge':'pulley');
        const id=s.part.assembly?s.part.component:'tray';
        const gap=+button.dataset.gap;
        if(!clearances.includes(gap))return;
        if(s.part.assembly&&s.part.gap===gap)return;
        const keep=s.part.assembly?{...s.cfg,marks:[]}:null;
        const previousStep=s.step;
        await loading(()=>acceptSelection({type:'kit',key,id,gap}),keep);
        if(root.dataset.course)step(previousStep);
        dialog('source');break;
      }
      case 'hole':
        s.activeHole=+button.dataset.i;
        if(s.mode!=='solid')view('solid');else display();
        break;
      case 'trial-save':
        if(modal.querySelector('input:invalid')){modal.querySelector('input:invalid').reportValidity();break;}{
        for(const input of modal.querySelectorAll('input'))if(!input.reportValidity())return;
        trial();saveAs(currentName()+'_试配.csv',specimenCsv(recordFor(s)),'text/csv;charset=utf-8');break;
      }
      case 'desk':close();stop();await drawing(button.dataset.desk,s.part);break;
      case 'set':{
        const inside=modal.open&&['source','spec','temperatures'].includes(modalKey);
        if(!inside)close();
        setField(field,typeof s.cfg[field]==='number'?Number(value):value);
        if(inside)dialog(modalKey,true);break;
      }
      case 'view-mode':view(button.dataset.modekey,!root.dataset.course);break;
      case 'step':step(+button.dataset.i);break;
      case 'next-step':if(s.step===3){if(s.check.errors.length)step(0);else await download('zip');}else step(s.step+1);break;
      case 'prev-step':step(s.step-1);break;
      case 'reset':invalidate();s.cfg=fresh();if(s.part.specimen){s.cfg.support='off';s.trial=loadTrial(s.part.specimen,s.cfg);}if(s.part.assembly)s.cfg.brim=s.part.assembly==='hinge'?4:2;if(s.part.defaultPose)s.cfg.pose=s.part.defaultPose;s.dims=true;s.color='blue';s.measurements=[];compute();step(0);viewport.fit();break;
      case 'brand':s.brand=button.dataset.brand;dialog('devices',true);break;
      case 'device':close();setField('device',id);break;
      case 'example':await loading(()=>getExample(id));break;
      case 'pigment':close();s.color=id;display();break;
      case 'import':$('#pl-model-file').click();break;
      case 'path-read':$('#pl-path-file').click();break;
      case 'plan-read':$('#pl-plan-file').click();break;
      case 'auto-fit':{
        const n=maxScale(s.mesh,s.cfg);
        if(n<.1)return notice('请核对原始单位，模型超出可缩放范围。');
        close();setField('scale',Math.min(2000,n));viewport.fit('iso',true);break;
      }
      case 'under':s.brush=null;view('support');viewport.fit('bottom');break;
      case 'join':close();if(s.cfg.pose!=='base')setField('pose','base');if(s.cfg.spin)setField('spin',0);
        s.showJoin=true;s.xray=true;s.mode='solid';s.single=false;display();viewport.fit('front');viewport.zoom(1.2);break;
      case 'join-off':s.showJoin=false;s.xray=false;display();viewport.fit();break;
      case 'spin':setField('spin',(s.cfg.spin+1)%4);break;
      case 'answer':s.answer=id;dialog('challenge',true);break;
      case 'challenge-check':close();view('risk');break;
      case 'brush-add':case 'brush-del':{
        const tool=a==='brush-add'?'add':'del';
        s.overlay=false;s.brush=s.brush===tool?null:tool;s.mode='support';s.showRisk=true;display();break;
      }
      case 'brush-undo':setField('marks',s.cfg.marks.slice(0,-1));break;
      case 'brush-end':s.brush=null;display();break;
      case 'pin':s.pin=structuredClone(recordFor(s));close();display();notice('已保存对比起点。改变方向或工艺后可查看差异。');break;
      case 'restore':close();invalidate();s.cfg=structuredClone(s.pin.settings);compute();view('solid');break;
      case 'expand':root.classList.toggle('focus-mode');break;
      case 'fit':viewport.fit();break;
      case 'fit-plate':viewport.fit('iso',!viewport.isBed);break;
      case 'in':case 'out':viewport.zoom(a==='in'?1.25:.8);break;
      case 'dims':if(viewport.isBed){viewport.fit();s.dims=true;}else s.dims=!s.dims;display({partial:true});break;
      case 'xray':s.xray=!s.xray;display({partial:true});break;
      case 'top':viewport.fit('top');break;
      case 'play':play();break;
      case 'by-line':
        if(s.mode!=='paths'||!s.paths)break;
        s.byLine=!s.byLine;s.line=1;
        if(s.byLine){s.showKinds=[true,true,true,true];display();play();}
        else display();
        break;
      case 'single':s.single=!s.single;display();break;
      case 'rate':s.rate=s.rate>=4?.5:s.rate*2;button.textContent=s.rate+'×';break;
      case 'layer-prev':seek(nowAt()-1);break;
      case 'layer-next':seek(nowAt()+1);break;
      case 'slice':await slice();break;
      case 'slice-support':await slice(true);break;
      case 'overlay':
        s.overlay=value==='read'&&!!s.paths?.local;
        s.brush=null;view('support',false);break;
      case 'drop-path':recordLink(null);s.overlay=false;s.paths=null;view('layers');break;
      case 'copy':{
        const area=$('#pl-prompt');
        try{await navigator.clipboard.writeText(area.value);button.textContent='已复制';}
        catch{area.focus();area.select();button.textContent='请按 Ctrl+C';}break;
      }
      case 'review':await review(button);break;
    }
  }
  root.addEventListener('click',ev=>{
    if(ev.target===modal){
      const {left,top,right,bottom}=modal.getBoundingClientRect();
      if(ev.clientX<left||ev.clientX>right||ev.clientY<top||ev.clientY>bottom)close();
    }
    const face=ev.target.closest('g[data-view]');
    if(face){viewport.fit(face.dataset.view);return;}
    const b=ev.target.closest('button[data-action]');if(b&&!b.disabled)click(b).catch(error);
  });
  root.addEventListener('toggle',e=>{if(e.target.dataset.fold)s.fold[e.target.dataset.fold]=e.target.open;},true);
  root.addEventListener('input',e=>{
    const el=e.target;
    if(el.id==='pl-level'){seek(+el.value);return;}
    if(modalKey==='trial'){trial();return;}
    if(el.dataset.measure!==undefined){measure();return;}
    if(el.type==='range'&&el.dataset.edit){
      const percent=((+el.value)-(+el.min))/(+el.max-(+el.min))*100;
      el.style.setProperty('--p',percent+'%');
      el.nextElementSibling.textContent=el.value+(el.dataset.edit==='fill'?'%':'°');
      if(s.mesh.t.length<120000)setField(el.dataset.edit,+el.value,true);
    }
  });
  root.addEventListener('change',e=>{
    const el=e.target;
    if(el.type==='file'){
      const file=el.files?.[0];el.value='';
      handleFile(file,el.id.split('-')[1]).catch(error);return;
    }
    if(el.id==='pl-layer-number'){seek(+el.value);return;}
    if(el.dataset.kind!==undefined){s.showKinds[+el.dataset.kind]=el.checked;display();return;}
    if(el.dataset.ui){s[el.dataset.ui]=el.checked;display();return;}
    if(!el.dataset.edit)return;
    const k=el.dataset.edit,flag=el.type==='checkbox';
    if(!flag && (!el.value || !el.checkValidity())){
      el.value=s.cfg[k];error(new Error(`请在 ${el.min}–${el.max} 范围内输入，步长为 ${el.step||1}。`));return;
    }
    const key=modalKey,active=modal.open;
    editing=el.type==='number';
    try{
      if(el.type==='range'&&s.cfg[k]===+el.value)display();
      else setField(k,flag?el.checked:+el.value);
      if(active&&key)dialog(key,true);
    }finally{editing=false;}
  });
  root.addEventListener('keydown',ev=>{
    if(ev.key==='Escape'&&!modal.open){root.classList.remove('focus-mode');if(s.brush){s.brush=null;display();}}
    if(ev.key==='Enter'&&ev.target.type==='number')ev.target.blur();
    if(ev.code==='Space'&&ev.target.matches('canvas')&&!modal.open){ev.preventDefault();play();}
  });
  modal.addEventListener('cancel',()=>{stopReview();modalKey='';});
  root.addEventListener('dragover',ev=>{if(ev.dataTransfer.types.includes('Files'))ev.preventDefault();});
  root.addEventListener('drop',ev=>{
    if(ev.dataTransfer.files.length){
      ev.preventDefault();handleFile(ev.dataTransfer.files[0],'model').catch(error);
    }
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  if(['localhost','127.0.0.1'].includes(location.hostname)){
    fetch('./_print/capabilities.json',{cache:'no-store'}).then(r=>r.ok&&r.headers.get('content-type')?.includes('json')?r.json():{})
      .then(cap=>{s.cap=cap;if(s.step===2)display();}).catch(()=>{});
  }
  const lessonGap=()=>s.part?.specimen?clearances[s.activeHole]:s.part?.gap;
  function chooseHole(gap){
    s.activeHole=clearances.indexOf(gap);close();
  }
  async function teach(i,gap){
    close();stop();
    if(i===1){
      if(s.part?.specimen!==6)await loading(()=>acceptSelection({type:'specimen',diameter:6,gap}));
      chooseHole(gap);step(0);viewport.fit('test');return;
    }
    if(s.part?.assembly!=='hinge'||!s.part.items||s.part.gap!==gap){
      const keep=s.previous?.part?.component==='tray'&&s.previous.part.assembly==='hinge'?s.previous.cfg:null;
      await loading(()=>acceptSelection({type:'kit',key:'hinge',id:'tray',gap}),keep?{...keep,marks:[]}:undefined);
    }
    if(i===2){step(0);viewport.fit();return;}
    if(i===5){step(3);viewport.fit();return;}
    const opt=hingeRecording(gap,s.cfg);
    if(!s.paths&&opt){
      s.paths=await loadRecording(opt,s.part);
      s.overlay=true;s.showKinds=[true,true,true,true];
    }
    step(i-2);
    viewport.fit();
    if(i===4&&s.paths?.local){
      const index=s.paths.layers.findIndex(layer=>layer.z>=20.1&&layer.paths[0].length);
      if(index>=0)seek(index+1);
    }
  }
  function lessonState(){
    const evidence=s.paths?.recorded?'预录路径':s.paths?.local?'本机路径':s.paths?'外部路径':'几何示意';
    return {evidence,overlay:s.overlay,view:s.mode,style:s.cfg.support,ready:!!s.cap?.slice,
      reference:s.cfg.support==='tree'?'hinge-tree':'hinge',marked:!!s.cfg.marks.length,blocked:!!s.check.errors.length};
  }
  return {open,teach,lessonGap,lessonState,chooseHole,redraw:()=>display(),pause(){stop();cancel();close();},notice,currentId:()=>s.paths?.recorded?'case-'+s.paths.recorded:modelId(s.part)};
}
