import test from 'node:test';
import assert from 'node:assert/strict';
import {nexusBattle} from '../src/modes/campaign/echo-nexus.js';
import {at,d,raised,towards} from '../src/modes/campaign/breach-path.js';
import {center,canSee} from '../src/modes/campaign/breach-ai.js';

function fresh(n=1,level=0){
  const game=nexusBattle([],()=>{},401,level);
  if(n!==1)game.enter(n);
  game.enemies.length=0;return game;
}
const tick=(g,t,input={})=>{for(let i=0;i<Math.round(60*t);i++)g.tick(1/60,input)};
const squad=(g,z)=>g.party.forEach((o,i)=>Object.assign(o,at([0,-1,1,2][i],z,0)));
function arena(level=0){
  const g=fresh(4,level);
  Object.assign(g.me,at(-2,-104.8,0));tick(g,2,{use:true});
  assert.ok(g.s.stopped&&!g.engaged);
  squad(g,-118);tick(g,.05);assert.ok(g.arenaLocked&&g.engaged);
  return g;
}
function countdown(){
  const g=arena();g.boss.hurt(g,'Hull',50000,g.me);
  assert.equal(g.boss.hp,1850);assert.equal(g.boss.remaining,30);
  return g;
}
function seal(g,front,rear){
  for(const [z,k] of [[front,1],[rear,-1]])for(let x=-2.4;x<=2.4;x+=.5){
    const p=at(x,z-2*k,3.4),q=at(x,z+2*k,3.4);
    assert.ok(!g.nav.can(x,z)&&!g.nav.sight(p,q)&&g.nav.line(p,q,.06)<1);
    g.nav.move(p,0,k*7);assert.ok((p.z-z)*k<0);
  }
}
test('NEXUS • first lock follows, freezes, misses a player who dodges and breaks only its own latch',()=>{
  const g=fresh();Object.assign(g.me,at(-3,-3.54,0));tick(g,6.9);
  assert.ok(g.s.laser.good&&g.s.laser.fixed);
  g.me.x=0;tick(g,1);assert.deepEqual(g.s.locks,[false,true]);assert.equal(g.me.hp,120);
  assert.ok(!g.use('bridge',g.me));
});
test('NEXUS • dual capture persists, auto-hold only when alone, no queued reinforcements after 30s',()=>{
  const g=fresh(2),s=g.s;
  Object.assign(g.me,at(-9,-31,0));
  assert.equal(g.use('A',g.me),false);
  for(const p of g.party.slice(1)){p.inv=0;g.damage(p,500,p)}
  tick(g,2,{use:true});assert.ok(s.auto[0]>=46);
  g.me.x=9;tick(g,1);assert.ok(s.download>.98);
  g.me.x=0;const old=s.download;tick(g,1);assert.equal(old,s.download);
  s.download=29.94;g.me.x=9;g.unit('Trooper',-14,-25);tick(g,.2);
  assert.ok(s.stopped&&g.cleaning&&!g.warning);
  const count=g.serial;tick(g,5);assert.equal(g.serial,count);
});
test('NEXUS • brake, real cell hit, 2.7 s isolated scan, exact squad and level, no respawn',()=>{
  const g=fresh(3,2),{s,points:q}=g;
  Object.assign(g.me,at(2.34,-57.4,0));tick(g,1.5,{use:true});
  const x=q.cell.x;tick(g,.7);assert.equal(q.cell.x,x);
  const h=g.trace(raised(g.me,1.64),q.cell);assert.equal(h.object,q.cell);
  g.hit(h,400,g.me);tick(g,.1);assert.equal(s.step,1);
  squad(g,-69);g.party[3].z=-62;tick(g,.1);assert.ok(!g.arenaLocked);
  g.me.gun='mp5';g.party[3].z=-69;tick(g,2.6);assert.ok(g.arenaLocked);
  seal(g,-65,-97);
  assert.ok(!g.nav.sight(at(0,-75,2),at(0,-84,2)));assert.equal(g.enemies.length,0);
  g.me.gun='ak';tick(g,.3);assert.equal(g.enemies[0].gun,'mp5');
  assert.deepEqual(g.enemies.map(e=>e.identity),g.party.map(p=>p.hero));
  assert.equal(s.learned.length,3);assert.ok(g.enemies.every(e=>e.max===813));
  assert.ok(g.nav.sight(at(0,-75,2),at(0,-84,2)));
  const e=g.enemies[0],hp=e.hp;e.cast={};g.harm(e,'body',60,g.me,e);
  assert.equal(e.hp,hp-72);
  for(const v of g.enemies)g.harm(v,'body',v.max,g.me,v);
  tick(g,.05);assert.ok(!g.arenaLocked&&g.queue>4.9);
  const z=g.me.z;tick(g,.5,{z:1});assert.ok(g.me.z<z);
  tick(g,4.5);assert.equal(g.mode,'shop');
});
test('NEXUS • boss arena locks at both ends, parts stay broken and adds spawn once in two pairs',()=>{
  const g=arena(2),b=g.boss;seal(g,-113,-149);
  for(const part of ['I','II','III'])b.hurt(g,part,b.parts[part],g.me);
  tick(g,2.5);assert.ok(b.ray);assert.equal(b.ray.arm,null);
  b.hurt(g,'Hull',b.max*.31,g.me);tick(g,.05);assert.equal(b.band,2);assert.ok(b.cast);
  tick(g,2);assert.ok(b.cast);
  for(const p of g.party.slice(1))p.cool=10;
  b.hurt(g,'Hull',b.max*.36,g.me);assert.equal(b.band,3);assert.ok(!b.cast);
  assert.equal(g.enemies.length,2);tick(g,4.2);seal(g,-113,-149);
  assert.ok(g.s.map.broken.some(Boolean));
  assert.equal(g.enemies.filter(o=>o.copy&&o.summoned&&o.max===1250&&o.usedX).length,4);
  assert.ok(Object.values(b.parts).every(n=>n===0));
});
test('NEXUS • bots wait, core is gated, no overkill or double victory at the credits',()=>{
  const g=countdown(),b=g.boss;
  b.hurt(g,'Core',1850,g.me);assert.equal(b.hp,1850);
  tick(g,5.1);assert.ok(b.open&&!b.choice&&b.hp===1850);
  b.hurt(g,'Hull',9999,g.me);assert.equal(b.hp,1850);
  b.hurt(g,'Core',1850,g.me);tick(g,.05);
  assert.equal(g.s.result,'core');assert.equal(g.mode,'ending');
  const total=g.me.damage;tick(g,27);assert.equal(g.mode,'won');assert.equal(g.me.damage,total);
});
test('NEXUS • interruption, bot takes other terminal, simultaneous tie goes to shutdown',()=>{
  const g=countdown(),b=g.boss;
  Object.assign(g.me,at(-12.8,-131,0));tick(g,2,{use:true});tick(g,.05);
  assert.ok(!g.s.map.relay[0]&&!g.me.hold);
  tick(g,4,{use:true});assert.ok(g.s.map.relay[0]);
  tick(g,4);assert.equal(g.s.result,'relay');
  const h=countdown();h.s.map.relay.fill(true);h.boss.hp=0;tick(h,.05);assert.equal(h.s.result,'relay');
});
test('NEXUS • no choice times out, terminal at the exact deadline succeeds',()=>{
  const g=countdown();tick(g,30);assert.equal(g.mode,'failed');assert.equal(g.s.status,'timeout');
  const h=countdown();h.s.map.relay[1]=true;
  Object.assign(h.me,at(-12.8,-131,0));h.time=h.boss.deadline-4;tick(h,4,{use:true});
  assert.equal(h.s.result,'relay');
});

// Only the local input, shop and camera APIs are used during these two full runs.
for(const branch of ['core','relay'])test('NEXUS • four waves to '+branch+' through combat controls and shop',()=>{
  const events=[],g=nexusBattle(null,e=>events.push(e.type)),{s,me:p,boss:b,points:q}=g;
  const dt=1/30;
  let goal,path=[],replan=0;
  for(let i=0;i<30*275;i++){
    if(g.mode==='shop'){g.buy('barrel');g.buy('med');g.buy('vest');g.leaveShop();goal=null}
    if(g.mode==='ending'){g.tick(26);continue}
    if(g.mode!=='live')break;
    if(p.hp&&p.hp<68&&p.med)g.skill('5');
    if(p.hp&&p.ultimate>=7&&!p.boost)g.skill('X');
    const foes=g.enemies.filter(o=>o.hp&&canSee(g,p,o)).sort((a,b)=>d(a,p)-d(b,p));
    const e=foes[0];
    let dest,target;
    if(s.phase===1){
      if(s.laser?.fixed&&s.laser.target===p)dest=at(0,-3,0);
      else if(s.locks.some(Boolean))dest=s.locks[0]?q.pad0:q.pad1;
      else if(!s.stopped)dest=q.bridge;
    }else if(s.phase===2)dest=q.A;
    else if(s.phase===3)dest=s.step?q.print:at(.8,-54,0);
    else dest=!s.step?q.erase:s.step===1?q.court:b.final&&branch==='relay'?(s.map.relay[0]?q.relay1:q.relay0):at(0,-122,0);
    if(g.cleaning||s.phase===3&&s.step===3)dest=e||g.enemies.find(o=>o.hp);
    if(e)target=e.shield?raised(e,.32):e.type==='Wasp'?center(e):raised(e,e.eye+.17);
    if(!target&&s.phase===3&&!s.stopped)target=q.cell;
    if(!target&&g.engaged&&(!b.final||b.open&&branch==='core'))target=b.core;
    const use=g.near&&g.near.id===dest?.id&&(!e||b.final||p.hp>55);
    if(target){p.yaw=towards(p,target);p.pitch=Math.atan2(target.y-p.y-p.eye,d(p,target))}
    if(dest&&(!goal||d(goal,dest)>.8||replan<=g.time)){
      goal={...dest};path=g.nav.route(p,dest);replan=g.time+.51;
    }
    while(path.length&&d(p,path[0])<.23)path.shift();
    while(path.length>1&&g.nav.clear(p,path[1]))path.shift();
    const move=dest&&path.length&&d(p,dest)>.53?1:0;
    const delta=move?towards(p,path[0])-p.yaw:0;
    g.tick(dt,{x:-Math.sin(delta)*move,z:Math.cos(delta)*move,run:true,trigger:!!target,press:true,use});
  }
  assert.equal(g.mode,'won',g.objective+' at '+p.x+', '+p.z);
  assert.equal(s.result,branch);
  for(const [id,n] of [['clear',3],['shop',3],['cinema',1],['won',1]])
    assert.equal(events.filter(e=>e===id).length,n,id);
  assert.ok(g.party.every(p=>p.damage>0));
});

test('NEXUS • two missed shots transfer the next laser to a bot and open its flank',()=>{
  const g=fresh();
  for(const p of g.party)p.inv=32;
  assert.ok(!g.nav.can(-7.3,2.6));
  tick(g,24);
  assert.equal(g.s.misses,2);assert.ok(g.s.laser?.target.id>0);
  tick(g,4);assert.equal(g.s.locks[0],false);assert.equal(g.s.locks[1],true);
  assert.ok(g.nav.can(-7.3,2.6)&&!g.nav.can(7.3,2.6));
});
test('NEXUS • full wipe fails, retry discards tactical memory and restores the original loadout',()=>{
  const g=nexusBattle();tick(g,.41);
  g.me.gun='m700';g.me.damage=321;g.me.money=10000;
  for(const p of g.party){p.inv=0;g.damage(p,500,p)}
  assert.equal(g.mode,'failed');
  const h=nexusBattle();
  assert.equal(h.me.gun,'ak');assert.equal(h.me.money,850);assert.equal(h.s.habits.samples,0);
  assert.equal(h.me.damage,0);assert.notEqual(h.s.habits,g.s.habits);
});
test('NEXUS • no orphaned rooms, the entry reopens for a rescue and closes only once everyone crosses',()=>{
  const g=fresh(4);
  squad(g,-105);g.me.x=-2;tick(g,2,{use:true});
  squad(g,-118);
  Object.assign(g.party[3],at(0,-109,0));g.party[3].inv=0;g.damage(g.party[3],400,g.me);
  tick(g,.5);assert.ok(!g.engaged&&g.nav.can(0,-113));
  tick(g,8);assert.ok(g.party[3].hp>0&&g.engaged);seal(g,-113,-149);
  for(const q of [g.points.relay0,g.points.relay1])assert.ok(g.nav.route(g.me,q).length);
});
test('NEXUS • the cast weak point and EMP do not multiply ordinary armour or body shots',()=>{
  const g=fresh(3);
  g.echo.snapshot();g.echo.deploy(0,1,false);
  const e=g.enemies[0];g.me.empRounds=true;
  e.cast={kind:'flash'};g.harm(e,'body',40,g.me,e);assert.ok(Math.abs(e.hp-(e.max-40*1.2*1.35))<1e-9);
  g.harm(e,'legs',20,g.me,e);assert.ok(Math.abs(e.hp-(e.max-40*1.2*1.35-20*1.35))<1e-9);
  e.kit.suppressed=1;g.echo.tick(e,.05);assert.equal(e.cast,null);
});
test('NEXUS • mandatory actions keep pressure on, completing one cancels the telegraphed group immediately',()=>{
  for(const n of [1,2,3,4]){
    const g=fresh(n);g.party.forEach(p=>p.inv=40);
    tick(g,6);assert.ok(g.warning&&g.s.group===1);
    if(n===1){
      g.s.locks.fill(false);Object.assign(g.me,at(1.9,-7.36,0));assert.ok(g.use('bridge',g.me));
    }else if(n===2){
      g.s.download=29.997;g.me.x=-9;g.me.z=-31;g.party[1].x=9;g.party[1].z=-31;g.tick(.02);
    }else if(n===3)g.hit({object:g.points.cell,pos:g.points.cell},500,g.me);
    else{Object.assign(g.me,at(-2,-105,0));assert.ok(g.use('erase',g.me))}
    assert.ok(g.s.stopped&&!g.warning);
    const id=g.serial;tick(g,2.5);assert.equal(g.serial,id);
  }
});
