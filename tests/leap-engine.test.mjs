import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Box3,Vector3} from 'three';
import {groups,initialState,needsSolid,setLink,shows,tint,assemblyStep,separation} from '../engine/data.js';
import {unpack} from '../engine/geometry.js';
import {projectionBoard,screenPoint} from '../engine/projection.js';
import {teaching,engineCard} from '../engine/tutor.js';

const state=q=>initialState(new URLSearchParams(q));
const source=file=>readFileSync(new URL('../assets/leap1c/'+file,import.meta.url));
const parts=['section','solid'].flatMap((name,i)=>unpack(source(name+'-v1.bin'),!!i));
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,`${a} != ${b}`);

test('LEAP-1C web meshes match the four source assemblies and reuse common bodies once',()=>{
  assert.equal(parts.filter(p=>p.shared).reduce((n,p)=>n+p.solids,0),344);
  for(const [q,bodies,triangles] of [
    ['',3921,498606],['view=exterior',6502,741172],['view=exterior&bare=1',5619,594192],
    ['view=explode',4022,453126],['view=views',6502,741172]
  ]){
    const s=state(q),visible=parts.filter(p=>shows(s,p));
    assert.equal(visible.reduce((n,p)=>n+p.solids,0),bodies,q);
    assert.equal(visible.reduce((n,p)=>n+p.geometry.index.count/3,0),triangles,q);
    assert.equal(visible.some(p=>p.solid),needsSolid(s));
    assert.deepEqual(new Set(visible.filter(p=>p.part).map(p=>p.part)),new Set(groups.map(g=>g.id)));
  }
  for(const p of parts){
    const g=p.geometry;
    assert.ok(g.attributes.position.array.every(Number.isFinite));
    assert.ok(g.index.array.every(i=>i<g.attributes.position.count));
    assert.equal(g.attributes.position.count,g.attributes.normal.count);
    assert.equal(g.attributes.normal.normalized,true);
  }
  assert.throws(()=>unpack(Uint8Array.of(0,1,2,3)));
});

test('LEAP-1C uses whole moving rows inside the stationary section and two independent shafts',()=>{
  const normal=state(''),spin=state('overlay=rotors');
  const low=['fan','spinner','boostR','lptR','lpShaft'];
  const high=['hpcR','hptR','hpShaft'];
  for(const p of parts){
    const label=low.includes(p.tag)?'low':high.includes(p.tag)?'high':'';
    assert.equal(tint(spin,p),label);
    if(!shows(spin,p))continue;
    if(p.spool&&!p.tag.endsWith('Shaft'))assert.ok(p.shared||p.solid,p.tag);
    else assert.ok(shows(normal,p),p.tag);
  }
  assert.equal(needsSolid(state('overlay=flow')),false);
  assert.equal(needsSolid(state('part=fire&solo=1')),false);
  for(const g of groups){
    assert.equal(source(g.id+'.webp').subarray(8,12).toString(),'WEBP');
    for(const view of ['section','exterior','views','explode']){
      const s=state(`part=${g.id}&view=${view}&solo=1`);
      const items=parts.filter(p=>shows(s,p));
      assert.ok(items.length>0&&items.every(p=>p.part===g.id));
      assert.equal(teaching(s).title,g.name);
    }
  }
});

test('LEAP-1C links restore only known modes, selections, and bounded slider positions',()=>{
  for(const q of ['view=explode&part=hpt&spread=16','view=views&part=fire&solo=1',
    'view=exterior&bare=1','overlay=rotors','part=drive','overlay=flow']){
    const original=state(q),url=setLink(new URL('https://example.com/?chapter=10'),original);
    assert.equal(url.searchParams.get('chapter'),'10');
    assert.equal(url.searchParams.get('kit'),'leap1c');
    assert.deepEqual(initialState(url.searchParams),original);
  }
  const bad=state('view=constructor&part=prototype&solo=1&spread=nan&overlay=foo');
  assert.deepEqual(bad,state(''));
  assert.equal(state('view=explode&spread=-42').spread,0);
  assert.equal(state('view=explode&spread=111').spread,1);
  const card=engineCard(state('view=explode&spread=16&part=hpt'),{description:()=>''});
  assert.ok(card.step.includes('高压涡轮')&&card.step.includes('16%'));
});

test('assembly locates each group without moving the ones already placed or any later ones',()=>{
  for(let join=1;join<=6;join++){
    const s={...state('view=explode'),...assemblyStep(join,.37)};
    for(const [i,g] of groups.entries()){
      close(separation(s,g.id),i<join?0:i===join?.63:1);
    }
    const link=setLink(new URL('https://example.com/'),s);
    const restored=initialState(link.searchParams);
    assert.deepEqual(restored,s);
    const card=engineCard(restored,{description:()=>''});
    assert.ok(card.step.includes(`已装 ${join} / 6`));
    if(join<6)assert.equal(card.selection,groups[join].name);
  }
  for(const invalid of ['view=section&join=1','view=explode&join=7','view=explode&join=3.5']){
    assert.equal(state(invalid).join,0);
  }
});

test('first angle board preserves common scale, alignment, and depth from both reference axes',()=>{
  for(const [w,h] of [[304,228],[366,345],[981,641],[621,392]]){
    const {tiles,layout}=projectionBoard();
    const bounds=new Box3(new Vector3(0,-1.26,-1.25),new Vector3(5.4,1.67,1.25));
    layout(w,h,bounds);
    const project=p=>tiles.map(t=>screenPoint(p,t));
    const origin=project(new Vector3());
    const pts=project(new Vector3(1,1,1));
    const [[x,y],[u,v],[r,z]]=pts;
    close(x,r);close(y,v);
    const k=x-origin[0][0];
    assert.ok(k>0);
    close(k,origin[0][1]-y);close(k,r-origin[2][0]);
    close(k,u-origin[1][0]);close(k,z-origin[2][1]);
    for(const t of tiles.slice(0,3)){
      for(const p of [bounds.min,bounds.max]){
        const [i,j]=screenPoint(p,t);
        assert.ok(i>=t.x&&i<=t.x+t.w&&j>=t.y&&j<=t.y+t.h);
      }
    }
  }
});
