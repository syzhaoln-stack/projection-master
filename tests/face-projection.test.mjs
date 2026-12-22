import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
import {faceBook} from '../reading/face-map.js';
import {studySet,studyFaces} from '../reading/face-lessons.js';

const root=new URL('../.cache/print-public/readings/',import.meta.url);
function get(id){
 const {renderMesh}=JSON.parse(inflateSync(readFileSync(new URL(id+'.bin',root))));
 const book=faceBook(renderMesh.faces);
 return {book,mesh:renderMesh.faces};
}
test('each textbook face can be picked again on its own surface and produces three finite paths',()=>{
 const files=readdirSync(root).filter(f=>f.endsWith('.bin'));
 assert.ok(files.length>=31);
 let faces=0;
 for(const file of files){
  const key=file.slice(0,-4);
  const {book}=get(key);
  for(const group of book.groups){
    faces++;
    assert.equal(book.byTriangle(group.start/3),group);
    assert.ok(book.nearest(group.point).distance<1e-5);
    const s=book.select(group);
    for(const item of Object.values(s.views)){
     assert.ok(item.d.startsWith('M')&&!item.d.match(/NaN|Infinity/),key+': '+group.number);
     if(['line','curve'].includes(item.kind))assert.equal(item.tint,undefined);
     else assert.ok(item.tint.area<=group.area*1.04+.02);
    }
  }
  if(!key.includes('-cut-')){
   const [id,n]=key.split('-'),args=[id,Number(n||0),!!n];
   const recommended=studySet(book,...args);
   assert.deepEqual(recommended.map(item=>item.name),studyFaces(...args).map(item=>item.name),key);
  }
 }
 assert.ok(faces>=476);
});
test('the annular end of 5-6 remains hollow and collapses in elevation',()=>{
 const {book}=get('textbook56-0');
 const g=studySet(book,'textbook56',0,true)[0].group;
 const {front,side,top}=book.select(g).views;
 assert.equal(front.kind,'line');assert.equal(side.kind,'line');assert.equal(top.kind,'true');
 assert.equal(top.d.split('M').length,3);
 assert.ok(Math.abs(top.tint.area-Math.PI*(10.5**2-7.6**2))<.3);
});
test('a real-shape projection can be occluded, and the rear arch collapses to an arc',()=>{
 const {book}=get('textbook56-3');
 const [rear,front,floor]=studySet(book,'textbook56',3,true);
 const arc=book.select(rear.group).views.front;
 assert.equal(arc.kind,'curve');
 assert.equal(book.select(floor.group).views.top.kind,'true');
 assert.equal(book.select(floor.group).views.top.tint.area,0);
 assert.ok(book.select(front.group).views.top.tint.area>12);
});
test('P is perpendicular to the front projection plane, both other views are foreshortened',()=>{
 const {book}=get('textbook55-1');
 const {front,side,top}=book.select(studySet(book,'textbook55',1,true)[0].group).views;
 assert.deepEqual([front.kind,side.kind,top.kind],['line','short','short']);
 assert.ok(Math.abs(side.ratio**2+top.ratio**2-1)<1e-6);
});
