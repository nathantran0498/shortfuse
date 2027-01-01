import test from 'node:test';
import assert from 'node:assert/strict';
import {audibility,noiseKind} from '../src/audio/acoustics.js';
import {bestClue,botShot,buyForBot,createBrain,findTarget,hear,navigationPace,predict} from '../src/bots/bot-ai.js';
import {navigate} from '../src/bots/bot-movement.js';
import {advanceJump,footsteps,jump,gait} from '../src/core/movement.js';
import {guns,newAccount,freshGun} from '../src/weapons/loadout.js';
import {synthesize} from '../src/audio/weapon-audio.js';

const field={open:()=>true,clear:()=>true};
const wall={...field,open:()=>false};
const actor=(team=0,x=0,z=0)=>({team,x,z,slot:1,hp:100,cooldown:0,duck:0,height:0,
  brain:createBrain(),group:{rotation:{y:0}}});
const at=meters=>actor(1,meters*1.82/1.70);
const zero=()=>0;

test('sound and bot hearing share 20 m and 23 m limits, including through cover',()=>{
  const listener=actor();
  for(const {slot,id} of Object.values(guns)) {
    assert.equal(noiseKind(slot===1?'rifle':'pistol',id),['usp','acr'].includes(id)?'suppressed':'shot');
  }
  for(const name of ['tap','confirm','deploy','defuseStart','defuseHalf','defused','beep','boom']) assert.equal(noiseKind(name),'bomb');
  for(const [kind,limit] of Object.entries({shot:23,step:23,jump:23,land:23,bomb:23,suppressed:20})) {
    const gain=m=>audibility(listener,at(m),kind,field);
    assert(gain(1)>gain(10) && gain(10)>gain(limit-.01));
    assert(gain(limit-.01)>0);
    assert.equal(gain(limit),0);
    assert.equal(gain(limit+.01),0);
    assert(audibility(listener,at(10),kind,wall)<gain(10));
    for(const m of [19.99,20,21,22.99,23,24]) {
      listener.brain.tracks.clear();
      hear(listener,at(m),kind,0,wall,zero);
      assert.equal(listener.brain.tracks.size,Number(m<limit),kind+' at '+m+' m');
    }
  }
});

test('single jump and landing, quiet walking and distance-based running',()=>{
  const cues=[],audio={play:name=>cues.push(name)};
  for(const dt of [.016,.5,1]) {
    const p=actor();
    jump(p,audio);
    jump(p,audio);
    for(let t=0;t<1.2;t+=dt) advanceJump(p,dt,audio);
    assert.equal(p.height,0);
    footsteps(p,3,false,audio);
    footsteps(p,0,true,audio);
    footsteps(p,.9,true,audio);
    footsteps(p,.9,true,audio);
    assert.deepEqual(cues.splice(0),['jump','land','step']);
  }
  for(const name of ['jump','land']) {
    const samples=synthesize(name);
    assert(samples.every(Number.isFinite) && samples.some(s=>Math.abs(s)>.05));
  }
});

test('sound history predicts movement temporarily without tracking a hidden live actor',()=>{
  const bot=actor(),enemy=actor(1,3);
  hear(bot,actor(), 'step',0,field);
  hear(bot,{...enemy,hp:0},'land',0,field);
  assert.equal(bot.brain.tracks.size,0);
  hear(bot,enemy,'step',0,field,zero);
  hear(bot,{...enemy,slot:2,x:-3},'step',.1,field,zero);
  enemy.x=4.66;
  hear(bot,enemy,'step',.25,field,zero);
  const track=bot.brain.tracks.get(1);
  enemy.x=111;
  const future=predict(track,.5,field);
  assert(future.x>4.66 && future.x<7);
  assert.deepEqual(predict(track,.5,wall),{x:4.66,z:0});
  assert.equal(bot.brain.tracks.get(2).vx,0);
  assert(navigationPace(bot,future,null,false,false)<3);
  assert(navigationPace(bot,future,null,true,true)>3);
  assert(navigationPace(bot,null,null,false,false)>3);
  assert.equal(bestClue(bot,5,field),undefined);
  assert.equal(bot.brain.tracks.size,0);
});

test('hearing shortens reaction time but never substitutes for line of sight',()=>{
  const bot=actor(),enemy=actor(1,0,-10);
  hear(bot,enemy,'shot',.1,wall,zero);
  assert.equal(findTarget(bot,[enemy],wall,.2),undefined);
  assert.equal(findTarget(bot,[actor(1,0,10)],field,.2),undefined);
  assert.equal(findTarget(bot,[enemy],field,.2,35,zero),enemy);
  const other=actor();
  findTarget(other,[enemy],field,.2,35,zero);
  assert(bot.brain.reaction>0 && bot.brain.reaction<other.brain.reaction);
  assert.equal(bot.cooldown,0);
});

test('aim improves while stationary, automatic fire pauses after short bursts',()=>{
  const bot=actor(),enemy=actor(1,0,-10);
  findTarget(bot,[enemy],field,0);
  function hits(speed) {
    let seed=1,count=0;
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
    for(let i=0;i<1000;i++) {
      const {lateral,vertical}=botShot(bot,enemy,guns.usp,2,speed,random);
      if(Math.abs(lateral)<=.29 && Math.abs(vertical)<.41) count++;
    }
    return count;
  }
  assert(hits(0)>hits(5) && hits(0)>450 && hits(0)<900);
  bot.cooldown=0;
  for(let i=0;i<3;i++) {
    botShot(bot,enemy,guns.ak,2,0,()=>.5);
    assert.equal(bot.brain.resumeAt>2,i===2);
    assert.equal(bot.cooldown,0);
  }
});

test('team economy saves for the next round, spends before switch and match point, keeps rifles',()=>{
  const bot=()=>({...newAccount(),slot:0,cash:2200});
  const poor=[{startCash:2200},{startCash:900},{startCash:1050}];
  const saved=bot();
  buyForBot(saved,poor,{round:2,score:[0,1]});
  assert(!saved.guns[1] && saved.cash>=1450 && saved.armor===25);
  for(const match of [{round:4,score:[1,2]},{round:7,score:[4,2]},{round:9,score:[4,4]}]) {
    const p=bot();
    buyForBot(p,poor,match);
    assert(p.guns[1] && p.cash>=0 && p.cash+p.spent===2200);
  }
  const armed=bot();
  armed.guns[1]=freshGun('acr');
  buyForBot(armed,poor,{round:2,score:[1,0]});
  assert.equal(armed.guns[1].id,'acr');
  assert.equal(armed.armor,50);
});

test('one speed table drives player and bot running, silent walking and crouching',()=>{
  const p={...actor(),...newAccount(),motion:{slot:3}};
  for(const [id,expected] of Object.entries({knife:6.6,usp:6.45,p228:6.45,bm93r:6.45,deagle:6.45,
      mp5:6.45,m700:6.45,ak:6.35,m1a:6.35,acr:6.4,bomb:6.6})) {
    const slot=guns[id]?.slot??(id==='knife'?3:4);
    if(guns[id]) p.guns[slot]=freshGun(id);
    p.motion.slot=slot;
    const walk=keys=>gait(p,new Set(keys),.2);
    assert.equal(walk([]),expected,id);
    for(const urgent of [true,false]) assert.equal(navigationPace(p,null,null,urgent,true),expected,id);
    assert.equal(walk(['ShiftLeft']),2.5);
    assert.equal(navigationPace(p,{x:3,z:4},null,false,false),2.5);
    assert.equal(walk(['ControlLeft']),1.95);
    assert.equal(navigationPace(p,null,null,false,true),1.95);
  }
});

test('A hallucinated ally cannot overwrite the real enemy in the same slot',()=>{
  const p=actor(),foe=actor(1,0,-5),friend=actor(0,0,-3);
  p.kit={paranoia:0};
  assert.equal(findTarget(p,[p,friend,foe],field,0),foe);
  p.kit.paranoia=2;
  assert.equal(findTarget(p,[p,friend,foe],field,.1),friend);
  assert.equal(p.brain.tracks.get(foe.slot).z,-5);
  p.kit.paranoia=0;
  assert.equal(findTarget(p,[p,friend],field,2.2),undefined);
  bestClue(p,2.2,field);
  assert.equal(p.brain.tracks.size,1);
});

test('Stay on a visible opponent through small distance changes without retaining an unseen target',()=>{
  const bot=actor(),enemy=actor(1,0,-10),other={...actor(1,0,-9),slot:2};
  bot.target=enemy.slot;
  assert.equal(findTarget(bot,[other,enemy],field,0),enemy);
  assert.equal(bot.cooldown,0);
  other.z=-5;
  assert.equal(findTarget(bot,[other,enemy],field,.1),other);
  other.z=-9;
  bot.sees=q=>q===other;
  assert.equal(findTarget(bot,[enemy,other],field,.2),other);
  assert.equal(findTarget(bot,[enemy],field,.3,8),undefined);
});

test('gunfire survives a simultaneous step in either order, including suppressed fire',()=>{
  for(const gun of ['shot','suppressed']) for(const pair of [[gun,'step'],['step',gun]]) {
    const p=actor(),enemy=actor(1,0,10);
    hear(p,enemy,pair[0],1,field,zero);
    hear(p,enemy,pair[1],1.02,field,zero);
    const clue=bestClue(p,1.05,field);
    assert.equal(clue.sound.kind,gun);
    enemy.x=7;
    assert.equal(clue.sound.x,0);
    assert.ok(!bestClue(p,2.5,field).sound);
  }
});

test('a nearby shot overrides an old sighting and competing footsteps without using live positions',()=>{
  const p=actor(),front=actor(1,0,-4),runner={...actor(1,6),slot:2},shooter={...actor(1,0,6),slot:0};
  findTarget(p,[front],field,1);
  hear(p,runner,'step',2,field,zero);
  hear(p,shooter,'shot',2,field,zero);
  assert.equal(bestClue(p,2,field).sound.kind,'shot');
  hear(p,runner,'step',2.28,field,zero);
  assert.equal(bestClue(p,2.3,field).sound.z,6);
  p.brain.tracks.delete(shooter.slot);
  assert.equal(bestClue(p,2.31,field).sound.kind,'step');
});

test('deathmatch reacts at the edge of gunshot hearing without a squad order or a visible target',()=>{
  const p=Object.assign(actor(),{plan:0,pitch:0,kit:{},motion:{slot:2}});
  const patrol={x:0,z:-5},enemy=at(22);
  const map={...field,ground:()=>0,next:()=>p};
  hear(p,enemy,'shot',1,map,zero);
  for(let i=0;i<30;i++) {
    const now=1+i/60;
    navigate(p,patrol,1/60,'normal',bestClue(p,now,map),map,map,[p],null,null,now,90);
  }
  assert.ok(Math.abs(p.group.rotation.y+Math.PI/2)<.1);
});
