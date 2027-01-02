import * as T from '../vendor/three.module.min.js';
import {alpine} from '../src/maps/breach-alpine.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createArena} from '../src/maps/arena.js';
import {breachLayout,devices,stops,doors,level,overhead,yard,walls} from '../src/maps/breach-layout.js';
const point=([x,z])=>({x,z});
const station=id=>point(devices.find(d=>d[0]===id).slice(2));
const graph=(closed,truck=45,elevator=0)=>createArena(breachLayout({closed,truck,elevator}));
function reachable(a,start,goal){
  let p=start;
  for(let i=0;i<80;i++){
    const q=a.next(p,goal);
    if(!q)return false;
    if(q===goal)return true;
    if(q===p)return false;
    assert.ok(a.clear(q.x,q.z));
    p=q;
  }
  return false;
}
test('BREACH · four squad slots, access behind the truck and independent bypass',()=>{
  const start=graph(Object.keys(doors),67);
  for(const sp of breachLayout().spawns){
    assert.ok(start.clear(...sp));
    assert.ok(reachable(start,point(sp),station('truck')));
    assert.ok(reachable(start,point(sp),station('post')));
  }
  assert.equal(reachable(start,stops[0],stops[1]),false);
  for(const [closed,z] of [['main',67],['side',45]]){
    const a=graph([closed,'control'],z);
    assert.ok(reachable(a,stops[0],stops[1]));
    assert.equal(reachable(a,stops[1],stops[2]),false);
    for(const id of ['A','B'])assert.ok(reachable(a,stops[1],station(id)));
    assert.ok(reachable(a,station('A'),station('B')));
  }
});
test('BREACH · both lanes serve the console and return through either lift stop',()=>{
  const closed=graph(['west','east','rear','front']);
  assert.equal(reachable(closed,stops[1],station('link')),false);
  for(const lane of ['west','east']){
    const upper=graph([lane,'rear']);
    assert.ok(upper.clear(lane==='west'?8:-8,-10.4));
    for(const id of ['A','B'])assert.ok(reachable(upper,station(id),station('link')));
    assert.ok(reachable(upper,station('link'),station('shutter')));
    assert.ok(reachable(upper,station('shutter'),station('lift')));
    assert.equal(reachable(upper,station('lift'),stops[3]),false);
    assert.equal(upper.ground(0,-26),0);
  }
  const lower=graph(['front','tunnel'],45,yard);
  assert.ok(reachable(lower,station('lift'),stops[3]));
  assert.equal(lower.ground(0,-26),yard);
  assert.equal(reachable(lower,station('lift'),station('link')),false);
  assert.equal(reachable(lower,station('tunnel'),point([0,-82])),false);
});
test('BREACH · sightline from the Marksman gallery crosses open bridge and stops at cover',()=>{
  const a=graph(['control']);
  const eye=point([-13.25,11.03]);
  const exposed=(x,z)=>a.open(eye,{x,z},0,11,level(x,z)+1.64);
  assert.ok(exposed(-19,26));assert.ok(exposed(-19,14));
  for(const [x,z] of [[-18,22],[-17,21.4],[-21,27.2],[-22,26.8]]){
    assert.ok(a.clear(x,z));assert.equal(exposed(x,z),false);
  }
  for(let z=32;z>=26;z-=.125)assert.ok(Math.abs(level(-19,z)-(32-z)*1.4/6)<1e-8);
  assert.equal(overhead(-19,9.5),6.6);
  assert.ok(overhead(19,-53)-yard>3);
});
test('BREACH · both covered routes pass the boss, then reach TRANSIT',()=>{
  const a=graph(['front','main','side'],45,yard);
  for(const x of [-19,19]){
    const path=[point([0,-26]),point([x,-39]),point([x,-67]),station('tunnel'),point([0,-82])];
    assert.ok(a.open(path[1],path[2],.34));
    for(let i=1;i<path.length;i++)assert.ok(reachable(a,path[i-1],path[i]));
  }
  assert.equal(a.clear(0,-54),false);
});
test('BREACH · envelope for a 7.23 × 4.87 m Sentinel along its horizontal pivot lane',()=>{
  const radius=Math.hypot(7.23,4.87)/2+.2;
  for(let x=-4;x<=4;x+=.1){
    for(const [cx,cz,w,d] of walls){
      const nearest=Math.hypot(Math.max(0,Math.abs(x-cx)-w/2),Math.max(0,Math.abs(-54-cz)-d/2));
      assert.ok(nearest>=radius,'obstacle at '+[cx,cz]);
    }
    assert.equal(overhead(x,-54),Infinity);
  }
});

test('BREACH · terrain triangles and pine branches stay outside all walkable volumes',()=>{
  const landscape=new T.Group(),material=new T.MeshBasicMaterial();
  alpine(landscape,{rock:material,pines:material});
  const zones=[
    [-14,14,38,81.5,0,6.5],[-27,27,2.5,37.5,0,6.6],
    [-17,17,-22.5,1.5,0,6.2],[-5.2,5.2,-30,-22.5,yard,5.9],
    [-30,30,-73.5,-30.5,yard,.5],[-4.6,4.6,-87.5,-73.5,yard,1.5]
  ].map(([x,X,z,Z,y,Y])=>new T.Box3(new T.Vector3(x,y,z),new T.Vector3(X,Y,Z)));
  const tri=new T.Triangle(),box=new T.Box3(),hits=[];
  for(const o of landscape.children){
    const {attributes:{position},index}=o.geometry;
    const get=i=>index?index.getX(i):i;
    for(let i=0;i<(index?.count??position.count);i+=3){
      tri.a.fromBufferAttribute(position,get(i));
      tri.b.fromBufferAttribute(position,get(i+1));
      tri.c.fromBufferAttribute(position,get(i+2));
      box.makeEmpty().expandByPoint(tri.a).expandByPoint(tri.b).expandByPoint(tri.c);
      for(let j=0;j<zones.length;j++)if(box.intersectsBox(zones[j])&&tri.intersectsBox(zones[j])){
        hits[j]??=new T.Box3();
        hits[j].union(box);
      }
    }
  }
  assert.deepEqual(hits,[]);
});
