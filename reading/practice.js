// Exercises use the same HLR data as the lesson. The first layout question
// must not expose the positions of the three views before a prediction.
export function positionTask(root,question,front){
  const region=root.querySelector('.rd-position');
  region.replaceChildren();
  if(question.id!=='textbook-flange-first-angle')return;
  const ink=keys=>keys.map(k=>`<path d="${k}" fill="none" vector-effect="non-scaling-stroke"/>`).join('');
  region.innerHTML=`<p>点一个位置，放置俯视图</p>
   <div class="rd-compass"><figure>
   <svg role="img" aria-label="轮盘主视图" viewBox="${front.viewBox}">
    <g class="rd-center">${ink(front.centerlinePathData||[])}</g><g class="rd-outline">${ink(front.visiblePathData)}</g>
   </svg>
   <figcaption>V　主视图</figcaption></figure>
   ${question.options.map(option=>`<button type="button" data-slot="${option.id}" aria-pressed="false">${option.label}</button>`).join('')}</div>`;
}
export function trackChoice(root){
  const options=document.getElementById('quiz-options');
  root.addEventListener('click',e=>{
    const choice=e.target.closest('[data-slot]');
    if(choice)options.querySelector('[data-answer="'+choice.dataset.slot+'"]')?.click();
    if(e.target.closest('.quiz-option')||choice)
      for(const slot of root.querySelectorAll('[data-slot]')){
        const original=options.querySelector('[data-answer="'+slot.dataset.slot+'"]');
        slot.setAttribute('aria-pressed',original?.getAttribute('aria-pressed')||'false');
      }
  });
}

const reviewPath={
 'textbook-flange-first-angle':'?mode=lab&lesson=point',
 'textbook-flange-counterbore':'?mode=explore&model=textbookFlange&stage=2',
 'textbook-oblique-cut-front':'?mode=explore&model=textbookObliqueCylinder&stage=1',
 'textbook-slot-tongue-width':'?mode=explore&model=textbookSlotCylinder&stage=2',
 'textbook-keyway-blind':'?mode=explore&model=textbookKeyedShaft&stage=1',
 'textbook-keyway-total-length':'?mode=explore&model=textbookKeyedShaft&stage=2',
 'textbook-valve-stepped-bore':'?mode=explore&model=textbookValveAdapter&stage=2',
 'textbook51-cylinder-front':'?mode=compound&model=textbook51&stage=4',
 'textbook55-through-slot':'?mode=compound&model=textbook55&stage=5',
 'textbook56-front-rear-slots':'?mode=compound&model=textbook56&stage=5'
};

export function practiceReport(root,rows,retry){
  const summary=document.getElementById('quiz-summary');
  const missed=rows.filter(row=>!row.correct);
  const nav=root.querySelector('.rd-nav');
  nav.querySelector('strong').textContent='练习回顾';
  nav.querySelector('em').textContent=missed.length?'看错在哪一步，再做一次':'已全部答对';
  nav.querySelector('progress').value=rows.length;
  const header=document.createElement('h2');
  header.textContent=summary.textContent;
  summary.replaceChildren(header);
  const text=(q,ids)=>ids.map(id=>q.options.find(o=>o.id===id)?.label||'').join('、');
  const contents=document.createElement('section');
  contents.className='rd-recap';
  contents.innerHTML=missed.length?missed.map(({question:q,selectedAnswers,number},i)=>
    `<details ${i===0?'open':''}><summary>第 ${number} 题　${q.skill} <small>${q.title}</small></summary>
     <p>${q.prompt}</p><div><span>你的选择　${text(q,selectedAnswers)}</span><b>应选　${text(q,q.answer)}</b></div>
     <p>${q.evidence}</p><a target="_blank" rel="noopener" href="${reviewPath[q.id]}">回看对应步骤 ↗</a></details>`
  ).join(''):`<p>这轮的投影关系已判断正确。试着关掉辅助线，复述你是怎样从两张图推到第三张图的。</p>`;
  summary.append(contents);
  if(missed.length){
    const button=document.createElement('button');
    button.type='button';button.className='rd-retry';
    button.textContent='只练错题（'+missed.length+'）';
    button.addEventListener('click',()=>retry(missed.map(r=>r.question)));
    summary.append(button);
  }
  root.scrollTop=0;
}
