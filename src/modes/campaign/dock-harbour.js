import {Raycaster} from 'three';
import {harbourWater,berth,waterStrike} from './dock-water.js';
import {rescueLaunch} from './dock-launch.js';

const steel=0x263748,black=0x0e1c29,red=0xbd4a2d,white=0xd3e0dc,gold=0xf3ae36,pi=Math.PI;

function crane(b,x,z,scale,working=false){
  const {box,light}=b;
  function piece(cx,y,cz,w,h,d,color,rz=0){
    box(x+cx*scale,y*scale,z+cz*scale,w*scale,h*scale,d*scale,color,0,rz);
  }
  const orange=working?gold:0xa34428;
  for(const side of [-1,1]){
    const dx=6*side;
    piece(dx,6,0,.68,12,.96,orange);
    piece(dx,1,0,1.24,2,1.3,steel);
    piece(dx,12.32,0,.51,4,.6,orange);
    piece(dx,3,0,1,1,.98,black);
    piece(dx*.74,10.28,0,.33,4.5,.37,orange,side*.83);
    piece(0,12+side*.82,0,20,.38,1.4,orange);
    piece(side*6.3,13,0,.32,5.84,.44,orange);
    light(x+dx*scale,16*scale,z,0xff3722,2.8*scale);
  }
  for(let i=-9;i<=9;i++)piece(i,12,0,1.91,.15,.56,orange,(i%2?1:-1)*1.02);
  piece(-5.1,10.45,0,2.5,1.7,2.09,steel);
  piece(-5.1,10.6,0,2.54,.8,2.12,0x709099);
  piece(0,10.94,0,9,.6,1,black);
  if(working){
    for(const i of [-4,4])for(const j of [-.72,.72])piece(i,7,j,.052,7.4,.052,black);
    piece(0,5.56,0,10,1.13,.9,steel);
    piece(0,4.28,0,8.36,.34,.77,black);
  }
}
export function harbour(scene,b,random,departure=false){
  const {box,cylinder,sign,light}=b;
  const water=harbourWater(scene,departure);
  box(0,-.8,0,68,1.56,56,steel);
  for(let x=-34;x<16;x+=5){
    box(x+2.5,3.1,-28.48,5,6.2,.96,steel);
    box(x+2.5,4.6,-27.983,4.36,.69,.064,0x438695,0,0,true);
    box(x+2.5,3.98,-27.92,4.88,.14,.13,red);
    for(let i=0;i<5;i++)box(x+.5+i,4.6,-27.946,.09,.71,.13,black);
  }
  sign(1,5.81,-27.84,0,9,1.75,'DOCK   07','#142639','#ffcd77');
  for(const side of [-1,1]){
    const x=34.32*side;
    for(let z=-26;z<=26;z+=4){
      const h=side<0||z>9?5.7:1.18;
      box(x,h/2,z,.62,h,4,steel);
      box(x,h,z,.62,.14,4,gold);
      if(h>2){
        box(x-side*.33,2.09,z,.11,4,3.7,0x344c5e);
        for(let i=0;i<14;i++)box(x-side*.41,.19+i*.275,z,.06,.044,3.7,black);
        box(x-side*.41,4.6,z,.14,.12,1.38,0xffaa5e,0,0,true);
      }else cylinder(x-.21,1.34,z,.081,.19,0x7eeeff,0,0,true);
    }
  }
  for(let x=-32;x<=32;x+=4){
    box(x,2.94,28.38,4,5.88,.76,steel);
    box(x,2.1,27.97,3.7,4.2,.13,0x385064);
    box(x,5.31,27.91,3.28,.47,.11,0x537588,0,0,true);
  }
  for(const s of [-1,1]){
    for(let i=0;i<4;i++){
      const x=25+s*(2.1+i*2.12);
      cylinder(x,.58,-28.06,.095,1.22,gold);
      if(i<3)for(const y of [.62,1.12])box(x+s*1.05,y,-28.06,2.1,.072,.072,white);
    }
    light(25+s*2.1,1.19,-28,0x71fff7,2.4);
  }
  crane(b,25,10,1,true);
  // Outlying gantries sit on concrete breakwaters along the shipping channel.
  for(const [x,z,k] of [[-9,-35,1.48],[48,-20,1.66],[-43,11,1.32]]){
    box(x,-.69,z,16*k,1.68,5*k,steel);
    for(const dx of [-1,1])box(x+dx*7.55*k,.18,z,.65,.1,4.96*k,gold);
    crane(b,x,z,k);
  }
  for(let i=0;i<50;i++){
    const offset=departure&&i>=13&&i<=21?37:0;
    const a=i*2*pi/50,r=68+offset+random()*5,x=Math.sin(a)*r,z=Math.cos(a)*r,h=3+random()**2*19;
    box((72+offset)*Math.sin(a),-.73,(72+offset)*Math.cos(a),10,2.55,20,steel,a);
    box((62+offset)*Math.sin(a),.59,(62+offset)*Math.cos(a),7,.12,.26,i%4?0x477994:0xf9ba63,a,0,true);
    box(x,h/2-1,z,7.7,h,8,black,a);
    if(h>13){
      cylinder(x,h+.75,z,.12,4,steel);
      cylinder(x,h+2.82,z,.15,.33,0xff4931,0,0,true);
    }
    for(let j=0;j<Math.floor(h)*2;j++){
      const dx=(j%5-2)*1.17;
      if(random()>.72)continue;
      box(x+dx*Math.cos(a)-Math.sin(a)*4.1,1+Math.floor(j/5)*2,z-dx*Math.sin(a)-Math.cos(a)*4.1,
        .7,.26,.11,random()<.3?0xf59753:0x448199,a,0,true);
    }
  }
  const {boat:launch,lights}=rescueLaunch(scene);
  function sail(time,m){
    lights(time);
    launch.visible=m?.wave===3&&m.active;
    if(!launch.visible){water.update(time,null);return;}
    const a=Math.max(0,Math.min(1,(m.elapsed/m.duration-.46)/.54));
    const f=a*a*(3-2*a),remaining=1-f;
    const x=berth.x-25*remaining,z=berth.z-21*remaining**3;
    const slope=63*remaining**2;
    const speed=m.device?.hp===0?0:Math.hypot(25,slope)*6*a*(1-a)/(.54*m.duration);
    water.update(time,launch,x,z,-Math.atan2(slope,25),speed);
  }
  const hull=launch.children.filter(o=>o.isMesh),test=new Raycaster();
  function waterShot(ray,reach,time){
    const p=waterStrike(ray,reach,time);
    if(!p)return;
    if(launch.visible){
      test.ray.copy(ray);test.far=ray.origin.distanceTo(p);
      if(test.intersectObjects(hull,false).length)return;
    }
    water.disturb(p.x,p.z,time,.46);
  }
  return Object.assign(sail,{launch,lights,water,waterShot});
}
