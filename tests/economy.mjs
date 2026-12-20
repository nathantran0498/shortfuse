import assert from 'node:assert/strict';
import {applyDamage,newAccount,guns,rewardKill,settleRound,purchase,takeGun,pickup} from '../loadout.js';
import {fireGun,reload,advanceWeapon} from '../inventory.js';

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
assert(!purchase(account,'light'));
assert(!purchase(account,'heavy'));
assert.equal(initial-account.cash,1000);

assert.deepEqual(guns[1].damage,{head:160,body:40,legs:33});
assert.deepEqual(guns[2].damage,{head:78,body:26,legs:22});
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
account.guns[1]=17;
const drop=takeGun(account,1);
assert.deepEqual(drop,{slot:1,ammo:17});
assert.equal(account.guns[1],undefined);
assert(pickup(account,drop).taken);
assert(!pickup(account,{slot:1,ammo:20}).taken);
assert.deepEqual(pickup(account,{slot:1,ammo:0},true),{taken:true,previous:drop});
assert.equal(account.guns[1],0);
assert(!pickup(account,drop).taken);
assert.equal(takeGun(account,2).ammo,12);
assert(purchase(account,'usp'));
assert.equal(initial-account.cash,3900);

const motion={slot:1,play(name){this.active=name;},get reloading(){return this.active==='AKReload';},
  advance(){this.active='AKHold';}};
const p={motion,cooldown:0,guns:{1:30,2:11}};
assert(fireGun(p));
assert(!fireGun(p));
assert.equal(p.guns[1],29);
reload(p);
assert.equal(p.guns[1],29);
advanceWeapon(p,2.5);
assert.deepEqual(p.guns,{1:30,2:11});
console.log('Damage, absorption, per-kill payouts, loss streak, purchases, drops and reload passed');
