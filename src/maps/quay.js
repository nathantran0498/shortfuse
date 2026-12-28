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

export function signs(world,layout) {
  function label(text,x,y,z,w,h,color,angle=Math.PI,floor=false) {
    const {mesh,ctx}=panel(w,h);
    const {width,height}=ctx.canvas;
    if(!floor) {
      ctx.fillStyle='#102632';
      ctx.fillRect(0,0,width,height);
      ctx.fillStyle=color;
      ctx.fillRect(0,height*.91,width,height*.09);
    }
    ctx.textAlign='center';
    ctx.fillStyle=color;
    ctx.font='800 '+height*(floor?.98:.78)+'px "Be Vietnam", sans-serif';
    ctx.fillText(text,width/2,height*.76,width*.92);
    mesh.rotation.y=angle;
    if(floor) mesh.rotateX(-Math.PI/2);
    mesh.position.set(x,y,z);
    world.add(mesh);
  }
  const a='#ffca56',b='#73f7e4';
  // World +X is left when approaching the sites from the freight entrance.
  label('← A    MID ↑    B →',-.5,3.12,-28.18,6.5,1.02,a);
  label('← B      QUAI  07      A →',-1.1,3.28,33.18,10.1,1.13,b,0);
  label('← A    07    B →',.45,4.3,7.51,8.1,1.74,'#ffe4bc');
  label('← A       B →',.5,3.28,-1.58,4.5,.87,'#f2e8c9');
  label('A   /   RAIL',17,4.06,-21.67,5.1,1.16,a);
  label('B   /   DOUANE',-20.5,3.38,-20.19,5.85,1.12,b);
  label('A',19.45,3.62,5.82,2.01,2.07,a);
  label('B',-22.55,3.34,6.91,1.71,1.75,b);
  label('A    01',18.65,2.5,20.52,5.1,1.66,a);
  label('B    02',-20.3,3.33,22.12,5.8,1.77,b);
  label('A   ↑',18.65,2.38,23.63,4.6,1.37,a,0);
  label('B   ↑',-20.3,3.33,25.03,5.3,1.7,b,0);
  for(const {name,x,z} of layout.sites)
    label(name,x,.047,z,3.64,3.64,name==='A'?a:b,Math.PI,true);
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
  function update(solo) {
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
    el('bombSlot').hidden=!carrying || player.motion.slot===4;
    el('clockLabel').textContent=o.site?'BOM  /  '+o.site.name:solo?'TẬP':'CÒN SỐNG';
    const limit=o.site?defuseTime:plantTime;
    let text;
    if(o.winner!==null) text=o.reason;
    else if(working) text=(o.site?'Đang gỡ':'Đang đặt')+'  ·  '+o.progress.toFixed(1)+' / '+limit+' s';
    else if(o.action(player)) text=o.site?'Giữ '+keyLabel('Digit4')+' để gỡ bom':'Giữ '+keyLabel('Digit4')+' để đặt bom tại '+o.siteAt(player).name;
    else if(o.site) text=(player.team?'Bảo vệ bom':'Gỡ bom')+' tại '+o.site.name+'  ·  '+distance(player,o.position).toFixed(1)+' m';
    else if(!player.team) text='Canh hai điểm A và B';
    else if(carrying) text='Đến A hoặc B rồi giữ '+keyLabel('Digit4')+' để đặt';
    else text=o.carrier?o.carrier.name+' đang giữ bom':'Chạy qua để nhặt bom  ·  '+distance(player,o.position).toFixed(1)+' m';
    el('mission').textContent=text+(o.half && o.winner===null && !player.team?'  ·  Đã gỡ một nửa':'');
    el('work').hidden=!working;
    el('work').value=o.progress/limit;
    el('work').classList.toggle('defusing',!!o.site);
  }
  return {update,attach,connect,
    get groundCase() {return !o.carrier && !o.site && o.winner===null ? device : null;}
  };
}
