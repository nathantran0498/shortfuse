// Surround the inspection car with real track and platform geometry so that
// interior views have parallax through the glass, including the windscreen.
import * as T from 'three';
import {scenery} from '../../src/modes/campaign/scenario-scenery.js';

export function previewPlatform(scene){
  const stand=new T.Group();scene.add(stand);
  const {box,sign,finish}=scenery(stand);
  const glow=(x,y,z,w,h,d,c)=>box(x,y,z,w,h,d,c,0,0,true);
  const dark=0x16222f,iron=0x3b5262,alloy=0x94a3af,sea=0x057a78,white=0xe6eee9;
  box(0,-.285,0,15,.24,92,dark);
  for(let i=-68;i<=68;i++)box(0,-.11,i*.64,2.8,.09,.2,iron);
  for(const k of [-1,1]){
    box(.859*k,-.042,0,.12,.09,90,alloy);
    // Ribbed tunnel, guide lights and a pair of rail signals.
    box(0,4.77,k*26,6,.24,36,dark);
    box(0,2.4,k*44,6,5,.12,0x050a10);
    for(const s of [-1,1]){
      box(s*2.754,2.31,k*26,.186,4.79,36,dark);
      for(const y of [.64,1.27,1.39,3.37])box(s*2.54,y,k*26,.109,.071,36,iron);
      for(let i=0;i<17;i++){
        const z=k*(8.35+i*2.13);
        box(s*2.59,2.28,z,.22,4.67,.191,iron);
        box(s*2.26,4.258,z,1.16,.187,.19,iron,0,s*.91);
        box(s*1.016,4.555,z,2.047,.19,.191,iron);
        glow(s*2.467,1.02,z,.05,.094,.19,i%2?0x3ac1d6:0xffb046);
        glow(s*1.689,4.41,z,.19,.071,1.01,0xaee7ff);
      }
    }
    box(-1.688,1.055,k*13,.077,2.128,.077,alloy);
    box(-1.688,2.297,k*13,.438,1.048,.324,0x091017);
    for(let j=0;j<3;j++)glow(-1.688,2.597-.3*j,k*12.831,.174,.155,.017,j===2?0x60ffd3:0x394651);
    box(0,5.23,k*7.97,14,.951,.26,iron);
    for(const s of [-1,1])box(s*4.903,2.467,k*7.97,4.443,5.58,.26,iron);
    box(0,5.77,0,14,.17,16,dark);
    box(k*4.459,.243,0,5.04,.842,16,iron);
    box(k*6.914,3.138,0,.18,5.315,16,0x456375);
    box(k*6.713,2.429,0,.24,.859,16,sea);
    glow(k*6.582,1.944,0,.041,.034,16,0xffb846);
    box(k*2.064,.669,0,.196,.018,16,0xe6ab35);
    for(let i=-15;i<16;i++)box(k*4.46,.666,i*.501,5.026,.01,.009,dark);
    for(const z of [-6,0,6]){
      box(k*3.073,3.11,z,.527,5.22,.528,0x809098);
      box(k*3.073,2.319,z,.548,.774,.551,sea);
      box(k*3.073,.962,z,.586,.571,.589,dark);
      glow(k*3.073,1.875,z,.559,.039,.558,0xffb846);
    }
    for(const z of [-3.19,3.19]){
      sign(k*6.567,2.428,z,-k*Math.PI/2,2.58,.656,'STATION','#06353a','#e8ffff');
      sign(k*3.11,3.734,z,-k*Math.PI/2,2.16,.518,'02   /   NORTH','#151f28','#fbbb43');
      for(const s of [-1,1])box(k*3.11,4.798,z+s*.82,.023,1.674,.042,iron);
    }
    for(let z=-7;z<=7;z+=2)glow(k*2.71,5.004,z,.274,.042,1.888,0xbbf9fe);
  }
  finish();stand.visible=false;
  return stand;
}
