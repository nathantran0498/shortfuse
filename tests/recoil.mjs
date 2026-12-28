import assert from 'node:assert/strict';
import {Quaternion,Vector3} from '../vendor/three.module.min.js';
import {Recoil,handling} from '../src/weapons/recoil.js';
import {guns} from '../src/weapons/loadout.js';
import {synthesize} from '../src/audio/weapon-audio.js';

const forward=new Vector3(0,0,-1);
function shoot(r,id,scope=false) {
  const q=new Quaternion().setFromAxisAngle(new Vector3(1,0,0),r.pitch);
  const dir=forward.clone().applyQuaternion(q),aim=dir.clone();
  r.fire(id,scope,dir,q,()=>1);
  return aim.angleTo(dir)*180/Math.PI;
}

for(const id of Object.keys(guns)) {
  const r=new Recoil();
  assert.equal(shoot(r,id,true),0);
  r.advance(.035,0);
  assert(r.pitch>0);
  r.advance(handling[id].settle,2.5);
  assert.equal(r.pitch,0);
  assert.equal(r.yaw,0);
  const walking=r.spread(id,true);
  r.advance(.02,6.6);
  assert(r.spread(id,true)>walking && walking>0);
  r.advance(.02,0);
  assert.equal(r.spread(id,true),0);
}

const rifle=new Recoil();
assert(Math.abs(shoot(rifle,'m700')-4.5)<1e-6);
rifle.advance(1,0);
assert.equal(shoot(rifle,'m700',true),0);
const deagle=new Recoil();
shoot(deagle,'deagle');
deagle.advance(.25,0);
assert(shoot(deagle,'deagle')>.1);
deagle.advance(.54,0);
assert.equal(shoot(deagle,'deagle'),0);
const burst=id=>{
  const r=new Recoil();
  for(let i=0;i<9;i++) {
    shoot(r,id);
    r.advance(guns[id].delay,0);
  }
  return [r.pitch*180/Math.PI,r.spread(id,false)];
};
const [ak,mp5,acr,m1a]=['ak','mp5','acr','m1a'].map(burst);
assert.deepEqual(burst('bm93r'),mp5);
assert.equal(handling.bm93r.run,handling.mp5.run);
assert.equal(handling.bm93r.sway,handling.mp5.sway);
console.log('After nine shots, lift / spread in degrees',{ak,mp5,acr,m1a});
for(const axis of [0,1]) assert(ak[axis]>mp5[axis] && mp5[axis]>acr[axis] && acr[axis]>m1a[axis]);
const power=name=>synthesize(name).reduce((sum,s)=>sum+s*s,0);
assert(power('suppressed')<power('rifle')*.5);
