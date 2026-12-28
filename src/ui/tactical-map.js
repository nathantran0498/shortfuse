import * as T from '../../vendor/three.module.min.js';
import {metre,bastionRange,radii,inCastRange} from '../agents/skills.js';

// Same heading as the minimap. Keep queued casts in world space and
// invert the view rotation for both mouse modes, including between clicks.
export const mapRadius=360;
export function projection(player) {
  const scale=mapRadius/(bastionRange*metre);
  const heading=player.lookYaw??(player.team?Math.PI:0);
  const c=Math.cos(heading),s=Math.sin(heading);
  return {
    scale,heading,
    screen(p) {
      const x=(p.x-player.x)*scale,z=(p.z-player.z)*scale;
      return {x:c*x-s*z,y:s*x+c*z};
    },
    world:(u,v)=>({x:player.x+(c*u+s*v)/scale,z:player.z+(-s*u+c*v)/scale})
  };
}

const cyan='#79ffec',gold='#ffce76';
export function tacticalMap(display,layout,player,roster,hands,viewCamera,arena,viewport=window) {
  const ctx=display.getContext('2d'),origin=new T.Vector3();
  let wrist;
  const [w,h]=layout.bounds;
  const geometry=active=>{
    const w=viewport.clientWidth||innerWidth,h=viewport.clientHeight||innerHeight;
    return {w,h,x:w*.5,y:h*.45,k:Math.min(w*(active.kind==='coldSmoke' ? .95 : .62),h*.765)/860};
  };
  function cursor(a,dx,dy,e) {
    const {x,y,k}=geometry(a);
    if(document.pointerLockElement) {
      a.x+=dx/k;a.y+=dy/k;
      const n=Math.max(1,Math.hypot(a.x,a.y)/395);
      a.x/=n;a.y/=n;
    } else {
      a.x=(e.clientX-x)/k;a.y=(e.clientY-y)/k;
    }
    return projection(player).world(a.x,a.y);
  }
  function begin(a) {
    // Practice can swap the active sleeves without rebuilding the tactical map.
    wrist=hands.getObjectByName('WristProjector');
    Object.assign(a,projection(player).screen(player));
    a.opened=performance.now();
  }
  function draw(active) {
    const {x,y,k,w:vw,h:vh}=geometry(active),pixel=Math.min(devicePixelRatio,1.5);
    const width=Math.round(vw*pixel),height=Math.round(vh*pixel);
    if(display.width!==width||display.height!==height) {
      display.width=width;display.height=height;
    }
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,width,height);
    ctx.scale(pixel,pixel);
    const smoke=active.key==='E',accent=smoke?cyan:'#ff996b';
    const map=projection(player),{scale,screen}=map;
    const self=screen(player),range=mapRadius,radius=(active.kind==='coldSmoke'?radii.coldSmoke:smoke?radii.smoke:radii.barrage)*metre*scale;
    const t=T.MathUtils.smoothstep(performance.now()-active.opened,0,320);
    const source={x:x*.65,y:vh*.86};
    // The view model is drawn in a separate camera pass.
    if(active.kind==='coldSmoke') {source.x=x;source.y=vh*.78;}
    else if(wrist && !player.model.scene.visible) {
      wrist.getWorldPosition(origin).project(viewCamera);
      source.x=(origin.x+1)*innerWidth*.5;source.y=(1-origin.y)*innerHeight*.5;
    }
    function disk(x,y,r,c,fill=false,lw=2) {
      ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);
      ctx.strokeStyle=ctx.fillStyle=c;ctx.lineWidth=lw;
      if(fill) ctx.fill();else ctx.stroke();
    }
    function label(text,x,y,size,color) {
      ctx.fillStyle=color;ctx.font='800 '+size+'px "Be Vietnam",sans-serif';
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,x,y);
    }
    const px=source.x,py=source.y;
    const beam=ctx.createLinearGradient(px,py,x,y);
    beam.addColorStop(0,'#b0ffffd9');beam.addColorStop(.2,'#25efea54');beam.addColorStop(1,'#16cddd00');
    ctx.fillStyle=beam;ctx.beginPath();ctx.moveTo(px,py);
    ctx.lineTo(x-337*k*t,y+188*k);ctx.lineTo(x+337*k*t,y+188*k);ctx.fill();
    ctx.save();ctx.translate(px,py);ctx.scale(1,.42);
    for(let i=1;i<=3;i++) disk(0,0,12*i*k,'#7afff3bd',false,2);
    ctx.shadowColor=cyan;ctx.shadowBlur=16;disk(0,0,11*k,'white',true);ctx.restore();
    ctx.translate(px+(x-px)*t,py+(y-py)*t);
    ctx.scale(k*t,k*t);
    ctx.shadowColor='#20d8de';ctx.shadowBlur=20;
    disk(0,0,402,'#031725ee',true);
    ctx.shadowBlur=0;disk(0,0,402,cyan,false,3);disk(0,0,383,'#2fa6b3');
    for(let j=0;j<120;j++) {
      ctx.rotate(Math.PI/60);
      ctx.fillStyle=j%5?'#43a8b5':cyan;
      ctx.fillRect(-1.4,387,2.8,j%5?5:11);
    }
    ctx.save();
    ctx.beginPath();ctx.arc(0,0,range,0,Math.PI*2);ctx.clip();
    // Rotate the floor as a unit, then draw numbers and labels upright.
    const center={x:-player.x*scale,y:-player.z*scale};
    const bx=w*scale,bz=h*scale;
    ctx.save();ctx.rotate(map.heading);
    ctx.beginPath();
    if(layout.outline) {
      for(const [x,z] of layout.outline) ctx.lineTo(center.x+x*scale,center.y+z*scale);
      ctx.closePath();
    } else ctx.rect(center.x-bx,center.y-bz,bx*2,bz*2);
    ctx.fillStyle='#0d303f';ctx.fill();
    ctx.strokeStyle='#acfff4';ctx.lineWidth=4;ctx.stroke();ctx.clip();
    ctx.lineWidth=1.5;ctx.strokeStyle='#1a4957';
    for(let i=-405;i<=405;i+=45) {
      const gx=i+center.x%45,gy=i+center.y%45;
      ctx.beginPath();ctx.moveTo(gx,-360);ctx.lineTo(gx,360);ctx.moveTo(-360,gy);ctx.lineTo(360,gy);ctx.stroke();
    }
    disk(self.x,self.y,range,'#1effe025',true);
    for(const [wx,wz,ww,wd,,kind] of layout.walls) {
      if(kind==='edge') continue;
      const left=center.x+(wx-ww/2)*scale,top=center.y+(wz-wd/2)*scale;
      ctx.fillStyle='#547583';ctx.fillRect(left,top,ww*scale,wd*scale);
      ctx.fillStyle='#96b9bb';ctx.fillRect(left,top,ww*scale,2.1);
    }

    ctx.restore();
    for(const site of layout.sites||[]) {
      const p=screen(site);
      disk(p.x,p.y,21,gold,true);label(site.name,p.x,p.y,26,'#061d2d');
    }
    for(const q of roster) if(q.hp && q.team===player.team && q!==player) {
      const p=screen(q);disk(p.x,p.y,8,'#93caff',true);
    }

    for(const [i,target] of active.targets.entries()) {
      const p=screen(target);
      disk(p.x,p.y,radius,accent+'68',true);disk(p.x,p.y,radius,accent,false,3);
      label(String(i+1),p.x,p.y,23,'white');
    }
    const point=map.world(active.x,active.y);
    const far=!inCastRange(player,point);
    const valid=!far && arena.clear(point.x,point.z);
    disk(active.x,active.y,radius,valid?accent:'#ff7575',false,3);
    disk(active.x,active.y,5,'white',true);
    disk(0,0,15,'#062435',true);disk(0,0,14,cyan);
    ctx.beginPath();ctx.moveTo(0,-12);ctx.lineTo(8,8);ctx.lineTo(0,4);ctx.lineTo(-8,8);
    ctx.closePath();ctx.fillStyle='white';ctx.fill();
    ctx.restore();
    disk(0,0,range,cyan,false,2);
    for(const sy of [-1,1]) {
      ctx.fillStyle='#041c2dee';ctx.fillRect(-180,sy*325-21,360,42);
    }
    label((active.kind==='coldSmoke'?'HẠ NHIỆT':smoke?'HẠ KHÓI':'VÙNG CHIẾN TRANH')+'   '+active.targets.length+'/'+(smoke?player.kit.E:1),0,-325,25,accent);
    label(far?'Ngoài tầm '+bastionRange+' m':valid?'Tầm '+bastionRange+' m':'Chọn nền trống',0,325,22,valid?cyan:'#ff9b89');
  }
  return {begin,cursor,draw};
}
