import test from 'node:test';
import assert from 'node:assert/strict';

test('Retry sync keeps one snapshot, sends each wave once and credits only the chosen attempt',async t=>{
  const account='shortfuse.online.qa',key=account+'.save.alice',data=new Map([[account,'alice']]);
  const values={'shortfuse.name':'Alice'};
  data.set(key,JSON.stringify({revision:1,queue:[],values}));
  globalThis.__SHORTFUSE_CLOUD__={firebase:{projectId:'qa'}};
  globalThis.window=new EventTarget();
  globalThis.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
  t.after(()=>{delete globalThis.window;delete globalThis.__SHORTFUSE_CLOUD__;delete globalThis.localStorage;});
  const {scenario,stages}=await import('../src/modes/campaign/scenario-rules.js');
  const {saveScenario,settleScenario}=await import('../src/modes/campaign/scenario-rewards.js');
  const {currentCheckpoint}=await import('../src/cloud/checkpoints.js');
  const {readCache}=await import('../src/cloud/storage.js');
  const {createPlayer,applyCommands}=await import('../worker/progress.js');
  const player=createPlayer({name:'Alice'});
  values['shortfuse.wallet']=JSON.stringify(player.save.wallet);
  values['shortfuse.career']=JSON.stringify(player.career);
  data.set(key,JSON.stringify({revision:1,queue:[],values}));
  const lineup=['Scout','Bastion','Miro','Myth'];
  const load=c=>scenario('Scout',()=>{},()=>.46,lineup,stages[(c?.stage??1)-1],'hard',false,c);
  let s=load();
  s.runId=crypto.randomUUID();
  for(const p of s.party)p.name=p.hero;
  s.offerCards();s.pickOpeningCard(0);saveScenario(s);
  function clear(wave){
    s.cleared=wave;s.wave=wave-1;s.me.damage+=100;
    saveScenario(s,true);
  }
  for(let wave=1;wave<=4;wave++)clear(wave);
  s=load(currentCheckpoint());
  s.offerCards();assert(s.nextStage(1));saveScenario(s);
  for(let wave=1;wave<=3;wave++)clear(wave);
  function lose(damage){
    s=load(currentCheckpoint());
    s.start();s.me.damage+=damage;
    for(const p of s.party)p.hp=0;
    s.tick(1/30);saveScenario(s);
    assert(currentCheckpoint().defeated);
    assert.equal(settleScenario(s),null);
  }
  lose(9999);
  const sync=()=>{
    const cache=readCache();
    assert.equal(cache.queue.filter(c=>c.type==='checkpoint').length,1);
    applyCommands(player,cache.queue);
    data.set(key,JSON.stringify({...cache,queue:[],checkpoint:player.run.checkpoint}));
    s=load(currentCheckpoint());
  };
  sync();
  assert.equal(player.run.wave,7);
  assert(s.retryStage());saveScenario(s);
  sync();
  assert.equal(player.run.wave,7);
  assert.equal(player.run.checkpoint.wave,4);
  assert.equal(s.me.damage,400);
  for(let i=0;i<5;i++){
    clear(1);lose(3000);
    assert(s.retryStage());saveScenario(s);
    assert.equal(readCache().queue.length,1);
    assert.equal(s.me.damage,400);
  }
  clear(1);lose(501);
  assert.equal(player.save.wallet.coins,0);
  assert.equal(player.career.xp,0);
  const payment=settleScenario(s,{endRun:true});
  assert.equal(payment.damage,1001);assert.equal(payment.total,16);assert.equal(payment.xp,131);
  assert.equal(settleScenario(s,{endRun:true}),payment);
  assert(!s.retryStage());
  assert.equal(currentCheckpoint(),null);
  const {queue}=readCache();
  assert.deepEqual(queue.map(e=>e.type),['campaignLoss']);
  for(let i=0;i<2;i++)applyCommands(player,queue);
  assert.equal(player.run,null);
  assert.equal(player.save.wallet.coins,16);
  assert.equal(player.career.xp,131);
  assert.equal(player.career.gifts,undefined);
  assert.deepEqual(player.save.outbreak.hard,{wave:7,wins:0});
});
