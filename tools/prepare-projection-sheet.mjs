// Build the print diagrams from the same first-angle sheet and actual faces
// as the interactive lesson. The resulting A4 page needs no WebGL or fetch.
import {readFile,writeFile} from 'node:fs/promises';
import {inflateSync} from 'node:zlib';
import {join} from 'node:path';
import {COMPOUND_LESSONS,createCompoundLessonState} from '../compound-projection-lessons.js';
import {hiddenStrokes} from '../reading/hidden-strokes.js';
import {faceBook} from '../reading/face-map.js';
import {studySet} from '../reading/face-lessons.js';
import {constructionSection,selectSection} from '../reading/construction-section.js';
import {views,names,sheetLayout,drawingFrames} from '../reading/projection.js';
import {nextCut,axisReading} from '../reading/cut-plan.js';
import {cutterPreview} from '../reading/cutter-model.js';

function surface(source,key,stage,part=false){
  const mesh=source.renderMesh.faces,book=faceBook(mesh);
  const sample=studySet(book,key,stage,true)[0];
  const hit={...book.select(sample.group),point:sample.point};
  return part?selectSection(mesh,constructionSection(key,hit,stage,true),hit):hit;
}
function overlays(obj,v){
  const image=obj.views[v];
  return `<path class="solution ${image.kind==='line'?'trace':'region'}" d="${image.d}"/>`;
}
function drawing(source,title,extra){
  const W=440,H=330;
  const {boxes,scale}=sheetLayout(drawingFrames(source),W,H);
  const frames=views.map(v=>{
    const spec=source.projections[v],b=boxes[v];
    const path=(type,list=[])=>list.map(d=>`<path class="${type}" d="${d}"/>`).join('');
    return `<text x="${b.left+b.width/2}" y="${b.top-5}">${names[v]}</text>
      <g data-view="${v}" transform="translate(${b.x} ${b.y}) scale(${scale})">
        ${extra(v)}
        ${path('invisible-edge',hiddenStrokes(spec))}
        ${path('axis',spec.centerlinePathData)}
        ${path('outline',spec.visiblePathData)}
      </g>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}" xmlns="http://www.w3.org/2000/svg">
    <title>${title}</title>${frames.join('\n')}</svg>`;
}

export async function prepareProjectionSheet(dir){
  const get=async id=>JSON.parse(inflateSync(await readFile(join(dir,'readings',id+'.bin'))));
  const [ring,bracket,template]=await Promise.all([
    get('textbook56-0'),get('textbook51-2'),readFile(new URL('./projection-sheet.html',import.meta.url),'utf8')
  ]);
  const rim=surface(ring,'textbook56',0),rib=surface(bracket,'textbook51',2,true);
  const lesson=COMPOUND_LESSONS.find(row=>row.id==='example-5-6');
  const cut=nextCut(lesson,createCompoundLessonState(lesson));
  const before=cut.axes.map(axis=>axisReading(axis,cut.values[axis.id]));
  if(before.join('/')!=='6.5 mm/4.75 mm/3.6 mm'||rim.views.top.kind!=='true'||rib.name!=='矩形肋板'){
    throw new Error('Recheck the projection sheet against the new lesson geometry.');
  }
  const preview=cutterPreview(ring.renderMesh.faces);
  const image=preview.make(cut.id,cut.values,cut.length);
  try{
    const html=template
      .replace('<!--ring-->',drawing(ring,'例 5-6，切槽前的圆筒与底板',v=>overlays(rim,v)))
      .replace('<!--slot-->',drawing(ring,'底板方槽，虚线框为初始刀位',v=>
        `<path class="solution waste" d="${image.range[v]}"/><path class="knife" d="${image.outline[v]}"/>`))
      .replace('<!--rib-->',drawing(bracket,'例 5-1，开孔前的支座',v=>overlays(rib,v)));
    await writeFile(join(dir,'course','projection-sheet.html'),html);
  }finally{
    image.tools.forEach(tool=>tool.dispose());
    preview.dispose();
  }
}
