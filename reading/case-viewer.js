import {icon} from '../print/icons.js';
import {chapters} from './chapters.js';
import {caseModel} from './case-models.js';
import {loadReference} from './reference.js';
import {faceBook,explainSurface} from './face-map.js';
import {namePick} from './face-lessons.js';
import {createStudyScene} from './scene.js';
import {createSheet} from './sheet.js';
import './desk.css';
import './case-viewer.css';

import {registerTutor,textOf} from '../tutor/registry.js';
import {projection,viewName} from '../tutor/context.js';
import {readingPictures} from '../tutor/pictures.js';
import {faceRows} from './tutor.js';

export function caseViewer(){
 const dialog=document.createElement('dialog');
 dialog.id='case-view';
 dialog.setAttribute('aria-labelledby','cv-title');
 const $=sel=>dialog.querySelector(sel);
 const button=(op,text,shape='')=>`<button type="button" data-r="${op}">${shape?icon(shape,17):''}${text}</button>`;
 dialog.innerHTML=`<header><div><small></small><h2 id="cv-title"></h2></div>
     ${button('back','回到题图','back')}</header>
   <div class="cv-status" role="status">正在准备三视图…</div>
   <div class="cv-pair">
    <section class="cv-solid">
     <div class="cv-heading"><strong>点零件的面</strong><span>拖动旋转</span>${button('iso','复位','reset')}</div>
     <div class="rd-canvas" data-inspect="face"><span class="rd-point" hidden><b>P</b></span><div class="rd-bearing"></div></div>
    </section>
    <section class="cv-views">
     <div class="cv-heading"><strong>同一个面的投影</strong><span>点图名，转到对应方向</span>
      ${button('all','三图对照','shrink')}</div>
     <div class="rd-sheet"><svg role="img" aria-label="第一角三视图，点图中的可见面可同步选中零件的面"></svg><div class="rd-view-buttons"></div></div>
    </section>
   </div>
   <footer>
    <div aria-live="polite"><b></b><p></p></div>
    ${button('another','换个面','rotate')}
   </footer>`;
 document.body.append(dialog);
 let scene,sheet,book,samples=[],state={},ticket=0;
 registerTutor(()=>{
   if(!dialog.open)return;
   const step=textOf(dialog,'header small');
   return {key:'case:'+step,title:textOf(dialog,'#cv-title'),step,selection:state.surface?.name,projection,
     goal:state.source?textOf(dialog,'footer p'):'正在准备三视图',
     rows:[['当前视图',viewName(state.focus || 'all')],...faceRows(state.surface)],
     capture:state.source?()=>readingPictures(scene,dialog):null,
     suggestions:['这个面在三张图上怎么找？','为什么投影形状不同？','如何用这个实体核对原题？']};
 },{priority:85});
 function paper(){
   $('[data-r=all]').hidden=!state.focus;
   sheet.refresh(state);
 }
 function show(face,move){
   if(!face?.group)return;
   const sample=samples.find(row=>row.group===face.group);
   const named=namePick(face,samples);
   state.surface=named;
   if(move){
     state.active='';state.focus='';
     scene.orient();
     scene.presentFace(named);
   }
   scene.highlight(named);
   $('footer b').textContent=named.name+(named.name===named.type?'':' · '+named.type);
   $('footer p').textContent=sample?.detail||explainSurface(named);
   paper();
 }
 function step(){
   const i=samples.findIndex(s=>s.group===state.surface?.group);
   const sample=samples[(i+1)%samples.length];
   show({...book.select(sample.group),point:sample.point},true);
 }
 function focus(view){
   state.focus=state.focus===view?'':view;
   paper();
 }
 dialog.addEventListener('click',e=>{
   const btn=e.target.closest('button');
   if(!btn)return;
   const {r,v}=btn.dataset;
   if(r==='back')return dialog.close();
   if(!state.source)return;
   if(r==='another')return step();
   if(r==='match'||r==='iso'){scene.orient(v);state.active=v||'';return paper();}
   if(r==='focus'||r==='all')focus(v||'');
 });
 dialog.addEventListener('keydown',e=>e.stopPropagation());
 dialog.addEventListener('close',()=>{ticket++;});
 return {async open(n,b){
   if(dialog.open)return;
   const session=++ticket;
   state={};
   const {key,targets}=caseModel(n,b);
   $('header small').textContent=`第 ${n} 章 · ${b?'B':'A'} 题　/　三视图对照`;
   $('#cv-title').textContent=chapters[n-1].title;
   dialog.dataset.ready='no';$('.cv-status').textContent='正在准备三视图…';
   dialog.showModal();
   try{
     const source=await loadReference(key);
     if(session!==ticket||!dialog.open)return;
     book=faceBook(source.renderMesh.faces);
     samples=targets.map(t=>({...t,...book.nearest(t.point)})).filter(t=>t.distance<.04);
     if(!samples.length)throw new Error('未找到本题要观察的面');
     state={source,selection:null,active:'',focus:'',guides:'off',hidden:true,strike:false};
     dialog.dataset.ready='yes';
     scene??=createStudyScene($('.rd-canvas'),hits=>show(hits[0],false));
     $('.rd-canvas canvas').setAttribute('aria-label','点选面，拖动或用方向键转动，Home 复位');
     sheet??=createSheet($('.rd-sheet'),(v,p,r)=>{
       if(v)show(scene.pickDrawing(v,p,r,'face')[0],false);
     },focus);
     scene.resize();scene.attach(source);
     step();
   }catch(error){
     dialog.dataset.ready='no';
     $('.cv-status').textContent='本题图样未能显示，请回到题图重试。';
     console.error(error);
   }
 }};
}
