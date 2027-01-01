import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,PerspectiveCamera,Ray,Vector3} from '../vendor/three.module.min.js';
import {createSkills} from '../src/agents/skills.js';
import {startKit,full} from '../src/agents/agents.js';
import {cocoon} from '../src/agents/suture/cocoon.js';
import {castMotion} from '../src/agents/cast-motion.js';
import {createArena,distance} from '../src/maps/arena.js';
import {createBrain} from '../src/bots/bot-ai.js';
import {chooseAction} from '../src/bots/bot-turn.js';
import {createSpotting} from '../src/bots/spotting.js';
import {avoidDanger} from '../src/bots/bot-danger.js';
import {aimDevice,visibleDevice} from '../src/bots/bot-perception.js';
import {castCocoon,rescueCocoon} from '../src/bots/bot-cocoon.js';
import {retreat} from '../src/bots/bot-movement.js';
import {freshGun,currentGun,damageAt} from '../src/weapons/loadout.js';
import {fireGun} from '../src/weapons/inventory.js';
import {Recoil} from '../src/weapons/recoil.js';

function sync(p) {
  p.eyes.position.set(p.x,1.63,p.z);
  p.eyes.rotation.set(p.pitch+p.recoil.pitch,p.group.rotation.y+p.recoil.yaw,0,'YXZ');
  p.eyes.updateMatrixWorld();
}
function game(z=-15,walls=[]) {
  const roster=[],spotting=createSpotting(),layout={bounds:[40,40],walls};
  const map=createArena(layout,roster);
  const boxes=map.boxes.map(w=>new Box3(new Vector3(w.left,0,w.near),new Vector3(w.right,w.height,w.far)));
  let now=0;
  const skills=createSkills({roster,arena:map,layout,walls:boxes,sound(){},damage(){},alert(){},fx(){},
    onAbility(event,o) {
      if(event==='control' && o.kind==='cocoon') spotting.capture(o,roster,now);
    }});
  function actor(team,x,z,hero='Scout') {
    const p={team,hero,x,z,slot:roster.filter(q=>q.team===team).length,kit:{},hp:100,height:0,ground:0,duck:0,
      eyes:new PerspectiveCamera(72,16/9,.01,90),group:{rotation:{y:0}},pitch:0,mastery:1,cooldown:0,
      guns:{1:freshGun('ak'),2:freshGun('usp')},motion:{slot:1,play(){},equip(i){this.slot=i;}},
      brain:createBrain(),recoil:new Recoil(),castSkills:skills};
    roster.push(p);
    startKit(p,true,true);
    p.kit.wait=0;
    sync(p);
    return p;
  }
  const a=actor(1,0,0,'Suture'),b=actor(0,0,z);
  a.kit.X=full(a);
  const step=dt=>{now+=dt;skills.tick(dt,false);};
  const turn=(p,time,order,bomb,goal,left=45)=>chooseAction(p,order,bomb,goal,map,roster,spotting,time,left,1/60);
  function capture() {
    assert(skills.cast(a,'X',0,0));
    for(let i=0;i<90 && !b.kit.cocoon;i++) step(1/60);
    assert(b.kit.cocoon);
    return skills.owned(a,'cocoon');
  }
  return {roster,skills,spotting,map,a,b,actor,step,turn,capture,boxes};
}

test('Suture can equip X after recognition in both a bomb round and a team deathmatch',()=>{
  for(const ranked of [true,false]) {
    const {a,b,skills,turn,step}=game();
    const site={x:0,z:-20,name:'A'};
    const order=ranked?{main:site,assignments:new Map([[a,{site}]]),calls:[{},{reports:new Map()}]}:null;
    const bomb=ranked?{layout:{sites:[site]},carrier:null}:null;
    const decide=t=>turn(a,t,order,bomb,site);
    assert.equal(decide(1).target,b);
    assert.equal(a.kit.X,full(a));
    a.target=b.slot;
    decide(1.3);
    assert.equal(a.kit.X,0);
    for(let i=0;i<50;i++) step(.02);
    assert.equal(skills.owned(a,'cocoon')?.target,b);
  }
});

test('Lead comes from observed movement and covers both equip time and projectile flight',()=>{
  const {a,b,map,skills,step}=game();
  a.brain.tracks.set(b.slot,{x:b.x,z:b.z,vx:4,vz:0,kind:'sight',time:1});
  const gesture=castMotion('cocoon',a);
  const kit={...skills,cast(...args){gesture.commit();a.release=()=>skills.cast(...args);return true;}};
  assert(castCocoon(a,kit,b,{map,now:1}));
  for(let i=0;i<100 && !b.kit.cocoon;i++) {
    b.x+=4/60;
    step(1/60);
    gesture.advance(1/60,a.release);
  }
  assert(b.kit.cocoon && b.x>4);
});

test('Suture keeps a gun up close and rejects stale, shielded, reflected and out-of-range contacts',()=>{
  const {a,b,map,skills}=game(-3);
  const attempt=()=>castCocoon(a,skills,b,{map,now:2});
  assert(!attempt());
  b.z=-12;b.shield=1;assert(!attempt());
  b.shield=0;b.kit.reflect=1;assert(!attempt());
  b.kit.reflect=0;b.z=-32;assert(!attempt());
  a.brain.lastSeen={x:0,z:-12,time:1,slot:b.slot,team:0};
  assert(!castCocoon(a,skills,a.brain.lastSeen,{map,now:2}));
  assert.equal(a.kit.X,full(a));
});

test('A fresh last sight can land on a thin wall, never on cover too far from the last sight',()=>{
  for(const z of [-12,-18]) {
    const {a,b,turn,skills}=game(z,[[0,-11,8,.35,4]]);
    a.brain.lastSeen={x:0,z,time:1,slot:b.slot,team:0};
    a.brain.tracks.set(b.slot,{x:0,z,time:1,kind:'sight',quality:1,vx:0,vz:0});
    b.x=8;a.sees=()=>false;
    turn(a,1.4);
    const shot=skills.owned(a,'cocoon');
    assert.equal(!!shot,z===-12);
    if(shot) assert.equal(Math.abs(shot.dir.x),0);
  }
});

test('A visible incoming bolt can be sidestepped. A close shot, blind angle or blocked exit can still catch the bot',()=>{
  for(const mode of ['line','floor','blind','back','corner','close']) {
    const {roster,map,skills,a,b,step}=game(mode==='close'?-2:-20);
    b.group.rotation.y=mode==='back'?0:Math.PI;
    if(mode==='blind') b.kit.flash=2;
    if(mode==='corner') map.clear=()=>false;
    assert(skills.cast(a,'X',0,mode==='floor'?Math.atan2(-1.63,20):0));
    let first;
    for(let i=0;i<85 && !b.kit.cocoon;i++) {
      sync(b);
      step(1/60);
      avoidDanger(b,skills,map,roster,null,null,i/60,50);
      if(b.brain.escape) {
        first??=i/60;
        retreat(b,{goal:b.brain.escape},1/60,map);
      }
    }
    if(mode==='line'||mode==='floor') {
      assert(first>=.12);
      assert(!b.kit.cocoon,mode);
      if(mode==='floor') assert(distance(b,{x:0,z:-20})>cocoon.radius);
    } else assert(b.kit.cocoon,mode);
  }
});

test('One ally breaks the shell with real AK rounds while a second covers and can take over',()=>{
  const {actor,skills,turn,step,b,capture}=game(-10);
  const o=capture(),p=actor(0,2,-2),q=actor(0,3,-2);
  p.sees=q.sees=()=>false;
  assert(!turn(p,1).rescue);
  assert(!turn(q,1).rescue);
  assert.equal(turn(p,1.3).rescue,o);
  assert(!turn(q,1.3).rescue);
  p.kit.flash=3;
  assert(!turn(p,1.4).rescue);
  assert(!turn(q,1.4).rescue);
  const weapon=currentGun(q),ammo=q.guns[1].ammo;
  for(let i=0;i<120 && b.kit.cocoon;i++) {
    const dt=1/60;
    step(dt);
    q.cooldown=Math.max(0,q.cooldown-dt);
    q.recoil.advance(dt,0);
    sync(q);
    const {rescue}=turn(q,1.41+i*dt);
    if(!rescue || !aimDevice(q,rescue,dt) || !fireGun(q,true)) continue;
    sync(q);
    const ray=new Ray(q.eyes.position,q.eyes.getWorldDirection(new Vector3()));
    q.recoil.fire(weapon.id,false,ray.direction,q.eyes.quaternion,()=>.5,q.kit);
    const hit=skills.intersect(ray,Infinity);
    if(hit) skills.hitObject(hit.o,damageAt(weapon,hit.d).body,q.team);
  }
  assert.equal(b.kit.cocoon,0);
  assert(!skills.objects.has(o));
  assert.equal(ammo-q.guns[1].ammo,5);
  assert(!turn(q,4).rescue);
});

test('The rescue decision respects sight, immediate threats, time to break and urgent bomb work',()=>{
  const {a,actor,capture,skills,roster,boxes,b}=game(-10);
  const o=capture(),p=actor(0,0,-2);
  const check=(target=null,clue=null,urgent=false)=>{
    rescueCocoon(p,skills,roster,target,clue,1,urgent);
    return rescueCocoon(p,skills,roster,target,clue,1.4,urgent);
  };
  assert(!visibleDevice(p,skills));
  assert.equal(check(),o);
  assert(!check(null,null,true));
  assert(!check(a));
  assert(!check(null,{sound:{time:1,x:0,z:-6}}));
  p.brain.escape={x:2,z:-2};assert(!check());p.brain.escape=null;
  boxes.push(new Box3(new Vector3(-1,0,-6),new Vector3(1,4,-5)));
  assert(!check());boxes.pop();
  const smoke={kind:'smoke',x:0,z:-5,y:0,radius:2,age:1};
  skills.objects.add(smoke);assert(!check());skills.objects.delete(smoke);
  p.group.rotation.y=Math.PI;sync(p);assert(!check());
  p.group.rotation.y=0;sync(p);
  b.kit.cocoon=.45;assert(!check());
  o.hp=35;assert.equal(check(),o);
  p.guns[1].ammo=p.guns[2].ammo=0;assert(!check());
});

test('A capture reports exactly one contact to Suture’s team, including behind a wall, then loses it after release',()=>{
  const {roster,a,b,actor,spotting,skills,capture,turn}=game(-12,[[0,-11,8,.35,4]]);
  const ally=actor(1,4,0),other=actor(0,4,-13);
  ally.brain.tracks.set(b.slot,{x:6,z:-14,time:0,kind:'sight'});
  const o=capture();
  assert.equal(spotting.reports(1).size,1);
  assert.equal(spotting.reports(0).size,0);
  for(const p of [a,ally]) {
    assert.deepEqual(p.brain.callout.cocoonFrom,{x:0,z:0});
    assert.equal(p.brain.callout.z,-12);
    assert(!p.brain.tracks.has(b.slot));
  }
  assert(!other.brain.callout);
  ally.sees=()=>false;
  const action=turn(ally,1);
  assert(!action.target);
  assert.equal(action.clue.z,-12);
  a.x=8;
  spotting.update(roster,()=>false,3);
  assert.equal(spotting.nearest(ally).cocoonFrom.x,0);
  skills.hitObject(o,200,b.team);
  b.x=7;
  spotting.update(roster,()=>false,1);
  assert.deepEqual(spotting.nearest(ally),{x:0,z:-12,lost:1});
  spotting.update(roster,()=>false,1);
  assert(!spotting.nearest(ally));
});

test('A miss and a reflected ult provide no team information',()=>{
  for(const reflect of [false,true]) {
    const {a,b,skills,step,spotting}=game();
    if(reflect) b.kit.reflect=3;
    assert(skills.cast(a,'X',reflect?0:Math.PI/2,0));
    for(let i=0;i<100;i++) step(.02);
    assert.equal(spotting.reports(1).size,0);
    assert(!a.brain.callout);
  }
});
