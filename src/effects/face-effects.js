import {flashColors} from './flash.js';
import {CanvasTexture,Sprite,SpriteMaterial,Vector3,SRGBColorSpace,LinearFilter} from '../../vendor/three.module.min.js';

// Each state occupies a distinct part of the head so e.g. Speare's two
// simultaneous penalties remain readable. The texture is local to the actor.
export function faceMask({hp,kit:k}) {
  if(!hp) return 0;
  return (k.flash?1:0)|(k.stun?2:0)|(k.deaf?4:0)|(k.nearsight||k.cyclone||k.wildSight?8:0)|
    (k.boost && !k.regen && hp<100?16:0)|(k.haste || k.dash?32:0)|
    (k.intoxicated?64:0)|(k.paranoia?128:0)|(k.jammed?256:0);
}

export function paintFace(ctx,mask,t,source) {
  const tau=2*Math.PI;
  ctx.clearRect(0,0,256,256);
  ctx.save();
  ctx.translate(128,128);
  ctx.lineCap=ctx.lineJoin='round';
  function ink(color,width=5) {
    ctx.strokeStyle=ctx.shadowColor=color;
    ctx.shadowBlur=9;
    ctx.lineWidth=width;
    ctx.fillStyle='#fff';
  }
  function path(...p) {
    ctx.beginPath();
    for(let i=0;i<p.length;i+=2) ctx.lineTo(p[i],p[i+1]);
    ctx.stroke();
  }
  function star(x,y,r,n) {
    ctx.beginPath();
    for(let i=0;i<2*n;i++){
      const a=i*Math.PI/n,d=i%2?r*.32:r;
      ctx.lineTo(x+d*Math.sin(a),y-d*Math.cos(a));
    }
    ctx.closePath();ctx.stroke();ctx.fill();
  }
  if(mask&8) {
    ink('#c16aff',7);
    ctx.beginPath();ctx.ellipse(0,0,49,18,0,0,tau);
    ctx.fillStyle='rgba(43,5,80,.82)';ctx.fill();ctx.stroke();
    ink('#eee1ff',4);
    ctx.beginPath();ctx.arc(0,0,11+3*Math.sin(t*6),0,tau);ctx.stroke();
    path(-18,18,18,-18);
  }
  if((mask&1) && source==='atomizer') {
    ctx.fillStyle='#ffa6cbee';
    for(let i=0;i<12;i++) {
      ctx.beginPath();
      ctx.arc(Math.sin(i*2.4)*i*8,Math.cos(i*2.4)*i*5+8*Math.sin(t+i),50-i*3,0,tau);
      ctx.fill();
    }
    ink('#ffdeed',7);path(-33,-9,-22,-23,-11,-26);
  } else if(mask&1) {
    ctx.save();
    ctx.translate(0,5);
    ctx.scale(1,1.13);
    const flare=ctx.createRadialGradient(0,0,0,0,0,119+4*Math.sin(t*13));
    flare.addColorStop(0,'#ffffff');
    flare.addColorStop(.42,'#fffffa');
    const palette=flashColors[source]||flashColors.atomizer;
    flare.addColorStop(.61,palette.core+'f5');
    flare.addColorStop(.77,palette.rim+'99');
    flare.addColorStop(1,palette.edge+'00');
    ctx.fillStyle=flare;ctx.fillRect(-128,-128,256,256);
    ctx.globalCompositeOperation='lighter';
    ctx.scale(1,.052);
    ctx.fillStyle=flare;ctx.fillRect(-128,-128,256,256);
    ctx.restore();
  }
  if(mask&128) {
    ink('#fe65ac',6);
    for(const s of [-1,1]) path(49*s,-22,68*s,-39,63*s,-11,76*s,-6);
  }
  if(mask&64) {
    ink('#ff8bbb',5);
    for(const x of [-28,0,28]) {
      ctx.beginPath();
      for(let i=0;i<45;i++) ctx.lineTo(x+5*Math.sin(i*.14+t*4+x),94-i);
      ctx.stroke();
    }
  }
  if(mask&256) {
    ink('#9ce9ff',5);
    for(const s of [-1,1]) path(76*s,21,91*s,10,81*s,39,101*s,27);
  }
  if(mask&2) {
    ink('#ffad17',4);
    ctx.beginPath();ctx.ellipse(0,-76,66,13,-.14,0,tau);ctx.stroke();
    for(let i=0;i<3;i++){
      const a=t*4+i*tau/3;
      star(66*Math.cos(a),-76+13*Math.sin(a)-8*Math.cos(a),12,5);
    }
  }
  for(const s of [-1,1]) {
    ctx.save();ctx.scale(s,1);
    if(mask&4) {
      ink('#ff4056',6);
      for(const r of [24,37]) {
        ctx.beginPath();ctx.arc(40,2,r+2*Math.sin(t*8),-.79,.79);ctx.stroke();
      }
      path(54,22,86,-19);
    }
    if(mask&16) {
      ink('#30ff83',8);
      const u=(t*1.4+(s+1)*.25)%1,y=74-u*58;
      ctx.globalAlpha=Math.min(1,5*(1-u));
      path(43,y,65,y);path(54,y-11,54,y+11);
      ctx.globalAlpha=1;
    }
    if(mask&32) {
      ink('#40ffe2',6);
      const x=56+(t*45)%16;
      for(const i of [0,16]) path(x+i+12,30,x+i,42,x+i+12,54);
    }
    ctx.restore();
  }
  ctx.restore();
}

function makeBadge(world,p) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;
  map.generateMipmaps=false;map.minFilter=LinearFilter;
  const sprite=new Sprite(new SpriteMaterial({map,depthTest:true,depthWrite:false,toneMapped:false}));
  world.add(sprite);
  return {sprite,ctx:canvas.getContext('2d'),head:(p.model.scene.userData.deform?.root.getObjectByName('Head')??p.model.scene.getObjectByName('Head')),point:new Vector3()};
}

export function faceEffects(world) {
  const badges=new WeakMap(),flashes=new WeakMap(),offset=new Vector3(),front=new Vector3();
  let time=0;
  function show(cache,p,mask,camera,skills,pov) {
    let badge=cache.get(p);
    if(!badge) cache.set(p,badge=makeBadge(world,p));
    const {sprite,head,point}=badge;
    const flash=mask===1;
    if(head) {
      head.getWorldPosition(point);
      point.y+=flash?.046:.083;
    } else point.set(p.x,(p.ground||0)+p.height+1.68-.44*p.duck,p.z);
    // Anchor the flare in front of the face. The head should occlude it from behind.
    if(flash) {
      front.set(0,0,-1).transformDirection((p.group??p.model.scene).matrixWorld);
      point.addScaledVector(front,.144);
    }
    if(skills.blocked(camera.position,point,pov) || skills.covered(camera.position,point)) return;
    offset.subVectors(camera.position,point);
    const d=offset.length();
    if(d<.36) return;
    sprite.visible=true;
    sprite.position.copy(point).addScaledVector(offset,(flash?.012:.21)/d);
    sprite.scale.setScalar(flash?.30:Math.min(.86,.422+d*.011));
    const frame=Math.floor(time*24);
    if(badge.frame===frame && badge.mask===mask) return;
    badge.frame=frame;badge.mask=mask;
    paintFace(badge.ctx,mask,time,p.kit.flashSource);
    sprite.material.map.needsUpdate=true;
  }
  return (roster,pov,camera,dt,skills,buying)=>{
    time+=dt;
    for(const p of roster) {
      const badge=badges.get(p),flash=flashes.get(p);
      if(badge) badge.sprite.visible=false;
      if(flash) flash.sprite.visible=false;
      if(buying || p===pov) continue;
      // While spectating, the local player is still in the roster without a bot group.
      const mask=faceMask(p);
      if(!mask || p.group?.visible===false || !p.model.scene.visible) continue;
      if(mask&1) show(flashes,p,1,camera,skills,pov);
      if(p.team!==pov.team && (mask&~1)) show(badges,p,mask&~1,camera,skills,pov);
    }
  };
}
