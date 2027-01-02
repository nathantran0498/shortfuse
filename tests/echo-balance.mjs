import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {battle} from '../src/modes/campaign/breach-combat.js';
import {at,raised,towards} from '../src/modes/campaign/breach-path.js';
import {transitBattle} from '../src/modes/campaign/echo-transit.js';
import {mirageBattle} from '../src/modes/campaign/echo-mirage.js';
import {nexusBattle} from '../src/modes/campaign/echo-nexus.js';
import {campaign,advance,attach,draft} from '../src/modes/campaign/echo-campaign.js';
import {guns} from '../src/weapons/loadout.js';

function normal(game,stage){
  const run=campaign();
  return attach(game,{...advance(run,run,draft(run,()=>0),1),stage});
}
test('ECHO normal • HELIOS spawns, personal shield and the noncombatant carrying card 001',()=>{
  const g=normal(battle(),0);
  for(const [type,hp,damage] of [
    ['Trooper',240,6],['Specter',200,12],['Marksman',185,35],['Bulwark',480,30],
    ['Engineer',200,6],['Sentry',160,6],['Wasp',150,6],['Juggernaut',1600,8]
  ]){
    const e=g.spawn(type,0,0);
    assert.deepEqual([e.hp,e.max,e.power],[hp,hp,damage],type);
    if(type==='Bulwark'){
      e.yaw=towards(e,g.me);
      g.harm(e,'body',100,g.me,e);
      assert.deepEqual([e.hp,e.shield,e.maxShield],[480,300,400]);
      g.harm(e,'legs',100,g.me,e);
      assert.equal(e.hp,380);
    }
  }
  const m=normal(mirageBattle(null),2);
  m.enter(3);
  const c=m.s.courier;
  assert.deepEqual([c.hp,c.max,c.power,c.built,c.carrier],[600,600,0,true,true]);
});

test('ECHO normal • each boss and its independent damageable modules',()=>{
  const g=normal(battle(),0);
  assert.equal(g.boss.max,18000);
  assert.deepEqual(g.boss.parts,{Turret:4000,Sensor_L:2500,Sensor_R:2500,Pod_L:3250,Pod_R:3250});
  const blocks=JSON.parse(readFileSync(new URL('./fixtures/echo-transit-blocks.json',import.meta.url)));
  const t=normal(transitBattle(blocks),1);
  assert.equal(t.boss.max,25000);
  assert.deepEqual(t.boss.parts,{Engine_L:3750,Engine_R:3750,Pod_L:3250,Pod_R:3250});
  const m=normal(mirageBattle(null),2);
  m.enter(4);m.boss.start(m);
  assert.deepEqual(m.boss.twins.map(e=>[e.type,e.hp,e.power]),[['Alpha',15000,35],['Beta',13750,44]]);
  const n=normal(nexusBattle(null),3);
  assert.equal(n.boss.max,37000);
  assert.deepEqual(n.boss.parts,{I:5200,II:5000,III:5000});
});

test('ECHO normal • scanned and summoned squad, gun damage, cooldown and Vitra status',()=>{
  const g=normal(nexusBattle(null),3);
  g.enter(3);g.enemies.length=0;
  g.me.gun='ak';g.me.slot=1;
  g.echo.snapshot();g.echo.deploy(0,1,false);g.echo.deploy(1,1,true);
  const [e,add]=g.enemies;
  assert.equal(g.s.learned.length,1);
  assert.deepEqual([e.hp,e.max,e.gun,e.usedX],[650,650,'ak',false]);
  assert.deepEqual([add.hp,add.max,add.kit.X,add.usedX],[1000,1000,0,true]);
  Object.assign(g.me,at(0,-70,0));
  Object.assign(e,at(0,-73,0),{cool:0,next:2});
  e.yaw=towards(e,g.me);
  const hits=[];
  g.damage=(p,n)=>hits.push([p.id,n]);g.rand=()=>0;
  g.echo.tick(e,1/60);
  assert.deepEqual(hits,[[0,guns.ak.damage.body*.35]]);
  g.time=2;g.echo.tick(e,1/60);
  assert.ok(e.cast&&!e.cast.x);
  assert.equal(e.cd[0]-g.time,15);
  e.cast={kind:'weaken',pos:raised(g.me,1.1),x:true,endTime:2};
  g.echo.tick(e,1/60);assert.equal(g.me.weakUntil,8);
});

test('ECHO normal • The Architect resolves each of the twelve copied ultimates',()=>{
  for(const [id,damage] of Object.entries({Scout:90,Bastion:45,Speare:55,Coda:55,Warden:25,
    Vitra:25,Bruma:25,Dune:25,Suture:25,Amore:25,Myth:0,Miro:0})){
    const g=normal(nexusBattle(null),3),b=g.boss;
    g.enter(4);g.time=3;b.start(g);
    Object.assign(g.me,at(0,-120,0));
    let dealt=0;
    g.damage=(p,n)=>{if(p===g.me)dealt+=n};
    b.hp=b.max*.5;
    const pos=raised(g.me,1.2);
    b.cast={id,at:0,pos,from:at(0,-125,1.2),to:at(0,-115,1.2)};
    if(id==='Miro')g.s.device={hp:120};
    b.tick(g,1/60);
    assert.equal(dealt,damage,id);
    if(id==='Miro')assert.equal(g.me.freeze,1.5);
    if(id==='Myth'){
      assert.equal(b.buff,g.time+6);
      g.time++;b.tick(g,1);
      assert.equal(b.hp,b.max*.5+10);
    }
  }
});
