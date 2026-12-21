import test from 'node:test';
import assert from 'node:assert/strict';
import {CombatReport} from '../combat-report.js';
import {freshGun,newAccount,applyDamage} from '../loadout.js';

const actor=(name,team)=>({...newAccount(),hero:'Scout',name,team,hp:100,motion:{slot:2}});

test('Personal report ignores other fights and preserves both directions and the finishing gun',()=>{
  const me=actor('Local',0),enemy=actor('Enemy',1),ally=actor('Ally',0);
  const r=new CombatReport(me);
  r.record(enemy,ally,12,'legs');
  assert.equal(r.rows.size,0);
  enemy.armor=25;
  for(const damage of [26,26,160]) {
    const before=enemy.hp+enemy.armor;
    applyDamage(enemy,damage);
    r.record(enemy,me,before-enemy.hp-enemy.armor,'body');
  }
  r.record(me,enemy,10.25,'body');
  me.guns[2]=freshGun('deagle');
  const [row]=r.sorted();
  assert.equal(row.dealt,12500);
  assert.equal(row.taken,1025);
  assert.deepEqual([...row.kills],[['usp',1]]);
});

test('Mirror picks, delayed skill kills, self damage and the killer stay distinct',()=>{
  const me=actor('Local',1),enemy=actor('Enemy',0),ally=actor('Ally',1);
  const r=new CombatReport(me);
  r.record(me,me,10,null,'X');
  r.record(ally,me,15,null,'X');
  me.hp=0;
  r.record(me,enemy,90,'head');
  enemy.hp=0;
  r.record(enemy,me,100,null,'X');
  enemy.team=1;
  const [killer,...rest]=r.sorted();
  assert.equal(killer.name,'Enemy');
  assert.equal(killer.killedBy,'usp');
  assert.equal(killer.ally,false);
  assert.equal(killer.kills.get('X'),1);
  assert.equal(rest.length,2);
  assert.equal(rest.find(row=>row.self).taken,1000);
  assert.equal(rest.find(row=>!row.self).dealt,1500);
});

test('Repeated TDM opponents keep distinct lethal sources and counts',()=>{
  const me=actor('Local',0),other=actor('Enemy',1);
  const r=new CombatReport(me);
  other.hp=0;
  r.record(other,me,4);
  r.record(other,me,40,'body');
  r.record(other,me,75,'head');
  assert.deepEqual([...r.sorted()[0].kills],[['knife',1],['usp',2]]);
});

test('Nonlethal exchanges remember the last hit source and which way to face it',()=>{
  const me=actor('Local',0),other=actor('Enemy',1);
  const r=new CombatReport(me);
  const row=r.record(other,me,10,'body');
  me.guns[2]=freshGun('p228');
  assert.deepEqual(row.lastHit,{source:'usp',incoming:false});
  r.record(me,other,25,null,'X');
  assert.deepEqual(row.lastHit,{source:'X',incoming:true});
  assert.equal(row.kills.size,0);
  assert.equal(row.killedBy,null);
});
