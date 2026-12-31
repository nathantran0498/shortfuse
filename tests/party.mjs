import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {teamSize} from '../src/ui/draft.js';
import {partySeats,playerCard,pvpParty} from '../src/ui/party.js';
import {crest} from '../src/ui/crests.js';
import {catalog,starterLook,equipCosmetic} from '../src/core/cosmetics.js';

test('Party reserves only the local seat, keeping the leader first in draft order',()=>{
  const leader={name:'Local'};
  assert.deepEqual(partySeats(teamSize(true),[leader]),[null,null,leader,null,null]);
  assert.deepEqual(partySeats(teamSize(false),[leader]),[null,leader,null]);
  assert.deepEqual(partySeats(4,[leader]),[null,leader,null,null]);
  const members=[leader,'A','B','C'];
  assert.deepEqual(partySeats(4,members),['A',leader,'B','C']);
  assert.equal(members[0],leader);
});

test('Public parties keep the selected map and ranked keeps the draw blind',()=>{
  const defuse=map=>pvpParty(true,false,map,teamSize(true));
  for(const [id,name] of Object.entries({quay:'DOCK',lab:'LAB',temple:'TEMPLE',bank:'HEIST',quarters:'QUARTERS'})){
    assert.equal(defuse(id).detail,name);
    assert.equal(defuse(id).art,id);
    assert.equal(defuse(id).back,'./#defuse');
    assert.deepEqual(pvpParty(true,true,id,5),pvpParty(true,true,null,5));
  }
  for(const map of [null,'port','unknown','__proto__'])assert.equal(defuse(map).art,'quay');
  const ranked=pvpParty(true,true,'bank',5);
  assert.equal(ranked.mode,'ranked');
  assert.equal(ranked.detail,'Bản đồ ngẫu nhiên');
  assert.equal(ranked.back,'./#modes');
  const tdm=pvpParty(false,false,'lab',teamSize(false));
  assert.equal(tdm.art,'port');
  assert.equal(tdm.back,'./#tdm');
});

test('The ranked party shows only the crest, including during placement',()=>{
  const icon=points=>crest(points,{iconOnly:true});
  for(const points of [null,0,1778,2801]){
    const badge=icon(points);
    assert.match(badge,/class="rankCrest"/);
    assert.doesNotMatch(badge,/<title| RR|Chưa xếp hạng|Iron|Diamond|Challenger/);
    assert.equal(badge.slice(badge.indexOf('<path')),crest(points).slice(crest(points).indexOf('<path')));
  }
  assert.equal(icon(1700),icon(1778));
  assert.notEqual(icon(1700),icon(1800));
  assert.match(crest(1778),/<title>Diamond III · 78 RR<\/title>/);
});

test('Banner follows equipped avatar and expires independently from the frame',()=>{
  for(const item of Object.values(catalog.avatar)){
    const file=readFileSync(new URL('../'+item.banner,import.meta.url));
    assert.equal(file.toString('ascii',8,12),'WEBP');
  }
  const look=starterLook();
  const basic={avatar:catalog.avatar.shortfuse,frame:undefined};
  assert.deepEqual(playerCard(),basic);
  assert.deepEqual(playerCard({...look,avatar:'outbreak',frame:'outbreak'}),basic);
  look.owned.avatar.push('outbreak');
  look.owned.frame.push('outbreak');
  const expiry=Date.now()+60000;
  look.expires={avatar:expiry,frame:'permanent'};
  equipCosmetic(look,'avatar','outbreak');
  equipCosmetic(look,'frame','outbreak');
  assert.deepEqual(playerCard(look,expiry-1),{avatar:catalog.avatar.outbreak,frame:catalog.frame.outbreak});
  assert.deepEqual(playerCard(look,expiry),{avatar:catalog.avatar.shortfuse,frame:catalog.frame.outbreak});
  assert.equal(look.avatar,'outbreak');
  assert.deepEqual(look.owned.avatar,['shortfuse','outbreak']);
});
