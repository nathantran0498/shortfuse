import assert from 'node:assert/strict';
import {applyDamage,damageAt,newAccount,freshGun,guns,rewardKill,settleRound,purchase,takeGun,pickup} from '../src/weapons/loadout.js';
import {fireGun,reload,advanceWeapon} from '../src/weapons/inventory.js';

const account=newAccount();
assert.equal(account.cash,800);
assert.equal(purchase(account,'ak'),false);
assert(purchase(account,'light'));
assert.equal(account.cash,350);
assert.equal(account.armor,25);
assert.equal(rewardKill(account),200);
assert.equal(rewardKill(account),50);
assert.equal(rewardKill(account),50);
assert.equal(account.cash,650);
assert.equal(settleRound(account,1),2900);
assert.deepEqual([-1,-1,-1,-1,1,-1].map(result=>settleRound(account,result)),
  [1900,2500,2900,2900,2900,1900]);
assert.equal(settleRound(account,0),0);
assert.equal(account.losses,1);
const initial=account.cash;
assert(purchase(account,'heavy'));
assert.equal(account.armor,50);
assert(!purchase(account,'heavy'));
assert.equal(initial-account.cash,550);
assert(purchase(account,'light'));
assert.equal(initial-account.cash,0);
assert(purchase(account,'heavy'));

const target={hp:100,armor:50};
applyDamage(target,40);
assert.deepEqual(target,{hp:86.4,armor:23.6});
applyDamage(target,40);
assert.deepEqual(target,{hp:70,armor:0});
applyDamage(target,160);
assert.equal(target.hp,0);

const rifle=takeGun(account,1);
assert.equal(rifle,undefined);
assert(purchase(account,'ak'));
assert(!purchase(account,'ak'));
account.guns[1].ammo=17;
account.guns[1].reserve=32;
const drop=takeGun(account,1);
assert.deepEqual(drop,{id:"ak",slot:1,ammo:17,reserve:32});
assert.equal(account.guns[1],undefined);
assert(pickup(account,drop).taken);
assert(!pickup(account,freshGun('mp5')).taken);
assert.deepEqual(pickup(account,{...freshGun('acr'),ammo:0},true),{taken:true,previous:drop});
assert.deepEqual(account.guns[1],{id:'acr',slot:1,ammo:0,reserve:60});
assert(!pickup(account,drop).taken);
assert.equal(takeGun(account,2).ammo,12);
assert(purchase(account,'usp'));
assert.equal(initial-account.cash,3450);

assert(purchase(account,'p228'));
assert.equal(account.guns[2].id,'p228');
assert(!purchase(account,'p228'));
assert(purchase(account,'usp'));
assert.equal(account.guns[2].id,'usp');

const expected={
  usp:[0,65,26,20,12,36,6.75,'semi'],p228:[400,105,35,26,8,24,5.25,'semi'],
  bm93r:[450,62,24,19,15,30,11.75,'auto'],
  deagle:[600,150,55,41,7,21,4,'semi'],mp5:[1600,65,26,20,30,60,13,'auto'],
  m1a:[2200,195,65,49,12,24,6.5,'semi'],acr:[2900,159,39,32,30,60,11,'auto'],
  ak:[2900,160,40,32,25,50,9.25,'auto'],m700:[900,210,101,56,5,10,1.5,'bolt']
};
const distant={
  usp:[15,56,22,17],p228:[15,87,29,22],bm93r:[15,52,18,15],deagle:[20,126,43,32],
  mp5:[20,56,22,17],acr:[25,140,35,29]
};
for(const [id,spec] of Object.entries(expected)) {
  const {price,damage,capacity,reserve,rate,mode,slot}=guns[id];
  assert.deepEqual([price,damage.head,damage.body,damage.legs,capacity,reserve,rate,mode],spec);
  assert.deepEqual(damageAt(guns[id],0),damage);
  if(distant[id]) {
    const [meters,head,body,legs]=distant[id];
    assert.deepEqual(damageAt(guns[id],meters-.001),damage,id);
    for(const d of [meters,meters+.001,100])
      assert.deepEqual(damageAt(guns[id],d),{head,body,legs},id+' at '+d+' m');
  } else {
    assert.equal(guns[id].falloff,null);
    assert.deepEqual(damageAt(guns[id],100),damage,id);
  }
  assert.equal(slot,['usp','p228','deagle','bm93r'].includes(id)?2:1);
  const motion={slot,play(name){this.active=name;},get reloading(){return this.active?.endsWith('Reload');},
    get busy(){return this.reloading;},advance(){this.active='Hold';}};
  const item=freshGun(id),p={motion,cooldown:0,guns:{[slot]:item}};
  assert(fireGun(p));
  assert.equal(p.cooldown,1/rate);
  assert(!fireGun(p));
  for(let frame=1;frame<60;frame++) {
    p.cooldown=Math.max(0,p.cooldown)-1/60;
    advanceWeapon(p,1/60);
    fireGun(p,true);
  }
  assert.equal(item.ammo,capacity-(mode==='auto'?Math.ceil(rate):1),id);
  p.cooldown=0;
  assert(fireGun(p));
  advanceWeapon(p,1);
  const used=capacity-item.ammo;
  reload(p);
  assert(motion.reloading);
  assert.equal(item.ammo,capacity-used);
  advanceWeapon(p,3);
  assert.equal(item.ammo,capacity);
  assert.equal(item.reserve,reserve-used);
  item.ammo=0;
  item.reserve=2;
  reload(p);
  advanceWeapon(p,3);
  assert.equal(item.ammo,2);
  assert.equal(item.reserve,0);
  reload(p);
  assert(!motion.reloading);
  const dropped=takeGun(p,slot);
  assert(pickup(p,dropped).taken);
  assert.deepEqual(p.guns[slot],{id,slot,ammo:2,reserve:0});
}
console.log('Economy, all weapon profiles, tap/hold, partial reloads and swaps passed');
