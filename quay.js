import {gates} from './rounds.js';
import * as T from 'three';
import {distance} from './arena.js?v=quay1';
import {plantTime,defuseTime} from './objective.js';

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
  label('← A    MID ↑    B →',0,1.6,-27.58,7.85,1.36,'#ffcf55');
  label('←  A       B  →',0,1.64,7.22,3.86,.87,'#ffcd45');
  label('←  B      MID      A  →',0,1.5,30.08,7.45,1.3,'#88e3ff',0);
  label('A   ←    MID    →   B',0,6.5,.865,10,1.36,'#ffcd45');
  label('B   ←    MID    →   A',0,6.5,1.935,10,1.36,'#ffcd45',0);
  for(const {x,z,name} of layout.sites) {
    const s=Math.sign(x),c=s>0?'#ffcb37':'#7bffff';
    label(name+'  LONG',s*10.8,2.1,-24.09,7.4,1.65,c);
    label(name+'  LONG',s*22,6.5,-6.14,6.4,1.12,c);
    label('LONG  '+name,s*22,6.5,-5.06,4.5,1.12,c,0);
    label(name,x,.049,z,3.4,3.4,c,Math.PI,true);
    label('SITE  '+name,18.8*s,1.49,22.92,6.4,1.6,c);
    label(name,13.08*s,1.7,15.1,2.13,2.2,c,s*Math.PI/2);
    label(name+'  /  79',18.8*s,1.4,26.28,5.8,1.5,c,0);
  }
}

function radar(canvas,o,player,roster,yaw,buying) {
  const ctx=canvas.getContext('2d'),s=player.team?-1:1;
  const [w,h]=o.layout.bounds;
  const scale=s*Math.min(canvas.width/(2*w+2),canvas.height/(2*h+2));
  ctx.resetTransform();
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.setTransform(scale,0,0,scale,canvas.width/2,canvas.height/2);
  ctx.fillStyle='#11222be6';
  ctx.fillRect(-w,-h,w*2,h*2);
  ctx.fillStyle='#65808b';
  for(const [x,z,w,d] of o.layout.walls) ctx.fillRect(x-w/2,z-d/2,w,d);
  if(buying) {
    ctx.fillStyle=player.team?'#ff9755':'#67f2ff';
    ctx.fillRect(-w,gates[player.team]-.35,w*2,.7);
  }
  for(const t of o.layout.sites) {
    ctx.fillStyle=t.name==='A'?'#ffbf50':'#6cecf1';
    ctx.fillRect(t.x-3,t.z-3,6,6);
    ctx.save();
    ctx.translate(t.x,t.z);ctx.scale(s,s);
    ctx.fillStyle='#082530';ctx.font='bold 5px "Be Vietnam", sans-serif';ctx.textAlign='center';
    ctx.fillText(t.name,0,1.8);
    ctx.restore();
  }
  for(const p of roster) if(p.team===player.team && p.hp && p!==player) {
    ctx.beginPath();
    ctx.fillStyle=p.team?'#ff585d':'#29cfff';
    ctx.arc(p.x,p.z,1.25,0,7);ctx.fill();
  }
  if(o.site || player.team===1) {
    const p=o.carrier||o.position;
    ctx.strokeStyle='#ffb532';ctx.lineWidth=.55;
    ctx.strokeRect(p.x-1.6,p.z-1.6,3.2,3.2);
  }
  if(!player.hp) return;
  ctx.translate(player.x,player.z);ctx.rotate(-yaw);ctx.scale(1.32,1.32);
  ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(0,-2);
  ctx.lineTo(1.42,1.46);ctx.lineTo(0,.85);ctx.lineTo(-1.42,1.46);ctx.fill();
}

export function createCase(world,asset,o,player,roster) {
  const device=asset.scene;
  const screen=panel(.22,.115,256);
  screen.mesh.position.set(0,.16,-.046);
  screen.mesh.rotation.x=-Math.PI/2;
  device.add(screen.mesh);
  const ring=new T.Mesh(new T.RingGeometry(.51,.56,48),new T.MeshBasicMaterial({color:0xffb42b}));
  ring.rotation.x=-Math.PI/2;
  const marker=panel(.84,.29);
  const ctx=marker.ctx;
  ctx.fillStyle='#ffb42b';ctx.fillRect(0,0,512,180);
  ctx.fillStyle='#122633';ctx.font='800 115px "Be Vietnam", sans-serif';ctx.textAlign='center';
  ctx.fillText('BOM',256,129,485);
  world.add(device,ring,marker.mesh);
  function attach(p,...rigs) {
    const cases=rigs.map(rig=>{
      const model=device.clone();
      model.position.set(.105,-.15,-.585);
      model.rotation.x=.94;
      model.scale.setScalar(.62);
      rig.getObjectByName('Presentation').add(model);
      return {model,pistol:rig.getObjectByName('USP')};
    });
    p.showCase=active=>{
      for(const {model,pistol} of cases) {
        model.visible=active;
        pistol.visible=!active;
      }
    };
    p.showCase(false);
  }
  const el=id=>document.getElementById(id);
  let last;
  function update(camera,yaw,solo,buying) {
    const carrying=o.carrier===player,working=o.worker===player;
    const value=o.site?o.winner===0?'SAFE':o.fuse.toFixed(1):'SF 04';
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
    device.position.set(x,.055,z);
    ring.position.set(x,.06,z);
    ring.material.color.setHex(o.site?0xff3b25:0xffb42b);
    marker.mesh.visible=!o.carrier && (o.site || player.team===1) && distance(player,o.position)>1.1;
    marker.mesh.position.set(x,.79,z);
    marker.mesh.quaternion.copy(camera.quaternion);
    radar(el('radar'),o,player,roster,yaw,buying);
    el('side').textContent=player.team?'ĐỎ  /  CÔNG':'XANH  /  THỦ';
    el('bombSlot').hidden=!carrying || player.motion.slot===4;
    el('clockLabel').textContent=o.site?'BOM  /  '+o.site.name:solo?'TẬP':'CÒN SỐNG';
    const limit=o.site?defuseTime:plantTime;
    let text;
    if(o.winner!==null) text=o.reason;
    else if(working) text=(o.site?'Đang gỡ':'Đang đặt')+'  ·  '+o.progress.toFixed(1)+' / '+limit+' s';
    else if(o.action(player)) text=o.site?'Giữ 4 để gỡ bom':'Giữ 4 để đặt bom tại '+o.siteAt(player).name;
    else if(o.site) text=(player.team?'Bảo vệ bom':'Gỡ bom')+' tại '+o.site.name+'  ·  '+distance(player,o.position).toFixed(1)+' m';
    else if(!player.team) text='Canh hai điểm A và B';
    else if(carrying) text='Đến A hoặc B rồi giữ 4 để đặt';
    else text=o.carrier?o.carrier.name+' đang giữ bom':'Chạy qua để nhặt bom  ·  '+distance(player,o.position).toFixed(1)+' m';
    el('mission').textContent=text+(o.half && o.winner===null && !player.team?'  ·  Đã gỡ một nửa':'');
    el('work').hidden=!working;
    el('work').value=o.progress/limit;
    el('work').classList.toggle('defusing',!!o.site);
  }
  return {update,attach};
}
