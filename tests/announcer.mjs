import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createAnnouncer,openingCalls,roundHonors} from '../src/audio/announcer.js';
import {Objective} from '../src/modes/pvp/objective.js';
import {beginRound} from '../src/ui/scoreboard.js';
import {newAccount,pickup,purchase,freshGun,takeGun} from '../src/weapons/loadout.js';

function players() {
  return Array.from({length:6},(_,i)=>{
    const p={team:i<3?1:0,name:'Player '+i,hp:100,...newAccount()};
    beginRound(p,true);
    return p;
  });
}

test('One intro voice per milestone except the 4–0 switch',()=>{
  const calls=(round,...score)=>openingCalls({round,score});
  assert.deepEqual(calls(4,3,0),['last-round']);
  assert.deepEqual(calls(5,4,0),['switching-side','match-point']);
  assert.deepEqual(calls(5,0,4),['switching-side','match-point']);
  assert.deepEqual(calls(5,3,1),['switching-side']);
  assert.deepEqual(calls(6,1,4),['match-point']);
  assert.deepEqual(calls(9,4,4),['sudden-death']);
  for(const name of ['last-round','switching-side','ace','flawless','team-ace','thrifty']) {
    const bytes=readFileSync(new URL('../assets/sounds/'+name+'.mp3',import.meta.url));
    assert(bytes.length>5000,name);
  }
});

test('Three individual kills give team ace, superseded by a flawless win',()=>{
  const roster=players();
  for(const p of roster) {
    if(p.team===1) p.kills=1;
    else p.hp=0;
  }
  assert.deepEqual(roundHonors(roster,1,2),[{id:'flawless',team:1}]);
  roster[1].hp=0;
  assert.deepEqual(roundHonors(roster,1,2),[{id:'team-ace',team:1}]);
  roster[0].kills=3;
  roster[1].kills=roster[2].kills=0;
  assert.deepEqual(roundHonors(roster,1,2),[{id:'ace',name:'Player 0',team:1}]);
  assert.deepEqual(roundHonors(roster,0,2),[{id:'ace',name:'Player 0',team:1}]);
});

test('Thrifty ignores pickups and remembers discarded primaries',()=>{
  const roster=players(),[a,b,,enemy]=roster;
  const awards=()=>roundHonors(roster,1,2).map(a=>a.id);
  purchase(a,'light');
  purchase(enemy,'light');
  assert.deepEqual(awards(),['flawless']);
  assert(!purchase(a,'m700'));
  enemy.cash=8000;
  purchase(enemy,'ak');
  pickup(a,freshGun('mp5'));
  assert.deepEqual(awards(),['flawless','thrifty']);
  b.cash=900;
  assert(purchase(b,'m700'));
  takeGun(b,1);
  assert.deepEqual(awards(),['flawless']);
  beginRound(b,false);
  assert.equal(b.spent,0);
  assert(!b.boughtPrimary);
});

test('Thrifty requires a primary purchase only on the losing side, regardless of spend',()=>{
  for(const winner of [0,1]) {
    const roster=players();
    const [a,b]=roster.filter(p=>p.team===winner);
    const [enemy,teammate]=roster.filter(p=>p.team!==winner);
    const thrifty=()=>roundHonors(roster,winner,2).filter(a=>a.id==='thrifty');
    enemy.cash=3000;
    assert(purchase(enemy,'deagle'));
    pickup(teammate,freshGun('ak'));
    assert.deepEqual(thrifty(),[]);
    assert(purchase(enemy,'m700'));
    a.cash=2000;
    assert(purchase(a,'heavy'));
    assert(purchase(b,'deagle'));
    assert(a.spent+b.spent>enemy.spent);
    assert.deepEqual(thrifty(),[{id:'thrifty',team:winner}]);
    assert.deepEqual(roundHonors(roster,1-winner,2).filter(a=>a.id==='thrifty'),[]);
    beginRound(enemy,false);
    assert.equal(enemy.guns[1].id,'m700');
    assert.deepEqual(thrifty(),[]);
  }
});

test('A carried primary blocks Thrifty even if picked up last round and dropped immediately',()=>{
  for(const source of ['purchase','pickup']) {
    const roster=players(),[,,ally,,,enemy]=roster;
    const thrifty=()=>roundHonors(roster,1,2).some(a=>a.id==='thrifty');
    ally.cash=enemy.cash=3000;
    if(source==='purchase') assert(purchase(ally,'ak'));
    else assert(pickup(ally,freshGun('ak')).taken);
    for(const p of roster) beginRound(p,false);
    assert(purchase(enemy,'mp5'));
    assert(!thrifty());
    takeGun(ally,1);
    ally.hp=0;
    assert(!thrifty());
    for(const p of roster) beginRound(p,false);
    assert(purchase(enemy,'m700'));
    assert(thrifty());
  }
});

test('Pistol rounds suppress only Thrifty, including the round after switching sides',()=>{
  for(const winner of [0,1]) {
    const roster=players();
    const buyer=roster.find(p=>p.team!==winner);
    buyer.cash=900;
    assert(purchase(buyer,'m700'));
    const honors=round=>roundHonors(roster,winner,round).map(a=>a.id);
    for(const round of [1,5]) assert.deepEqual(honors(round),['flawless']);
    for(const round of [2,4,6,9]) assert.deepEqual(honors(round),['flawless','thrifty']);
  }
});

test('Round text and audio wait for a completed defuse or explosion after the third kill',t=>{
  const previous=globalThis.document;
  t.after(()=>{
    if(previous===undefined) delete globalThis.document;
    else globalThis.document=previous;
  });
  globalThis.document={createElement:()=>({dataset:{},append(){},setAttribute(){}})};
  for(const defuse of [true,false]) {
    const roster=players(),defender=roster[3];
    const objective=new Objective({bomb:[0,0]},{open:()=>true});
    objective.site={name:'A'};
    Object.assign(defender,{x:0,z:0,kills:3});
    for(const p of roster) if(p.team===1) p.hp=0;
    const audio=[];
    const announcer=createAnnouncer(document.createElement('div'),{announce:id=>audio.push(id)});
    const finish=()=>announcer.finishRound(roster,objective,1);
    objective.advance(.1,roster,0,false);
    for(const dt of [0,3.5,3.49]) {
      objective.hold(defender,dt);
      finish();
      assert.equal(objective.winner,null);
      assert.equal(announcer.title,'');
      assert.deepEqual(audio,[]);
    }
    if(defuse) objective.hold(defender,.01);
    else objective.advance(40,roster,0,false);
    assert.equal(objective.winner,defuse?0:1);
    finish();
    const result=defuse?'bomb-defused':'bomb-detonated';
    assert.equal(announcer.title,defuse?'BOMB DEFUSED!':'BOMB DETONATED!');
    assert.deepEqual(audio,[result]);
    assert(readFileSync(new URL('../assets/sounds/'+result+'.mp3',import.meta.url)).length>5000);
    announcer.advance(1.5);
    assert.equal(announcer.title,'ACE!');
    assert.deepEqual(audio,[result,'ace']);
    announcer.advance(3);
    finish();
    assert.equal(announcer.title,'');
    assert.deepEqual(audio,[result,'ace']);
  }
});

test('Fifth kill waits for round resolution and the global ACE before the agent speaks',async t=>{
  const {createAbilityVoices}=await import('../src/audio/ability-voices.js');
  const previous=globalThis.document;
  t.after(()=>{if(previous===undefined) delete globalThis.document;else globalThis.document=previous;});
  globalThis.document={createElement:()=>({dataset:{},append(){},setAttribute(){}})};
  const roster=Array.from({length:10},(_,i)=>({name:'Bot',hero:'Miro',team:i<5?0:1,kills:0,hp:i<5?100:0}));
  const player=roster[2],heard=[];
  const audio={announce(name){
    const line={name,paused:false};
    heard.push(line);
    return line;
  }};
  const voices=createAbilityVoices(audio,player);
  const announcer=createAnnouncer(document.createElement('div'),audio,voices.onAnnouncement);
  player.kills=4;
  voices.elimination(player,'body',5);
  player.kills=5;
  voices.elimination(player,'head',5);
  const objective=new Objective({bomb:[0,0]},{open:()=>true});
  objective.site={name:'B'};
  Object.assign(player,{x:0,z:0});
  objective.advance(.25,roster,0,false);
  objective.hold(player,6.99);
  announcer.finishRound(roster,objective,1);
  voices.advance(6.99);
  assert.equal(objective.winner,null);
  assert.deepEqual(heard,[]);
  objective.hold(player,.01);
  assert.equal(objective.winner,0);
  announcer.finishRound(roster,objective,1);
  assert.equal(heard[0].name,'bomb-defused');
  heard[0].ended=true;
  announcer.advance(1.5);
  voices.advance(.6);
  assert.deepEqual(heard.map(l=>l.name),['bomb-defused','ace']);
  heard[1].paused=true;
  voices.advance(.5);
  assert.equal(heard.length,2);
  heard[1].ended=true;
  voices.advance(.1);
  assert.equal(heard.length,2);
  announcer.finishRound(roster,{winner:0},1);
  voices.advance(.2);
  assert.deepEqual(heard.map(l=>l.name),['bomb-defused','ace','combat/miro-ace-a']);
});

function fixture(t,localTeam=0) {
  const previous=globalThis.document;
  t.after(()=>{if(previous===undefined) delete globalThis.document;else globalThis.document=previous;});
  globalThis.document={createElement:()=>({dataset:{},append(){},setAttribute(){}})};
  const heard=[],roster=players();
  const announcer=createAnnouncer(document.createElement('div'),{announce(id) {
    heard.push(id);
    return {pause(){}};
  }});
  function start(team) {
    announcer.start(team,{round:1,score:[0,0]});
    announcer.advance(3);
  }
  start(localTeam);
  const objective=new Objective({bomb:[0,0],sites:[{x:0,z:0,name:'A'}]},{open:()=>true,clear:()=>true});
  function death(i) {
    roster[i].hp=0;
    announcer.onDeath(roster,roster[i],objective);
    objective.drop(roster[i]);
  }
  return {announcer,heard,death,roster,start,objective};
}

test('Standing notifications follow the local side, queue in a 1v1 and reset on switch',t=>{
  const {announcer,heard,death,roster,start}=fixture(t);
  for(const name of ['last-player-standing','last-enemy-standing','clutch']) {
    assert(readFileSync(new URL('../assets/sounds/'+name+'.mp3',import.meta.url)).length>5000);
  }
  death(3);death(0);
  assert.equal(announcer.title,'');
  death(4);death(1);
  assert.equal(announcer.title,'LAST PLAYER STANDING!');
  announcer.advance(2);
  assert.equal(announcer.title,'LAST ENEMY STANDING!');
  announcer.onDeath(roster,roster[1],{});
  announcer.advance(2);
  assert.deepEqual(heard,['last-player-standing','last-enemy-standing']);
  start(1);
  for(const p of roster) p.hp=100;
  announcer.finishRound(roster,{winner:0},2);
  assert.equal(announcer.title,'FLAWLESS!');
  start(1);
  death(3);death(4);
  assert.equal(announcer.title,'LAST ENEMY STANDING!');
  announcer.finishRound(roster,{winner:0},2);
  assert.equal(announcer.title,'CLUTCH!');
});

test('Winning a 1v2 or 1v3 earns Clutch only after resolution, also for the other side',t=>{
  for(const local of [0,1]) for(const count of [1,2,3]) {
    const {announcer,heard,death,roster}=fixture(t,local);
    for(let i=0;i<3-count;i++) death(i);
    death(3);death(4);
    for(let i=3-count;i<3;i++) death(i);
    announcer.finishRound(roster,{winner:null},1);
    assert(!heard.includes('clutch'));
    announcer.finishRound(roster,{winner:0},1);
    assert.equal(announcer.title,count>1?'CLUTCH!':'');
    announcer.advance(4);
    announcer.finishRound(roster,{winner:0},1);
    assert.equal(heard.filter(id=>id==='clutch').length,count>1?1:0);
  }
});

test('No Clutch for a loss or an ACE and no stale standing call after a fast trade',t=>{
  for(const ace of [false,true]) {
    const {announcer,heard,death,roster}=fixture(t);
    death(3);death(4);death(0);death(1);
    if(ace) {death(2);roster[5].kills=3;}
    else death(5);
    announcer.finishRound(roster,{winner:ace?0:1},2);
    announcer.advance(5);
    assert(!heard.includes('clutch'));
    assert.equal(heard.includes('ace'),ace);
    if(ace) assert(!heard.includes('last-enemy-standing'));
    assert.equal(announcer.title,'');
  }
});

test('Each killed carrier triggers a call, even on recovery, before the standing call',t=>{
  const {announcer,heard,death,roster,objective}=fixture(t);
  assert(readFileSync(new URL('../assets/sounds/bomb-carrier-killed.mp3',import.meta.url)).length>5000);
  for(const i of [0,1]) {
    const carrier=Object.assign(roster[i],{x:0,z:0});
    assert.equal(objective.pickup([carrier]),carrier);
    death(i);
    assert.equal(objective.carrier,null);
    assert.equal(announcer.title,'BOMB CARRIER KILLED!');
    announcer.advance(1.6);
  }
  assert.equal(announcer.title,'LAST ENEMY STANDING!');
  assert.deepEqual(heard,['bomb-carrier-killed','bomb-carrier-killed','last-enemy-standing']);
});

test('No carrier call for voluntary drops, non-carriers or a completed plant',t=>{
  for(const action of ['drop','plant','other']) {
    const {heard,death,roster,objective}=fixture(t);
    const carrier=Object.assign(roster[0],{x:0,z:0});
    objective.pickup([carrier]);
    if(action==='drop') objective.drop(carrier);
    if(action==='plant') assert.equal(objective.hold(carrier,4),'planted');
    death(action==='other'?1:0);
    assert.deepEqual(heard,[]);
  }
});

test('Solo bomb outcomes play once and a planted elimination or timeout does not announce detonation',t=>{
  const {objective,roster,announcer,heard,start}=fixture(t);
  objective.site={name:'B'};
  objective.advance(40,roster,0,true);
  announcer.finishRound(roster,objective);
  announcer.finishRound(roster,objective);
  assert.deepEqual(heard,['bomb-detonated']);
  for(const planted of [true,false]) {
    start(1);
    objective.reset();
    if(planted) objective.site={name:'A'};
    for(const p of roster) if(!p.team) p.hp=0;
    objective.advance(.5,roster,0,false);
    assert.equal(objective.winner,planted?1:0);
    announcer.finishRound(roster,objective);
    assert.equal(announcer.title,'');
    assert.deepEqual(heard,['bomb-detonated']);
  }
});

test('Opening banner stays with the barrier, independently of intro audio and the live queue',t=>{
  const previous=globalThis.document;
  t.after(()=>{if(previous===undefined) delete globalThis.document;else globalThis.document=previous;});
  globalThis.document={createElement:()=>({dataset:{},append(...items){this.children=items;},setAttribute(){}})};
  const hud=document.createElement('div'),audio=[];
  const announcer=createAnnouncer(hud,{announce:id=>audio.push(id)});
  const [banner]=hud.children;
  for(const [round,score,title,events] of [
    [1,[0,0],'ROUND 1',[]],
    [2,[1,0],'ROUND 2',[]],
    [4,[1,2],'LAST ROUND BEFORE SWITCH',['last-round']],
    [5,[2,2],'ROUND 5',['switching-side']],
    [5,[0,4],'MATCH POINT!',['switching-side','match-point']],
    [9,[4,4],'SUDDEN DEATH!',['sudden-death']]
  ]) {
    const team=Number(round>=5);
    announcer.start(team,{round,score,buying:true});
    assert.equal(announcer.title,title);
    assert(banner.children[1].textContent.endsWith(team?'Attacker Side':'Defender Side'));
    for(let n=0;n<29;n++) announcer.advance(1);
    assert.equal(announcer.title,title);
    assert.equal(announcer.duration,0);
    assert.deepEqual(audio.splice(0),events);
    announcer.barrierDown();
    assert.equal(announcer.title,'');
  }
  announcer.start(0,{round:5,score:[4,0],buying:true});
  announcer.barrierDown();
  announcer.advance(30);
  assert.equal(announcer.title,'');
  const roster=players();
  roster[0].hp=0;
  announcer.onDeath(roster,roster[0],{carrier:roster[0]});
  assert.equal(announcer.title,'BOMB CARRIER KILLED!');
});
