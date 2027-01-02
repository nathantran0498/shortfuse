import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.min.js';
import {transit} from '../src/maps/breach-transit.js';
import {yard,doors} from '../src/maps/breach-layout.js';
import {shutter,slide} from '../src/maps/breach-shutters.js';
import {alpine} from '../src/maps/breach-alpine.js';

function materials(){
  return Object.fromEntries(['cement','steel','grip','flat','lit','pool','sheet','enamel','grille','rock','pines'].map(k=>[k,new T.MeshBasicMaterial()]));
}

test('TRANSIT · the camera sees dark track beyond the gameplay boundary without hitting the ridge',()=>{
  const root=new T.Group(),mats=materials();
  const bore=transit(root,mats);
  alpine(root,mats);root.updateMatrixWorld(true);
  for(const x of [-1.35,0,1.35]){
    const view=new T.Raycaster(new T.Vector3(x,yard+1.68,-75),new T.Vector3(0,0,-1));
    const [back]=view.intersectObjects(root.children,true);
    assert.ok(back&&back.point.z< -122);
    assert.equal(back.object.parent,bore);
    assert.equal(back.object.material.fog,false);
  }
  const lamps=bore.children.find(m=>m.material.name==='TRANSIT / lit');
  const {position,color}=lamps.geometry.attributes;
  const peaks=[];
  for(let i=0;i<position.count;i++){
    const bay=Math.floor(-position.getZ(i)/3.6);
    peaks[bay]=Math.max(peaks[bay]||0,color.getX(i));
  }
  assert.ok(peaks.length>=12&&peaks[0]>.85&&peaks.at(-1)===0);
  assert.ok(peaks.every((v,i)=>i===0||v<=peaks[i-1]));
});

test('BREACH · shutter sections slide above the opening independently of their clones',()=>{
  const model=new T.Group(),[,,w,d,h]=doors.tunnel;
  shutter(model,materials(),w,d,h,true);
  const clone=model.clone();
  const positions=o=>o.children.map(m=>m.geometry.attributes.position);
  const initial=positions(model);
  slide(model,.5,h,yard);
  assert.equal(model.position.y,yard+h/2);
  for(const [index,p] of positions(model).entries()){
    const source=initial[index];
    assert.equal(positions(clone)[index],source);
    for(let i=0;i<p.count;i++)assert.ok(Math.abs(p.getY(i)-Math.min(h/2,source.getY(i)))<1e-5);
  }
  slide(model,1,h,yard);assert.ok(!model.visible);
  slide(model,0,h,yard);assert.ok(model.visible);
  for(const [index,p] of positions(model).entries())assert.deepEqual(p.array,initial[index].array);
});
