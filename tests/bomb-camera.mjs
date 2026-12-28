import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PerspectiveCamera,Vector3} from '../vendor/three.module.min.js';
import {createArena} from '../src/maps/arena.js';
import {createBombCamera,spectateTarget} from '../src/modes/pvp/bomb-camera.js';

const glb=readFileSync(new URL('../assets/models/Quay.glb',import.meta.url));
const layout=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12))).nodes.find(n=>n.name==='Quay').extras;
const arena=createArena(layout);

test('Orbit keeps the planted case centred and in view at both sites, even next to cover',()=>{
  const camera=new PerspectiveCamera(68,16/9,.025,125);
  for(const site of layout.sites) {
    for(const x of [site.x-3,site.x,site.x+3]) for(const z of [13,16,19]) {
      const bomb={x,z};
      if(!arena.clear(x,z)) continue;
      const orbit=createBombCamera(arena,bomb);
      const center=new Vector3(x,.14,z);
      orbit.update(camera,0);
      const start=camera.position.clone();
      for(let i=0;i<1080;i++) {
        const previous=camera.position.clone();
        orbit.update(camera,1/60);
        const p=center.clone().project(camera);
        assert(Math.hypot(p.x,p.y)<1e-8 && Math.abs(p.z)<1);
        assert(arena.open(bomb,camera.position,.1));
        assert(camera.position.distanceTo(previous)<.05);
        if(i===539) assert(camera.position.distanceTo(start)>1);
      }
      assert(camera.position.distanceTo(start)<1e-8);
    }
  }
});

test('Mouse adjustment suspends rotation for two seconds, then the orbit resumes',()=>{
  const camera=new PerspectiveCamera();
  const orbit=createBombCamera(arena,layout.sites[0]);
  orbit.update(camera,0);
  const before=camera.position.clone();
  orbit.turn(260,70);
  orbit.update(camera,.5);
  const moved=camera.position.clone();
  assert(moved.y>before.y && moved.x!==before.x);
  orbit.update(camera,1.5);
  assert(moved.distanceTo(camera.position)<1e-8);
  orbit.update(camera,.1);
  assert(moved.distanceTo(camera.position)>.01);
});

test('Spectating cycles in both directions, skips enemies and follows the next survivor',()=>{
  const viewer={team:1,hp:0},a={team:1,hp:90},b={team:1,hp:0},c={team:1,hp:23},d={team:1,hp:100};
  const roster=[viewer,{team:0,hp:100},a,b,c,d];
  const next=(current,step)=>spectateTarget(roster,viewer,current,step);
  assert.equal(next(null),a);
  assert.equal(next(a,1),c);
  assert.equal(next(c),c);
  assert.equal(next(c,-1),a);
  assert.equal(next(a,-1),d);
  assert.equal(next(d,1),a);
  c.hp=0;
  assert.equal(next(c),d);
  a.hp=0;
  assert.equal(next(d,-1),d);
  d.hp=0;
  assert.equal(next(d),null);
});
