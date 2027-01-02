import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {transitBattle} from '../src/modes/campaign/echo-transit.js';
import {at,d,raised,towards} from '../src/modes/campaign/breach-path.js';
import {detectable} from '../src/modes/campaign/breach-ai.js';
// Collision volumes exported by the offline WebGL build.
const blocks=JSON.parse(readFileSync(new URL('fixtures/echo-transit-blocks.json',import.meta.url)));
const tick=(g,seconds,input={})=>{for(let i=0;i<Math.round(seconds*60);i++)g.tick(1/60,input)};
function play(seed,roof){
  const log=[],g=transitBattle(blocks,e=>log.push(e),seed),p=g.me,s=g.s,b=g.boss;
  let goal,path=[],next=0,climbed=false;
  for(let frame=0;frame<360*60;frame++){
    if(g.mode==='shop'){g.buy('vest');g.buy('barrel');g.leaveShop();continue}
    if(g.mode==='won'||g.mode==='failed')break;
    if(g.mode==='ending'){tick(g,17);continue}
    if(p.hp&&p.hp<56&&p.med)g.skill('5');
    if(p.ultimate>=7&&!p.boost)g.skill('X');
    const eye=raised(p,p.eye);
    const enemy=g.enemies.filter(e=>e.hp&&detectable(p,e)&&g.nav.sight(eye,raised(e,e.eye))).sort((a,b)=>d(p,a)-d(p,b))[0];
    const target=enemy?raised(enemy,enemy.shield?.25:enemy.eye):g.engaged&&b.hp?b.sockets().Hull:null;
    if(target){
      p.yaw=towards(p,target);p.pitch=Math.atan2(target.y-eye.y,d(p,target));
    }
    let dest=g.task,ladder=roof&&s.phase===2&&!s.split&&(p.up||!climbed);
    if(s.step===3)dest=at(-.4,90,0);
    if(s.step===5&&!dest)dest=at(.1,58,0);
    if(s.phase===3&&s.connected&&!dest)dest=at(.1,37.5,0);
    if(g.engaged&&b.hp)dest=at(.1,53.8,0);
    if(s.routed)dest=at(.1,0,0);
    if(ladder)dest=at(0,p.up?68:94,0);
    if(p.up)climbed=true;
    if(g.cleaning&&g.enemies.some(e=>e.hp)&&!enemy){
      const e=g.enemies.find(e=>e.hp);dest=e.airborne?at(0,54,0):e;
    }
    if(dest&&(!goal||d(goal,dest)>.5||g.time>next)){
      goal=dest;path=p.up?[goal]:g.nav.route(p,goal);next=g.time+.52;
    }
    while(path.length&&d(p,path[0])<.19)path.shift();
    while(path.length>1&&g.nav.clear(p,path[1]))path.shift();
    const delta=path.length?towards(p,path[0])-p.yaw:0;
    const move=!!dest&&path.length&&d(p,dest)>.57&&s.status==='active'?1:0;
    const use=g.near&&(ladder?g.near.id==='roof':g.near.id!=='roof');
    g.tick(1/60,{use,duck:p.up&&s.beam<9,x:-Math.sin(delta)*move,z:Math.cos(delta)*move,press:true,trigger:!!target,ads:!!target});
    if(process.env.TRACE&&frame%900===0)console.log(Math.round(g.time),g.objective,g.party.map(o=>[o.x.toFixed(1),o.z.toFixed(1),Math.round(o.hp)].join('/')),b.hp);
  }
  assert.equal(g.mode,'won',g.objective);
  assert.equal(climbed,roof);
  assert.equal(s.download,45);
  assert.equal(s.power,2);
  assert.equal(b.hp,0);
  assert.ok(s.key&&s.routed&&s.latched&&s.boarded);
  assert.ok(g.party.every(q=>q.damage>0));
  const count=k=>log.filter(e=>e.type===k).length;
  assert.equal(count('shop'),3);assert.equal(count('split'),1);
  for(const type of ['cinema','knock','won'])assert.equal(count(type),1);
}
test('TRANSIT • full train on foot using normal inputs',()=>play(203,false));
test('TRANSIT • board, cross roof, return and reach MIRAGE',()=>play(203,true));
function start(phase,z){
  const events=[],g=transitBattle(blocks,e=>events.push(e));
  g.enemies.length=0;
  g.party.forEach((p,i)=>Object.assign(p,at(i*.1,z+i*.5,0),{inv:0}));
  g.enter(phase);g.enemies.length=0;
  return {g,p:g.me,s:g.s,b:g.boss,events};
}
test('TRANSIT • same floor at rail edges, real F, and no fire while operating',()=>{
  const g=transitBattle(blocks),p=g.me;
  Object.assign(p,at(-18.49,86.3,2.28));
  const line=g.nav.route(p,g.points.switch);
  assert.ok(line.length>0&&line[0].z>86.3&&line[0].x<=-18.48);
  Object.assign(p,at(-20,79,3.2));
  assert.equal(g.use('panel',p),false);
  g.harm(g.s.guard,'body',400,p,g.s.guard);
  tick(g,1.1,{use:true,trigger:true});assert.equal(p.mags[1],25);
  tick(g,.2);assert.equal(p.hold,0);
  tick(g,2.2,{use:true});assert.equal(g.s.step,1);
  assert.equal(g.nav.can(-3,90),false);
});
test('TRANSIT • both hatches and shootable 05 bypass',()=>{
  const {g,p,s}=start(2,76.34);
  assert.equal(g.nav.can(-3,76.34),false);
  p.yaw=-Math.PI/2;p.pitch=-.07;g.fire();
  assert.ok(s.flank);
  for(const z of [76.34,73,69,67.8])assert.equal(g.nav.can(-3,z),true);
  assert.equal(g.nav.can(-2.32,73),false);
  assert.ok(g.nav.clear(p,at(-3,76.34,0)));
  Object.assign(p,at(0,94,0));tick(g,.64,{use:true});assert.equal(p.y,3.56);
  tick(g,1.2,{duck:true});
  p.z=68;tick(g,.6,{use:true,duck:true});assert.equal(p.y,0);
});
test('TRANSIT • dropped ally on the roof is rescued, not discarded at the split',()=>{
  const {g,p,s}=start(2,94);
  assert.ok(g.use('roof',p));g.damage(p,500,p);
  assert.equal(p.hp,0);
  tick(g,4.3);assert.ok(p.hp);assert.ok(p.up);
  assert.equal(s.split,0);
  Object.assign(p,at(0,68,3.56));g.use('roof',p);
  assert.equal(p.up,false);
});
test('TRANSIT • damage pauses new spawns, repair retains data and restarts pressure',()=>{
  const {g,s,p}=start(3,37.43);
  assert.ok(g.use('decode',p));
  g.party.forEach((a,i)=>Object.assign(a,at(0,51+i,0)));
  s.integrity=12;
  const trooper=g.spawn('Trooper',.1,33,{cool:0});
  tick(g,.05);assert.ok(s.broken);
  const value=s.download;
  g.party.slice(1).forEach(q=>q.hp=0);
  tick(g,10);assert.equal(s.group,0);assert.equal(s.download,value);assert.ok(g.enemies.includes(trooper));
  Object.assign(p,at(.2,37.4,0));p.inv=40;
  tick(g,4.1,{use:true});assert.ok(!s.broken);assert.ok(s.download>value);assert.equal(s.group,1);
  tick(g,16);assert.equal(s.download,15);assert.ok(s.group>1);
  Object.assign(p,at(.84,42,0));assert.ok(g.use('reserve',p));
  tick(g,1);assert.ok(s.download>15);
});
test('TRANSIT • weapons already launched persist, loss of both engines ends the fight',()=>{
  const {g,p,b,events}=start(4,54);
  g.party.slice(1).forEach(o=>o.hp=0);
  p.inv=100;
  tick(g,5.2);
  assert.ok(b.markers.length);
  const missiles=b.markers.length;
  for(const id of ['Pod_L','Pod_R','Engine_R','Engine_L'])b.hurt(g,id,b.parts[id],p);
  assert.equal(b.hp,0);assert.equal(b.byEngines,true);assert.equal(b.markers.length,missiles);
  tick(g,3);
  assert.equal(events.filter(e=>e.type==='break-module').length,4);
  assert.equal(events.filter(e=>e.type==='griffin-down').length,1);
  assert.equal(events.filter(e=>e.type==='blast').length,missiles);
  assert.ok(g.nav.can(0,5));
});
test('TRANSIT • two broken pods switch to drone support, squad loss allows a clean restart',()=>{
  const {g,p,b}=start(4,54);
  assert.ok(!g.nav.can(0,5));
  for(const id of ['Pod_L','Pod_R'])b.hurt(g,id,b.parts[id],p);
  tick(g,.2);assert.ok(g.enemies.some(e=>e.type==='Wasp'));
  for(const q of g.party)g.damage(q,999,p);
  assert.equal(g.mode,'failed');
  const retry=transitBattle(blocks);
  assert.equal(retry.s.step,0);assert.equal(retry.me.damage,0);
  assert.equal(retry.boss.markers.length,0);assert.ok(retry.boss.parts.Pod_L);
});
test('TRANSIT • occupied rear car blocks cut and new waves stop at the latch',()=>{
  const {g,p,s}=start(2,71);
  p.x=.85;assert.ok(g.use('safety',p));
  g.harm(s.heavy,'legs',5000,p,s.heavy);
  g.party.forEach((q,i)=>Object.assign(q,at(i?0:-1.1,60-i,0)));
  const ally=g.party[2];ally.z=74;
  assert.ok(!g.use('uncouple',p));
  ally.z=58;g.damage(ally,999,p);assert.ok(!g.use('uncouple',p));
  Object.assign(ally,at(-.4,59,0));assert.ok(g.use('help2',p));
  assert.ok(g.use('uncouple',p));
  tick(g,.2);
  assert.equal(s.status,'intermission');assert.ok(s.split);
  const z=p.z;tick(g,1,{z:1});
  assert.notEqual(p.z,z);assert.equal(g.enemies.filter(e=>e.hp).length,0);
  assert.equal(g.mode,'live');tick(g,4);assert.equal(g.mode,'shop');
  g.leaveShop();assert.equal(g.s.phase,3);assert.equal(g.nav.can(0,75),false);
});
test('TRANSIT • crouching clears the same beam that hits a standing actor',()=>{
  for(const duck of [true,false]){
    const {g,p,s}=start(2,94);g.use('roof',p);
    s.dist=p.z-1.17;
    tick(g,.08,{duck});assert.equal(p.hp===p.max,duck);
  }
});
test('Griffin / no escape to the roof, rear cars or locomotive until defeat',()=>{
  const {g,b}=start(4,37);
  assert.ok(g.arenaLocked);
  for(const [z,sign] of [[8.48,-1],[62.54,1]]){
    const a=at(0,z-sign*2,1.6),c=at(0,z+sign*2,1.6);
    assert.ok(!g.nav.sight(a,c));
    g.nav.move(a,0,6*sign);assert.ok((a.z-z)*sign<0);
    for(let x=-2.4;x<=2.4;x+=.2)assert.ok(!g.nav.can(x,z));
  }
  assert.ok(!g.nav.can(0,54,true));
  b.hurt(g,'Hull',b.hp,g.me);g.tick(1/60);
  assert.ok(!g.arenaLocked&&g.nav.can(0,5));
});
