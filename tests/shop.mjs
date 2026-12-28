import test from 'node:test';
import assert from 'node:assert/strict';
import {DefuseMatch} from '../src/modes/pvp/rounds.js';
import {applyDamage,clearArmor,freshGun,newAccount,offer,purchase,pickup,takeGun,refundPrice,refundItem} from '../src/weapons/loadout.js';
import {beginRound} from '../src/ui/scoreboard.js';
import {buyForBot} from '../src/bots/bot-ai.js';

function account(cash) {
  const p={...newAccount(),cash,hp:100};
  beginRound(p,true);
  return p;
}

test('only one vest, exact exchange price, no profit from swapping back and forth',()=>{
  const p=account(1000);
  assert(purchase(p,'light'));
  assert(!purchase(p,'light'));
  assert.equal(offer(p,'heavy').cost,550);
  for(let i=0;i<5;i++) {
    assert(purchase(p,'heavy'));
    assert.equal(offer(p,'light').cost,-550);
    assert(!offer(p,'light').owned);
    assert.deepEqual([p.armor,p.cash,p.spent],[50,0,1000]);
    assert(!purchase(p,'heavy'));
    assert(purchase(p,'light'));
    assert.deepEqual([p.armor,p.cash,p.spent],[25,550,450]);
  }
  assert(purchase(p,'p228'));
  assert.equal(offer(p,'heavy').missing,400);
  assert(!purchase(p,'heavy'));
  assert.deepEqual([p.armor,p.cash,p.spent],[25,150,850]);
});

test('intact armor carries across rounds, upgrade credit survives but old heavy cannot be cashed out',()=>{
  const p=account(1000);
  assert(purchase(p,'light'));
  beginRound(p,false);
  assert.equal(offer(p,'light').owned,true);
  assert(purchase(p,'heavy'));
  assert.deepEqual([p.armor,p.cash,p.spent],[50,0,550]);
  assert(purchase(p,'light'));
  assert.deepEqual([p.armor,p.cash,p.spent],[25,550,0]);
  assert(purchase(p,'heavy'));
  beginRound(p,false);
  assert(!purchase(p,'heavy'));
  assert(!purchase(p,'light'));
  assert.deepEqual([p.armor,p.cash,p.spent],[50,0,0]);
  clearArmor(p);
  assert.deepEqual([p.armor,p.armorTier,offer(p,'heavy').cost],[0,null,1000]);
});

test('damage forfeits all exchange credit, including heavy at exactly 25 armor',()=>{
  for(const [id,loss,left] of [['heavy',1,49],['heavy',25,25],['light',1,24]]) {
    const p=account(3000);
    assert(purchase(p,id));
    applyDamage(p,loss/.66);
    assert.equal(offer(p,'light').cost,450);
    beginRound(p,false);
    assert.equal(p.armor,left);
    assert(!offer(p,'light').owned);
    assert(!offer(p,'heavy').owned);
    assert.equal(offer(p,'heavy').cost,1000);
    assert(purchase(p,'heavy'));
    assert.deepEqual([p.armor,p.spent],[50,1000]);
  }
});

test('bots budget for an intact light vest upgrade and cannot downgrade damaged heavy by accident',()=>{
  for(const [tier,expect] of [['light',50],['heavy',49]]) {
    const p=account(4000);
    purchase(p,'mp5');
    purchase(p,tier);
    if(tier==='heavy') applyDamage(p,1/.66);
    p.cash=550;
    beginRound(p,false);
    buyForBot(p,[],{round:4,score:[3,0]});
    assert.equal(p.armor,expect);
    assert.equal(p.cash,expect===50?0:550);
  }
});

test('plant and defuse bonuses go to all three team members exactly once before shopping',()=>{
  for(const [winner,planted,bonus] of [[1,true,[0,300]],[0,true,[300,300]],[1,false,[0,0]],[0,false,[0,0]]]) {
    const m=new DefuseMatch();
    const roster=Array.from({length:6},(_,i)=>({...account(800),team:i%2,hp:i>1?100:0}));
    m.advance(30);
    m.award(winner,roster,roster[0],{site:planted?{name:'A'}:null});
    assert.deepEqual(m.nextBonus,bonus);
    const before=roster.map(p=>p.cash);
    m.advance(5);
    m.startEconomy(roster);
    m.startEconomy(roster);
    for(const [i,p] of roster.entries()) {
      beginRound(p,false);
      assert.equal(p.cash,before[i]+bonus[p.team]);
      assert.equal(p.startCash,p.cash);
      assert.equal(p.spent,0);
      assert.equal(p.losses,p.team===winner?0:1);
    }
  }
});

test('switch cancels objective rewards, resets money and clears both intact and damaged armor',()=>{
  const m=new DefuseMatch();
  const roster=[0,1].map(team=>({...account(4000),team}));
  for(const p of roster) purchase(p,'heavy');
  applyDamage(roster[0],1/.66);
  m.round=4;
  m.advance(30);
  m.award(0,roster,roster[0],{site:{name:'B'}});
  assert.deepEqual(m.nextBonus,[0,0]);
  m.advance(5);
  for(const p of roster) p.team=1-p.team;
  m.startEconomy(roster);
  for(const p of roster) assert.deepEqual([p.cash,p.armor,p.armorTier],[800,0,null]);
});

test('only the side switch replaces carried guns with a fresh USP before the buy phase',()=>{
  const m=new DefuseMatch();
  const roster=Array.from({length:6},(_,i)=>({...account(5000),team:i%2}));
  m.round=3;
  for(const p of roster) {
    if(p.team) purchase(p,'ak');
    else p.guns[1]=freshGun('acr'); // picked up
    purchase(p,'deagle');
  }
  for(const round of [4,5]) {
    m.advance(30);
    m.award(0,roster,roster[0]);
    m.advance(5);
    assert.equal(m.round,round);
    m.startEconomy(roster);
    for(const p of roster) {
      beginRound(p,false);
      assert.equal(p.startedWithPrimary,round===4);
      if(round===4) {
        assert.equal(p.guns[1].id,p.team?'ak':'acr');
        assert.equal(p.guns[2].id,'deagle');
      } else assert.deepEqual(p.guns,{2:freshGun('usp')});
    }
  }
  roster[0].guns[2].ammo--;
  assert.equal(roster[1].guns[2].ammo,12);
});

test('4–4 gives both squads exactly $5000 before any purchases, independent of bank, losses and bomb',()=>{
  for(const winner of [0,1]) {
    const m=new DefuseMatch();
    m.round=8;
    m.score=winner?[4,3]:[3,4];
    const roster=[450,1550,2500,5000,9000,20000].map((cash,i)=>({
      ...account(cash),team:i%2,slot:Math.floor(i/2),losses:i%3
    }));
    purchase(roster[0],'light');
    purchase(roster[1],'heavy');
    applyDamage(roster[1],1/.66);
    purchase(roster[4],'ak');
    m.advance(30);
    m.award(winner,roster,roster[0],{site:{name:'B'}});
    assert(m.suddenDeath);
    assert.deepEqual(m.nextBonus,[0,0]);
    m.advance(5);
    m.startEconomy(roster);
    for(const p of roster) {
      beginRound(p,false);
      assert.equal(p.cash,5000);
      assert.equal(p.startCash,5000);
      assert.equal(p.spent,0);
    }
    assert.equal(roster[0].armor,25);
    assert.equal(roster[1].armor,49);
    assert.equal(roster[4].guns[1].id,'ak');
    buyForBot(roster[3],[],m);
    assert.equal(roster[3].cash+roster[3].spent,5000);
  }
});

test('only the purchased gun is refundable until a drop, swap, shot or new round',()=>{
  const p=account(10000);
  assert.equal(refundPrice(p,'usp'),0);
  assert(purchase(p,'ak'));
  assert(purchase(p,'p228'));
  assert(refundItem(p,'ak'));
  assert(!p.guns[1] && !p.boughtPrimary);
  assert(!refundItem(p,'ak'));
  assert.deepEqual([p.cash,p.spent],[9600,400]);
  const drop=takeGun(p,2);
  assert(pickup(p,drop).taken);
  assert(!refundItem(p,'p228'));
  assert(purchase(p,'mp5'));
  assert(pickup(p,freshGun('mp5'),true).taken);
  assert(!refundItem(p,'mp5'));
  assert(purchase(p,'ak'));
  assert(refundItem(p,'ak'));
  assert(p.boughtPrimary);
  assert(purchase(p,'mp5'));
  p.guns[1].ammo--;
  assert(!refundItem(p,'mp5'));
  assert(purchase(p,'deagle'));
  beginRound(p,false);
  assert(!refundItem(p,'deagle'));
});

test('undo returns only the net armor cost and restores the carried vest',()=>{
  const p=account(4000);
  assert(purchase(p,'heavy'));
  assert(purchase(p,'light'));
  assert(refundItem(p,'light'));
  assert.deepEqual([p.cash,p.spent,p.armor],[4000,0,0]);
  assert(purchase(p,'light'));
  beginRound(p,false);
  assert(purchase(p,'heavy'));
  assert.equal(refundPrice(p,'heavy'),550);
  assert(refundItem(p,'heavy'));
  assert.deepEqual([p.cash,p.spent,p.armor,p.armorTier],[3550,0,25,'light']);
  assert(!refundItem(p,'light'));
  applyDamage(p,1/.66);
  assert(purchase(p,'heavy'));
  assert.equal(refundPrice(p,'heavy'),1000);
  assert(refundItem(p,'heavy'));
  assert.equal(p.armor,24);
  assert(!refundItem(p,'light'));
});

test('Normal defuse pays both halves by buy round, with exact pistol and sudden death resets',()=>{
  const m=new DefuseMatch();
  const roster=Array.from({length:10},(_,i)=>({...account(9999),startTeam:i%2,hp:i<4?0:100,kit:{X:8}}));
  // For each buy: the prior winner (side), planted, total credit per side
  // including plant/defuse, and ultimate points after this buy starts.
  const buys=[
    [null,false,[800,800],3],
    [1,true,[2400,3300],4],
    [0,true,[4550,4550],4],
    [0,false,[4250,4250],4],
    [1,true,[800,800],3],
    [0,true,[3300,2700],4],
    [1,false,[4250,4250],4],
    [1,true,[4250,4550],4],
    [0,true,[5000,5000],5]
  ];
  for(const [index,[winner,planted,credit,ult]] of buys.entries()) {
    const reset=index%4===0;
    if(index) {
      m.advance(30);
      m.award(winner,roster,roster[0],{site:planted?{name:'B'}:null});
      const p=roster[0];
      assert.equal(m.reward,reset?0:credit[p.team]-m.nextBonus[p.team]);
      assert.equal(m.advance(5),'buy');
    }
    assert.equal(m.round,index+1);
    for(const p of roster) p.team=m.sideFor(p.startTeam);
    m.startEconomy(roster);
    for(const [i,p] of roster.entries()) {
      beginRound(p,false);
      m.startAbilities(p);
      assert.equal(p.startCash,(reset?0:125+i)+credit[p.team],'round '+m.round+' player '+i);
      assert.equal(p.kit.X,ult);
      p.cash=125+i;
      p.kit.X=4;
    }
  }
  assert(m.suddenDeath);
  m.advance(30);
  m.award(1,roster,roster[0],{site:{name:'A'}});
  assert.equal(m.phase,'over');
  assert.equal(m.reward,0);
});

test('Ranked keeps streak pay and savings, normal bots can spend before a guaranteed full buy',()=>{
  const ranked=new DefuseMatch(true);
  const roster=[0,1].map(team=>({...account(800),team,slot:0}));
  for(const loss of [1900,2500,2900]) {
    const before=roster.map(p=>p.cash);
    ranked.advance(30);
    ranked.award(1,roster,roster[0],{site:null});
    ranked.advance(5);ranked.startEconomy(roster);
    assert.deepEqual(roster.map((p,i)=>p.cash-before[i]),[loss,2900]);
  }
  for(const isRanked of [true,false]) {
    const m=new DefuseMatch(isRanked);
    m.round=2;
    const p={...account(2400),slot:0};
    const reserve=buyForBot(p,[{startCash:2400},{startCash:2300}],m);
    assert.equal(!!p.guns[1],!isRanked);
    assert.equal(reserve>0,isRanked);
    assert.equal(p.spent+p.cash,2400);
  }
});
