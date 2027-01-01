import {write} from '../ui/hud.js';
import {keyLabel} from '../core/controls.js';
import {bindCase,taps} from '../modes/pvp/case-motion.js';
import {makeDefuser} from '../modes/pvp/defuser.js';
import * as T from 'three';
import {distance} from './arena.js';
import {plantTime,defuseTime} from '../modes/pvp/objective.js';

function panel(width,height,pixels=512) {
  const canvas=document.createElement('canvas');
  canvas.width=pixels;
  canvas.height=Math.round(pixels*height/width);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  const mesh=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map,transparent:true}));
  return {mesh,map,ctx:canvas.getContext('2d')};
}

// Keep the horizon in the scene background so remote cameras and vision effects
// can replace it. A wrapped cloud layer avoids a seam when looking down Main.
function dockSky() {
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=512;
  const ctx=canvas.getContext('2d'),gradient=ctx.createLinearGradient(0,0,0,269);
  gradient.addColorStop(0,'#3976a3');
  gradient.addColorStop(.53,'#6aaed4');
  gradient.addColorStop(.93,'#d0e0e5');
  gradient.addColorStop(1,'#c6d7df');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,1024,512);
  let seed=701;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<21;i++) {
    const x=random()*1024,y=124+random()*116,r=14+random()*41;
    for(let j=0;j<15;j++) {
      const u=x+(random()-.5)*r*2.1,v=y-r*random()*.32;
      const scale=r*(.09+random()*.39);
      ctx.fillStyle='rgba(255,250,237,.095)';
      for(const wrap of [-1024,0,1024]) {
        ctx.beginPath();ctx.ellipse(u+wrap,v,scale*1.36,scale*.46,0,0,2*Math.PI);ctx.fill();
      }
    }
  }
  const sky=new T.CanvasTexture(canvas);
  sky.colorSpace=T.SRGBColorSpace;
  sky.mapping=T.EquirectangularReflectionMapping;
  return sky;
}

export function dockLighting(world,sky,sun) {
  world.background=dockSky();
  world.fog=new T.Fog(0xcbdce3,23,83);
  sky.color.setHex(0xe5f4ff);sky.groundColor.setHex(0xd4d2c8);sky.intensity=1.92;
  sun.position.set(-26,32,-14);
  sun.color.setHex(0xffdfb6);sun.intensity=2.62;
  // The two inner light bars under the customs canopy soften the transition
  // from daylight. Their falloff stays inside the warehouse.
  for(const z of [-14,-4]) {
    const light=new T.PointLight(0xffebce,24,9.6,1.6);
    light.position.set(-19,8.08,z);
    world.add(light);
  }
}

export function signs(world,layout) {
  const a='#ffcb5a',b='#76f5df',cream='#fff1cf',ink='#0e2631';
  function plate(x,y,z,w,h,angle,paint,floor=false) {
    const {mesh,ctx,map}=panel(w,h,w>6?1024:512);
    map.anisotropy=4;
    const {width,height}=ctx.canvas;
    // Work in units of panel height, so the bolts and insets stay round.
    ctx.scale(height/100,height/100);
    const span=width*100/height;
    const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h);};
    function text(value,x,y,size,color,max) {
      ctx.font='800 '+size+'px "Be Vietnam", sans-serif';
      ctx.textAlign='center';ctx.fillStyle=color;
      ctx.fillText(value,x,y,max);
    }
    if(!floor) {
      rect(0,0,span,100,'#132127');
      rect(1,1,span-2,96,'#87969a');
      rect(2,2,span-4,93,ink);
      for(const x of [6,span-6]) for(const y of [7,91]) {
        ctx.beginPath();ctx.arc(x,y,1.5,0,Math.PI*2);ctx.fillStyle='#b5bbb7';ctx.fill();
      }
      mesh.material.transparent=false;
    }
    paint(span,rect,text);
    mesh.rotation.y=angle;
    if(floor) mesh.rotateX(-Math.PI/2);
    mesh.position.set(x,y,z);
    world.add(mesh);
  }
  function route(x,y,z,w,h,title,back=false) {
    plate(x,y,z,w,h,back?0:Math.PI,(s,rect,text)=>{
      const n=s*.24;
      for(const [i,c,label] of [[0,back?b:a,back?'← B':'← A'],[s-n,back?a:b,back?'A →':'B →']]) {
        rect(i+11,10,n-22,78,c);text(label,i+n/2,68,54,ink,n-34);
      }
      if(title) text(title,s/2,69,51,cream,s-2*n-14);
    });
  }
  function bay(id,caption,x,y,z,w,h,angle=Math.PI) {
    const c=id==='A'?a:b;
    plate(x,y,z,w,h,angle,(s,rect,text)=>{
      const size=caption?81:s-22;
      rect(11,10,size,78,c);
      text(id,11+size/2,76,74,ink,size-12);
      if(!caption) return;
      const centre=(s+size+11)/2,span=s-size-45;
      text(caption,centre,64,51,cream,span);
      rect(centre-span/2,75,span,4,c);
    });
  }
  route(-.5,3.2,-28.18,6.5,1.02,'MID ↑');
  route(-1.1,3.28,33.18,10.1,1.13,'QUAI   07',true);
  route(.45,4.3,7.51,8.1,1.74,'QUAI 07');
  route(.5,3.28,-1.58,4.5,.87,'MID');
  bay('A','RAIL',17,4.06,-21.67,5.1,1.16);
  bay('B','DOUANE',-20.5,3.47,-20.19,5.85,1.12);
  bay('A','',19.45,3.62,5.82,2.01,2.07);
  bay('B','',-22.55,3.34,6.91,1.71,1.75);
  bay('A','01   /   RAIL',18.65,2.48,20.52,5.1,1.66);
  bay('B','02   /   DOUANE',-20.3,3.6,22.12,5.8,1.59);
  bay('A','RAIL  ↑',18.65,2.38,23.63,4.6,1.37,0);
  bay('B','DOUANE  ↑',-20.3,3.6,25.18,5.3,1.59,0);
  bay('A','←  RAIL',17.13,3.36,3.77,3.94,1.06,Math.PI/2);
  bay('B','DOUANE  →',-18.14,3.78,-.05,4.43,1.12,-Math.PI/2);
  bay('B','02  →',-16.14,3.67,5.35,3.56,1.05,-Math.PI/2);
  for(const {name,x,z} of layout.sites)
    plate(x,.047,z,3.64,3.64,Math.PI,(s,rect,text)=>{
      text(name,s/2,83,100,name==='A'?a:b,s*.86);
    },true);
}

export function createCase(world,asset,o,player,arena) {
  const device=asset.scene;
  const screen=panel(.22,.115,256);
  screen.mesh.position.set(0,.16,-.046);
  screen.mesh.rotation.x=-Math.PI/2;
  device.add(screen.mesh);
  const ring=new T.Mesh(new T.RingGeometry(.51,.56,48),new T.MeshBasicMaterial({color:0xffb42b}));
  ring.rotation.x=-Math.PI/2;
  world.add(device,ring);
  // One worker per bomb, with separate world and first-person render passes.
  const terminals=[makeDefuser(),makeDefuser()],links=new WeakMap(),socket=new T.Vector3();
  function connect(view,camera,viewCamera,pov,observer) {
    for(const tool of terminals) tool.hide();
    const actor=o.worker;
    if(!o.site || !actor?.hp || !actor.disarming) return;
    socket.set(o.position.x+.14,arena.ground(o.position.x,o.position.z)+.19,o.position.z+.08);
    const first=pov===actor;
    const binding=links.get(first && actor!==player?observer:actor)?.[Number(first)];
    if(!binding) return;
    const tool=terminals[Number(first)];
    binding.defuse(tool,o.progress-actor.disarming.start,o.progress);
    tool.connect(first?view:world,socket,first?camera:null,viewCamera);
  }
  function attach(p,...rigs) {
    const cases=rigs.map(rig=>bindCase(rig,device.clone()));
    const bindings=[];
    rigs.forEach((rig,i)=>bindings[Number(!rig.getObjectByName('WeaponMount'))]=cases[i]);
    links.set(p,bindings);
    p.showCase=active=>cases.forEach(c=>c.show(active));
    p.animateCase=(dt,actor=p)=>{
      if(actor.disarming) return;
      const t=o.worker===actor && !o.site?o.progress:0;
      for(const c of cases) c.update(dt,t);
    };
  }
  const el=id=>document.getElementById(id);
  let last;
  function update(solo,roundLabel,mission) {
    const carrying=o.carrier===player,working=o.worker===player;
    const count=taps.filter(at=>o.progress+1e-8>=at).length;
    const display=o.progress>=3.27?'OK':count?'•'.repeat(count):'SF 04';
    const value=o.site?o.winner===0?'SAFE':o.fuse.toFixed(1):display;
    if(last!==value) {
      const c=screen.ctx;
      c.fillStyle='#091f2b';c.fillRect(0,0,256,134);
      c.fillStyle=o.site?'#ff7345':'#61f8de';
      c.font='bold 70px "Be Vietnam", sans-serif';c.textAlign='center';c.fillText(value,128,92,240);
      screen.map.needsUpdate=true;
      last=value;
    }
    const {x,z}=o.position;
    device.visible=ring.visible=!o.carrier;
    const y=arena.ground(x,z);
    device.position.set(x,y+.055,z);
    ring.position.set(x,y+.06,z);
    ring.material.color.setHex(o.site?0xff3b25:0xffb42b);
    el('bombSlot').toggleAttribute('hidden',!carrying || player.motion.slot===4);
    write(el('clockLabel'),roundLabel??(o.site?'BOM  /  '+o.site.name:solo?'TẬP':'CÒN SỐNG'));
    const limit=o.site?defuseTime:plantTime;
    let text;
    if(mission) text=mission;
    else if(o.winner!==null) text=o.reason;
    else if(working) text=(o.site?'Đang gỡ':'Đang đặt')+'  ·  '+o.progress.toFixed(1)+' / '+limit+' s';
    else if(o.action(player)) text=o.site?'Giữ '+keyLabel('Digit4')+' để gỡ bom':'Giữ '+keyLabel('Digit4')+' để đặt bom tại '+o.siteAt(player).name;
    else if(o.site) text=(player.team?'Bảo vệ bom':'Gỡ bom')+' tại '+o.site.name+'  ·  '+distance(player,o.position).toFixed(1)+' m';
    else if(!player.team) text='Canh hai điểm A và B';
    else if(carrying) text='Đến A hoặc B rồi giữ '+keyLabel('Digit4')+' để đặt';
    else text=o.carrier?o.carrier.name+' đang giữ bom':'Chạy qua để nhặt bom  ·  '+distance(player,o.position).toFixed(1)+' m';
    write(el('mission'),text+(!mission && o.half && o.winner===null && !player.team?'  ·  Đã gỡ một nửa':''));
    el('work').toggleAttribute('hidden',!working);
    if(working) el('work').value=o.progress/limit;
    el('work').classList.toggle('defusing',!!o.site);
  }
  return {update,attach,connect,
    get groundCase() {return !o.carrier && !o.site && o.winner===null ? device : null;}
  };
}
