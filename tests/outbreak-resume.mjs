import test from 'node:test';
import assert from 'node:assert/strict';

test('OUTBREAK saves countdown changes at all 12 shops and pays before the ending film even offline',async t=>{
  const data=new Map(),account='shortfuse.online.test',key=account+'.save.alice';
  let writes=0;
  globalThis.__SHORTFUSE_CLOUD__={firebase:{projectId:'test'}};
  globalThis.window=new EventTarget();
  globalThis.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>{writes++;data.set(k,v);}};
  t.after(()=>{delete globalThis.window;delete globalThis.__SHORTFUSE_CLOUD__;delete globalThis.localStorage;});
  data.set(account,'alice');
  const values={'shortfuse.name':'Alice'};
  const initial=()=>data.set(key,JSON.stringify({revision:1,queue:[],values}));
  initial();
  const {scenario,stages}=await import('../src/modes/campaign/scenario-rules.js');
  const {saveScenario,saveIntermission,settleScenario}=await import('../src/modes/campaign/scenario-rewards.js');
  const {operateDock}=await import('./dock-driver.js');
  const {campaignSnapshot}=await import('../src/modes/campaign/scenario-checkpoint.js');
  const {currentCheckpoint}=await import('../src/cloud/checkpoints.js');
  const {readCache}=await import('../src/cloud/storage.js');
  const {createPlayer,applyCommands}=await import('../worker/progress.js');
  const player=createPlayer({name:'Alice'});
  values['shortfuse.wallet']=JSON.stringify(player.save.wallet);
  values['shortfuse.career']=JSON.stringify(player.career);
  initial();
  const lineup=['Scout','Bastion','Miro','Myth'];
  let payment,shops=0;
  const s=scenario('Scout',(event,game)=>{
    if(event==='waveComplete'){
      if(game.wavePlan.final)payment=settleScenario(game);
      else saveScenario(game,true);
    }
    if(event==='beforeShop'){saveIntermission(game);shops++;}
  },()=>.46,lineup);
  // Card drafts use the run ID, independently of the movement RNG. This run
  // includes a teammate with a medical drone, so a wave can finish above 20 HP.
  s.runId='ad706bc9-368c-467d-a977-13346ab84609';
  s.party.forEach((p,i)=>p.name='Agent '+i);
  s.me.cash=20000; // Exercise both supply purchases even when early objectives curtail bounties.
  s.offerCards();s.pickOpeningCard(0);
  saveScenario(s);
  for(let wave=1;wave<=16;wave++){
    if(s.phase==='won'){s.offerCards();assert(s.nextStage(0));saveScenario(s);}
    if(!s.grenade)assert(s.buy('grenade'));
    if(!s.med)assert(s.buy('med'));
    assert(s.start());
    s.me.hp=20;
    for(let i=0;i<4500&&!s.intermission&&s.phase==='wave';i++){
      operateDock(s);
      for(const z of s.mobs)if(z.hp)s.hit(z,s.me,100000);
      s.tick(1/30);
    }
    assert(s.intermission);
    if(s.extractionTime){
      if(wave===16){
        assert(payment);
        const {values}=readCache();
        assert.equal(JSON.parse(values['shortfuse.wallet']).coins,payment.total);
        assert.ok(JSON.parse(values['shortfuse.career']).xp>0);
        assert.equal(currentCheckpoint(),null);
      }
      while(s.phase==='wave')s.tick(1/30);
      continue;
    }
    const early=currentCheckpoint();
    assert.equal(early.wave,wave);
    const count=writes;
    saveIntermission(s);
    assert.equal(writes,count);
    const healed=Math.min(s.me.maxHP,s.me.hp+60);
    assert(s.use('med'));
    assert.equal(s.me.hp,healed);
    if(wave===1){ // Simulate hiding the page while still counting down.
      saveIntermission(s);
      assert.equal(currentCheckpoint().party[0].med,0);
    }
    assert(s.use('grenade'));
    while(s.phase==='wave')s.tick(1/30);
    const late=currentCheckpoint();
    assert.equal(late.wave,wave);
    assert(late.cleared);
    assert.equal(late.party[0].grenade,0);
    assert.equal(late.party[0].med,0);
    assert.equal(late.party[0].hp,healed);
    const back=scenario('Scout',()=>{},()=>.46,lineup,stages[late.stage-1],late.level,false,late);
    assert.equal(back.wave,s.wave);
    const party=game=>JSON.parse(JSON.stringify(campaignSnapshot(game).party))
      .map(p=>({...p,casts:{Q:0,C:0,E:0,X:0,...p.casts}}));
    assert.deepEqual(party(back),party(s));
  }
  assert.equal(shops,12);
  assert.equal(settleScenario(s),payment);
  const {queue,values:local}=readCache();
  assert.equal(queue.filter(c=>c.type==='wave').length,15);
  assert.equal(queue.filter(c=>c.type==='campaign').length,1);
  assert.equal(queue.filter(c=>c.type==='checkpoint').length,0);
  const remote=applyCommands(player,queue);
  assert.equal(remote.career.xp,JSON.parse(local['shortfuse.career']).xp);
  assert.equal(remote.save.wallet.coins,payment.total);
  assert.equal(remote.career.gifts.normal.issued,1);
});
