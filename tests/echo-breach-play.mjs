import test from 'node:test';
import assert from 'node:assert/strict';
import {battle} from '../src/modes/campaign/breach-combat.js';
import {at,d,towards,raised} from '../src/modes/campaign/breach-path.js';

const tick=(g,t,input={})=>{for(let i=0;i<Math.round(t*60);i++)g.tick(1/60,input)};
// Only move, fire, use, and shop. No direct objective signals, clock jumps or health changes.
function play(route,first,seed){
  const events=[],rosters=[[],[],[],[]];
  let phaseIndex=0;
  const g=battle(e=>{
    events.push(e.type);
    if(e.type==='enter')phaseIndex++;
    if(e.type==='spawn')rosters[phaseIndex].push(e.e.type);
  },seed),p=g.me;
  let next=0,old,path,strafe=1;
  for(let frame=0;frame<60*300;frame++){
    if(g.mode==='shop'){
      assert.ok(g.queue<=0);
      g.buy('barrel');g.buy('vest');while(g.buy('med')){}g.leaveShop();continue;
    }
    if(g.mode==='won'||g.mode==='failed')break;
    if(p.hp&&p.hp<=p.max-50&&p.med)g.skill('5');
    if(p.hp&&p.ultimate>=7&&!p.boost)g.skill('X');
    const s=g.s,k=s.phase;
    const e=g.enemies.filter(e=>e.hp&&g.nav.sight(raised(p,p.eye),raised(e,e.eye))&&(k>1||g.assault&&e.z>38)&&(!e.hunt?.cloaked||e.visible>0||d(p,e)<2))
      .sort((a,b)=>d(a,p)-d(b,p))[0];
    const target=e?raised(e,e.shield?.35:e.eye+(e.eye>1?.17:0)):g.engaged&&g.boss.hp?g.boss.sockets().Hull:null;
    const gate=s.warehouse==='badge'||s.warehouse==='reader'?s.warehouse:s.route?'warehouse':route;
    const id=k===1?gate:k===2?s.stations[first]?first:first==='A'?'B':'A':k===3?'link':g.engaged?g.boss.hp?'exit':'tunnel':'lift';
    let goal=g.points[id];
    if(k===4&&g.lift===-4.5&&!g.engaged)goal=g.points.exit;
    if(g.engaged&&g.boss.hp){
      // Keep moving across the clear lane to dodge cannon locks and rockets.
      if(p.x*strafe>8)strafe*=-1;
      goal=at(strafe*10,-39);
    }
    if(!old||d(old,goal)>.7||g.time>next){old=goal;path=g.nav.route(p,goal);next=g.time+.7}
    while(path.length&&d(p,path[0])<.2)path.shift();
    while(path.length>1&&g.nav.clear(p,path[1]))path.shift();
    if(target){
      p.yaw=towards(p,target);p.pitch=Math.atan2(target.y-p.y-p.eye,d(p,target));
    }
    const delta=path.length?towards(p,path[0])-p.yaw:0,
      move=path.length&&d(p,goal)>.6&&!(k===3&&s.connected)&&s.status==='active'&&p.hp?1:0;
    g.tick(1/60,{x:-Math.sin(delta)*move,z:Math.cos(delta)*move,run:g.engaged,trigger:!!target,press:true,ads:!!target,use:g.near?.id===id});
  }
  assert.equal(g.mode,'won',g.objective+' / '+g.detail);
  assert.equal(g.s.route,route==='post'?'override':route);
  assert.equal(events.filter(e=>e==='shop').length,3);
  assert.equal(events.filter(e=>e==='warehouse-wave').length,3);
  assert.deepEqual([...new Set(rosters[0])],['Trooper','Bulwark']);
  assert.ok(rosters[1].includes('Marksman')&&rosters[1].includes('Wasp'));
  assert.ok(!rosters[1].includes('Engineer')&&!rosters[1].includes('Specter'));
  assert.ok(rosters[2].includes('Engineer')&&rosters[2].includes('Specter'));
  assert.ok(rosters[3].includes('Wasp')&&rosters[3].includes('Specter'));
  for(const [i,min] of [15,10,20,8].entries())assert.ok(rosters[i].length>=min,'phase '+(i+1));
  for(const key of ['replay','manifest','lift','mobile','pivot','sentinel-defeated','transit'])assert.equal(events.filter(e=>e===key).length,1,key);
  assert.ok(g.party.slice(1).every(p=>p.damage>0));
  assert.equal(g.s.download,45);assert.equal(g.boss.hp,0);
}
for(const route of ['truck','post'])for(const station of ['A','B']){
  test('BREACH / complete via '+route+' and '+station,()=>play(route,station,1));
}
test('BREACH / interaction is continuous and excludes shooting',()=>{
  const g=battle();Object.assign(g.me,at(6.5,59.3));g.enemies.length=0;
  tick(g,2.8,{use:true,trigger:true});assert.equal(g.me.mags[1],25);
  tick(g,.12);assert.equal(g.me.hold,0);
  tick(g,1,{use:true});assert.equal(g.side,false);
  tick(g,2.1,{use:true});assert.equal(g.side,true);
});
test('BREACH / stopping at a closed gate is mandatory',()=>{
  const g=battle();
  assert.equal(g.nav.can(9.7,52),false);assert.equal(g.nav.can(-2.6,52),false);
  assert.equal(g.nav.can(0,38),false);assert.equal(g.nav.can(0,2),false);
  assert.equal(g.nav.can(0,-22.5),false);assert.equal(g.nav.can(0,-74),false);
  assert.equal(g.nav.sight(at(9.7,54,1),at(9.7,49,1)),false);
});
test('BREACH / squad defeat and fresh start',()=>{
  const g=battle();for(const p of g.party)g.damage(p,1000,g.boss);
  assert.equal(g.mode,'failed');assert.equal(g.s.status,'failed');
  const fresh=battle();assert.ok(fresh.party.every(p=>p.hp===p.max));
  assert.equal(fresh.s.firstContact,null);assert.equal(fresh.shots.length,0);
});
function passWarehouse(m){
  for(const action of ['rallied','captain-down','badge','reader','shop-closed'])m.signal(action);
}
test('BREACH / independent hardpoints, interception, vulnerability, cover and safe lanes',()=>{
  const events=[],g=battle(e=>events.push(e.type)),m=g.mission,b=g.boss;
  m.signal('gate','truck');passWarehouse(m);
  m.signal('relay','A');m.signal('relay','B');m.signal('shop-closed');
  m.signal('connect');m.tick(45,{occupied:true});m.signal('shop-closed');g.s=m.state;
  const left=at(5,-54,-2),right=at(-5,-54,-2);
  assert.ok(b.intercept(g,left));assert.ok(b.intercept(g,right));
  for(const id of ['Sensor_L','Pod_L','Turret'])b.hurt(g,id,Math.ceil(b.parts[id]/(id==='Turret'?.35:1)),g.me);
  assert.equal(b.intercept(g,left),false);assert.ok(b.intercept(g,right));
  assert.equal(m.available('Pod_L'),false);assert.equal(m.available('Pod_R'),true);
  b.vent=4;
  const hp=b.hp;b.hurt(g,'Vent',100,g.me);assert.equal(hp-b.hp,200);
  assert.equal(events.filter(e=>e==='break-module').length,3);
  assert.equal(g.nav.sight(raised(b,2.7),at(14,-52,-3)),false);
  for(const p of g.party)Object.assign(p,at(-19,-54));
  b.rocket=0;g.s=m.state;b.tick(g,.1);
  assert.equal(b.markers.length,0);assert.equal(b.lock,null);
});
test('BREACH / per-loadout limits and isolated credits',()=>{
  const g=battle();
  assert.equal(g.buy('barrel'),false);assert.equal(g.me.money,850);
  g.mode='shop';assert.equal(g.buy('frag'),false);assert.equal(g.buy('med'),true);
  assert.equal(g.buy('acr'),false);assert.equal(g.buy('mp5'),true);
  assert.equal(g.me.money,0);assert.equal(g.me.mags[1],30);
});
test('BREACH / Scout can path from a sliding contact at the console to the lift',()=>{
  const g=battle();
  g.nav.update({front:true},1,[],g.boss);
  const a=at(-.2086653,-14.824349);
  assert.ok(g.nav.can(a.x,a.z));
  assert.ok(g.nav.route(a,at(-2,-27)).length);
  for(let i=0;i<380;i++)g.nav.steer(a,at(-2,-27),5,1/60,.45);
  assert.ok(d(a,at(-2,-27))<.5);
});
test('BREACH / empty control room freezes progress, a survivor can resume it',()=>{
  const g=battle(),m=g.mission;
  m.signal('gate','override');passWarehouse(m);
  m.signal('relay','B');m.signal('relay','A');m.signal('shop-closed');
  g.enemies.length=0;
  m.signal('connect');
  Object.assign(g.me,at(2,-13));tick(g,1.1);
  const n=g.s.download;assert.ok(n>=1);
  for(const a of g.party)Object.assign(a,at(0,25));
  tick(g,.5);assert.equal(g.s.download,n);
  Object.assign(g.party[1],at(-1,-13.5));tick(g,.5);assert.ok(g.s.download>n);
});

function gunRange(disarm=true){
  const events=[],g=battle(e=>events.push(e)),m=g.mission,b=g.boss;
  m.signal('gate','truck');passWarehouse(m);
  m.signal('relay','A');m.signal('relay','B');m.signal('shop-closed');
  m.signal('connect');m.tick(45,{occupied:true});m.signal('shop-closed');
  g.enemies.length=0;g.lift=-4.5;g.engaged=true;
  g.party.length=1;
  Object.assign(g.me,at(0,-43.7),{armor:0});
  b.open=1;
  if(disarm){
    for(const id of Object.keys(b.parts))b.hurt(g,id,b.parts[id],g.me);
    // Breaking every module now crosses 70%. Isolate the gun from the escort wave.
    g.enemies.length=0;
  }
  return {g,b,events,shots:()=>events.filter(e=>e.id==='sentinelMG')};
}
test('Sentinel / four normal rounds still fire with all five hardpoints destroyed',()=>{
  const {g,b,events,shots}=gunRange();
  tick(g,1.6);
  assert.equal(g.s.broken.length,5);
  assert.match(g.detail,/Súng máy/);
  assert.equal(b.mg.target,g.me);
  assert.equal(shots().length,0);
  tick(g,1);
  assert.equal(shots().length,4);assert.equal(g.me.hp,120-4*7);
  assert.ok(shots().every(e=>e.hit&&e.from.y>g.me.y+3));
  b.hurt(g,'Hull',5800,g.me);
  tick(g,3);
  assert.ok(shots().length>4);
  assert.ok(!events.some(e=>e.type==='rocket'||e.type==='cannon'));
});
test('Sentinel / line of sight and smoke interrupt bursts, cover blocks hits',()=>{
  const {g,b,shots}=gunRange();
  tick(g,1.91);assert.equal(shots().length,1);
  Object.assign(g.me,at(14,-52));
  tick(g,4);
  assert.equal(g.me.hp,113);assert.equal(b.mg.target,null);
  Object.assign(g.me,at(0,-43.7));
  g.smoke.push({...at(0,-48,-1.8),life:4});
  tick(g,3);assert.equal(shots().length,1);
  tick(g,2);assert.ok(shots().length>1);
});
test('Sentinel / a lateral dodge works and a kill immediately stops the burst',()=>{
  const {g,b,shots}=gunRange();
  tick(g,1.91);const hp=g.me.hp;
  Object.assign(g.me,at(2,-43.7));tick(g,.51);
  assert.equal(shots().length,4);assert.equal(g.me.hp,hp);
  for(let i=0;i<210&&shots().length===4;i++)g.tick(1/60);
  assert.equal(shots().length,5);
  b.hurt(g,'Hull',b.hp,g.me);tick(g,6);
  assert.equal(shots().length,5);assert.equal(b.mg.target,null);assert.equal(b.mg.round,0);
});
test('Sentinel / shots into the backup mount damage the hull',()=>{
  const {g,b}=gunRange(),from=raised(g.me,g.me.eye);
  const hit=b.trace(from,raised(b,4.1));
  assert.equal(hit.zone,'Hull');const hp=b.hp;b.hurt(g,hit.zone,100,g.me);
  assert.equal(b.hp,hp-100);
});

test('Sentinel / the auxiliary gun is active during normal combat and takes less time to recover when disarmed',()=>{
  const standard=gunRange(false),fallback=gunRange();
  for(const {g,shots} of [standard,fallback]){
    tick(g,2.5);
    assert.equal(shots().length,4);
  }
  assert.ok(standard.b.mg.cool>fallback.b.mg.cool);
  const fresh=battle();
  tick(fresh,3);
  assert.equal(fresh.boss.mg.target,null);assert.equal(fresh.boss.mg.fired,-1);
});

for(const alarmed of [false,true]){
  test('BREACH / '+(alarmed?'alert':'silent')+' warehouse, warned entries and physical keycard',()=>{
    const events=[],g=battle(e=>events.push(e));
    g.enemies.length=0;
    g.use('post',g.me);
    if(alarmed)g.mission.signal('confirmed','camera');
    for(const p of g.party)Object.assign(p,at(1+p.id,47));
    tick(g,.3,{use:true});
    assert.equal(g.s.warehouse,'defend');
    assert.equal(g.nav.can(9.7,52),false);
    assert.equal(g.nav.can(0,38),false);
    assert.ok(g.goals.some(o=>o.id==='hostile'));
    assert.equal(g.enemies.length,0);
    g.use('reader',g.me);
    assert.equal(g.s.status,'active');
    for(let i=0;i<60*60;i++){
      if(g.s.warehouse==='badge'&&!g.assault.pending.length)break;
      g.tick(1/60);
      for(const e of g.enemies)if(e.hp){
        assert.ok(e.warehouse);
        assert.ok(g.nav.can(e.x,e.z));
        assert.ok(g.party.every(p=>d(p,e)>3));
        g.harm(e,'legs',999,g.me,e);
      }
    }
    assert.equal(g.s.warehouse,'badge');
    const guards=events.filter(e=>e.type==='spawn'&&e.e.warehouse);
    assert.equal(guards.length,alarmed?16:13);
    assert.equal(guards.filter(e=>e.e.captain).length,1);
    assert.equal(events.filter(e=>e.type==='bay').length,6);
    assert.equal(!!g.s.firstContact,alarmed);
    assert.equal(g.mode,'live');
    Object.assign(g.me,at(g.points.reader.x,g.points.reader.z));
    tick(g,1.6,{use:true});assert.equal(g.s.warehouse,'badge');
    const badge=g.points.badge;
    assert.ok(g.nav.route(g.me,badge).length);
    Object.assign(g.me,at(badge.x,badge.z));
    tick(g,.75,{use:true});
    assert.equal(g.s.warehouse,'reader');
    for(const bot of g.party.slice(1))bot.cool=100;
    for(const p of g.party)p.inv=60;
    tick(g,16);
    assert.ok(events.filter(e=>e.type==='spawn'&&e.e.warehouse).length>=guards.length+4);
    Object.assign(g.me,at(g.points.reader.x,g.points.reader.z));
    tick(g,1.1,{use:true});tick(g,.1);tick(g,.5,{use:true});
    assert.equal(g.s.status,'active');
    tick(g,1,{use:true});assert.equal(g.s.status,'intermission');
    const last=events.filter(e=>e.type==='spawn').length;
    const active=g.enemies.filter(e=>e.hp);
    assert.ok(active.length);
    tick(g,12);assert.equal(g.mode,'live');assert.equal(g.queue,5);
    assert.equal(events.filter(e=>e.type==='spawn').length,last);
    assert.deepEqual(g.enemies.filter(e=>e.hp),active);
    for(const e of active)g.harm(e,'legs',999,g.me,e);
    tick(g,4.6);assert.equal(g.mode,'live');
    tick(g,.5);assert.equal(g.mode,'shop');
    const wallet=g.me.money,ally=g.party[2];
    ally.hp=29;ally.armor=0;
    g.leaveShop();
    assert.equal(ally.hp,84);assert.equal(ally.armor,50);
    assert.equal(g.me.money,wallet);
    assert.equal(g.s.phase,2);assert.equal(g.assault,null);
    assert.equal(g.enemies.filter(e=>e.backup&&e.hp).length,alarmed?2:0);
    assert.equal(g.enemies.some(e=>e.type==='Wasp'),false);
    tick(g,.5);assert.ok(g.nav.can(0,38));
    Object.assign(g.me,at(1,29));tick(g,.1);
    assert.equal(g.enemies.filter(e=>e.type==='Wasp').length,2);
    g.use('B',g.me);
    assert.equal(g.enemies.filter(e=>e.counter).length,3);
    g.use('A',g.me);
    const count=events.filter(e=>e.type==='spawn').length;
    tick(g,5);assert.equal(events.filter(e=>e.type==='spawn').length,count);
  });
}
test('BREACH / Specter switches hands in the fight and never uses a rifle',()=>{
  const events=[],g=battle(e=>events.push(e));
  g.party.length=1;g.enemies.length=0;
  const e=g.spawn('Specter',1.6,76.1,{yaw:0});
  tick(g,3.4);
  assert.ok(e.hunt.cloaked);
  assert.ok(g.me.hp<g.me.max);
  assert.deepEqual(events.filter(e=>e.type==='knife-hit').slice(0,4).map(e=>e.hand),['R','L','R','L']);
  assert.equal(events.some(v=>v.type==='shot'&&v.who===e),false);
  const hp=g.me.hp;
  e.flash=3;tick(g,1);assert.equal(g.me.hp,hp);
});
test('BREACH / escort waves are finite and never dispatched after a direct boss kill',()=>{
  const {g,b,events}=gunRange(false);
  b.hurt(g,'Hull',b.hp*.32,g.me);
  b.hurt(g,'Hull',b.hp*.01,g.me);
  const air=events.filter(e=>e.type==='spawn'&&e.e.escort===1);
  assert.equal(air.length,3);
  assert.equal(air.filter(e=>e.e.type==='Wasp').length,2);
  b.hurt(g,'Hull',b.hp*.6,g.me);
  assert.equal(events.filter(e=>e.type==='spawn'&&e.e.escort===2).length,4);
  b.hurt(g,'Hull',b.hp,g.me);tick(g,2);
  assert.equal(events.filter(e=>e.type==='spawn'&&e.e.escort===2).length,4);
  const direct=gunRange(false);
  direct.b.hurt(direct.g,'Hull',direct.b.hp,direct.g.me);
  tick(direct.g,3);
  assert.equal(direct.g.enemies.length,0);
});
test('BREACH / repeat pressure on both sides of each interaction, including after loss of B and after boss death',()=>{
  const log=[],g=battle(e=>{if(e.type==='spawn')log.push(e.e)}),m=g.mission;
  g.party.length=1;g.me.inv=500;
  const sweep=()=>{
    for(const e of g.enemies)if(e.hp)g.harm(e,'legs',999,g.me,e);
  };
  function waitForReserves(t){
    const before=log.length;
    for(let i=0;i<t;i++){sweep();tick(g,1)}
    assert.ok(log.length>=before+4,g.objective+' / '+log.length+' vs '+before);
  }
  waitForReserves(25);
  sweep();m.signal('gate','override');passWarehouse(m);
  m.signal('relay','B');
  const old=log.length;
  waitForReserves(30);
  assert.ok(!log.slice(old).some(e=>e.backup));
  sweep();m.signal('relay','A');m.signal('shop-closed');
  Object.assign(g.me,at(0,-14.5));
  waitForReserves(27);assert.equal(g.clean,true);
  sweep();m.signal('connect');
  tick(g,.1);Object.assign(g.me,at(3,0));
  waitForReserves(55);assert.ok(g.s.download<1);
  sweep();m.tick(45,{occupied:true});m.signal('shop-closed');
  Object.assign(g.me,at(0,-19));waitForReserves(20);
  sweep();Object.assign(g.me,at(0,-26));g.use('lift',g.me);
  tick(g,6);assert.equal(g.lift,-4.5);
  Object.assign(g.me,at(0,-33,-4.5));tick(g,.1);
  assert.ok(g.engaged);g.boss.hurt(g,'Hull',g.boss.hp,g.me);
  waitForReserves(16);
  g.spawn('Trooper',18,-64);g.use('tunnel',g.me);
  Object.assign(g.me,at(4,-71,-4.5));
  const last=log.length;
  tick(g,16);assert.equal(log.length,last);assert.equal(g.mode,'live');
  sweep();tick(g,.1);assert.equal(g.mode,'ending');
});
test('Sentinel / both exits block movement, leaps and bullets through the fight',()=>{
  const g=battle(),m=g.mission;
  m.signal('gate','truck');passWarehouse(m);
  m.signal('relay','A');m.signal('relay','B');m.signal('shop-closed');
  m.signal('connect');m.tick(45,{occupied:true});m.signal('shop-closed');
  g.enemies.length=0;g.lift=-4.5;
  g.party.forEach((p,i)=>Object.assign(p,at(i-1.5,i?-26:-32,-4.5)));
  g.party[2].hp=0;g.party[2].down=g.time;
  g.tick(1/60);
  assert.ok(g.arenaLocked&&g.party.every(p=>p.z< -30.7));
  for(const [z,sign] of [[-30,1],[-74,-1]])for(const x of [-4,0,4]){
    const a=at(x,z-sign*1.2,-1),b=at(x,z+sign*1.2,-1);
    assert.equal(g.nav.sight(a,b),false);
    g.nav.move(Object.assign(a,{air:3.5}),0,sign*3);
    assert.ok((a.z-z)*sign<0);
  }
  g.boss.hurt(g,'Hull',g.boss.hp,g.me);tick(g,.65);
  assert.equal(g.arenaLocked,false);assert.ok(g.nav.can(0,-30));
});
