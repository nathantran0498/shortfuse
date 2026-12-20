import {projection,mapRadius} from '../tactical-map.js';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Ray,Box3,PerspectiveCamera} from '../vendor/three.module.min.js';
import {agents,heroes,keys,available,startKit,pointFor,purchaseSkill,full,pace,rate} from '../agents.js';
import {createSkills,metre,pruneTargets} from '../skills.js';
import {createArena} from '../arena.js';
import {smokeOpacity} from '../smoke.js';
import {ultimateVoice} from '../weapon-audio.js';
import {botCast} from '../casting.js';

function match(hero='Scout',walls=[]) {
  const layout={bounds:[40,40],walls,spawns:[]};
  const arena=createArena(layout);
  const roster=[hero,'Scout','Miro'].map((hero,i)=>{
    const p={hero,team:i===1?0:1,x:i*15,z:0,duck:0,height:0,rise:0,hp:100,spent:0,cash:800};
    startKit(p,true,true);return p;
  });
  const [a,b,c]=roster,events=[],alerts=[],ultimates=[];
  const boxes=arena.boxes.map(w=>new Box3(new Vector3(w.left,0,w.near),new Vector3(w.right,w.height,w.far)));
  const s=createSkills({roster,arena,layout,walls:boxes,onUltimate:p=>ultimates.push(p),damage:(p,o,n)=>events.push([p,n]),alert:t=>alerts.push(t),sound:()=>{},fx:()=>{}});
  function step(t,buy=false) {
    while(t>1e-8) {const dt=Math.min(.02,t);s.tick(dt,buy);t-=dt;}
  }
  function cast(key,pitch=0,buy=false,target) {
    assert(s.cast(a,key,0,pitch,buy,target),hero+key);
    return [...s.objects].at(-1);
  }
  return {a,b,c,arena,s,k:a.kit,step,cast,events,alerts,ultimates};
}

test('A lock excludes only allies. Each hero can be mirrored and has four abilities',()=>{
  assert.equal(heroes.length,4);
  for(const h of heroes) {
    assert(!available([[h],[]],0).includes(h));
    assert(available([[h],[]],1).includes(h));
    assert(keys.every(key=>agents[h][key].name));
  }
});
test('Points cap, transfer between rounds and reset with bought charges at the switch',()=>{
  for(const h of heroes) {
    const {a}=match(h);
    assert.equal(a.kit.R,3);
    for(const action of ['kill','death','plant','defuse']) pointFor(a,action);
    assert.equal(a.kit.R,7);
    assert(purchaseSkill(a,'Q'));assert(!purchaseSkill(a,'Q'));
    startKit(a,false,true);assert.equal(a.kit.Q,1);assert.equal(a.kit.R,7);
    pointFor(a,'kill');pointFor(a,'death');assert.equal(a.kit.R,full(a));
    startKit(a,true,true);assert.equal(a.kit.R,3);assert(!a.kit.Q);
    startKit(a,true,false);assert(!a.kit.R);
  }
});
test('Buy phase keeps charges inert, F returns deployables only in range',()=>{
  const {a,s,step,k,cast}=match();
  a.z=-34;
  purchaseSkill(a,'Q');
  const bag=cast('Q',-.67,true);
  step(12,true);assert(!bag.flying && !k.stun);
  const cam=new PerspectiveCamera();cam.position.set(0,1,-34);
  assert.equal(s.recallable(a,cam),bag);
  a.x=10;assert(!s.recallable(a,cam));
  s.remove(bag,true);assert.equal(k.Q,1);
  const trap=cast('E',-.6,true);
  step(2,true);s.remove(trap,true);assert.equal(k.E,1);assert(!k.cooldown);
});
test('Satchel sticks on first wall, waits five seconds, knocks back all actors in range',()=>{
  const {a,b,c,k,s,step,cast}=match('Scout',[[0,-3,6,.3,3]]);
  purchaseSkill(a,'Q');
  const bag=cast('Q');step(.25);
  assert(!bag.flying && bag.z>-2.86 && bag.z<-2.6);
  Object.assign(b,{x:1,z:-2});Object.assign(c,{x:-1,z:-2});
  step(4.75);assert(!k.stun);step(.25);
  assert(!s.objects.has(bag));
  for(const p of [a,b,c]) assert(p.kit.stun>2 && p.kit.push);
});
test('Ground drone drives, can be shot, and expires exactly eight seconds later',()=>{
  const {a,s,step,cast}=match();purchaseSkill(a,'C');
  const drone=cast('C');s.drive(drone,.2,0,-1);
  assert(drone.z<-2);
  const hit=s.intersect(new Ray(new Vector3(0,.1,0),new Vector3(0,0,-1)),10);
  assert.equal(hit.o,drone);s.hitObject(drone,40);assert(!a.remote);
  purchaseSkill(a,'C');cast('C');step(7.98);assert(a.remote);step(.02);assert(!a.remote);
});
test('Trap arms, triggers after half a second, reveals moving enemies, recharges',()=>{
  const {a,b,c,k,s,step,cast}=match();
  const trap=cast('E',-.55);step(.9);
  Object.assign(b,{x:trap.x,z:trap.z});Object.assign(c,{x:trap.x+1,z:trap.z});
  step(.5);assert(!trap.trigger);
  step(.3);assert(trap.trigger && !b.kit.reveal);
  step(.48);assert(b.kit.reveal && !c.kit.reveal);
  assert(k.cooldown>44 && !k.E);step(2);assert(!b.kit.reveal);
  step(43);assert.equal(k.E,1);assert(!s.objects.size);
});
test('Laser is delayed, strikes along the original line, reveals enemies and deals reduced allied damage',()=>{
  const {b,c,k,cast,step,events}=match();
  k.R=8;cast('R');Object.assign(b,{x:0,z:-10});Object.assign(c,{x:0,z:-5});
  step(1.49);assert(!events.length);step(.01);
  assert.deepEqual(events,[[b,100],[c,65]]);assert.equal(b.kit.reveal,2);assert.equal(k.R,0);
});
test('Alloy armor duration and 600 HP wall collision, removal and expiry',()=>{
  const {a,b,k,cast,step,s,arena}=match('Bastion');
  purchaseSkill(a,'Q');purchaseSkill(a,'C');cast('Q');const wall=cast('C');
  assert.equal(k.armor,6);assert.equal(wall.h,2*metre);assert.equal(wall.w,7*metre);
  Object.assign(b,{x:0,z:-10});assert(!arena.open(a,b));assert(arena.next(a,b));
  s.hitObject(wall,599);assert(!arena.open(a,b));s.hitObject(wall,1);assert(arena.open(a,b));
  step(6.02);assert(!k.armor);
  a.cash+=300;purchaseSkill(a,'C');cast('C');step(45);assert(arena.open(a,b));
});
test('Smoke keeps its full opacity until second 14 and fades smoothly until second 16',()=>{
  assert.equal(smokeOpacity(0),1);
  assert.equal(smokeOpacity(14),1);
  assert.equal(smokeOpacity(15),.5);
  assert.equal(smokeOpacity(16),0);
  assert.equal(smokeOpacity(17),0);
  for(let i=0;i<120;i++) {
    const a=smokeOpacity(14+i/60),b=smokeOpacity(14+(i+1)/60);
    assert(b<a && a-b<.013);
  }
});
test('Fading smoke restores sight halfway through the fade unless a fresh cloud blocks it',()=>{
  const {a,b,s,cast,step}=match('Bastion');
  assert(purchaseSkill(a,'E'));
  const first=cast('E',0,false,{x:7,z:0});
  step(14.98);
  assert(s.blocked(a,b));
  step(.04);
  assert(!s.blocked(a,b));
  assert(s.objects.has(first));
  const next=cast('E',0,false,{x:8,z:0});
  assert(s.blocked(a,b));
  step(.98);
  assert(!s.objects.has(first) && s.objects.has(next));
  assert(s.blocked(a,b));
  step(15.02);
  assert(!s.objects.has(next) && !s.blocked(a,b));
});
test('Two smokes cost one extra charge and the free charge returns after 45 seconds',()=>{
  const {a,b,k,cast,step,s}=match('Bastion');
  assert.equal(k.E,1);assert(purchaseSkill(a,'E'));assert.equal(a.cash,550);
  assert(!s.cast(a,'E',0,0,false,{x:30,z:0}));
  cast('E',0,false,{x:7,z:0});cast('E',0,false,{x:17,z:0});
  assert(s.blocked(a,b));assert.equal(k.E,0);
  step(16);assert(!s.blocked(a,b));step(29.02);assert.equal(k.E,1);
});
test('Barrage warns two seconds then hits 12 times with allied scaling',()=>{
  const {k,cast,step,events,b,c}=match('Bastion');
  k.R=8;c.x=14;cast('R',0,false,b);step(1.98);assert(!events.length);step(4.02);
  assert.equal(events.length,24);assert(events.every(([p,n])=>n===(p===b?30:15)));
});
test('Myth accelerates, jumps after delay, restores E with two kills and regenerates',()=>{
  const {a,k,cast,step}=match('Myth');purchaseSkill(a,'Q');cast('Q');
  assert.equal(pace(a),1.35);cast('E');step(1.24);assert.equal(a.rise,0);step(.02);assert(a.rise>10);
  pointFor(a,'kill');assert(!k.E);pointFor(a,'kill');assert.equal(k.E,1);
  k.R=7;cast('R');assert.equal(rate(a),1.35);
  a.hp=50;k.regen=2;step(1.98);assert.equal(a.hp,50);step(1.02);assert(Math.abs(a.hp-55)<.11);
  step(4);assert.equal(pace(a),1);
});
test('Flash affects both teams according to viewing direction',()=>{
  const {a,b,k,cast,step}=match('Myth');
  purchaseSkill(a,'C');const flash=cast('C',-.58);step(.5);
  b.x=0;b.z=0;b.lookYaw=Math.PI;assert(!flash.flying && !k.stun);
  step(.62);assert(k.stun>2);assert(b.kit.stun>0 && b.kit.stun<.66);
});
test('Miro alarm, grenade, camera and lockdown work on separate timers',()=>{
  const {a,b,k,cast,step,events,alerts,s}=match('Miro',[[0,-10,9,.6,5]]);
  purchaseSkill(a,'Q');purchaseSkill(a,'C');purchaseSkill(a,'C');assert.equal(a.cash,150);
  const bot=cast('Q',-.5);Object.assign(b,{x:0,z:bot.z});
  step(1.26);assert.deepEqual(alerts,[1]);step(2.5);assert.equal(events.at(-1)[1],75);
  const grenade=cast('C',-.55);step(1);b.z=grenade.z;step(5);
  assert.equal(events.filter(([p,n])=>p===b && n===2).length,10);
  assert(!s.cast(a,'E',0,.24));const cam=cast('E');s.hitObject(cam,50);assert.equal(k.cooldown,45);
  k.R=8;const lock=cast('R');assert.equal(lock.hp,400);step(10);
  assert.equal(pace(b),.2);assert.equal(rate(b),.2);assert(!k.slow);step(4.02);assert.equal(rate(b),1);
});

test('No extra purchases while a refundable charge is on the ground',()=>{
  const {a,cast,step,s,k}=match('Miro');
  a.z=-30;purchaseSkill(a,'C');purchaseSkill(a,'C');
  const grenade=cast('C',-.7,true);step(1,true);
  assert(!purchaseSkill(a,'C'));assert.equal(k.C,1);
  s.remove(grenade,true);assert.equal(k.C,2);
});

test('Lockdown can be destroyed before activation. Stealth detection differs by device.',()=>{
  const {a,b,k,cast,s,step}=match('Miro');
  k.R=8;b.x=7;const lock=cast('R');s.hitObject(lock,399);step(9.99);
  assert(!b.kit.slow);s.hitObject(lock,1);step(.1);assert(!b.kit.slow);
  purchaseSkill(a,'Q');const robot=cast('Q',-.6);step(1.26);
  assert(s.detectable(robot,0,{x:5.24*metre,z:robot.z}));
  assert(!s.detectable(robot,0,{x:5.26*metre,z:robot.z}));
  assert(s.detectable(robot,1,{x:30,z:robot.z}));
});

test('A dynamic wall preserves the buy gates and can be removed without stale collision',()=>{
  const {a,s,arena,cast}=match('Bastion');
  arena.setGates([24,-23]);a.z=-35;purchaseSkill(a,'C');const wall=cast('C',-.4,true);
  assert(!arena.clear(0,-23));assert(!arena.clear(wall.x,wall.z));
  s.clear();assert(!arena.clear(0,-23));assert(arena.clear(wall.x,wall.z));
  arena.setGates(null);assert(arena.clear(0,-23));
});

test('Both tactical views follow Bastion and project 16 m to the exact edge',()=>{
  for(const team of [0,1]) {
    const p={x:23,z:-34,team};
    const map=projection(p),q={x:20,z:-31};
    const first=map.screen(q);
    assert.deepEqual(map.world(first.x,first.y),q);
    p.x+=3;p.z+=1;
    assert.equal(Math.hypot(...Object.values(map.screen(p))),0);
    assert.notDeepEqual(map.screen(q),first);
    const edge=map.world(mapRadius,0);
    assert(Math.abs(Math.abs(edge.x-p.x)-16*metre)<1e-9);
    assert.equal(edge.z,p.z);
  }
});
test('Movement drops only stale marks without spending or restoring them on return',()=>{
  const {a,k}=match('Bastion');
  purchaseSkill(a,'E');
  const keep={x:0,z:3},targets=[{x:0,z:-16*metre},keep];
  pruneTargets(a,targets);assert.equal(targets.length,2);
  a.z+=.01;pruneTargets(a,targets);
  assert.deepEqual(targets,[keep]);assert.equal(k.E,2);
  a.z=0;pruneTargets(a,targets);
  assert.deepEqual(targets,[keep]);
});
test('16 m placement, 3.75 m smoke sight boundary and unchanged 5.25 m barrage',()=>{
  for(const key of ['E','R']) {
    const {a,k,s,cast}=match('Bastion');
    k.R=8;
    assert(!s.cast(a,key,0,0,false,{x:16*metre+.01,z:0}));
    const o=cast(key,0,false,{x:16*metre,z:0});
    assert.equal(o.radius,(key==='R'?5.25:3.75)*metre);
    if(key==='E') {
      const check=d=>s.blocked({x:0,y:.48,z:d*metre},{x:22,y:.48,z:d*metre});
      assert(check(3.74));assert(!check(3.76));
    }
  }
});
test('The base, FPS and full body retain finger joints, sculpted vertex colours and matching outfit joint order',()=>{
  function model(name) {
    const bytes=readFileSync(new URL('../models/'+name+'.glb',import.meta.url));
    return JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
  }
  const joints=m=>m.skins[0].joints.map(j=>m.nodes[j].name);
  const outfits=model('Outfits');
  assert.deepEqual(joints(outfits),joints(model('Scout')));
  for(const name of ['Hands-Base','Hands','Scout']) {
    const glb=model(name);
    for(const side of ['L','R']) {
      for(const finger of ['thumb','index','middle','ring','little']) {
        for(const i of [1,2,3]) assert(glb.nodes.some(n=>n.name===finger+'.0'+i+'.'+side));
      }
      const hand=glb.nodes.find(n=>n.name==='Hand.'+side);
      for(const {attributes:a} of glb.meshes[hand.mesh].primitives) {
        for(const key of ['NORMAL','COLOR_0','JOINTS_0','WEIGHTS_0'])
          assert.equal(glb.accessors[a[key]].count,glb.accessors[a.POSITION].count);
      }
    }
  }
});

test('Holograms use actual placement coordinates without charging or creating objects',()=>{
  for(const [hero,key,kind,yaw] of [['Miro','Q','alarm',0],['Miro','E','camera',0],['Bastion','C','wall',0],['Bastion','C','wall',Math.PI/2]]) {
    const {a,k,s}=match(hero,kind==='camera'?[[0,-6,12,.4,5]]:[]);
    k[key]=1;
    const ghost=s.preview(a,kind,yaw,0);
    assert(ghost.valid);
    assert.equal(s.objects.size,0);
    assert.equal(k[key],1);
    assert(s.cast(a,key,yaw,0));
    const actual=[...s.objects][0];
    for(const [prop,n] of Object.entries(ghost.at)) assert.equal(actual[prop],n);
  }
});

test('An invalid wall, robot or camera preview never spends the ability',()=>{
  for(const [hero,key,kind] of [['Bastion','C','wall'],['Miro','Q','alarm'],['Miro','E','camera']]) {
    const {a,k,s}=match(hero,[[0,-5,8,.5,6]]);
    k[key]=1;
    assert(!s.preview(a,kind,0,.4).valid);
    assert(!s.cast(a,key,0,.4));
    assert(!s.objects.size);
    assert.equal(k[key],1);
  }
});

test('Trap prediction agrees with actual flight at different frame rates, walls and buy gates',()=>{
  for(const [walls,buy] of [[[],false],[[[0,-3,8,.45,4]],false],[[],true]]) {
    for(const dt of [.032,1/144]) {
      const {a,s,k}=match('Scout',walls);
      if(buy) {a.z=-25;a.team=1;}
      const yaw=buy?Math.PI:0;
      const ghost=s.preview(a,'trap',yaw,.18,buy);
      assert(ghost.valid && ghost.path.length>2 && !s.objects.size && k.E===1);
      assert(s.cast(a,'E',yaw,.18,buy));
      const o=[...s.objects][0];
      for(let i=0;i<400 && o.flying;i++) s.tick(dt,buy);
      assert(!o.flying && o.box);
      for(const prop of ['x','y','z']) assert.equal(o[prop],ghost.at[prop]);
      if(buy) assert(o.z<=-23);
    }
  }
});

test('Smoke clips only the part between the eye and the sampled body point',()=>{
  const {s,cast}=match('Bastion');
  const cloud=cast('E',0,false,{x:8,z:0});
  const eye={x:0,y:.48,z:0},edge=cloud.x-cloud.radius;
  assert(!s.blocked(eye,{...eye,x:edge-.1}));
  assert(s.blocked(eye,{...eye,x:edge+.6}));
  assert(!s.blocked({...eye,x:edge+.02},eye));
  assert(s.blocked({...eye,x:8},eye));
  assert(!s.blocked({...eye,x:8},{...eye,x:8.1}));
});

test('Each V2 ultimate has distinct allied and enemy voices, relative to the listener',()=>{
  for(const hero of heroes) {
    const {a,b,c}=match(hero);
    const ally=ultimateVoice(a,a),enemy=ultimateVoice(a,b);
    assert.equal(ally,'ultimate-v2/'+hero.toLowerCase()+'-ally');
    assert.equal(enemy,'ultimate-v2/'+hero.toLowerCase()+'-enemy');
    const mp3=id=>readFileSync(new URL('../audio/'+id+'.mp3',import.meta.url));
    assert(mp3(ally).length>5000 && mp3(enemy).length>5000);
    assert(!mp3(ally).equals(mp3(enemy)));
    for(const p of [a,b,c]) p.team=1-p.team;
    assert.equal(ultimateVoice(a,c),ally);
    assert.equal(ultimateVoice(a,b),enemy);
  }
});

test('Only a successful ultimate triggers a voice, once for players and bots',()=>{
  for(const hero of heroes) {
    for(const bot of [false,true]) {
      const {a,b,k,s,ultimates,step}=match(hero);
      assert(!s.cast(a,'R',0,0,false,b));
      k.R=full(a);
      assert(!s.cast(a,'R',0,0,true,b));
      if(hero==='Bastion') assert(!s.cast(a,'R',0,0,false,{x:35,z:0}));
      assert.deepEqual(ultimates,[]);
      if(bot) {
        k.wait=0;
        botCast(a,s,b,null,.016);
      } else assert(s.cast(a,'R',0,0,false,b));
      assert.equal(k.R,0);
      assert(!s.cast(a,'R',0,0,false,b));
      step(11);
      assert.deepEqual(ultimates,[a]);
    }
  }
});
