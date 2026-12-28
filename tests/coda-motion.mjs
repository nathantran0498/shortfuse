import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3, Box3} from '../vendor/three.module.min.js';
import {metre} from '../src/effects/sand.js';
import {fireSensor,throwInterrupter} from '../src/agents/coda/coda-motion.js';
import {wallBox} from '../src/maps/wall-box.js';

const start=new Vector3(0,1.63,0),ahead=new Vector3(0,0,-1);
const near=(x,y,d=1e-6)=>assert(Math.abs(x-y)<d,x+' vs '+y);
const cover=z=>new Box3(new Vector3(-4,0,z-.01),new Vector3(4,4,z));
test('Sensor sticks to the first surface, arms 1.25 s after impact and stays active indefinitely',()=>{
  const sensor=fireSensor(start,ahead,[cover(-8),cover(-3)]);
  near(sensor.impact,3/(26*metre));
  near(sensor.sample(sensor.impact/2).position.z,-1.5);
  near(sensor.sample(6).position.z,-3);
  assert(sensor.normal.equals(new Vector3(0,0,1)));
  assert(!sensor.sample(sensor.impact+1.249).active);
  assert(sensor.sample(sensor.impact+1.25).active);
  assert(sensor.sample(sensor.ready+8).active);
  assert(sensor.sample(sensor.ready+3600).active);
  assert.equal(fireSensor(start,ahead,[]),null);
});
test('Both throws conserve the 2:1 launch ratio and fuse from floor impact',()=>{
  const [far,close]=[false,true].map(short=>throwInterrupter(start,0,0,short,[]));
  near(far.sample(0).speed,2*close.sample(0).speed);
  for(const [o,range] of [[far,21],[close,10.5]]) {
    const floor=o.hits[0];assert(floor.floor);
    near(-floor.position.z/metre,range,.002);
    near(o.fuseAt-floor.time,.5);
    near(o.path.at(-1).time,o.fuseAt);
    assert(o.sample(floor.time+.2).position.y>.35);
    assert(o.path.every(p=>p.position.y>=.0999));
    for(const fps of [30,60,144]) {
      for(let i=0;i<fps*2;i++) o.sample(i/fps);
      near(o.sample(o.fuseAt).position.z,o.path.at(-1).position.z);
    }
  }
});
test('Angled thin walls deflect C and orient E. Only a floor contact starts the pulse',()=>{
  const panel=wallBox({x:0,y:0,z:-3,w:10,h:5,d:.025,yaw:.42});
  const s=fireSensor(start,ahead,[panel]);
  near(s.normal.x,Math.sin(.42));
  const o=throwInterrupter(start,0,0,false,[panel]);
  assert(!o.hits[0].floor && o.hits[1].floor);
  near(o.fuseAt,o.hits[1].time+.5);
  assert(o.path.every(p=>p.position.clone().applyMatrix4(panel.panel.inverse).z>=.11));
  assert(o.hits[1].position.x>1 && o.hits[1].position.z>o.hits[0].position.z);
});
