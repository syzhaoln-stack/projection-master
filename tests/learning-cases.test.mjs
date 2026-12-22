import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
import {caseModel,solidChapters} from '../reading/case-models.js';
import {exercise} from '../reading/chapters.js';
import {faceBook} from '../reading/face-map.js';
import {foldGeometry,foldingDrawing} from '../reading/coordinate-fold.js';
import {planeKeys,laidOut} from '../reading/trihedron.js';
import {slideAxes,sheetShift} from '../reading/cutter-sheet.js';
import {chapterCue,fieldFromDrag} from '../reading/chapter-gestures.js';
import {figure} from '../reading/chapter-figures.js';
const root=new URL('../.cache/print-public/readings/',import.meta.url);
const read=key=>JSON.parse(inflateSync(readFileSync(new URL(key+'.bin',root))));
const close=(actual,want,epsilon=.002)=>assert.ok(Math.abs(actual-want)<epsilon,actual+' should be close to '+want);
for(const n of solidChapters)for(const b of [false,true]){
 test('Solved chapter '+n+(b?' B':' A')+' uses the actual face and matches the dimensioned exercise',()=>{
   const q=exercise(n,b),{key,targets}=caseModel(n,b);
   const data=read(key),{facts,renderMesh,projections}=data;
   assert.equal(data.key,key);
   assert.equal(facts.passed,true);
   assert.ok(!facts.printAdaptation&&facts.solidCount===1);
   assert.equal(projections.front.frame[2],projections.top.frame[2]);
   assert.equal(projections.front.frame[3],projections.side.frame[3]);
   assert.equal(projections.side.frame[2],projections.top.frame[3]);
   const book=faceBook(renderMesh.faces);
   const hits=targets.map(({point})=>book.nearest(point));
   assert.equal(new Set(hits.map(h=>h.group)).size,targets.length);
   hits.forEach(h=>assert.ok(h.distance<.04));
   const first=book.select(hits[0].group);
   for(const group of book.groups){
     const {views}=book.select(group);
     for(const v of planeKeys){
       assert.match(views[v].d,/^M.*Z?$/);
       assert.doesNotMatch(views[v].d,/NaN|Infinity/);
     }
   }
   const img=v=>first.views[v];
   if(n===1){
     assert.equal(img('top').kind,'curve');
     assert.equal(img('front').tint.area,0);
     assert.ok(projections.front.hiddenPaths>=2);
   }else if(n===2){
     close(facts.bounds.size[2],q.total);
     close(hits[0].point[2]-hits[1].point[2],q.goal.rise);
     close(img('top').tint.area,20*24,3);
   }else if(n===4){
     assert.equal(img('front').kind,'line');
     assert.equal(img('top').kind,'short');
     assert.equal(img('side').tint.area>0,!q.leftHigh);
     close(img('top').tint.area,Math.PI*8.6**2,2);
   }else if(n===5){
     assert.equal(q.lower,img('top').tint.area===0);
     assert.equal(img('top').kind,'true');
     assert.equal(img('side').kind,'line');
     close(hits[0].point[2],q.lower?5:6.2);
   }else if(n===6){
     close(hits[0].point[2],q.reverse?4.8:10.2);
     assert.equal(img('top').tint.area>0,!q.reverse);
     close(facts.volume,19*15*15-Math.PI*(4.8*4.3**2+10.2*2.3**2));
     assert.doesNotMatch(figure(n,q,q.goal,{done:true}),/M72 48H118/);
   }else if(n===7){
     assert.equal(facts.faceCount,q.count+4);
     close(img('top').tint.area,facts.volume/4,3);
   }else if(n===8){
     close(2*hits[1].point[0],q.goal.total,.01);
     close(img('top').tint.area,q.pitch*q.width+Math.PI*(q.width/2)**2,1);
   }else if(n===13){
     assert.equal(key,'textbook13'+(b?'C':'B'));
     assert.equal(img('front').kind,'curve');
     assert.ok(facts.sourceSHA256&&facts.commonFrame);
     close(b?facts.bounds.size[0]:facts.bounds.size[2]-13,q.goal.answer);
   }
 });
}
test('A and B expose one first action for each of the 13 chapters',()=>{
 for(let n=1;n<=13;n++)for(const b of [false,true]){
   const q=exercise(n,b);
   const text=chapterCue({n,q,values:q.start,b});
   assert.equal((text.match(/<strong>/g)||[]).length,1);
   assert.match(text,/^<strong>[^<]*(点|拖|选)/);
   assert.doesNotMatch(text,/undefined|NaN/);
 }
});
test('Direct gestures are in sheet units and either keyway end gives the same total',()=>{
 const drag=(n,b,dx,dy,s)=>{const q=exercise(n,b);return fieldFromDrag(n,q,q.start,dx,dy,s);};
 assert.deepEqual(drag(2,false,1,-60),{rise:16});
 assert.deepEqual(drag(8,true,-56,0,-1),drag(8,true,56,0,1));
 assert.deepEqual(drag(8,true,56,0,1),{total:24});
 assert.deepEqual(drag(10,false,-45,0),{offset:0});
 assert.deepEqual(drag(13,false,0,-25.6),{answer:23});
 assert.deepEqual(drag(13,true,-25.6,0),{answer:52});
});
for(const n of [3,11])for(const b of [false,true]){
 test('All 91 unfolding positions preserve common hinges, and end at the chapter '+n+(b?' B':' A')+' solution',()=>{
   const q=exercise(n,b),p=n===3?q:q.goal;
   for(let t=0;t<=90;t++){
     const {sheets:s}=foldGeometry(p,t/90);
     assert.deepEqual(s.front.corners[0],s.side.corners[0]);
     assert.deepEqual(s.front.corners[0],s.top.corners[0]);
     assert.deepEqual(s.front.corners[1],s.top.corners[1]);
     assert.deepEqual(s.front.corners[3],s.side.corners[3]);
     const art=foldingDrawing(p,n===3?'A':'P',t/90);
     assert.doesNotMatch(art,/undefined|NaN|Infinity/);
     assert.equal((art.match(/data-plane=/g)||[]).length,3);
     for(const v of planeKeys)for(const [x,y] of [...s[v].corners,s[v].mark]){
        assert.ok(x>0&&x<560&&y>0&&y<344);
     }
   }
   const {sheets:s,scale}=foldGeometry(p,1);
   for(const v of planeKeys){
     const [x,y]=laidOut(p,v);
     close(s[v].mark[0],280+scale*x);close(s[v].mark[1],174+scale*y);
   }
 });
}
test('Dragging in a drawing only changes the axes it can actually show',()=>{
 const tool=dragPlane=>({def:{dragPlane}});
 assert.deepEqual(slideAxes('xy','side'),['','y']);
 assert.deepEqual(sheetShift(tool('xz'),'front',[0,0],5,-8),{x:.5});
 assert.deepEqual(sheetShift(tool('xz'),'top',[0,0],5,-8),{x:.5,z:-.8});
 assert.deepEqual(sheetShift(tool('xy'),'side',[0,0],8,-7),{y:.7});
 assert.deepEqual(sheetShift(tool('xy'),'top',[0,0],4,6),{x:.4});
 assert.deepEqual(sheetShift(tool('xy'),'front',[0,0],4,6),{x:.4,y:-.6});
 const pair={...tool('yz'),id:'cut-q'};
 assert.deepEqual(sheetShift(pair,'side',[-8,6],3,5),{z:-.3,y:-.5});
 assert.deepEqual(sheetShift(pair,'side',[8,6],3,5),{z:.3,y:-.5});
 assert.deepEqual(sheetShift(pair,'top',[1,-4],3,5),{z:-.5});
 assert.deepEqual(sheetShift(pair,'top',[1,4],3,5),{z:.5});
 assert.deepEqual(sheetShift(pair,'front',[1,4],3,5),{y:-.5});
});
