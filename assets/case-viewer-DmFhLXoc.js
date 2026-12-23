import{r as e}from"./index-e3Kw1Hvm.js";import{C as t,i as n,r,t as i,u as a,w as o}from"./desk-DN5N8YA1.js";import{r as s,t as c}from"./case-models-snMMgKjz.js";function l(){let l=document.createElement(`dialog`);l.id=`case-view`,l.setAttribute(`aria-labelledby`,`cv-title`);let u=e=>l.querySelector(e),d=(t,n,r=``)=>`<button type="button" data-r="${t}">${r?e(r,17):``}${n}</button>`;l.innerHTML=`<header><div><small></small><h2 id="cv-title"></h2></div>
     ${d(`back`,`回到题图`,`back`)}</header>
   <div class="cv-status" role="status">正在准备三视图…</div>
   <div class="cv-pair">
    <section class="cv-solid">
     <div class="cv-heading"><strong>点零件的面</strong><span>拖动旋转</span>${d(`iso`,`复位`,`reset`)}</div>
     <div class="rd-canvas" data-inspect="face"><span class="rd-point" hidden><b>P</b></span><div class="rd-bearing"></div></div>
    </section>
    <section class="cv-views">
     <div class="cv-heading"><strong>同一个面的投影</strong><span>点图名，转到对应方向</span>
      ${d(`all`,`三图对照`,`shrink`)}</div>
     <div class="rd-sheet"><svg role="img" aria-label="第一角三视图，点图中的可见面可同步选中零件的面"></svg><div class="rd-view-buttons"></div></div>
    </section>
   </div>
   <footer>
    <div aria-live="polite"><b></b><p></p></div>
    ${d(`another`,`换个面`,`rotate`)}
   </footer>`,document.body.append(l);let f,p,m,h=[],g={},_=0;function v(){u(`[data-r=all]`).hidden=!g.focus,p.refresh(g)}function y(e,n){if(!e?.group)return;let r=h.find(t=>t.group===e.group),a=i(e,h);g.surface=a,n&&(g.active=``,g.focus=``,f.orient(),f.presentFace(a)),f.highlight(a),u(`footer b`).textContent=a.name+(a.name===a.type?``:` · `+a.type),u(`footer p`).textContent=r?.detail||t(a),v()}function b(){let e=h.findIndex(e=>e.group===g.surface?.group),t=h[(e+1)%h.length];y({...m.select(t.group),point:t.point},!0)}function x(e){g.focus=g.focus===e?``:e,v()}return l.addEventListener(`click`,e=>{let t=e.target.closest(`button`);if(!t)return;let{r:n,v:r}=t.dataset;if(n===`back`)return l.close();if(g.source){if(n===`another`)return b();if(n===`match`||n===`iso`)return f.orient(r),g.active=r||``,v();(n===`focus`||n===`all`)&&x(r||``)}}),l.addEventListener(`keydown`,e=>e.stopPropagation()),l.addEventListener(`close`,()=>{_++}),{async open(e,t){if(l.open)return;let i=++_;g={};let{key:d,targets:v}=c(e,t);u(`header small`).textContent=`第 ${e} 章 · ${t?`B`:`A`} 题　/　三视图对照`,u(`#cv-title`).textContent=s[e-1].title,l.dataset.ready=`no`,u(`.cv-status`).textContent=`正在准备三视图…`,l.showModal();try{let e=await a(d);if(i!==_||!l.open)return;if(m=o(e.renderMesh.faces),h=v.map(e=>({...e,...m.nearest(e.point)})).filter(e=>e.distance<.04),!h.length)throw Error(`未找到本题要观察的面`);g={source:e,selection:null,active:``,focus:``,guides:`off`,hidden:!0,strike:!1},l.dataset.ready=`yes`,f??=r(u(`.rd-canvas`),e=>y(e[0],!1)),u(`.rd-canvas canvas`).setAttribute(`aria-label`,`点选面，拖动或用方向键转动，Home 复位`),p??=n(u(`.rd-sheet`),(e,t,n)=>{e&&y(f.pickDrawing(e,t,n,`face`)[0],!1)},x),f.resize(),f.attach(e),b()}catch(e){l.dataset.ready=`no`,u(`.cv-status`).textContent=`本题图样未能显示，请回到题图重试。`,console.error(e)}}}}export{l as caseViewer};