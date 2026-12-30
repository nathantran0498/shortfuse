import * as T from 'three';
import {scenery,paint} from './scenario-scenery.js';
import {pickupOutline} from '../../effects/pickup-outline.js';
import {finishes} from './station-materials.js';
import {railway} from './station-train.js';
import {courier} from './station-drone.js';
import {hall,gates,serviceRooms,transfer} from './station-layout.js';

const dark=0x101c29,iron=0x324556,brass=0xffb747,ice=0x97fcff,mint=0x4dfad1,
  red=0xff4932,teal=0x067f82,white=0xe3e2d6,sides=[-1,1];
function part(parent,x,y,z,w,h,d,color,lit=false){
  const m=new T.Mesh(new T.BoxGeometry(w,h,d),lit?new T.MeshBasicMaterial({color}):new T.MeshLambertMaterial({color}));
  m.position.set(x,y,z);parent.add(m);return m;
}
function group(parent,x,y,z){
  const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g;
}
function stripe(kit,x,y,z,w,h,d,col){
  kit.box(x,y,z,w,h,d,col,0,0,true);
}

// Custom floor and cable ducts keep the old electrical tracks inside the hall.
function annexes(scene,kit){
  const {box,sign,light,cylinder}=kit;
  function room(x,z,w,d,title,accent){
    const map=paint(1024,1024,(c,W,H)=>{
      c.scale(W/w,H/d);
      c.fillStyle='#131f2d';c.fillRect(0,0,w,d);
      for(let i=0;i<w;i++)for(let j=0;j<d;j++){
        c.fillStyle=(i+j)%3?'#354859':'#314455';c.fillRect(i+.01,j+.01,.977,.977);
        c.fillStyle='#182c3d';c.fillRect(i+.07,j+.08,.05,.05);
      }
      c.strokeStyle=accent;c.lineWidth=.1;c.strokeRect(.6,.6,w-1.2,d-1.2);
      c.font='900 1px sans-serif';c.textAlign='center';c.fillStyle=accent;
      c.fillText(title,w/2,d*.69,w*.65);
      c.fillStyle='#9cc0cf88';
      for(let i=1;i<w-1;i+=.34)c.fillRect(i,d-1.08,.08,.21);
      for(const [u,v] of [[0,0],[w,d]]){
        const g=c.createRadialGradient(u,v,0,u,v,d*.79);g.addColorStop(0,'#050e1bba');g.addColorStop(1,'#050e1b00');
        c.fillStyle=g;c.fillRect(0,0,w,d);
      }
    });
    const floor=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map}));
    floor.position.set(x,0,z);floor.rotation.x=-Math.PI/2;scene.add(floor);
    box(x,6.62,z,w,.44,d,dark);
    for(let i=-w/2+.65;i<w/2;i+=1.4)box(x+i,6.31,z,.12,.18,d,iron);
    for(const k of sides){
      box(x+k*w*.28,6.1,z,.51,.28,d,iron);
      for(let j=-d/2+1.5;j<d/2;j+=3)stripe(kit,x+k*w*.28,5.93,z+j,.23,.07,2.43,ice);
    }
  }
  for(const k of sides){
    room(k*22.5,0,13,10,k<0?'A   /   WEST':'B   /   EAST',k<0?'#fbc476':'#67f9e1');
    for(const j of sides){
      box(k*22.5,3.2,5.12*j,13,6.4,.24,iron);
      box(k*16.13,3.2,4*j,.26,6.4,2,iron);
      for(let i=0;i<4;i++)box(k*22.5,3.68+i*.29,j*4.83,13,.13,.22,i===1?brass:dark);
      for(let i=0;i<11;i++)box((16.58+i*1.16)*k,2.9,4.97*j,.05,5.8,.06,0x566e7d);
      for(const y of [.2,2.68,5.2])box(22.5*k,y,4.91*j,13,.17,.09,teal);
    }
    box(29.1*k,3.2,0,.2,6.4,10,dark);
    box(k*28.91,1.92,0,.1,3.84,4,0x03080d);
    for(const j of sides)stripe(kit,k*28.77,1.92,j*2,.1,3.84,.09,red);
    sign(k*28.8,4.22,0,-k*Math.PI/2,3,.62,'DANGER','#9b301b','#ffe7c8');
  }
  room(0,-32,32,16,'02    •    GREENHOUSE','#84eedd');
  box(0,3.2,-40.1,32,6.4,.2,iron);
  for(const k of sides){
    box(16.1*k,3.2,-32,.2,6.4,16,iron);
    box(4.5,3.2,-32+5.5*k,.22,6.4,5,iron);
    for(let i=0;i<8;i++)box(4.37,1.5+i*.38,-32+5.5*k,.11,.13,5,dark);
    stripe(kit,4.35,1,-32+5.5*k,.11,.1,5,brass);
  }
  for(const [x,z,r] of [[0,-39.92,0],[-14,-39.92,0],[-15.92,-30,Math.PI/2]]){
    box(x,1.86,z,3.65,3.72,.08,0x05070f,r);
    for(const a of sides)box(x+1.8*a*Math.cos(r),1.86,z-1.8*a*Math.sin(r),.1,3.72,.13,red,r,0,true);
    light(x,3.8,z,red,3);
  }
  sign(-6.4,4.47,-39.85,0,8.7,1.28,'NORTH   /   02','#05383c','#95fff0');
  sign(4.32,4.74,-32,-Math.PI/2,5,1.23,'02    GREENHOUSE','#ffb743','#101d2b');
  // A recessed track behind the stop line. The central opening frames the arriving car.
  box(11.96,.015,-32,8,.03,16,dark);
  for(let i=0;i<25;i++)box(9.89,.075,-39.6+i*.64,3.65,.1,.19,iron);
  for(const x of [9.03,10.75])box(x,.16,-32,.14,.13,16,0x889ba9);
  stripe(kit,7.76,.017,-32,.19,.023,16,brass);
  for(let i=0;i<53;i++)box(7.39,.02,-39.72+i*.3,.24,.02,.09,white);
  box(9.89,2.22,-39.77,4.8,4.44,.18,0x020811);
  for(const k of sides)stripe(kit,9.89+k*2.4,2.22,-39.64,.06,4.44,.05,ice);
  for(const [x,z,w,d,h,kind] of [...serviceRooms,...transfer]){
    if(kind==='power'||kind==='panel')continue;
    box(x,h/2,z,w,h,d,iron);
    for(const y of [.13,h*.88])box(x,y,z,w+.03,.15,d+.03,kind==='column'?teal:brass);
    if(kind==='column')continue;
    for(const k of sides){
      for(let i=0;i<5;i++)box(x,h*.59+i*.05,z+k*d*.5,w*.8,.025,.06,dark);
      box(x+k*w*.38,h*.5,z,.11,h,d+.04,dark);
    }
  }
  // Overhead busbars connect both substations across the concourse.
  for(const k of sides)cylinder(0,5.29,k*.31,.085,56,k<0?teal:brass,0,Math.PI/2);
  for(let i=0;i<22;i++){
    const z=12.5-2*i;
    for(const k of sides)box(k*.22,.02,z,.16,.018,.6,0x59dbdc,k*.72,0,true);
  }
  cylinder(0,.035,-32,1.36,.07,dark);
  cylinder(0,.08,-32,1.1,.035,mint,0,0,true);
  cylinder(0,.12,-32,.97,.06,iron);
  for(const k of sides)box(k*.38,.16,-32,.16,.03,1,brass);
}

function shutters(scene,kit){
  const names=['A   /   WEST','B   /   EAST','NORTH   /   02','02   /   EXPRESS'];
  const doors=gates.map(([x,z,w,d],i)=>{
    const a=i===0?Math.PI/2:i===2?0:-Math.PI/2,width=Math.max(w,d);
    const door=group(scene,x,0,z);door.rotation.y=a;
    const metal=scenery(door);
    metal.box(0,2.23,0,width,4.46,.19,dark);
    for(let j=0;j<19;j++)metal.box(0,.13+j*.234,0,width,.198,.22,j===6||j===7?teal:iron);
    for(const k of sides){
      stripe(metal,(width*.5-.2)*k,2.2,0,.075,4.4,.25,red);
      for(let j=0;j<11;j++)metal.box((j-5)*.32,.49,k*.115,.16,.41,.02,brass,0,-.45);
    }
    metal.sign(0,2.45,.128,0,3.2,.74,'LOCKED   /   0'+[2,2,3,4][i],'#78271b','#fff2d7');
    metal.finish();
    kit.box(x,5.42,z,width,1.96,.22,iron,a);
    kit.sign(x+Math.sin(a)*.17,5.27,z+Math.cos(a)*.17,a,width*.75,.98,names[i],'#023537','#b4fff5');
    const status=part(scene,x,4.46,z,width,.1,.31,red,true);status.rotation.y=a;
    return {door,status,unlock:[1,1,2,3][i]};
  });
  return wave=>{
    for(const {door,status,unlock} of doors){
      door.visible=wave<unlock;
      status.material.color.set(door.visible?red:mint);
    }
  };
}

function controls(scene,kit){
  const {box,sign}=kit;
  const badge=part(scene,-6,1.54,-8.65,.46,.64,.05,brass,true);
  const pulse=pickupOutline(badge);
  part(badge,0,0,.032,.392,.562,.02,dark);
  part(badge,0,.17,.046,.36,.082,.01,ice,true);
  part(badge,-.08,-.024,.046,.13,.196,.01,white);
  for(let i=0;i<4;i++)part(badge,.09,.032-i*.04,.046,.14,.018,.01,brass,true);
  part(badge,0,-.195,.046,.31,.05,.01,white,true);
  const reader=part(scene,6,1.54,8.71,.64,.72,.16,dark);
  part(reader,0,.04,-.1,.48,.32,.08,teal);
  const scan=part(reader,0,.05,-.16,.4,.042,.05,brass,true);
  sign(6,1.34,8.59,Math.PI,.52,.13,'SCAN','#041525','#64ffdc');
  const controls=serviceRooms.filter(q=>q[5]==='power').map(([x,z,w,d,h],i)=>{
    const face=z+d*.5;
    box(x,h/2,z,w,h,d,dark);
    for(let j=0;j<3;j++){
      const u=x+(j-1)*.99;
      box(u,1.34,face,.95,2.22,.04,iron);
      for(let k=0;k<5;k++)box(u,.43+k*.068,face+.04,.7,.028,.04,dark);
      if(j===1)continue;
      for(let k=0;k<4;k++){
        box(u,1.21+k*.28,face+.04,.6,.19,.08,dark);
        stripe(kit,u-.21,1.21+k*.28,face+.09,.08,.08,.02,k%2?mint:brass);
      }
    }
    sign(x,2.18,face+.06,0,1.29,.46,i?'B  /  EAST':'A  /  WEST','#132335','#fff1be');
    box(x,1.45,face+.035,.64,.86,.1,0x0b151d);
    const lever=group(scene,x,1.45,face+.12);
    for(const j of sides)part(lever,j*.18,0,.18,.054,.08,.38,white);
    part(lever,0,0,.36,.54,.124,.13,red);
    const bar=part(scene,x,2.73,z,3.23,.128,1.44,brass,true);
    return {bar,lever};
  });
  box(-5.9,.67,-35.3,2.45,1.34,1.15,iron);
  box(-5.9,1.21,-35.3,2.48,.12,1.16,brass);
  sign(-5.9,1.07,-34.71,0,1.75,.29,'DISPATCH    •    02','#0a1725','#e7ffdb');
  for(const k of sides)for(let j=0;j<4;j++)stripe(kit,-5.9+k*(.52+j*.163),1.36,-35.17,.09,.05,.14,j===2?brass:mint);
  const button=part(scene,-5.9,1.44,-35.17,.59,.2,.48,brass,true);
  return (t,m)=>{
    badge.visible=m.wave===0&&!m.pass;
    if(badge.visible){badge.position.y=1.62+Math.sin(t*2.65)*.05;pulse(t);}
    scan.material.color.set(m.wave===0&&!m.done?brass:mint);
    for(const [i,{bar,lever}] of controls.entries()){
      const q=m.switches[i],f=m.wave>=2?1:q.held/q.seconds;
      bar.material.color.set(f===1?mint:brass);
      lever.rotation.x=.9-f*1.8;
    }
    button.material.color.set(m.wave===3&&m.active?mint:brass);
  };
}

export function stationEquipment(scene,kit){
  annexes(scene,kit);
  const mats=finishes();
  const doors=shutters(scene,kit),work=controls(scene,kit),drone=courier(scene,mats),train=railway(scene,mats,hall,kit);
  return (time,mission)=>{
    if(!mission)return;
    doors(mission.wave);work(time,mission);drone(time,mission);train(time,mission);
  };
}
