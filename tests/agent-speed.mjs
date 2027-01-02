import test from 'node:test';
import assert from 'node:assert/strict';
import {gait,moveAgent,advanceJump,jump} from '../src/core/movement.js';
import {createBrain,moveBot,navigationPace} from '../src/bots/bot-ai.js';
import {createArena} from '../src/maps/arena.js';
import {fireGun} from '../src/weapons/inventory.js';
import {guns,freshGun} from '../src/weapons/loadout.js';
import {scenario,stages} from '../src/modes/campaign/scenario-rules.js';

const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const arena=createArena({bounds:[50,50],walls:[],spawns:[]});

test('PvP input and bot steering cover identical distances under all weapon and movement modifiers',()=>{
  const effects=[{}, {haste:1},{slow:1},{stun:1},{pressure:1},{quicksand:1},{chill:1},{gateSlow:1},
    {haste:1,slow:1,quicksand:1},{dash:1},{pulling:1},{channel:1}];
  for(const {slot,id} of [...Object.values(guns),{slot:3},{slot:4}])for(const kit of effects){
    const actor=()=>({x:0,z:0,duck:0,height:0,rise:0,kit,motion:{slot},guns:id?{[slot]:freshGun(id)}:{}});
    const me=actor(),bot={...actor(),brain:createBrain()};
    for(const keys of [[],['ShiftLeft'],['ControlRight']]){
      const speed=gait(me,new Set(keys),.2);
      bot.duck=me.duck;
      const pace=navigationPace(bot,keys.includes('ShiftLeft')?{x:1,z:1}:null,null,false,false);
      near(speed,pace);
      for(const [dx,dz] of [[1,0],[-1,0],[.6,.8],[-.6,-.8],[0,0]]){
        moveAgent(me,arena,dx,dz,speed,1/60);
        moveBot(bot,arena,dx*pace,dz*pace,1/60);
        near(bot.x,me.x);near(bot.z,me.z);
      }
    }
    jump(me);jump(bot);
    for(let i=0;i<60;i++){
      advanceJump(me,1/60);advanceJump(bot,1/60);
      near(me.height,bot.height);near(me.rise,bot.rise);
    }
  }
});

function squad(){
  const s=scenario('Scout',()=>{},()=>.4,null,stages[2]);
  s.start();
  for(const q of s.bots){q.kit.wait=999;q.grenade=0;}
  Object.assign(s.bots[0],{x:0,z:-7});
  Object.assign(s.me,{x:0,z:5,motion:{slot:1}});
  return s;
}
test('OUTBREAK follows at full equipped speed and uses the same card and weapon clocks',()=>{
  const s=squad(),p=s.bots[0],dt=1/60;
  s.me.guns[1]=freshGun(p.guns[1].id);
  for(const q of [p,s.me]){
    q.cooldown=1;q.upgrades.rapid=2;q.kit.haste=3;q.kit.boost=3;
    q.perk.buffs.speed={n:.2,until:10};
    q.perk.buffs.haste={n:.15,until:10};
  }
  for(let i=0;i<12;i++){
    const speed=s.travelSpeed(s.me,dt,new Set());
    near(speed,6.4*1.35*1.2);
    s.weaponStep(dt);s.tick(dt);
    near(p.travel/dt,speed);
    near(p.cooldown,s.me.cooldown);
  }
});
test('OUTBREAK applies the same reload reduction to the player and the squad',()=>{
  const s=squad(),p=s.bots[0],dt=.01;
  for(const q of [p,s.me])q.perk.buffs.reload={n:.2,until:10};
  s.me.motion.reloading=true;
  s.me.guns[1]=freshGun(p.guns[1].id);
  p.guns[1].ammo=0;
  s.tick(dt);
  near(s.weaponStep(dt),dt/.8);
  near(p.perk.reloadScale,s.me.perk.reloadScale);
  near(p.loading,2.5);
  for(let i=0;i<199;i++)s.tick(dt);
  assert.equal(p.guns[1].ammo,0);
  s.tick(dt);
  assert(p.guns[1].ammo>0);
});

test('Automatic fire against a close rush matches a held trigger frame for frame',()=>{
  const s=squad(),p=s.bots[0],me=s.me;
  for(const q of s.bots)q.fireIn=999;
  for(let i=0;i<180;i++)s.tick(1/60);
  const z=s.mobs.find(q=>q.type==='runner');
  Object.assign(p,{x:0,z:0,yaw:Math.PI,focus:z,fireIn:0});
  Object.assign(z,{x:0,z:-2,hp:5000,recover:10,action:null,target:p});
  me.motion.play=()=>{};
  me.guns[1]=freshGun(p.guns[1].id);
  for(const q of [p,me]){
    q.cooldown=0;q.upgrades.rapid=2;
    q.perk.buffs.haste={n:.15,until:10};
  }
  const start=p.guns[1].ammo;
  for(let i=0;i<48;i++){
    const dt=i%2?.012:.021;
    // Keep a single attacker at the same bearing and distance.
    Object.assign(z,{x:p.x,z:p.z-2});
    s.weaponStep(dt);fireGun(me,true);
    s.tick(dt);
    assert.equal(p.guns[1].ammo,me.guns[1].ammo);
    near(p.cooldown,me.cooldown);
  }
  assert(start-p.guns[1].ammo>8);
});
