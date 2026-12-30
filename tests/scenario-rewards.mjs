import {operateDock} from './dock-driver.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {scenario,stages} from '../src/modes/campaign/scenario-rules.js';
import {previewLoss,settleScenario,rankSquad,campaignReward} from '../src/modes/campaign/scenario-rewards.js';
import {walletKey,readWallet} from '../src/weapons/skin-choice.js';
import {newMissions} from '../src/core/missions.js';
import {exportSave,parseSave} from '../src/core/player-save.js';

function account(t){
  const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  const wallet={coins:980,owned:['goldsmith'],equipped:'goldsmith',missions:newMissions(()=>.4)};
  const data=new Map([['shortfuse.name','Hạ Vy'],[walletKey,JSON.stringify(wallet)]]);
  const writes=[];
  const storage={
    getItem:key=>data.get(key)??null,
    setItem(key,value){writes.push(key);data.set(key,value);}
  };
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:storage});
  t.after(()=>{
    if(old)Object.defineProperty(globalThis,'localStorage',old);
    else delete globalThis.localStorage;
  });
  return {data,storage,writes,wallet};
}

function finished(damage){
  const party=[damage,3000,2000,1000].map((damage,slot)=>({damage,slot,kills:0,saves:0}));
  const stage=stages.at(-1);
  return {party,me:party[0],stage,cleared:stage.waves.length,campaignStart:1,phase:'won'};
}

test('PvE places 1–4 use individual damage rounded once, with no duplicate payments or roster changes',t=>{
  const {wallet,writes}=account(t);
  let coins=wallet.coins;
  for(const [damage,place,base,bonus] of [[4050,1,41,25],[2249,2,22,15],[1006,3,10,10],[110,4,1,0]]){
    const s=finished(damage);
    const before=[...s.party];
    const reward=settleScenario(s);
    coins+=base+bonus;
    assert.deepEqual(reward,{place,damage,base,bonus,total:base+bonus,balance:coins});
    assert.equal(settleScenario(s),reward);
    assert.deepEqual(s.party,before);
    assert.deepEqual(readWallet(),{...wallet,coins});
    assert.deepEqual(writes,Array(place).fill([walletKey,'shortfuse.outbreak']).flat());
  }
  const save=parseSave(exportSave());
  assert.deepEqual(save.wallet,{...wallet,coins});
  assert.deepEqual(save.history,[]);
  assert.deepEqual(save.outbreak.normal,{wave:16,wins:4});
});

test('Damage ties use kills, saves then original slot',t=>{
  account(t);
  const s=finished(2000);
  s.party[2].saves=3;
  assert.deepEqual(rankSquad(s.party).map(p=>p.slot),[1,2,0,3]);
  s.me.kills=1;
  assert.deepEqual(rankSquad(s.party).map(p=>p.slot),[1,0,2,3]);
  s.party[2].kills=1;s.me.saves=3;
  assert.equal(settleScenario(s).place,2);
});

test('Pay only on the last clear after all 16 waves, never at the boss hit or in practice',t=>{
  const {wallet,writes}=account(t);
  for(const start of [2,3,4,1]){
    const rewards=[];
    let collapse=false,hitDamage=0;
    const s=scenario('Warden',(kind,target,source,amount)=>{
      if(kind==='hit'&&source===s.me)hitDamage+=amount;
      if(kind==='collapse'){
        collapse=true;
        assert.equal(settleScenario(s),null);
      }
      if(kind==='end')rewards.push(settleScenario(s));
    },()=>.46,null,stages[start-1]);
    do{
      for(const wave of s.stage.waves){
        assert(s.start());
        while(s.phase==='wave'&&s.clock<100){
          operateDock(s);
          for(const z of s.mobs)if(z.hp)s.hit(z,s.me,100000);
          s.tick(1/30);
        }
        assert.notEqual(s.phase,'wave',wave.name);
      }
      assert.equal(s.phase,'won');
    }while(s.nextStage());
    assert(collapse);
    assert.equal(rewards.length,(5-start)*4);
    if(start===1){
      const reward=rewards.pop();
      assert.equal(reward.damage,hitDamage);
      assert.equal(reward.balance,wallet.coins+Math.round(hitDamage/100)+25);
      assert.equal(settleScenario(s),reward);
    }
    assert(rewards.every(r=>r===null));
    assert.equal(writes.length,start===1?2:0);
  }
});

test('A loss, incomplete wave or stage transfer never touches the wallet',t=>{
  const {writes}=account(t);
  for(const patch of [{phase:'lost'},{phase:'shop'},{phase:'wave'},{cleared:3},{destination:stages[3]}]){
    assert.equal(settleScenario(Object.assign(finished(9000),patch)),null);
  }
  assert.deepEqual(writes,[]);
});

test('Failed saves preserve the wallet and can be retried once storage recovers',t=>{
  const {data,storage,writes,wallet}=account(t);
  const s=finished(5000);
  data.set(walletKey,'invalid');
  assert.equal(settleScenario(s).balance,null);
  assert.equal(data.get(walletKey),'invalid');
  data.set(walletKey,JSON.stringify(wallet));
  const write=storage.setItem;
  storage.setItem=()=>{throw new Error('quota');};
  assert.equal(settleScenario(s).balance,null);
  assert.deepEqual(readWallet(),wallet);
  storage.setItem=write;
  assert.equal(settleScenario(s).balance,wallet.coins+75);
  assert.equal(settleScenario(s).balance,wallet.coins+75);
  assert.deepEqual(writes,[walletKey,'shortfuse.outbreak']);
});

test('A wipe previews the final attempt, paying only on explicit exit with two whole stages cleared',t=>{
  const {wallet,writes}=account(t);
  const s=Object.assign(finished(2401),{phase:'lost',stage:stages[2],cleared:2,destination:stages[3]});
  assert.equal(settleScenario(s),null);
  const preview=previewLoss(s);
  assert.deepEqual(preview,{lost:true,damage:2401,stages:2,place:2,xp:163,base:24,bonus:8,total:32});
  assert.deepEqual(readWallet(),wallet);
  assert.deepEqual(writes,[]);
  const reward=settleScenario(s,{endRun:true});
  assert.deepEqual(reward,{...preview,balance:wallet.coins+32});
  assert.equal(settleScenario(s,{endRun:true}),reward);
  assert.equal(settleScenario({...s,campaignStart:3},{endRun:true}),null);
  assert.equal(readWallet().coins,wallet.coins+32);
  assert.deepEqual(writes,[walletKey]);
});

test('OUTBREAK scales only the placement bonus by whole stages, rounding each component once',()=>{
  for(const [place,bonus] of [[1,[0,6,13,19,25]],[2,[0,4,8,11,15]],[3,[0,3,5,8,10]],[4,[0,0,0,0,0]]]){
    for(const [n,extra] of bonus.entries()){
      assert.deepEqual(campaignReward(1250,place,n),{place,damage:1250,base:13,bonus:extra,total:13+extra});
    }
  }
});
