import test from 'node:test';
import assert from 'node:assert/strict';

test('Temporary quota failure preserves strict wave order with a single unsent checkpoint',async t=>{
  const data=new Map(),account='shortfuse.online.test',key=account+'.save.alice';
  data.set(account,'alice');
  data.set(key,JSON.stringify({revision:1,queue:[],values:{'shortfuse.name':'Alice'}}));
  let quota=false;
  globalThis.__SHORTFUSE_CLOUD__={firebase:{projectId:'test'}};
  globalThis.window=new EventTarget();
  globalThis.localStorage={getItem:key=>data.get(key)??null,setItem:(key,value)=>{
    if(quota)throw Error('quota');
    data.set(key,value);
  }};
  t.after(()=>{delete globalThis.window;delete globalThis.__SHORTFUSE_CLOUD__;delete globalThis.localStorage;});
  const {scenario}=await import('../src/modes/campaign/scenario-rules.js');
  const {saveScenario}=await import('../src/modes/campaign/scenario-rewards.js');
  const {currentCheckpoint,abandon}=await import('../src/cloud/checkpoints.js');
  const {readCache,writeCache,uid}=await import('../src/cloud/storage.js');
  const {nextPacket,acknowledge}=await import('../src/cloud/sync.js');
  const {createPlayer,applyCommands}=await import('../worker/progress.js');
  assert.equal(uid,'alice');
  const s=scenario('Scout');
  s.party.forEach((p,i)=>p.name='Player '+i);
  s.runId=crypto.randomUUID();
  s.offerCards();s.pickOpeningCard(0);
  saveScenario(s);
  const initial=readCache(),packet=nextPacket(initial);
  writeCache(uid,initial);
  s.cleared=1;saveScenario(s,true);
  quota=true;s.cleared=2;
  assert.throws(()=>saveScenario(s,true),/quota/);
  assert.equal(currentCheckpoint().wave,1);
  quota=false;s.cleared=3;saveScenario(s,true);
  for(let i=0;i<50;i++)saveScenario(s);
  const queued=readCache();
  assert.deepEqual(nextPacket(queued),packet);
  assert.equal(queued.queue.filter(c=>c.type==='checkpoint').length,2); // immutable flight + latest
  assert.deepEqual(queued.queue.filter(c=>c.type==='wave').map(c=>c.wave),[1,2,3]);
  const state=applyCommands(createPlayer({name:'Alice'}),packet.commands);
  const rest=acknowledge(queued,packet,{revision:2,checkpoint:state.run.checkpoint});
  assert.equal(currentCheckpoint(rest).wave,3);
  applyCommands(state,rest.queue);
  assert.equal(state.run.wave,3);
  assert.equal(state.run.checkpoint.wave,3);
  abandon(s.runId);
  assert.equal(currentCheckpoint(),null);
  assert.equal(readCache().queue.filter(c=>c.type==='checkpoint').length,1);
});
