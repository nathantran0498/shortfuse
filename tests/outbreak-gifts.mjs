import test from 'node:test';
import assert from 'node:assert/strict';
import {issueGift,openGift,drawGift,giftCount,nextGift,giftLevels,giftTable,giftSkin,hiveSkins} from '../src/core/outbreak-gifts.js';
import {applyCommands,createPlayer} from '../worker/progress.js';
import {refreshLook,equipCosmetic} from '../src/core/cosmetics.js';
import {equippedSkin} from '../src/weapons/skin-choice.js';

const now=Date.now(),day=86400000;
function player(){return createPlayer({name:'Alice'});}
function award(state,kind,days,id,time=now){
  const level='normal',gifts=state.career.gifts;
  let roll=0;
  for(const row of giftTable(level,gifts?.skins)){
    if(row.kind===kind && row.days===days && row.id===id){
      issueGift(state.career,level);
      return openGift(state.career,state.save.wallet,{...nextGift(state.career.gifts),slot:5},(roll+row.percent*.5)/100,time);
    }
    roll+=row.percent;
  }
  assert.fail('missing prize');
}
test('Published OUTBREAK rates cover every roll including duplicate conversions',()=>{
  let last=0;
  for(const level of giftLevels){
    for(let n=0;n<=hiveSkins.length;n++){
      const owned=Object.fromEntries(hiveSkins.slice(0,n).map(i=>[i.id,'permanent']));
      const rows=giftTable(level,owned);
      assert.equal(rows.reduce((acc,r)=>acc+r.percent,0),100);
      assert.equal(rows.filter(r=>r.days===0).length,hiveSkins.length-n);
      assert(rows.every(r=>!owned[r.id]));
      let sum=0;
      for(const row of rows){
        assert.deepEqual(drawGift(level,owned,(sum+row.percent/2)/100),row);
        sum+=row.percent;
      }
      assert.deepEqual(drawGift(level,owned,1-Number.EPSILON),rows.at(-1));
      if(!n){
        const rate=rows.filter(r=>r.days===0).reduce((n,r)=>n+r.percent,0);
        assert(rate>last);
        last=rate;
      }
    }
  }
});
test('Timed skins, avatar and frame extend, lapse and recover without damaging default items',()=>{
  const state=player(),{career}=state;
  for(const kind of ['avatar','frame']){
    const first=award(state,kind,3);
    assert.equal(first.until,now+3*day);
    equipCosmetic(career.look,kind,'outbreak');
    const second=award(state,kind,7,undefined,now+day);
    assert.equal(second.until,now+10*day);
    assert.equal(career.look.owned[kind].filter(k=>k==='outbreak').length,1);
  }
  refreshLook(career.look,now+10*day);
  assert.deepEqual(career.look.owned,{frame:[],avatar:['shortfuse']});
  assert.equal(career.look.frame,null);
  assert.equal(career.look.avatar,'shortfuse');
  const receipt=award(state,'frame',14,undefined,now+20*day);
  assert.equal(receipt.until,now+34*day);
  for(const item of hiveSkins){
    const grant=award(state,'skin',3,item.id);
    assert.equal(grant.until,now+3*day);
    applyCommands(state,[{type:'giftEquip',id:item.id,active:true}]);
    assert.equal(giftSkin(career,item.weapon,now+day),item);
    assert(!giftSkin(career,item.weapon,now+3*day));
    assert.equal(award(state,'skin',14,item.id,now+day).until,now+17*day);
    assert.equal(award(state,'skin',0,item.id).until,'permanent');
    assert.equal(giftSkin(career,item.weapon,now+1e12),item);
  }
});
test('A Hive selection and a purchased finish never occupy the same weapon',()=>{
  const state=player(),item=hiveSkins[0];
  state.save.wallet.coins=5000;
  assert.throws(()=>applyCommands(state,[{type:'buy',id:item.id,active:true}]));
  assert.throws(()=>applyCommands(state,[{type:'giftEquip',id:item.id,active:true}]));
  award(state,'skin',0,item.id);
  const get=()=>equippedSkin(item.weapon,state.career,state.save.wallet)?.id;
  const equip={type:'giftEquip',id:item.id,active:true};
  applyCommands(state,[equip,{type:'buy',id:'goldsmith-ak',active:true}]);
  assert.equal(get(),'goldsmith-ak');
  applyCommands(state,[equip]);
  assert.equal(get(),item.id);
  assert.equal(state.save.wallet.equipped,null);
  applyCommands(state,[{...equip,active:false}]);
  assert.equal(get(),undefined);
});
test('Different difficulties keep separate queues and unopened tickets do not overwrite each other',()=>{
  const {career,save}=player();
  for(const level of ['normal','normal','hard'])issueGift(career,level);
  const g=career.gifts,cmd={...nextGift(g,'normal'),slot:1};
  for(const slot of [0,6,2.5,'3',null])assert.throws(()=>openGift(career,save.wallet,{...cmd,slot},0));
  assert.throws(()=>openGift(career,save.wallet,{...cmd,ticket:2},0));
  openGift(career,save.wallet,cmd,0);
  assert.throws(()=>openGift(career,save.wallet,cmd,0));
  assert.equal(save.wallet.coins,100);
  assert.equal(giftCount(g,'normal'),1);
  assert.deepEqual(nextGift(g,'hard'),{level:'hard',ticket:1});
  assert.deepEqual(nextGift(g,'normal'),{level:'normal',ticket:2});
});
