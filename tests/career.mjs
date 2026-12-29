import test from 'node:test';
import assert from 'node:assert/strict';
import {careerFromSave,campaignXP,levelOf,matchXP,recordBoard,totals,rates} from '../src/core/career.js';
import {browserProfile,fileProfile} from '../src/cloud/migration.js';
import {applyCommands,createPlayer} from '../worker/progress.js';
import {newWallet} from '../src/weapons/skin-choice.js';

const legacy={game:'Shortfuse',version:2,name:'Tháng Mười',wallet:{...newWallet(),coins:7530},history:[],
  settings:{mouse:100,volume:65,music:true}};
function board(i,hero='Bruma',map='lab'){
  const count=map==='port'?3:5;
  const roster=Array.from({length:count*2},(_,j)=>({hero:j?'Scout':hero,name:'A'+j,team:j<count?1:0,
    stats:{kills:j?2:10,deaths:4,assists:3},combat:{damage:432,hits:i+1,heads:1,bonus:0,plants:0,defuses:0}}));
  return {roster,time:1700000000000+i,viewer:0,map,rounds:count===3?3:8,scores:count===3?[40,40]:[3,5]};
}
test('Account XP separates the two modes, team MVP, draws and level carry',()=>{
  for(const [map,values] of [['lab',[150,100,50]],['port',[200,125,75]]]){
    for(const [i,score] of [4,3,2].entries()){
      assert.equal(matchXP(map,score,3,false),values[i]);
      assert.equal(matchXP(map,score,3,true),values[i]+[50,0,20][i]);
    }
  }
  let threshold=0;
  for(let level=1;level<100;level++){
    const required=2000+200*(level-1);
    assert.deepEqual(levelOf(threshold),{level,required,progress:0});
    assert.deepEqual(levelOf(threshold+required-1),{level,required,progress:required-1});
    threshold+=required;
  }
});
test('Campaign XP scales only placement by fully cleared stages and rounds up the sum',()=>{
  assert.deepEqual([1,2,3,4].map(place=>campaignXP(201,place)),[502,302,102,52]);
  assert.deepEqual([0,1,2,3,4].map(n=>campaignXP(100,4,n)),[1,13,26,38,51]);
  assert.equal(campaignXP(0,3,0),1);
  assert.equal(campaignXP(15500,2,2),228);
});
test('Agent career totals survive history eviction, weighted HS and KDA come only from PvP',()=>{
  const state=createPlayer({name:'Day'},false);
  const commands=Array.from({length:12},(_,i)=>({type:'match',match:board(i)}));
  commands.push({type:'match',match:board(12,'Miro','port')});
  applyCommands(state,commands);
  assert.equal(state.save.history.length,10);
  assert.equal(state.career.xp,2525);
  assert.equal(state.career.agents.Bruma.games,12);
  assert.equal(state.career.agents.Miro.draws,1);
  const stats=totals(state.career);
  assert.equal(stats.games,13);
  assert.deepEqual(rates(stats),{win:12/13,headshot:13/91,kda:13/4});
  assert.equal(rates({...stats,hits:0,heads:0}).headshot,null);
  assert.equal(rates({...stats,deaths:0}).kda,169);
});
test('Online migration seeds old boards exactly once and ignores fabricated XP or cosmetics',()=>{
  const state=createPlayer({guest:{...legacy,history:[board(4)],career:{xp:100000}}},true);
  assert.equal(state.career.xp,200);
  delete state.career;
  const edit={type:'prefs',prefs:{'shortfuse.mouse':'105'}};
  applyCommands(state,[edit,edit]);
  assert.equal(state.career.xp,200);
  assert.deepEqual(state.career.look,{avatar:'shortfuse',frame:null,owned:{avatar:['shortfuse'],frame:[]}});
  for(const [kind,id] of [['avatar','Bruma'],['frame','rank'],['frame','default'],['avatar',null],['unknown','shortfuse']])
    assert.throws(()=>applyCommands(state,[{type:'cosmetic',kind,id}]));
  applyCommands(state,[{type:'cosmetic',kind:'avatar',id:'shortfuse'},{type:'cosmetic',kind:'frame',id:null}]);
  assert.equal(state.career.look.frame,null);
});
test('The season ledger preserves peak and final rank across the switch with 50 recent ranked results',()=>{
  const career=careerFromSave(legacy);
  for(let i=3;i<=60;i++)recordBoard(career,{...board(i),ranked:{games:i,points:1500-i,season:'1',delta:i===3?null:-1}});
  recordBoard(career,{...board(70),ranked:{games:1,points:null,season:'2',delta:null}});
  assert.equal(career.ranked.length,50);
  assert.equal(career.ranked[0].season,'2');
  assert.deepEqual(career.seasons['1'],{games:60,points:1440,peak:1497});
  assert.deepEqual(career.seasons['2'],{games:1,points:null,peak:null});
  assert.equal(career.agents.Bruma.games,59);
});
test('Both migration sources validate old data, previewing a file never changes browser data',async t=>{
  const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  const map=new Map([['shortfuse.name','Local'],['shortfuse.wallet',JSON.stringify(legacy.wallet)]]);
  Object.defineProperty(globalThis,'localStorage',{value:{getItem:k=>map.get(k)??null},configurable:true});
  t.after(()=>{if(old)Object.defineProperty(globalThis,'localStorage',old);else delete globalThis.localStorage;});
  const local=browserProfile();
  assert.equal(local.name,'Local');
  assert.equal(local.wallet.coins,7530);
  const file=s=>new File([JSON.stringify(s)],'old.json');
  const data=await fileProfile(file({...legacy,career:{xp:1e9},ranked:{season:'2026-Q4',games:5,elo:1450,points:1320}}));
  assert.equal(data.name,legacy.name);
  assert.equal(data.ranked.season,'1');
  assert.equal(data.career,undefined);
  assert.equal((await fileProfile(file({...legacy,version:1}))).wallet.coins,0);
  await assert.rejects(fileProfile(file({...legacy,wallet:{...legacy.wallet,coins:-1}})),/file/);
  await assert.rejects(fileProfile(file('x'.repeat(256*1024))),/size/);
  assert.deepEqual(browserProfile(),local);
});
