import test from 'node:test';
import assert from 'node:assert/strict';
import {modeFromUrl,requestFor,simulationReply,normalizeJob,historyContext,terminal,FOLLOW_CONVERSATION} from './director-core.mjs';
const id='12345678-1234-1234-1234-123456789abc';
test('demo and simulate URLs are strictly offline for chat',()=>{
  assert.equal(modeFromUrl('https://office.test/?simulate=1'),'simulation');
  assert.equal(modeFromUrl('https://office.test/?demo'),'simulation');
  assert.equal(modeFromUrl('https://office.test/'),'workspace');
  assert.throws(()=>requestFor('simulation','chat','hi',[],id));
  assert.throws(()=>requestFor('simulation','plan','hi',[],id));
});
test('director request: no tools, bounded text and stable idempotency',()=>{
  const a=requestFor('workspace','chat','Привет',[],id);
  assert.equal(a.path,'/api/dictator/jobs');
  assert.equal(a.body.allow_tools,false);
  assert.equal(a.body.idempotency_key,'director-web:'+id);
  assert.match(a.body.prompt,/AI DIRECTOR/);
  assert.deepEqual(a,requestFor('workspace','chat','Привет',[],id));
  assert.throws(()=>requestFor('workspace','chat','',[],id));
});
test('approved planner request: no tools and bounded five steps',()=>{
  const a=requestFor('workspace','plan','Цель',[],id);
  assert.equal(a.path,'/api/dictator/plans');
  assert.equal(a.body.allow_tools,false);
  assert.equal(a.body.max_steps,5);
  assert.match(a.body.goal,/Цель/);
  const mapped=requestFor('workspace','plan','AI OPERATOR затем AI MANAGER',[],id);
  assert.match(mapped.body.goal,/operator затем analyst/);
  assert.doesNotMatch(mapped.body.goal,/AI MANAGER|AI OPERATOR/);
  assert.match(mapped.body.goal,/"depends_on":\[\]/);
  assert.match(mapped.body.goal,/"depends_on":\["step_1"\]/);
  const history=[{kind:'chat',status:'succeeded',input:'OLD_GOAL',answer:'OLD_REPLY'}];
  assert.doesNotMatch(requestFor('workspace','plan','NEW_GOAL',history,id).body.goal,/OLD_GOAL/);
  assert.match(requestFor('workspace','plan',FOLLOW_CONVERSATION,history,id).body.goal,/OLD_GOAL/);
});
test('context only completed chat, no plan or pending input',()=>{
  const c=historyContext([{kind:'chat',status:'succeeded',input:'hello',answer:'world'},{kind:'plan',status:'succeeded',input:'SECRET1'},{kind:'chat',status:'queued',input:'SECRET2'}]);
  assert.match(c,/hello/);assert.match(c,/world/);assert.doesNotMatch(c,/SECRET/);
});
test('real response shape and planner children are read from API, not fabricated',()=>{
  assert.equal(normalizeJob({status:'succeeded',result:{hermes_result:{final_response:'OK'}}}).answer,'OK');
  const p=normalizeJob({status:'succeeded',result:{planner:{summary:'Plan',child_jobs:[{job_id:id,title:'Step',role:'analyst'},{job_id:'fake'}]}}},'plan');
  assert.equal(p.children.length,1);assert.equal(p.children[0].id,id);
  assert.equal(p.children[0].status,'queued');assert.equal(p.children[0].role,'AI MANAGER');
  assert.equal(terminal('retry_wait'),false);assert.equal(terminal('succeeded'),true);
});
test('simulation provides explicitly labeled local scenario',()=>{
  assert.match(simulationReply('chat','hi',[]).answer,/учебном/);
  assert.match(simulationReply('chat','Хочу развивать магазин',[]).answer,/измеримый результат/);
  const p=simulationReply('plan','test',[]);assert.match(p.answer,/не отправлены/);assert.equal(p.children.length,3);
});
