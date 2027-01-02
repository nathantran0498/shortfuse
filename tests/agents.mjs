import {jump,advanceJump} from '../src/core/movement.js';
import {gates} from '../src/modes/pvp/rounds.js';
import {projection,mapRadius} from '../src/ui/tactical-map.js';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Ray,Box3,PerspectiveCamera} from '../vendor/three.module.min.js';
import {agents,heroes,keys,available,startKit,pointFor,purchaseSkill,refundSkill,full,pace,rate} from '../src/agents/agents.js';
import {createSkills,metre,pruneTargets,canUseDuringBuy,kindOf,effectWindow} from '../src/agents/skills.js';
import {createArena} from '../src/maps/arena.js';
import {grenadeField} from '../src/effects/grenade-view.js';
import {smokeOpacity} from '../src/effects/smoke.js';
import {ultimateVoice} from '../src/audio/weapon-audio.js';
import {botCast} from '../src/agents/casting.js';

function match(hero='Scout',walls=[],sound=()=>{},onDetect,fx=()=>{}) {
  const layout={bounds:[40,40],walls,spawns:[]};
  const arena=createArena(layout);
  const roster=[hero,'Scout','Miro'].map((hero,i)=>{
    const p={hero,team:i===1?0:1,x:i*15,z:0,duck:0,height:0,rise:0,hp:100,spent:0,cash:800};
    startKit(p,true,true);return p;
  });
  const [a,b,c]=roster,events=[],alerts=[],ultimates=[];
  const boxes=arena.boxes.map(w=>new Box3(new Vector3(w.left,0,w.near),new Vector3(w.right,w.height,w.far)));
  const s=createSkills({roster,arena,layout,walls:boxes,onDetect,onFollowUp:onDetect,onCast:(p,key)=>{if(key==='X') ultimates.push(p);},damage:(p,o,n)=>events.push([p,n]),alert:t=>alerts.push(t),sound,fx});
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
  assert(heroes.includes('Dune') && heroes.length>=6);
  for(const h of heroes) {
    assert(!available([[h],[]],0).includes(h));
    assert(available([[h],[]],1).includes(h));
    assert(keys.every(key=>agents[h][key].name));
  }
});
test('Points cap, transfer between rounds and reset with bought charges at the switch',()=>{
  for(const h of heroes) {
    const {a}=match(h);
    assert.equal(a.kit.X,3);
    for(const action of ['kill','death','plant','defuse']) pointFor(a,action);
    assert.equal(a.kit.X,7);
    for(let i=0;i<agents[h].Q.max;i++) assert(purchaseSkill(a,'Q'));
    assert(!purchaseSkill(a,'Q'));
    startKit(a,false,true);assert.equal(a.kit.Q,agents[h].Q.max);assert.equal(a.kit.X,7);
    pointFor(a,'kill');pointFor(a,'death');assert.equal(a.kit.X,full(a));
    startKit(a,true,true);assert.equal(a.kit.X,3);assert(!a.kit.Q);
    startKit(a,true,false);assert(!a.kit.X);
  }
});
test('Both throw strengths of Scout Q, Myth C and Miro C wait for the barrier without using charges',()=>{
  for(const [hero,key,kind] of [['Scout','Q','satchel'],['Myth','C','flash'],['Miro','C','grenade']]) {
    for(const short of [false,true]) {
      const {a,s,k}=match(hero);
      assert(purchaseSkill(a,key));
      assert(!canUseDuringBuy(kind));
      assert(!s.cast(a,key,0,-.67,true,null,short));
      assert.equal(k[key],1);
      assert.equal(s.objects.size,0);
      assert(s.cast(a,key,0,-.67,false,null,short));
      assert(s.owned(a,kind)?.flying);
      assert.equal(k[key],0);
    }
  }
});
test('Scout can still set up and recall the trap in range during the buy phase',()=>{
  const {a,s,step,k,cast}=match();
  a.z=-34;
  const trap=cast('E',-.67,true);
  step(12,true);assert(!trap.flying && !trap.trigger);
  const cam=new PerspectiveCamera();cam.position.set(0,1,-34);
  assert.equal(s.recallable(a,cam),trap);
  a.x=10;assert(!s.recallable(a,cam));
  s.remove(trap,true);assert.equal(k.E,1);assert(!k.cooldown);
});
test('Satchel sticks on first wall, waits five seconds, knocks back all actors in range',()=>{
  const {a,b,c,k,s,step,cast}=match('Scout',[[0,-3,6,.3,3]]);
  purchaseSkill(a,'Q');
  const bag=cast('Q');step(.25);
  assert(!bag.flying && bag.z>-2.86 && bag.z<-2.6);
  Object.assign(b,{x:1,z:-2});Object.assign(c,{x:-1,z:-2});
  step(4.75);assert(!k.stun);step(.25);
  assert(!s.objects.has(bag));
  for(const p of [a,b,c]) {
    assert(p.kit.stun>2 && p.kit.push);
    assert.equal(pace(p),.5);
    assert.equal(rate(p),.5);
  }
  step(2.26);
  for(const p of [a,b,c]) {
    assert.equal(pace(p),1);
    assert.equal(rate(p),1);
  }
});
test('Ground drone drives, can be shot, and expires exactly eight seconds later',()=>{
  const {a,s,step,cast}=match();purchaseSkill(a,'C');
  const drone=cast('C');s.drive(drone,.2,0,-1);
  assert(drone.z<-2);
  const hit=s.intersect(new Ray(new Vector3(0,.1,0),new Vector3(0,0,-1)),10);
  assert.equal(hit.o,drone);s.hitObject(drone,40,1-drone.owner.team);assert(!a.remote);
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
  k.X=8;cast('X');Object.assign(b,{x:0,z:-10});Object.assign(c,{x:0,z:-5});
  step(1.49);assert(!events.length);step(.01);
  assert.deepEqual(events,[[b,100],[c,65]]);assert.equal(b.kit.reveal,2);assert.equal(k.X,0);
});
test('Alloy armor duration and 600 HP wall collision, removal and expiry',()=>{
  const {a,b,k,cast,step,s,arena}=match('Bastion');
  purchaseSkill(a,'Q');purchaseSkill(a,'C');cast('Q');const wall=cast('C');
  assert.equal(k.armor,6);assert.equal(wall.h,2*metre);assert.equal(wall.w,7*metre);
  Object.assign(b,{x:0,z:-10});assert(!arena.open(a,b));assert(arena.next(a,b));
  s.hitObject(wall,599,1-wall.owner.team);assert(!arena.open(a,b));s.hitObject(wall,1,1-wall.owner.team);assert(arena.open(a,b));
  step(6.02);assert(!k.armor);
  a.cash+=300;purchaseSkill(a,'C');cast('C');step(45);assert(arena.open(a,b));
});
test('Each Bastion cloud plays one drop and one spatial warning exactly two seconds before expiry',()=>{
  const cues=[];
  const {a,s,cast}=match('Bastion',[],(name,o)=>cues.push([name,o.x,o.z]));
  assert(purchaseSkill(a,'E'));
  assert(!s.cast(a,'E',0,0,false,{x:30,z:0}));
  assert.deepEqual(cues,[]);
  cast('E',0,false,{x:5,z:1});
  s.tick(.5,false);
  cast('E',0,false,{x:-6,z:3});
  assert.deepEqual(cues.splice(0),[['smokeDrop',5,1],['smokeDrop',-6,3]]);
  s.tick(13.49,false);
  assert.equal(cues.length,0);
  s.tick(.01,false);
  assert.deepEqual(cues.splice(0),[['smokeWarning',5,1]]);
  s.tick(.51,false);
  assert.deepEqual(cues.splice(0),[['smokeWarning',-6,3]]);
  s.tick(1.2,false);
  s.tick(.8,false);
  assert.equal(s.objects.size,0);
  assert.equal(cues.length,0);
});

test('Clearing the round cancels pending smoke warnings',()=>{
  const cues=[];
  const {s,cast}=match('Bastion',[],name=>cues.push(name));
  cast('E',0,false,{x:4,z:0});
  s.tick(13.9,false);
  s.clear();
  s.tick(.2,false);
  assert.deepEqual(cues,['smokeDrop']);
});

test('The two-second warning leaves smoke opaque until the last 350 ms',()=>{
  for(const age of [0,14,14.5,15,15.64,15.65]) assert.equal(smokeOpacity(age),1);
  for(let i=0;i<=350;i++) {
    const opacity=smokeOpacity(15.65+i/1000);
    assert(Math.abs(opacity-(1-i/350))<1e-8);
  }
  assert.equal(smokeOpacity(16),0);
  assert.equal(smokeOpacity(17),0);
});
test('Fading smoke restores sight halfway through the fade unless a fresh cloud blocks it',()=>{
  const {a,b,s,cast,step}=match('Bastion');
  assert(purchaseSkill(a,'E'));
  const first=cast('E',0,false,{x:7,z:0});
  step(15.824);
  assert(s.blocked(a,b));
  step(.001);
  assert(!s.blocked(a,b));
  assert(s.objects.has(first));
  const next=cast('E',0,false,{x:8,z:0});
  assert(s.blocked(a,b));
  step(.175);
  assert(!s.objects.has(first) && s.objects.has(next));
  assert(s.blocked(a,b));
  step(15.825);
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
  k.X=8;c.x=14;cast('X',0,false,b);step(1.98);assert(!events.length);step(4.02);
  assert.equal(events.length,24);assert(events.every(([p,n])=>n===(p===b?30:15)));
});
test('Myth accelerates, jumps after delay, restores E with two kills and regenerates',()=>{
  const {a,k,cast,step}=match('Myth');purchaseSkill(a,'Q');cast('Q');
  assert.equal(pace(a),1.35);cast('E');step(.32);assert.equal(a.rise,0);step(.01);assert(a.rise>10);
  pointFor(a,'kill');assert(!k.E);pointFor(a,'kill');assert.equal(k.E,1);
  k.X=7;cast('X');assert.equal(rate(a),1.35);
  a.hp=50;k.regen=2;step(1.98);assert.equal(a.hp,50);step(1.02);assert(Math.abs(a.hp-55)<.11);
  step(4);assert.equal(pace(a),1);
});
test('Flash affects both teams according to viewing direction',()=>{
  const {a,b,k,cast,step}=match('Myth');
  purchaseSkill(a,'Q');purchaseSkill(a,'C');const flash=cast('C',-.58);step(.5);
  b.x=0;b.z=0;b.lookYaw=Math.PI;assert(flash.bounces>=1 && flash.fuse>0 && !k.flash);
  step(.62);assert(k.flash>2);assert(b.kit.flash>0 && b.kit.flash<.66);
  for(const p of [a,b]) {
    assert.equal(p.kit.stun,0);
    assert(!p.kit.push);
    assert.equal(pace(p),1);
  }
  cast('Q');assert(k.haste>0); // The light does not lock actions.
});
test('Miro alarm, grenade, camera and lockdown work on separate timers',()=>{
  const {a,b,k,cast,step,events,alerts,s}=match('Miro',[[0,-7,9,.6,5]]);
  purchaseSkill(a,'Q');purchaseSkill(a,'C');purchaseSkill(a,'C');assert.equal(a.cash,150);
  const bot=cast('Q',-.5);Object.assign(b,{x:0,z:bot.z});
  step(1.26);assert.deepEqual(alerts,[1]);step(2.5);assert.equal(events.at(-1)[1],75);
  const grenade=cast('C',-.55);while(grenade.flying) step(.02);b.z=grenade.z;step(5);
  assert.equal(events.filter(([p,n])=>p===b && n===2).length,50);
  assert(!s.cast(a,'E',0,.24));const cam=cast('E');s.hitObject(cam,50,1-cam.owner.team);assert.equal(k.cooldown,45);
  k.X=8;const lock=cast('X');assert.equal(lock.hp,250);step(10);
  assert.equal(pace(b),.2);assert.equal(rate(b),.2);assert(!k.slow);step(4.02);assert.equal(rate(b),1);
});

test('No extra purchases while a refundable charge is on the ground',()=>{
  const {a,cast,step,s,k}=match('Miro');
  a.z=-30;purchaseSkill(a,'Q');
  const robot=cast('Q',-.7,true);step(1,true);
  assert(!purchaseSkill(a,'Q'));assert.equal(k.Q,0);
  s.remove(robot,true);assert.equal(k.Q,1);
});

test('Lockdown can be destroyed before activation. Stealth detection differs by device.',()=>{
  const {a,b,k,cast,s,step}=match('Miro');
  k.X=8;b.x=7;const lock=cast('X');s.hitObject(lock,249,1-lock.owner.team);step(9.99);
  assert(!b.kit.slow);s.hitObject(lock,1,1-lock.owner.team);step(.1);assert(!b.kit.slow);
  purchaseSkill(a,'Q');const robot=cast('Q',-.6);step(1.26);
  assert(s.detectable(robot,0,{x:3.5*metre,z:robot.z}));
  assert(!s.detectable(robot,0,{x:3.51*metre,z:robot.z}));
  assert(s.detectable(robot,1,{x:30,z:robot.z}));
});

test('Bastion keeps the wall charge and can build only after barriers drop',()=>{
  const {a,s,arena,cast}=match('Bastion');
  arena.setGates([24,-23]);a.z=-35;purchaseSkill(a,'C');
  assert(!s.cast(a,'C',0,-.4,true));
  assert.equal(a.kit.C,1);assert.equal(s.objects.size,0);
  assert(!arena.clear(0,-23));
  arena.setGates(null);assert(arena.clear(0,-23));
  const wall=cast('C',-.4);
  assert(!arena.clear(wall.x,wall.z));
  s.clear();assert(arena.clear(wall.x,wall.z));
});

test('Both tactical views follow Bastion and project 21 m to the exact edge',()=>{
  for(const team of [0,1]) {
    const p={x:23,z:-34,team};
    const map=projection(p),q={x:20,z:-31};
    const first=map.screen(q);
    assert.deepEqual(map.world(first.x,first.y),q);
    p.x+=3;p.z+=1;
    assert.equal(Math.hypot(...Object.values(map.screen(p))),0);
    assert.notDeepEqual(map.screen(q),first);
    const edge=map.world(mapRadius,0);
    assert(Math.abs(Math.abs(edge.x-p.x)-21*metre)<1e-9);
    assert.equal(edge.z,p.z);
  }
});
test('Movement drops only stale marks without spending or restoring them on return',()=>{
  const {a,k}=match('Bastion');
  purchaseSkill(a,'E');
  const keep={x:0,z:3},targets=[{x:0,z:-21*metre},keep];
  pruneTargets(a,targets);assert.equal(targets.length,2);
  a.z+=.01;pruneTargets(a,targets);
  assert.deepEqual(targets,[keep]);assert.equal(k.E,2);
  a.z=0;pruneTargets(a,targets);
  assert.deepEqual(targets,[keep]);
});
test('21 m placement, 2.75 m smoke sight boundary and unchanged 5.25 m barrage',()=>{
  for(const [hero,key] of [['Bastion','E'],['Bastion','X'],['Bruma','E']]) {
    const {a,k,s,cast}=match(hero);
    k.X=8;
    assert(!s.cast(a,key,0,0,false,{x:21*metre+.01,z:0}));
    const o=cast(key,0,false,{x:21*metre,z:0});
    assert.equal(o.radius,(key==='X'?5.25:2.75)*metre);
    if(key==='E') {
      const check=d=>s.blocked({x:0,y:.48,z:d*metre},{x:28,y:.48,z:d*metre});
      assert(check(2.74));assert(!check(2.76));
    }
  }
});
test('The base, FPS and full body retain finger joints, sculpted vertex colours and the shared weapon skeleton',()=>{
  function model(name) {
    const bytes=readFileSync(new URL('../assets/models/'+name+'.glb',import.meta.url));
    return JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
  }
  const joints=m=>m.skins[0].joints.map(j=>m.nodes[j].name);
  const driver=joints(model('WeaponDriver'));
  const hands=model('Hands');
  for(const hand of hands.skins) {
    assert(hand.joints.every(i=>driver.includes(hands.nodes[i].name)));
  }
  for(const name of ['Hands-Base','Hands','WeaponDriver']) {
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
  assert(s.blocked({...eye,x:edge+.02},eye)); // Even a shallow crossing hits the shell.
  assert(s.blocked({...eye,x:8},eye));
  assert(!s.blocked({...eye,x:8},{...eye,x:8.1}));
});

test('Each V2 ultimate has distinct allied and enemy voices, relative to the listener',()=>{
  for(const hero of heroes) {
    const {a,b,c}=match(hero);
    const ally=ultimateVoice(a,a),enemy=ultimateVoice(a,b);
    assert.equal(ally,'ultimate-v2/'+hero.toLowerCase()+'-ally');
    assert.equal(enemy,'ultimate-v2/'+hero.toLowerCase()+'-enemy');
    const mp3=id=>readFileSync(new URL('../assets/voices/'+id+'.mp3',import.meta.url));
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
      if(hero==='Vitra') b.x=10*metre;
      assert(!s.cast(a,'X',0,0,false,b));
      k.X=full(a);
      assert(!s.cast(a,'X',0,0,true,b));
      if(hero==='Bastion') assert(!s.cast(a,'X',0,0,false,{x:35,z:0}));
      assert.deepEqual(ultimates,[]);
      if(bot) {
        k.wait=0;
        // Warden uses a reported location from cover and keeps his gun up in a duel.
        if(hero==='Warden') botCast(a,s,null,b,.016);
        else botCast(a,s,b,null,.016);
      } else assert(s.cast(a,'X',0,0,false,b));
      assert.equal(k.X,0);
      assert(!s.cast(a,'X',0,0,false,b));
      step(11);
      assert.deepEqual(ultimates,[a]);
    }
  }
});

test('Q C E X are the only skill keys on every agent',()=>{
  assert.deepEqual(keys,['Q','C','E','X']);
  for(const hero of heroes) {
    const {a,k,s}=match(hero);
    assert.equal(k.X,3);
    assert.equal(k.R,undefined);
    assert(!s.cast(a,'R',0,0));
  }
});

test('Warp pierces cover, suppresses both teams and only reveals enemies, ending at 10 m',()=>{
  const {a,b,c,s,k,cast,step,events}=match('Suture',[[0,-2,5,.45,4]]);
  assert(purchaseSkill(a,'Q'));assert.equal(a.cash,550);
  Object.assign(b,{x:0,z:-7*metre});Object.assign(c,{x:0,z:-4});
  b.remote={kind:'camera'};
  const beam=cast('Q');
  assert.equal(beam.start.distanceTo(beam.end),10*metre);
  step(.12);
  assert(!b.kit.suppressed && c.kit.suppressed>0);
  step(.08);
  assert.equal(b.remote,null);
  assert.equal(k.suppressed,0);
  assert.equal(b.kit.suppressed,4);assert.ok(Math.abs(c.kit.suppressed-3.92)<1e-6);
  assert.equal(c.kit.reveal,0);assert.equal(b.kit.reveal,1);
  step(1);assert(!b.kit.reveal);
  assert(!s.cast(b,'E',0,0));step(3);assert(s.cast(b,'E',0,0));
  b.z=-10.01*metre;k.Q=1;cast('Q');step(.28);assert(!b.kit.suppressed);
  step(4);k.Q=1;cast('Q',.65);step(.28);assert(!c.kit.suppressed);
  assert(!events.length);
});

test('Rift waits for an opponent, is indestructible and releases the route after 6 s',()=>{
  const calls=[];
  const {a,b,c,s,cast,alerts,arena,step}=match('Suture',[[0,-5,8,.5,5]],undefined,(...args)=>calls.push(args));
  assert(purchaseSkill(a,'C'));assert.equal(a.cash,500);
  assert(!s.cast(a,'C',Math.PI,0));
  const o=cast('C');
  assert(o.d<=7*metre && o.seam);
  Object.assign(c,{x:o.x,z:o.z});step(2);
  assert(!alerts.length);assert(!o.barrier);assert(!calls.length);
  Object.assign(b,{x:o.x,z:o.z});step(.02);
  assert.deepEqual(alerts,[a.team]);assert(o.barrier.transparent);
  assert(arena.clear(b.x,b.z));assert(!arena.open({x:-2,z:o.z},{x:2,z:o.z}));
  s.hitObject(o,5000,1-o.owner.team);step(5.99);assert(s.objects.has(o));
  step(.01);assert(!s.objects.has(o));assert(arena.clear(o.x,o.z));
  assert.deepEqual(calls,[[a,'c-detect']]);
});

test('Reality tether respects aim, cover, range, cooldown, expiry and either endpoint pulling',()=>{
  for(const who of ['caster','ally','self']) {
    const calls=[];
    const {a,b,c,k,s,step}=match('Suture',[],undefined,(...args)=>calls.push(args));
    Object.assign(c,{x:0,z:-7.01*metre});
    assert(!s.cast(a,'E',0,0));
    c.z=-7*metre;assert(!s.cast(a,'E',.5,0));assert.equal(k.E,1);
    const q=who==='self'?a:c;
    assert(s.cast(a,'E',0,0,false,q));
    assert.equal(k.cooldown,45);assert.equal(q.kit.tether,10);
    q.x=3;step(9.6);assert(!s.pull(b));assert(!calls.length);
    assert(s.pull(who==='ally'?c:a));
    step(.16);assert(q.x<3 && q.x>0);
    step(.16);assert.equal(q.x,0);assert.equal(q.z,0);assert(!q.kit.tether);
    step(35.08);assert.equal(k.E,1);
    assert(s.cast(a,'E',0,0,false,a));step(10);assert(!s.pull(a));
    assert.deepEqual(calls,[[a,'e-recast']]);
  }
  const {a,c,s}=match('Suture',[[0,-2,5,.35,5]]);
  Object.assign(c,{x:0,z:-4});assert(!s.cast(a,'E',0,0,false,c));
});

test('Cocoon takes the direct hit, interrupts actions and releases once after seven seconds',()=>{
  const calls=[],sounds=[];
  const {a,b,c,k,s,cast,step}=match('Suture',[],name=>sounds.push(name),(...args)=>calls.push(args));
  k.X=8;
  Object.assign(b,{x:0,z:-6,remote:{}});Object.assign(c,{x:.33,z:-5.71,team:b.team});
  const o=cast('X');
  assert.equal(k.X,0);
  step(.2);assert(!o.target);assert.equal(effectWindow(o),undefined);
  step(.11);
  assert.equal(effectWindow(o).seconds,b.kit.cocoon);
  assert.equal(o.target,b);assert(!c.kit.cocoon);
  assert.equal(b.remote,null);assert.equal(pace(b),0);
  jump(b);assert.equal(b.rise,0);
  assert(!s.cast(b,'E',0,0));assert.deepEqual(calls,[[a,'x-caught']]);
  step(6.94);assert(b.kit.cocoon>0);
  step(.03);assert(!b.kit.cocoon && !s.objects.has(o) && pace(b)>0);
  assert.deepEqual(sounds,['cocoonFire','cocoonBurst','cocoonSeal','cocoonContain','cocoonBreak']);
  assert.equal(calls.length,1);
});

test('Cocoon bursts at the near wall face and selects the closest enemy through cover',()=>{
  const {a,b,c,k,s,cast,step}=match('Suture',[[0,-5,8,.5,4]]);
  k.X=8;
  Object.assign(b,{x:.37,z:-6.1});
  Object.assign(c,{team:b.team,x:-1.65,z:-4.6});
  const o=cast('X');
  step(.3);
  assert.equal(o.impact.z,-4.75);
  assert.equal(o.target,b);assert(!c.kit.cocoon);
  assert.equal(o.hp,200);
  assert.equal(s.intersect(new Ray(new Vector3(.37,1.63,-9),new Vector3(0,0,1)),6).o,o);
  s.hitObject(o,200,a.team);assert.equal(o.hp,200);
  s.hitObject(o,199,b.team);assert.equal(o.hp,1);
  s.hitObject(o,1,b.team);assert(!b.kit.cocoon && !s.objects.has(o));
});

test('Ground bursts include the exact radius, exclude allies and resolve ties by slot',()=>{
  const {a,b,c,k,s,cast,step}=match('Suture');
  k.X=8;
  Object.assign(b,{slot:3,x:2.5*metre,z:-5});
  Object.assign(c,{slot:1,team:b.team,x:-2.5*metre,z:-5});
  const o=cast('X',-Math.atan2(1.63,5));step(.3);
  assert.equal(o.target,c);
  s.endRound();assert(!c.kit.cocoon && !s.objects.has(o));
  k.X=8;b.x+=.01;c.team=a.team;c.x=0;
  const miss=cast('X',-Math.atan2(1.63,5));step(.3);
  assert(miss.burst && !miss.target);
});

test('Reveal sounds once at the affected player, not on refresh, for both agents',()=>{
  for(const hero of ['Scout','Suture']) {
    const cues=[];
    const {a,b,c,k,cast,step}=match(hero,[],(name,p)=>{if(name==='revealed') cues.push(p);});
    Object.assign(b,{x:0,z:-4});
    Object.assign(c,{x:0,z:-2});
    if(hero==='Scout') {
      k.X=8;cast('X');step(1.5);
      assert.deepEqual(cues,[b]);
    } else {
      k.Q=1;cast('Q');step(.5);k.Q=1;cast('Q');step(.12);
      assert.deepEqual(cues,[b]);
      step(1);k.Q=1;cast('Q');step(.12);
      assert.deepEqual(cues,[b,b]);
    }
    assert(!a.kit.reveal && !c.kit.reveal);
  }
});

test('Rift preview and recall use the wall seam, even before a round goes live',()=>{
  const {a,b,k,s,cast,step,alerts}=match('Suture',[[0,-35,8,.5,4]]);
  a.z=-29;
  assert(purchaseSkill(a,'C'));
  const ghost=s.preview(a,'rift',0,0,true);
  assert(ghost.valid);
  const o=cast('C',0,true);
  assert.deepEqual(o.seam,ghost.at.seam);
  step(.16,true);assert(o.age>=.125,'the owner can see the full seam during setup');
  Object.assign(b,{x:o.x,z:o.z});step(2,true);
  assert(!o.barrier && !alerts.length);
  const camera=new PerspectiveCamera();
  camera.position.set(0,1.6,a.z);
  assert.equal(s.recallable(a,camera),o);
  s.remove(o,true);
  assert.equal(k.C,1);assert(!k.placed.C);
});

test('Cocoon passes smoke, respects the range limit and emits no capture line on a miss',()=>{
  const calls=[];
  const {a,b,c,k,s,cast,step}=match('Suture',[],undefined,(...args)=>calls.push(args));
  c.hero='Bastion';c.x=6;
  assert(s.cast(c,'E',0,0,false,{x:0,z:-5}));
  Object.assign(b,{x:0,z:-26*metre});k.X=8;
  const miss=cast('X');step(1.6);
  assert(!miss.target && !s.objects.has(miss));
  assert.deepEqual(calls,[]);
  b.z=-10;k.X=8;
  const o=cast('X');step(.55);
  assert.equal(o.target,b);assert.deepEqual(calls,[[a,'x-caught']]);
  s.clear();assert(!b.kit.cocoon);
});

test('Suppression prevents early recall until expiry. A dead ally leaves no active tether.',()=>{
  const {a,c,k,s,step}=match('Suture');
  Object.assign(c,{x:0,z:-3});assert(s.cast(a,'E',0,0));
  k.suppressed=4;
  assert(!s.pull(a));
  step(4);assert(s.tetherFor(a));
  c.hp=0;step(.01);
  assert(!s.tetherFor(a));assert(!c.kit.tether);assert(!s.pull(a));
});

test('Miro and Scout can set up and recall at both Quay sites before barriers drop',()=>{
  const data=readFileSync(new URL('../assets/models/Quay.glb',import.meta.url));
  const layout=JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12))).nodes.find(n=>n.name==='Quay').extras;
  assert.equal(gates[1],-23);
  for(const site of layout.sites) {
    assert(site.z-3-gates[0]>=1.99*metre);
    const lane=Math.sign(site.x)*21;
    const arena=createArena(layout);
    arena.setGates(gates);
    const walls=arena.boxes.map(b=>new Box3(new Vector3(b.left,0,b.near),new Vector3(b.right,b.height,b.far)));
    for(const [hero,key,kind] of [['Miro','Q','alarm'],['Miro','E','camera'],['Scout','E','trap']]) {
      const p={...site,hero,team:0,hp:100,height:0,duck:0,cash:800,spent:0};
      startKit(p,true,true);
      if(key==='Q') assert(purchaseSkill(p,key));
      const s=createSkills({roster:[p],arena,layout,walls,fx(){},sound(){}});
      assert(canUseDuringBuy(kind));
      const pitch=kind==='camera'?0:-.7;
      const yaw=kind==='camera'?Math.PI:0;
      for(const refund of [true,false]) {
        assert(s.preview(p,kind,yaw,pitch,true).valid);
        assert(s.cast(p,key,yaw,pitch,true));
        for(let i=0;i<120;i++) s.tick(.02,true);
        const device=s.owned(p,kind);
        assert(device.reserved && !device.flying && device.z>gates[0] && device.z<24);
        if(refund) {
          s.remove(device,true);
          assert.equal(p.kit[key],1);
        } else {
          s.tick(.02,false);
          assert(!device.reserved && s.owned(p,kind)===device);
        }
      }
    }
    const p={x:lane,z:13,hero:'Miro',team:0,hp:100,height:0,duck:0,cash:800,spent:0};
    startKit(p,true,true);
    purchaseSkill(p,'Q');
    const s=createSkills({roster:[p],arena,layout,walls,fx(){},sound(){}});
    assert(!s.cast(p,'Q',0,-.4,true));
    assert.equal(p.kit.Q,1);
    assert(s.preview(p,'trap',0,0,true).at.z>gates[0]);
    assert(s.cast(p,'Q',0,-.85,true));
  }
});

test('Dune Q travels 4.5 m/s along aim and stops once without extending its ten seconds',()=>{
  const {a,k,s,step}=match('Dune');
  assert.equal(agents.Dune.role,'Controller');
  assert(purchaseSkill(a,'Q'));assert.equal(a.cash,500);
  assert(!purchaseSkill(a,'Q'));
  assert(s.cast(a,'Q',Math.PI/2,.8));
  const wall=s.owned(a,'sandwall'),from=wall.x;
  assert.equal(k.Q,0);assert.equal(wall.h,3*metre);assert.equal(wall.w,8*metre);
  step(1);
  assert(Math.abs(from-wall.x-4.5*metre)<1e-6);
  const beyond=(z,y)=>s.blocked({x:0,y,z},{x:-10,y,z});
  assert(beyond(3.99*metre,1));
  assert(!beyond(4.01*metre,1));
  assert(!beyond(0,3.01*metre));
  assert(s.stopWall(a));assert(!s.stopWall(a));
  const here=wall.x;
  step(8.99);assert.equal(wall.x,here);assert(beyond(0,1));
  step(.01);assert(!s.objects.size);assert(!beyond(0,1));
});

test('Dune C slows movement and Myth flight on the same floor, with no fire-rate penalty',()=>{
  const {a,b,c,s,step,cast}=match('Dune');
  assert(purchaseSkill(a,'C'));assert(purchaseSkill(a,'C'));
  assert.equal(a.cash,400);assert(!purchaseSkill(a,'C'));
  const pool=cast('C',-.55);
  assert.equal(pool.radius,4.75*metre);
  while(pool.flying) s.tick(.01,false);
  b.hero='Myth';
  Object.assign(b,{x:pool.x+pool.radius-.01,z:pool.z});
  Object.assign(c,{x:pool.x,z:pool.z,ground:3});
  assert(s.cast(b,'E',0,0));step(.33);
  assert.equal(rate(b),1);assert.equal(pace(b),.35);assert.equal(pace(c),1);
  assert(Math.abs(b.rise**2/38-3*metre*.35)<1e-6);
  b.x+=.02;step(.01);assert.equal(pace(b),1);
  c.ground=0;step(.01);assert.equal(pace(c),.35);
  step(5.65);assert(!s.objects.has(pool));assert.equal(pace(c),1);
});

test('Dune E sticks to the first wall, waits 450 ms and warns two seconds before its fade',()=>{
  const cues=[];
  const {a,k,s,step,cast}=match('Dune',[[0,-3,8,.25,4]],n=>cues.push(n));
  assert.equal(k.E,1);assert(purchaseSkill(a,'E'));assert.equal(a.cash,550);
  assert.equal(k.E,2);assert(!purchaseSkill(a,'E'));
  const orb=cast('E',.2);
  assert.equal(k.E,1);assert.equal(k.cooldown,0);
  while(orb.flying) s.tick(.01,false);
  assert(orb.z>-3 && orb.z<-2.7 && orb.y>1.6);
  const line=()=>s.blocked({x:-6,y:orb.y,z:orb.z},{x:6,y:orb.y,z:orb.z});
  step(.44);assert(!line());assert(!cues.includes('smokeDrop'));
  step(.01);assert(line());assert.equal(orb.radius,2.75*metre);
  assert.equal(cues.filter(n=>n==='smokeDrop').length,1);
  step(12.49);assert(!cues.includes('smokeWarning'));
  step(.01);assert.equal(cues.at(-1),'smokeWarning');
  step(1.65);assert(Math.abs(smokeOpacity(orb.age,orb.duration)-1)<1e-6);
  step(.175);assert(Math.abs(smokeOpacity(orb.age,orb.duration)-.5)<1e-6);
  step(.175);assert(!s.objects.size);assert(!line());
  assert.equal(cues.filter(n=>n==='smokeWarning').length,1);
  cast('E');assert.equal(k.cooldown,45);step(45);assert.equal(k.E,1);
});

test('Dune X is a fixed hollow curtain and each crossing limits sight to 7 m for 2.5 s',()=>{
  const {a,b,c,k,s,cast,step}=match('Dune');
  k.X=8;b.x=16*metre;c.x=-17*metre;
  const storm=cast('X');
  assert.equal(storm.radius,10.5*metre);assert.equal(k.X,0);
  assert(s.blocked(a,b));assert(s.blocked(b,c));
  step(.01);assert(!k.nearsight && !b.kit.nearsight);
  b.x=10*metre;step(.01);assert.equal(b.kit.nearsight,2.5);
  assert.equal(b.kit.stormSource,a);assert.equal(b.kit.stormSight,2.5);
  assert(!s.blocked(a,b));assert(s.blocked(b,a));
  a.x=3.01*metre;assert(!s.blocked(b,a));a.x=2.99*metre;assert(s.blocked(b,a));
  step(2.5);assert(!s.blocked(b,a));
  b.x=17*metre;c.x=0;step(.01);
  assert.equal(b.kit.nearsight,2.5);assert.equal(c.kit.nearsight,2.5);
  assert.equal(storm.x,0);assert.equal(storm.z,0);
  step(17.47);assert(!s.objects.size);assert(!s.blocked(a,b));
});

for(const [hero,key,range,halfWidth,delay] of [
  ['Scout','X',18,1.25,1.5],['Suture','Q',10,1.125,.28]
]) {
  test(hero+' beam has flat ends and exact full width on a diagonal',()=>{
    for(const sign of [-1,1]) {
      const yaw=Math.PI/4;
      const {a,b,c,k,s,step,events}=match(hero);
      k[key]=full(a);
      function place(q,along,side) {
        q.x=metre*(Math.cos(yaw)*side-Math.sin(yaw)*along);
        q.z=metre*(-Math.sin(yaw)*side-Math.cos(yaw)*along);
      }
      place(b,range,sign*halfWidth);
      place(c,range/2,sign*(halfWidth+.001));
      assert(s.cast(a,key,yaw,0));
      const beam=[...s.objects][0];
      assert.equal(beam.radius,halfWidth*metre);
      a.x=4;a.z=5;
      step(delay);
      assert(b.kit.reveal>0 && !c.kit.reveal);
      if(hero==='Scout') assert.deepEqual(events,[[b,100]]);
      else assert(b.kit.suppressed && !c.kit.suppressed);
      assert(!s.objects.has(beam));
    }
  });
  test(hero+' beam excludes targets behind or just beyond the shot',()=>{
    const {b,c,k,cast,step,events}=match(hero);
    k[key]=8;
    Object.assign(b,{x:0,z:metre*.01});
    Object.assign(c,{x:0,z:-(range+.001)*metre});
    cast(key);step(delay);
    assert(!b.kit.reveal && !c.kit.reveal && !b.kit.suppressed && !c.kit.suppressed);
    assert(!events.length);
  });
  test(hero+' beam follows vertical aim from the current floor',()=>{
    const {a,b,c,k,cast,step}=match(hero);
    k[key]=8;a.ground=3;
    Object.assign(b,{x:0,z:-5,ground:8});
    Object.assign(c,{x:0,z:-5,ground:3});
    const shot=cast(key,Math.PI/4);
    assert(Math.abs(shot.end.y-shot.start.y-range*metre/Math.sqrt(2))<1e-7);
    step(delay);
    assert(b.kit.reveal>0 && !c.kit.reveal);
  });
}

test('Warp sweeps the distance between frames once and cannot hit behind its wavefront',()=>{
  const {b,c,k,cast,s}=match('Suture');
  k.Q=1;
  Object.assign(b,{x:0,z:-9*metre});Object.assign(c,{x:4,z:-2*metre});
  const wave=cast('Q');
  s.tick(.14,false);
  assert(!b.kit.suppressed);
  assert(Math.abs(wave.traveled-5*metre)<.00001);
  c.x=0;s.tick(.2,false);
  assert(b.kit.suppressed && !c.kit.suppressed);
});

test('Laser damages destructible cover across its width but not beyond the end',()=>{
  const {b,c,s,k,cast,step}=match();
  const wall=(x,z,owner=b)=>{
    const box=new Box3(new Vector3(x-.1,0,z-.1),new Vector3(x+.1,2,z+.1));
    const obj={kind:'wall',owner,x,z,box,hp:600,age:0};
    s.objects.add(obj);return obj;
  };
  const allied=wall(0,-8*metre,c);
  const inside=wall(1.25*metre+.05,-12*metre);
  const distant=wall(0,-18*metre-.11);
  const outside=wall(1.25*metre+.11,-10*metre);
  k.X=8;cast('X');step(1.5);
  assert.deepEqual([inside.hp,distant.hp,outside.hp,allied.hp],[500,600,600,600]);
});

test('Bots respect the new beam ranges before spending a charge',()=>{
  for(const [hero,key,range] of [['Scout','X',18],['Suture','Q',10]]) {
    const {a,b,k,s}=match(hero);
    k.Q=1;k.X=hero==='Scout'?8:0;k.E=k.C=k.wait=0;
    b.x=(range+.5)*metre;
    botCast(a,s,b,null,.016);
    assert(k[key]>0);
    k.wait=0;b.x=range*metre;
    botCast(a,s,b,null,.016);
    assert(!k[key]);
  }
});

test('a blocked throw leaves both charges refundable, recalling a robot cannot restore sale value',()=>{
  const {a,cast,step,s,k}=match('Miro');
  a.z=-30;
  assert(purchaseSkill(a,'C') && purchaseSkill(a,'C'));
  assert(!s.cast(a,'C',0,-.7,true));
  assert.equal(k.C,2);
  assert(refundSkill(a,'C'));
  assert(refundSkill(a,'C'));
  assert.deepEqual([a.cash,a.spent,k.C],[800,0,0]);
  assert(purchaseSkill(a,'Q'));
  const robot=cast('Q',-.7,true);
  s.remove(robot,true);
  assert(!refundSkill(a,'Q'));
  assert.equal(k.Q,1);
});

test('free and carried charges cannot be sold, undoing bonus smoke keeps the free charge',()=>{
  for(const hero of ['Bastion','Dune']) {
    const {a,k}=match(hero);
    assert(!refundSkill(a,'E'));
    assert(purchaseSkill(a,'E'));
    assert(refundSkill(a,'E'));
    assert.deepEqual([a.cash,a.spent,k.E,k.extra],[800,0,1,false]);
    assert(purchaseSkill(a,'E') && purchaseSkill(a,'Q'));
    startKit(a,false,true);
    assert(!refundSkill(a,'E') && !refundSkill(a,'Q'));
  }
});

test('Bastion and Dune smoke only blocks sight across the spherical shell',()=>{
  const {s}=match();
  for(const sand of [false,true]) {
    const radius=2.75*metre;
    const cloud={kind:'smoke',sand,x:3,y:1,z:2,radius,age:2,duration:sand?14.5:16};
    s.objects.add(cloud);
    const at=(x,y=0)=>({x:x+3,y:1+(sand?0:.45)+y,z:2});
    const inside=at(radius-.01),outside=at(radius+.01);
    assert(!s.blocked(at(-radius+.01),inside));
    assert(!s.blocked(at(0),at(0,radius-.01)));
    assert(s.blocked(at(0),at(0,radius+.01)));
    assert(s.blocked(inside,outside));
    assert(s.blocked(outside,inside));
    assert(s.blocked(at(-radius-1),outside));
    assert(!s.blocked(outside,at(radius+1)));
    s.objects.add({...cloud,x:3+radius});
    assert(s.blocked(at(-1),inside));
    s.objects.clear();
  }
});

test('level throws rise, crest and land at the requested range with half velocity on short throws',()=>{
  const ranges=[['Speare','Q',21],['Speare','C',21],['Scout','Q',21],['Myth','C',21],['Miro','C',21],
    ['Dune','C',21],['Dune','E',21],['Scout','E',6.5]];
  for(const [hero,key,metres] of ranges) for(const dt of [1/30,1/60,1/144]) {
    let fullPower;
    for(const short of [false,true]) {
      const {a,k,s}=match(hero);
      a.x=3;a.z=7;
      k[key]=1;
      const yaw=.61;
      assert(s.cast(a,key,yaw,0,false,null,short));
      const o=[...s.objects][0],y=o.y;
      if(short) assert(o.velocity.equals(fullPower.clone().multiplyScalar(.5)));
      else fullPower=o.velocity.clone();
      const range=metres*metre*(short ? .5 : 1);
      const distance=()=>Math.hypot(o.x-a.x,o.z-a.z);
      let apex=y,descending=false,previous=0;
      for(let i=0;i<320 && o.flying && !o.bounces;i++) {
        s.tick(dt);
        if(o.bounces) break;
        apex=Math.max(apex,o.y);
        if(o.velocity.y<0) descending=true;
        assert(distance()>=previous-1e-8 && distance()<=range+1e-7);
        previous=distance();
      }
      assert(apex>y+.03 && descending && o.y<y);
      if(o.bounces) {
        assert(o.bounces===1 && o.velocity.y>0 && previous<=range && previous>range-.45);
        assert(Math.abs(Math.hypot(o.firstContact.x-a.x,o.firstContact.z-a.z)-range)<.002);
      } else assert(!o.flying && Math.abs(distance()-range)<.002);
      assert.equal(k[key],0);
    }
  }
});

test('both trap holograms match their throws, and both floor devices stay within 6.5 m of their caster',()=>{
  for(const short of [false,true]) for(const pitch of [-.65,0,.46]) {
    const {a,s}=match();
    a.x=-7;a.z=13;
    const ghost=s.preview(a,'trap',.84,pitch,false,short);
    assert(ghost.valid);
    assert(s.cast(a,'E',.84,pitch,false,null,short));
    const o=s.owned(a,'trap');
    for(let i=0;i<180 && o.flying;i++) s.tick(.033);
    assert(!o.flying);
    assert.deepEqual([o.x,o.y,o.z],ghost.at.toArray());
    assert(Math.hypot(o.x-a.x,o.z-a.z)<=6.5*metre+1e-8);
  }
  const {a,s,k}=match('Miro');
  a.x=12;a.z=-4;k.Q=1;
  const ghost=s.preview(a,'alarm',.4,0);
  assert(ghost.valid && s.cast(a,'Q',.4,0));
  const alarm=s.owned(a,'alarm');
  assert(Math.abs(Math.hypot(alarm.x-a.x,alarm.z-a.z)-6.5*metre)<1e-8);
  assert.deepEqual([alarm.x,alarm.z],[ghost.at.x,ghost.at.z]);
});

test('both buttons respect an early wall hit before the drop point',()=>{
  for(const [hero,key] of [['Scout','Q'],['Myth','C'],['Miro','C'],['Dune','C'],['Dune','E'],['Scout','E']]) {
    for(const short of [false,true]) {
      const {a,k,s}=match(hero,[[0,-2,8,.2,4]]);
      k[key]=1;
      assert(s.cast(a,key,0,0,false,null,short));
      const o=[...s.objects][0];
      for(let i=0;i<180 && o.flying && !o.bounces;i++) s.tick(.016);
      if(o.kind==='flash') assert(o.bounces===1 && o.velocity.z>0 && o.fuse>0);
      else assert(!o.flying);
      assert(o.z>=-1.9 && o.z< -1.55);
      if(['sandorb','satchel','flash'].includes(o.kind)) assert(o.y>1);
      else assert(o.y<.12);
    }
  }
});

test('Miro grenade uses separate enemy and ally clocks, capped at 100 and 20 damage per target',()=>{
  for(const short of [false,true]) {
    const {a,b,c,s,events}=match('Miro');
    a.z=-31;
    purchaseSkill(a,'C');
    assert(s.cast(a,'C',0,-.55,false,null,short));
    const o=s.owned(a,'grenade');
    for(let i=0;i<100 && o.flying;i++) s.tick(.02,false);
    assert(!o.flying && o.age===0);
    for(const q of [a,b,c]) Object.assign(q,{x:o.x,z:o.z});
    const totals=()=>[b,c,a].map(q=>events.reduce((n,[p,value])=>p===q?n+value:n,0));
    s.tick(.099,false);assert.deepEqual(totals(),[0,0,0]);
    s.tick(.001,false);assert.deepEqual(totals(),[2,0,0]);
    s.tick(.149,false);assert.deepEqual(totals(),[4,0,0]);
    s.tick(.001,false);assert.deepEqual(totals(),[4,1,1]);
    s.tick(.25,false);assert.deepEqual(totals(),[10,2,2]);
    s.tick(4.49,false);assert.deepEqual(totals(),[98,19,19]);
    s.tick(.14,false);assert.deepEqual(totals(),[100,20,20]);
    assert(!s.objects.has(o));
  }
});

test('grenade visuals stay dormant in setup, follow the floor and use the gameplay clock',()=>{
  const o={x:4,y:2.08,z:-3,radius:4.5*metre,age:0,reserved:true};
  const field=grenadeField(o,x=>x/2);
  const [disk,blast]=field.children;
  const vertices=disk.geometry.attributes.position;
  for(let i=0;i<vertices.count;i++) {
    const x=vertices.getX(i),z=vertices.getZ(i);
    assert(Math.hypot(x,z)<=o.radius+1e-5);
    assert(Math.abs(vertices.getY(i)+o.y-(o.x+x)/2-.045)<1e-5);
  }
  field.userData.animate();
  assert(!blast.visible);
  assert(disk.material.uniforms.age.value<0);
  o.reserved=false;
  for(const age of [0,.1,2.88,4.99]) {
    o.age=age;
    field.userData.animate();
    assert(blast.visible);
    for(const part of [disk,blast]) assert.equal(part.material.uniforms.age.value,age);
  }
  let disposed=0;
  for(const part of [disk,blast]) for(const asset of [part.geometry,part.material])
    asset.addEventListener('dispose',()=>disposed++);
  field.userData.dispose();
  assert.equal(disposed,4);
});

test('Scout calls out one successful trap pulse, never the trigger, a miss or a broken trap',()=>{
  for(const outcome of ['multiple','escaped','destroyed']) {
    const detected=[];
    const {a,b,c,cast,step,s}=match('Scout',[],undefined,p=>detected.push(p));
    const trap=cast('E',-.55);
    step(2);
    Object.assign(b,{x:trap.x,z:trap.z});
    step(.1);
    assert(trap.trigger);
    assert.deepEqual(detected,[]);
    if(outcome==='multiple') Object.assign(c,{team:b.team,x:trap.x+1,z:trap.z});
    if(outcome==='escaped') b.x+=12;
    if(outcome==='destroyed') s.hitObject(trap,50,1-trap.owner.team);
    step(1);
    assert.deepEqual(detected,outcome==='multiple'?[a]:[]);
    if(outcome==='multiple') assert(b.kit.reveal && c.kit.reveal);
  }
});

test('Bots use the full 21 m throw range and conserve charges outside it',()=>{
  const throws=[['Scout','Q'],['Myth','C'],['Miro','C'],['Speare','Q'],['Speare','C'],['Dune','C'],['Dune','E'],['Coda','C']];
  for(const [hero,key] of throws) {
    const {a,b,k,s}=match(hero);
    k.Q=k.C=k.E=k.X=k.wait=0;
    k[key]=1;
    const approach=()=>botCast(a,s,hero==='Speare' && key==='C'?null:b,b,.016);
    b.x=21.1*metre;
    approach();
    assert.equal(k[key],1,hero+key);
    k.wait=0;b.x=21*metre;
    approach();
    assert.equal(k[key],0,hero+key);
  }
});

test('Scout is anchored only during the laser charge and the beam resolves once',()=>{
  const {a,b,c,k,s,cast,step,events}=match();
  b.x=0;b.z=-6;c.x=0;c.z=-10;
  k.X=8;k.Q=1;
  const beam=cast('X');
  assert.equal(k.channel,1.5);
  assert.equal(pace(a),0);
  assert(!s.cast(a,'Q',0,0));
  jump(a);assert.equal(a.rise,0);
  k.push=new Vector3(4,0,0);
  step(1.49);
  assert.equal(a.x,0);assert.equal(events.length,0);
  assert(s.objects.has(beam) && k.channel>0);
  step(.01);
  assert.equal(k.channel,0);
  assert.equal(pace(a),1);
  assert(!s.objects.has(beam));
  assert.deepEqual(events.map(e=>e[1]),[100,65]);
  step(.5);assert.equal(events.length,2);
  jump(a);assert(a.rise>0);
});

test('Scout releases the channel on interruption and cannot drift vertically while firing',()=>{
  for(const stop of ['death','endRound','clear']) {
    const {a,k,s,cast,step,events}=match();
    k.X=8;
    a.height=.65;a.rise=2;
    cast('X');
    advanceJump(a,.1);
    assert.equal(a.height,.65);
    if(stop==='death') a.hp=0;
    else s[stop]();
    step(.04);assert.equal(k.channel,0);
    advanceJump(a,.1);assert.notEqual(a.height,.65);
    step(1.6);assert.equal(events.length,0);
  }
});

test('Alloy break is one spatial sound and one effect, on expiry or death only',()=>{
  for(const death of [false,true]) {
    const audio=[],effects=[];
    const capture=list=>(kind,p)=>{if(kind==='alloyBreak') list.push(p);};
    const {a,k,s,cast,step}=match('Bastion',[],capture(audio),null,capture(effects));
    purchaseSkill(a,'Q');cast('Q');
    step(death?.1:5.99);
    assert(k.armor>0);
    assert(!audio.length && !effects.length);
    if(death) {a.hp=0;s.breakAlloy(a);}
    else step(.01);
    assert.equal(k.armor,0);
    s.breakAlloy(a);step(.6);
    assert.deepEqual(audio,[a]);assert.deepEqual(effects,[a]);
  }
});

test('Bastion lowers the current weapon for 340 ms without spending ammo or starting a reload',async()=>{
  const {fireGun,reload,advanceWeapon}=await import('../src/weapons/inventory.js');
  const {a,cast,step}=match('Bastion');
  const calls=[];
  a.motion={slot:1,play:clip=>calls.push(clip),advance:()=>calls.push('advance')};
  a.guns={1:{slot:1,id:'ak',ammo:11,reserve:24}};
  purchaseSkill(a,'Q');cast('Q');
  step(.339);
  assert.equal(fireGun(a),false);
  reload(a);advanceWeapon(a,.01);
  assert.deepEqual(calls,[]);
  assert.equal(a.guns[1].ammo,11);
  step(.001);
  assert.equal(fireGun(a),true);
  assert.deepEqual(calls,['AKFire']);
  assert.equal(a.guns[1].ammo,10);
});

test('Finishing a round during the Alloy gesture never freezes the player’s weapon',async()=>{
  const {handsBusy}=await import('../src/agents/hand-actions.js');
  const cues=[];
  const {a,cast,s}=match('Bastion',[],kind=>cues.push(kind));
  purchaseSkill(a,'Q');cast('Q');s.endRound();
  assert(handsBusy(a));
  s.tickHandActions(.34);
  assert(!handsBusy(a));
  assert.equal(a.kit.armor,5.66);
  s.tickHandActions(5.66);
  assert.equal(cues.filter(name=>name==='alloyBreak').length,1);
});

test('Myth holsters the gun through each gesture while the ability takes effect',async()=>{
  const {fireGun,reload,advanceWeapon}=await import('../src/weapons/inventory.js');
  for(const [key,duration] of [['Q',.45],['E',.5],['X',.75]]) {
    const {a,k,cast,step}=match('Myth');
    const calls=[];
    a.motion={slot:1,play:clip=>calls.push(clip),advance:()=>calls.push('advance')};
    a.guns={1:{slot:1,id:'ak',ammo:11,reserve:24}};
    purchaseSkill(a,'Q');k.X=7;cast(key);
    step(.329);
    if(key==='E') assert(k.flight>0);
    step(duration-.330);
    if(key==='E') assert(a.rise>0);
    assert.equal(fireGun(a),false);
    reload(a);advanceWeapon(a,.01);
    assert.deepEqual(calls,[]);
    assert.equal(a.guns[1].ammo,11);
    step(.001);
    assert.equal(fireGun(a),true);
    assert.deepEqual(calls,['AKFire']);
    assert.equal(a.guns[1].ammo,10);
    if(key==='Q') assert(k.haste>5);
    if(key==='X') assert(k.boost);
  }
});

test('Suture conceals the crack immediately by distance from the seam, until the panel rises',()=>{
  const {a,b,s,cast,step}=match('Suture',[[0,-5,8,.5,5]]);
  purchaseSkill(a,'C');
  const o=cast('C'),eye=o.seam.clone();
  s.hitObject(o,10000,1-o.owner.team);assert(s.objects.has(o));
  eye.y=1.63;
  const edge=1.75*metre;
  eye.x+=edge;
  assert(s.detectable(o,b.team,eye));
  eye.x+=.001;
  assert(!s.detectable(o,b.team,eye));
  assert(s.detectable(o,a.team,eye));
  assert(!s.detectable(o,b.team,o),'the centre of the trigger is not the crack');
  step(1.4);
  assert(!s.detectable(o,b.team,eye));
  assert(!s.detectable(o,b.team,o.seam.clone().setY(6)));
  Object.assign(b,{x:o.x,z:o.z});step(.02);
  assert(o.barrier && s.detectable(o,b.team,eye));
});

test('Every setup device waits beyond a full round without an expiry timer',()=>{
  for(const hero of heroes) for(const key of keys) {
    const kind=kindOf({hero},key);
    if(!canUseDuringBuy(kind)) continue;
    const corridor=kind==='gate'?[[0,-32,9,.6,5],[0,-28,9,.6,5]]:[[0,-36.7,9,.6,5]];
    const {a,k,s,step,cast}=match(hero,corridor);
    a.z=-29;
    if(!k[key]) assert(purchaseSkill(a,key),kind);
    cast(key,['trap','perfume','interceptor'].includes(kind)?-.7:0,true);
    const device=s.owned(a,kind);
    step(3,true);
    s.tick(27,true);
    for(const dt of [.1,8,45,90]) {
      s.tick(dt,false);
      assert.equal(s.owned(a,kind),device,kind);
      assert(!device.trigger && !device.barrier && !device.disabled,kind);
      assert.equal(effectWindow(device),undefined,kind);
    }
    s.clear();assert(!s.objects.size,kind);
  }
});

test('Death exposes and disables all seven setup devices until round cleanup or a fresh TDM life',()=>{
  for(const [hero,key,kind] of [['Miro','Q','alarm'],['Miro','E','camera'],['Scout','E','trap'],
      ['Suture','C','rift'],['Amore','C','atomizer'],['Amore','E','perfume'],['Coda','E','sensor']]) {
    const {a,b,s,step,cast,alerts,events}=match(hero,[[0,-7.7,9,.6,5]]);
    if(key!=='E') assert(purchaseSkill(a,key));
    const device=cast(key,kind==='trap'||kind==='perfume'?-.7:0);
    step(3);
    assert.equal(device.kind,kind);
    if(kind==='camera') a.remote=device;
    if(kind==='sensor') assert(device.active);
    if(kind==='atomizer') device.locks.set(b,{aim:b});
    if(kind==='alarm' || kind==='trap') device.trigger=device.age+.1;
    if(kind==='perfume') assert(s.cast(a,'E',0,0));
    a.hp=0;
    s.onDeath(a);
    assert(device.disabled && !device.active && !device.trigger,kind);
    assert(!device.locks?.size && !a.remote);
    assert(s.detectable(device,b.team,{x:35,z:35,y:2}));
    Object.assign(b,{x:device.x,z:device.z});
    step(6);
    s.listen('step',b);
    assert(s.objects.has(device) && device.disabled && !device.barrier,kind);
    assert.equal(device.kind,kind);
    assert(!s.pings.size && !b.kit.reveal && !events.length && !alerts.length);
    s.onRespawn(a);
    assert(!s.objects.has(device));
    if(key==='E') assert(a.kit.cooldown>0);
  }
});

test('Airborne traps and sensors land disabled if their owner dies during flight',()=>{
  for(const hero of ['Scout','Coda']) {
    const {a,s,step,cast}=match(hero);
    const o=cast('E',-.55);
    a.hp=0;
    s.onDeath(a);
    assert(!o.disabled && !o.box);
    step(2);
    assert(o.box && !o.flying && o.disabled && !o.active);
    s.hitObject(o,100,1-o.owner.team);
    assert(!s.objects.has(o));
  }
});

test('Bruma prices, buy lock and Q width, reach and independent status clocks',()=>{
  const {a,b,c,k,s,step,cast}=match('Bruma');
  assert.equal(full(a),9);
  assert.equal(k.E,1);
  for(const key of 'QC') assert(purchaseSkill(a,key));
  assert.equal(a.cash,250);
  assert(purchaseSkill(a,'E'));
  assert.equal(k.E,2);assert.equal(a.cash,0);
  k.X=9;
  for(const key of 'QCEX') assert(!s.cast(a,key,0,0,true,{x:2,z:2}));
  b.x=1.12*metre;b.z=-11.97*metre;c.x=-1.13*metre;c.z=-5;
  cast('Q');step(.48);
  assert.equal(b.kit.nearsight,2.5);assert.equal(b.kit.deaf,2.5);
  assert.equal(c.kit.nearsight,0);assert.equal(k.nearsight,0);
  step(2.5);
  assert.equal(b.kit.nearsight+b.kit.deaf,0);
  k.Q=1;b.z=-12.03*metre;cast('Q');step(.5);assert.equal(b.kit.nearsight,0);
});

test('Bruma C slows at contact, pulls once after 800 ms and cannot overshoot',()=>{
  const {a,b,c,k,s,cast,step}=match('Bruma');
  k.C=1;
  const field=cast('C',-.33);
  while(field.flying) step(1/120);
  b.x=3.59*metre;b.z=field.z;c.x=-.12;c.z=field.z;
  step(.78);assert(pace(b)<1);assert.equal(pace(a),1);
  assert.equal(c.x,-.12);
  step(.02);
  assert(Math.abs(b.x-2.94*metre)<1e-6);assert(Math.abs(c.x)<1e-6);
  assert.equal(b.kit.chill,2);
  step(2);assert.equal(pace(b),1);assert(!s.objects.has(field));
});
test('Cold smoke lasts 13 seconds, slows opponents only on entry and exit, and recovers after 45',()=>{
  const {a,b,c,k,s,step,cast}=match('Bruma');
  const cloud=cast('E',0,false,{x:1,z:0});
  assert.equal(cloud.radius,2.75*metre);assert.equal(k.cooldown,45);
  b.x=c.x=1;step(.02);assert.equal(b.kit.chill,.75);assert.equal(c.kit.chill+k.chill,0);
  step(.76);assert.equal(pace(b),1);
  b.x=7;step(.02);assert.equal(b.kit.chill,.75);
  step(12.2);assert(!s.objects.has(cloud));step(32);assert.equal(k.E,1);
});
test('Cyclone screens both directions and same-side chords, with no residual nearsight or timer cancellation',()=>{
  const {a,b,c,k,s,step,cast}=match('Bruma');
  k.X=9;const wall=cast('X');b.x=9*metre;c.x=14*metre;
  step(1.48);assert(!s.separated(a,c));
  step(.02);
  assert(s.separated(a,c) && s.separated(c,a) && s.blocked(c,a));
  assert(s.separated(c,{x:-14*metre,z:0}));
  assert.equal(s.barrierDistance(a,{x:1,z:0}),7*metre);
  assert(Math.abs(s.barrierDistance(c,{x:-1,z:0})-2*metre)<1e-6);
  assert.equal(b.kit.cyclone,1);assert(!a.kit.cyclone);
  b.kit.nearsight=1;b.x=6*metre;step(.02);
  assert(!b.kit.cyclone);assert(b.kit.nearsight>.9);
  b.x=8*metre;step(.02);assert(b.kit.cyclone);
  b.x=13*metre;step(.02);assert(!b.kit.cyclone);
  b.x=8*metre;step(15.92);assert(b.kit.cyclone);step(.02);
  assert(!s.objects.has(wall));assert(!s.separated(a,c));assert(!b.kit.cyclone);
});
test('Cyclone absorbs flying devices at either face with no impact field',()=>{
  for(const [hero,key] of [
    ['Bruma','C'],['Dune','C'],['Dune','E'],['Coda','C'],['Coda','E'],['Miro','C'],
    ['Scout','Q'],['Scout','E'],['Speare','Q'],['Speare','C'],['Vitra','C'],['Myth','C']
  ]) {
    for(const outside of [true,false]) {
      const {b,k,s,step,cast,events}=match('Bruma');
      k.X=9;cast('X');step(1.5);
      b.hero=hero;b.kit[key]=1;b.x=0;b.z=outside?-14*metre:-5*metre;
      assert(s.cast(b,key,outside?Math.PI:0,hero==='Coda' && key==='E'?-.24:0,false));
      step(.35);assert.equal(s.objects.size,1,hero+key);assert.equal(events.length+s.blasts.size,0);
    }
  }
});

test('Leaving the pressure field before collapse drops only its own slow and avoids the pull',()=>{
  const {b,k,s,step,cast}=match('Bruma');
  k.C=1;
  const field=cast('C',-.4);
  while(field.flying) step(1/120);
  b.x=1;b.z=field.z;
  step(.2);assert.equal(pace(b),.5);
  b.x=6;step(.02);assert.equal(pace(b),1);
  b.kit.chill=.75;
  step(.6);assert.equal(b.x,6);assert.equal(pace(b),.5);
  step(.15);assert.equal(pace(b),1);
});

test('Scout laser crosses both cyclone rims in either direction without losing damage, reveal or range',()=>{
  for(const inward of [true,false]) {
    const {b,c,k,s,cast,step,events}=match('Bruma');
    k.X=9;cast('X');step(1.5);
    Object.assign(b,{x:0,z:(inward?-15:-1)*metre});
    Object.assign(c,{x:0,z:(inward?-1:-15)*metre});
    assert(s.blocked(b,c) && s.separated(b,c));
    b.kit.X=8;assert(s.cast(b,'X',inward?Math.PI:0,0));
    const laser=s.owned(b,'laser');
    step(1.48);assert(!events.length);step(.02);
    assert(events.some(([target,hp])=>target===c && hp===100));
    assert.equal(c.kit.reveal,2);
    assert.equal(laser.length,18*metre);
    assert(s.separated(b,c));
  }
});

test('Bastion can target across the storm and all barrage ticks reach both sides of a rim',()=>{
  const {a,b,c,k,s,cast,step,events}=match('Bruma');
  k.X=9;cast('X');step(1.5);
  b.hero='Bastion';b.kit.X=8;b.x=14*metre;
  a.x=6*metre;c.x=9*metre;
  const target={x:5*metre,z:0};
  assert(s.separated(b,target) && s.separated(target,c));
  assert(s.cast(b,'X',0,0,false,target));
  step(1.98);assert(!events.length);step(4.02);
  for(const q of [a,c]) assert.equal(events.filter(([p,n])=>p===q && n===30).length,12);
});

test('Both cyclone rims absorb Coda Q, Suture Q and Bruma Q before they can affect the other side',()=>{
  for(const hero of ['Coda','Suture','Bruma']) for(const inward of [true,false]) {
    const {b,c,k,s,cast,step}=match('Bruma');
    k.X=9;cast('X');step(1.5);
    b.hero=hero;b.kit.Q=1;b.x=0;b.z=(inward?-14:-5)*metre;
    c.x=0;c.z=(inward?-11:-8)*metre;
    assert(s.separated(b,c));
    assert(s.cast(b,'Q',inward?Math.PI:0,0));
    const o=[...s.objects].at(-1);
    step(.5);assert(!s.objects.has(o),hero);
    assert(!c.kit.suppressed && !c.kit.reveal && !c.kit.nearsight && !c.kit.deaf);
    if(hero==='Coda') assert(!s.separated(b,o));
    else assert(Math.abs(o.traveled-2*metre)<1e-6);
  }
});

test('A grounded Coda interrupter sends its pulse through the cyclone, while a flying one is absorbed',()=>{
  const {b,c,k,s,cast,step}=match('Bruma');
  k.X=9;cast('X');step(1.5);
  b.hero='Coda';b.kit.C=1;b.x=0;b.z=0;
  assert(s.cast(b,'C',0,-.45,false,null,true));
  const device=s.owned(b,'interrupter'),end=device.path.path.at(-1).position;
  const at=new Vector3(0,.2,-7.25*metre);
  assert(s.separated(end,at));
  const trap={kind:'trap',owner:c,...at,age:2,box:new Box3().setFromCenterAndSize(at,new Vector3(.2,.2,.2))};
  s.objects.add(trap);
  step(device.path.fuseAt+.61);
  assert(trap.disabled>0);
});

test('Dune Q and the Scout drone can cross both cyclone rims. Only the drone in the annulus is nearsighted',()=>{
  for(const [hero,key,kind] of [['Scout','C','drone'],['Dune','Q','sandwall']]) {
    const {b,c,k,s,cast,step}=match('Bruma');
    k.X=9;cast('X');step(1.5);
    b.hero=hero;b.kit[key]=1;b.x=0;b.z=-5*metre;
    c.x=0;c.z=-14*metre;
    assert(s.cast(b,key,0,0));
    const o=s.owned(b,kind);
    if(kind==='drone') {
      s.drive(o,.4,0,-1);step(.02);
      assert.equal(o.kit.cyclone,1);assert(!b.kit.cyclone);
      s.drive(o,.8,0,-1);step(.02);
      assert(!o.kit.cyclone);
    } else step(3);
    assert(s.objects.has(o) && o.z<c.z);
    assert(s.separated(b,c) && s.blocked(b,c));
  }
});

test('Armed setup devices hide just beyond their detection limits, without hiding from allies',()=>{
  for(const [hero,key,limit] of [['Scout','E',1.75],['Miro','Q',3.5],['Miro','E',4],['Amore','C',3],['Coda','E',3.5]]) {
    const {a,b,cast,step,s}=match(hero,[[0,-7.7,9,.6,5]]);
    if(key!=='E') assert(purchaseSkill(a,key));
    const o=cast(key,hero==='Scout'||key==='Q'?-.7:0);
    step(3);
    const eye={x:o.x+limit*metre,z:o.z};
    assert(s.objects.has(o) && s.detectable(o,b.team,eye),o.kind);
    eye.x+=.001;
    assert(!s.detectable(o,b.team,eye),o.kind);
    assert(s.detectable(o,a.team,eye),o.kind);
  }
  const {cast,s,b}=match('Amore',[[0,-9,9,.6,5]]);
  const perfume=cast('E');
  s.hitObject(perfume,10000,1-perfume.owner.team);
  assert(s.objects.has(perfume) && s.detectable(perfume,b.team,b));
  assert.equal(perfume.radius,2.75*metre);
});

test('Miro camera stays exposed while watched and hides 0.5 s after the latest exit',()=>{
  const {a,b,cast,step,s}=match('Miro',[[0,-7,9,.6,5]]);
  const o=cast('E'),visible=()=>s.detectable(o,b.team,b);
  assert(!visible());
  a.remote=o;assert(visible());step(2);assert(visible());
  a.remote=null;step(.49);assert(visible());
  a.remote=o;step(.05);assert(visible());
  a.remote=null;step(.49);assert(visible());
  step(.01);assert(!visible());
  assert(s.detectable(o,b.team,{x:o.x+4*metre,z:o.z}));
});

test('Scout and Miro have separate trigger distances and a shared 3.25 m pulse boundary',()=>{
  for(const [hero,key,trigger] of [['Scout','E',.7],['Miro','Q',2.75]]) {
    const {a,b,c,cast,step,events}=match(hero);
    if(key==='Q') purchaseSkill(a,key);
    const o=cast(key,-.7);
    step(3);
    assert.equal(o.radius,3.25*metre);
    Object.assign(b,{x:o.x+(trigger+.01)*metre,z:o.z});
    step(.04);assert(!o.trigger);
    b.x=o.x+trigger*metre;
    step(.02);assert(o.trigger);
    Object.assign(c,{team:b.team,x:o.x+3.26*metre,z:o.z});
    b.x=o.x+(key==='E'?3.25:3.24)*metre;
    step(key==='E'?.55:2.55);
    if(key==='E') assert(b.kit.reveal && !c.kit.reveal);
    else assert(events.some(([q])=>q===b) && !events.some(([q])=>q===c));
  }
});

test('Wall mounts and Coda sensor reject points beyond 7 m without spending a charge',()=>{
  for(const [hero,key,kind] of [['Miro','E','camera'],['Suture','C','rift'],['Amore','C','atomizer'],['Coda','E','sensor']]) {
    for(const extra of [0,.001]) {
      const {a,k,s}=match(hero,[[0,-7*metre-extra-.25,8,.5,5]]);
      k[key]=1;
      assert.equal(s.preview(a,kind,0,0).valid,!extra,kind);
      assert.equal(s.cast(a,key,0,0),!extra,kind);
      assert.equal(k[key],extra?1:0,kind);
    }
  }
  const {a,s,cast}=match('Amore');
  const preview=s.preview(a,'perfume',0,0);
  assert.equal(preview.at.z,-7*metre);
  assert.equal(cast('E').z,preview.at.z);
});

test('Standard destructible setups survive 39 damage and break at 40',()=>{
  for(const [hero,key] of [['Scout','E'],['Miro','Q'],['Miro','E'],['Amore','C'],['Coda','E']]) {
    const {k,s,cast,step}=match(hero,[[0,-7,9,.6,5]]);
    k[key]=1;
    const o=cast(key,hero==='Scout'||key==='Q'?-.6:0);
    step(2);
    assert(o.box,o.kind);
    s.hitObject(o,39,1-o.owner.team);
    assert.equal(o.hp,1,o.kind);
    s.hitObject(o,1,1-o.owner.team);
    assert(!s.objects.has(o),o.kind);
  }
});

test('Vitra blocks a direct cocoon without passing it on to the next enemy',()=>{
  const calls=[];
  const {b,c,k,cast,step}=match('Suture',[],undefined,(...args)=>calls.push(args));
  Object.assign(b,{x:0,z:-5});b.kit.reflect=2;
  Object.assign(c,{x:.6,z:-5,team:b.team});k.X=8;
  const o=cast('X');step(.3);
  assert(o.burst && !o.target && !b.kit.reflect);
  assert.deepEqual(calls,[]);
});

test('Bots use the landing point for Miro X and place a nearby sensor for a distant sound',()=>{
  const {a,b,k,s}=match('Miro');
  k.X=8;k.wait=k.E=0;
  const {at,radius}=s.preview(a,'lock',0,-.4);
  b.x=0;b.z=at.z-radius-.01;
  botCast(a,s,b,null,.016);
  assert.equal(k.X,8);
  b.z+=.02;k.wait=0;
  botCast(a,s,b,null,.016);
  assert.equal(s.owned(a,'lock').radius,12.5*metre);
  const game=match('Coda');
  game.k.wait=0;
  botCast(game.a,game.s,null,{x:0,z:-15*metre},.016);
  const mount=game.s.owned(game.a,'sensor').path.mount;
  assert(mount.distanceTo(new Vector3(0,1.63,0))<=7*metre);
  assert(Math.abs(mount.z+15*metre)<=12*metre);
});

test('Only hostile shots and damaging utility can break deployed equipment',()=>{
  const {a,b,c,s,k,cast,step}=match('Bastion');
  const walls=[a,c,b].map((owner,i)=>{
    const x=i-1,z=-6;
    const box=new Box3(new Vector3(x-.1,0,z-.1),new Vector3(x+.1,2,z+.1));
    const o={kind:'wall',owner,x,z,box,hp:40,age:0};
    s.objects.add(o);
    return o;
  });
  for(const o of walls) {
    s.hitObject(o,40,o.owner.team);
    s.hitObject(o,40);
    assert.equal(o.hp,40);
  }
  const ray=new Ray(new Vector3(0,1,0),new Vector3(0,0,-1));
  const hit=s.intersect(ray,12);
  assert.equal(hit.o,walls[1]);
  s.hitObject(hit.o,40,a.team);
  k.X=8;cast('X',0,false,{x:0,z:-6});step(2.1);
  assert.deepEqual(walls.map(o=>o.hp),[40,40,10]);
  step(.4);
  assert.deepEqual(walls.map(o=>s.objects.has(o)),[true,true,false]);
  s.hitObject(hit.o,40,b.team);
  assert(!s.objects.has(hit.o));
});
