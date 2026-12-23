import test from 'node:test';
import assert from 'node:assert/strict';
import {lessonContext, localIdentity} from '../tutor/context.js';
import {requestEditPlan,validateEditPlan} from '../ai-edit-protocol.js';
import {boreEvidence} from '../print/tutor.js';
import {POSES} from '../print/geometry.js';

test('the shared assistant sends only the selected lesson and public fields',async()=>{
  const context=lessonContext({
    key:'chapter:2:A',title:'第 2 章',step:'调整凸台高度',goal:'把底板和凸台相加。',
    rows:[['底板厚度','8 mm'],['当前凸台高度','0 mm']],challenge:true,
    answer:'never-serialize',capture:()=>[],suggestions:['client-only']
  });
  assert.equal(context.modelFacts.currentStep.label,'调整凸台高度');
  assert.match(context.description,/未提交/);
  const requests=[];
  await requestEditPlan({mode:'shared',proxyUrl:'https://classroom.example.org',instruction:'给点提示',context,
    fetchImpl:async(url,options)=>{
      requests.push({url,options});
      const result={targetId:context.targetId,summary:'先看底板。',changes:[]};
      return {ok:true,json:async()=>({choices:[{finish_reason:'stop',message:{role:'assistant',content:JSON.stringify(result)}}]})};
    }});
  const [{options}]=requests;
  assert.equal(options.headers.Authorization,undefined);
  assert.doesNotMatch(options.body,/never-serialize|client-only|privateSource|canCapture/);
  const prompt=JSON.parse(JSON.parse(options.body).messages.at(-1).content);
  assert.match(prompt.context.modelFacts.summary,/当前凸台高度：0 mm/);
  assert.deepEqual(prompt.context.parameters,[]);
  assert.throws(()=>validateEditPlan({targetId:context.targetId,summary:'试图代做',changes:[{key:'height',value:16}]},context));
});

test('different models and different steps never share an import identity or question history',()=>{
  const file={name:'same.obj'},other={name:'same.obj'};
  assert.equal(localIdentity(file),localIdentity(file));
  assert.notEqual(localIdentity(file),localIdentity(other));
  assert.ok(!localIdentity(file).includes('same'));
  const stage=index=>lessonContext({original:{conversationId:'compound:a',targetId:'compound:a:1',stage:{index},label:'零件'}});
  assert.notEqual(stage(0).conversationId,stage(1).conversationId);
  const quiz=b=>lessonContext({key:'chapter:2:'+b,title:'第 2 章',step:'判断',challenge:true});
  assert.notEqual(quiz('A').conversationId,quiz('B').conversationId);
});

test('editable workbench keeps its original edit target, values and validation bounds',()=>{
  const input={targetId:'compound:test:2',label:'底槽',conversationId:'compound:test',
    parameters:[{key:'l',value:5,min:1,max:7,step:1,unit:'格',label:'长度'}]};
  const ctx=lessonContext({original:input,step:'切槽'});
  assert.equal(ctx.targetId,input.targetId);
  const edit=value=>validateEditPlan({targetId:ctx.targetId,summary:'核对长度',changes:[{key:'l',value}]},ctx);
  assert.equal(edit(3).changes[0].value,3);
  assert.throws(()=>edit(8));
});

test('bracket evidence uses the build axis and scale, never the screen vertical',()=>{
  const evidence=(pose,scale=100,id='textbook13B')=>boreEvidence({
    id,poseAxes:POSES.find(p=>p.id===pose).axes,settings:{scale},sourceUnitMm:1
  });
  assert.match(evidence('base'),/23–31 mm/);
  assert.match(evidence('base',50),/11.5–15.5 mm/);
  assert.match(evidence('flip'),/13–21 mm/);
  assert.match(evidence('left'),/43–51 mm/);
  assert.match(evidence('right'),/13–21 mm/);
  assert.match(evidence('base',100,'textbook13C'),/余厚约 1 mm/);
  for(const key of ['front','back']){
    assert.match(evidence(key),/成层方向平行/);
    assert.doesNotMatch(evidence(key),/上半圈朝下/);
  }
  assert.equal(evidence('base',100,'file'),'');
});
