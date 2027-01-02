import test from 'node:test';
import assert from 'node:assert/strict';
import {mirageBattle} from '../src/modes/campaign/echo-mirage.js';
import {d,at,towards,raised} from '../src/modes/campaign/breach-path.js';
import {canSee,detectable} from '../src/modes/campaign/breach-ai.js';

function fresh(n){
  const g=mirageBattle();if(n!==1)g.enter(n);
  return g;
}
const tick=(g,t,input={})=>{for(let i=0;i<Math.round(t*60);i++)g.tick(1/60,input)};
function duel(){
  const g=fresh(4);g.enemies.length=0;
  Object.assign(g.me,at(0,-112.55,0));
  assert.ok(g.use('pair',g.me));g.tick(1/60);
  assert.ok(g.engaged&&g.arenaLocked);
  return g;
}
function seal(g){
  assert.ok(g.s.locked&&g.arenaLocked);
  for(const [z,s] of [[-96.58,1],[-131.42,-1]])for(let x=-2.4;x<2.5;x+=.3){
    const a=at(x,z-s*2,3.2),b=at(x,z+s*2,3.2);
    assert.equal(g.nav.can(x,z),false);
    assert.equal(g.nav.sight(a,b),false);
    g.nav.move(a,0,8*s);assert.ok((a.z-z)*s<0);
  }
}
test('MIRAGE • no one stranded outside, no reinforcements after sealing, bosses only after cleanup',()=>{
  const g=fresh(4);Object.assign(g.me,at(0,-112.5,0));
  g.party[1].z=-95;assert.ok(!g.use('pair',g.me));g.party[1].z=-99;
  assert.ok(g.use('pair',g.me));assert.ok(!g.engaged&&g.s.stopped);seal(g);
  for(const e of g.enemies)g.harm(e,'legs',5000,g.me,e);
  g.tick(1/60);seal(g);assert.deepEqual(g.enemies.filter(e=>e.hp).map(e=>e.type),['Alpha','Beta']);
});
for(const side of [0,1])test('MIRAGE • '+(side?'Beta':'Alpha')+' first, 10s from ground contact, both gates stay locked through revival',()=>{
  const g=duel(),b=g.boss,first=b.twins[side],last=b.twins[1-side];
  assert.ok(g.nav.sight(at(7.35,-111,1.6),raised(b.twins[1],1.22)),'Beta firing aperture');
  g.harm(first,'body',20000,g.me,first);
  assert.ok(g.s.shifted&&b.down===first&&b.deadline===b.land+10);seal(g);
  g.time=b.deadline;b.tick(g,1/60);assert.equal(first.hp,0);seal(g);
  g.time+=.01;b.tick(g,.01);assert.equal(first.hp,first.max*.3);seal(g);
  assert.ok(g.engaged&&!g.s.done&&!g.me.kills);
  for(let i=0;i<50;i++){g.time+=1/60;b.tick(g,1/60)}
  g.harm(last,'body',20000,g.me,last);
  while(g.time+1/60<b.deadline){g.time+=1/60;b.tick(g,1/60)}
  g.time=b.deadline;b.tick(g,.01);
  g.harm(first,'body',20000,g.me,first);
  assert.equal(g.me.kills,2);assert.ok(!g.arenaLocked&&!g.engaged&&g.s.done);
  assert.ok(g.nav.can(0,-131.5)&&g.nav.can(0,-96.5));
  for(const p of g.party)Object.assign(p,at(p.id-1.5,-140,0));
  g.party[1].z=-130;g.tick(.016);assert.equal(g.mode,'live');
  g.party[1].z=-140;g.tick(.016);assert.equal(g.mode,'ending');g.tick(17);assert.equal(g.mode,'won');
});
test('MIRAGE • dash collides with raised posts, pillars obstruct the healing beam',()=>{
  const g=duel(),[a,b]=g.boss.twins;
  Object.assign(a,at(-5,-106,0),{hp:3000,age:.7,clip:'Dash',yaw:Math.PI,aim:at(-5,-112,0),limit:1.65});
  Object.assign(b,at(-5,-112,0),{clip:'Heal',age:.7,limit:3.2});
  for(let i=0;i<6;i++)g.boss.tick(g,1/60);
  assert.ok(!b.healing);assert.equal(a.clip,'Hit_Body');assert.equal(a.hp,3000);
  Object.assign(b,at(-5,-105,0));g.boss.tick(g,1/60);assert.ok(b.healing&&a.hp>3000);
});
test('MIRAGE • cart stops without escort, F interrupts on release',()=>{
  const g=fresh(1);g.enemies.length=0;
  Object.assign(g.me,at(-5.32,17,0));tick(g,.9,{use:true});tick(g,.1);
  assert.equal(g.me.hold,0);assert.equal(g.s.step,0);tick(g,2.11,{use:true});
  assert.equal(g.s.step,1);assert.ok(g.s.map.t>0);
  for(const p of g.party)Object.assign(p,at(0,26,0));
  const held=g.s.map.t;tick(g,.5);assert.equal(g.s.map.t,held);
});
test('MIRAGE • shielded cores, timed pressure plates, dual microphones and optical panel',()=>{
  const g=fresh(2),s=g.s,p=g.me;
  g.enemies.length=0;
  const hit=(object,n=250)=>g.hit({object,pos:object},n,p);
  hit(s.cores[0]);assert.equal(s.cores[0].hp,210);
  for(const x of [-12.68,-14,-15.35]){Object.assign(p,at(x,-24,0));g.tick(1/60)}
  assert.equal(s.plates,3);hit(s.cores[0],110);
  g.time+=8.1;g.tick(.01);hit(s.cores[0]);assert.equal(s.cores[0].hp,100);
  for(const o of [g.points.left,g.points.right]){
    const from=at(14,-24,1.6);assert.equal(g.trace(from,o).object,o);
  }
  hit(g.points.left);g.time+=5.1;hit(g.points.right);assert.equal(s.cores[1].until,0);
  hit(g.points.left);assert.ok(s.cores[1].until>g.time);hit(s.cores[1]);
  Object.assign(p,at(1.65,-42.6,0));
  for(let i=0;i<3;i++){assert.ok(g.use('dish',p));g.time+=.6}
  assert.equal(s.cores[2].until,Infinity);hit(s.cores[2]);
  assert.equal(g.enemies.filter(e=>e.type==='Juggernaut').length,1);
  assert.equal(s.stopped,false);
});
test('MIRAGE • holograms never drop a key, mist reveals only the real carrier, validation stops the queue',()=>{
  const g=fresh(3),s=g.s,e=s.courier;
  const fake=s.copies.find(o=>!o.real);
  const before=e.hp;
  Object.assign(g.me,at(0,-63,0));Object.assign(fake,at(0,-65,0));Object.assign(e,at(0,-67,0));
  for(const q of g.enemies)if(q!==e)q.hp=0;
  g.fire(true,false,true);
  assert.ok(fake.off>g.time&&e.hp<before&&!s.key&&!g.points.key);
  s.found=0;
  const lane=Math.round(e.x/8)+1,o=g.points['mist'+lane];Object.assign(g.me,at(o.x-1.2,o.z,0));
  assert.ok(g.use(o.id,g.me));g.tick(1/60);assert.ok(s.found>g.time);
  g.harm(e,'body',1000,g.me,e);g.tick(.01);assert.ok(g.points.key&&!s.stopped);
  Object.assign(g.me,g.nav.nearest(g.points.key));assert.ok(g.use('key',g.me));
  Object.assign(g.me,at(1,-86.7,0));assert.ok(g.use('card',g.me));assert.ok(s.stopped);
});
test('MIRAGE • all four phases keep sending new groups while mandatory tasks remain',()=>{
  for(const n of [1,2,3,4]){
    const g=fresh(n);assert.ok(g.enemies.length>=9);
    for(const p of g.party)p.inv=99;
    for(const e of g.enemies)if(!e.carrier)e.hp=0;
    tick(g,6.96);assert.ok(g.s.group>=1&&g.enemies.some(e=>e.hp&&!e.carrier));
    for(const e of g.enemies)if(!e.carrier)e.hp=0;
    tick(g,8);assert.ok(g.s.group>=2,'phase '+n);
    g.stop();const group=g.s.group;tick(g,.79);
    assert.equal(g.s.group,group);assert.equal(g.warning,null);
  }
});

test('MIRAGE • a lethal shot on the next frame after the time limit cannot bypass revival',()=>{
  const g=duel(),[a,b]=g.boss.twins;
  g.harm(a,'body',20000,g.me,a);g.time=g.boss.deadline+1/60;
  g.harm(b,'body',20000,g.me,b);
  assert.equal(g.boss.down,b);assert.ok(a.hp>0&&g.arenaLocked&&!g.s.done);
});

// Drive the unmodified game with movement, aim, shop and interaction controls. No objective calls.
test('MIRAGE • play through all four phases, three supply stops and the NEXUS handoff',()=>{
  const events=[],g=mirageBattle(null,e=>events.push(e.type),301),s=g.s,p=g.me;
  for(let frame=0,goal,path=[],next=0;frame<60*340;frame++){
    if(g.mode==='shop'){g.buy('vest');g.buy('barrel');g.buy('med');g.leaveShop();goal=null}
    if(g.mode==='ending'){g.tick(17);continue}
    if(g.mode!=='live')break;
    if(p.hp<70&&p.med)g.skill('5');
    if(p.ultimate>=7&&!p.boost)g.skill('X');
    const eye=raised(p,p.eye);
    const priority=t=>(t.twin?-t.hp*.01:0)+d(t,p);
    const enemy=g.enemies.filter(e=>e.hp&&(!e.carrier||s.found>g.time)&&detectable(p,e)&&canSee(g,p,e)).sort((a,b)=>priority(a)-priority(b))[0];
    let dest=g.task,aim=enemy&&raised(enemy,enemy.shield?.26:enemy.eye);
    if(s.phase===1&&s.vehicle&&s.step===1)dest=at(s.vehicle.x+2*Math.sin(s.vehicle.yaw),s.vehicle.z+2*Math.cos(s.vehicle.yaw),0);
    if(s.phase===2&&s.cleared!==3){
      const c=s.cores[s.selected];
      if(c.until>g.time&&g.nav.sight(eye,raised(c,2.2))){aim=raised(c,2.2)}
      if(g.task?.id==='left'||g.task?.id==='right'){
        if(g.nav.sight(eye,g.task)&&d(p,g.task)<9){aim=g.task}
      }
    }
    if(s.phase===3&&!s.step&&s.found>g.time)dest=s.courier;
    if(g.cleaning)dest=enemy||g.enemies.find(e=>e.hp);
    if(g.engaged)dest=enemy?null:g.enemies.find(e=>e.hp&&e.twin);
    if(s.done)dest=g.points.rally;
    if(aim){p.yaw=towards(p,aim);p.pitch=Math.atan2(aim.y-eye.y,d(p,aim))}
    if(dest&&(!goal||d(goal,dest)>.8||next<g.time)){
      goal={...dest};path=g.nav.route(p,dest);next=g.time+.6;
    }
    while(path.length&&d(path[0],p)<.18)path.shift();
    while(path.length>1&&g.nav.clear(p,path[1]))path.shift();
    const move=dest&&path.length&&d(p,dest)>(dest.time?1.39:dest.hp?1.8:.24)?1:0;
    const delta=move?towards(p,path[0])-p.yaw:0;
    const use=!!g.near&&!['gate','route','lift'].some(v=>g.near.id.startsWith(v));
    g.tick(1/60,{use,trigger:!!aim,press:true,x:-Math.sin(delta)*move,z:Math.cos(delta)*move,ads:!!aim});
  }
  assert.equal(g.mode,'won',g.objective);
  for(const [name,n] of [['clear',3],['shop',3],['sever',1],['cinema',1],['won',1]])
    assert.equal(events.filter(e=>e===name).length,n,name);
  assert.ok(g.party.every(o=>o.hp&&o.damage>0&&o.z< -136));
  assert.ok(g.party.reduce((n,o)=>n+o.kills,0)>=40);
});
