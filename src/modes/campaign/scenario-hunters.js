import {distance} from '../../maps/arena.js';
import {uv,types,attacks} from './scenario-stages.js';

export const hunter=z=>types[z.type]?.cloak;
export function cloaked(z){
  const k=z.kit;
  return hunter(z)&&z.hp>0&&!z.action&&!z.exposed&&!k.reveal&&!k.suppressed&&!k.flash&&!k.stun&&!k.disarmed&&!k.jammed;
}
export function concealed(z,eye){
  return cloaked(z)&&distance(z,eye)>4.5;
}

// UV is a team action. A second player cannot speed up the capture and a
// single pulse also exposes reinforcements that enter during those six seconds.
export function scan(s,dt,event){
  const lamp=s.uv;
  if(!lamp)return;
  lamp.active=Math.max(0,lamp.active-dt);
  lamp.cooldown=Math.max(0,lamp.cooldown-dt);
  lamp.helper=null;
  if(!lamp.cooldown){
    const pad=uv.pads[lamp.index];
    const inside=s.party.some(p=>p.hp&&p.height<.24&&distance(p,pad)<=uv.radius);
    lamp.progress=inside?Math.min(uv.charge,lamp.progress+dt):0;
    if(lamp.progress>=uv.charge){
      lamp.progress=0;lamp.cooldown=uv.cycle;lamp.active=uv.expose;
      lamp.index=1-lamp.index;event('scan',pad);
    }else if(!inside&&s.mobs.some(z=>z.hp&&hunter(z))){
      lamp.helper=s.bots.filter(p=>p.hp&&!p.remote&&!p.action&&distance(p,pad)<15)
        .sort((a,b)=>distance(a,pad)-distance(b,pad))[0]||null;
    }
  }
  if(lamp.active)for(const z of s.mobs)if(z.hp&&hunter(z)){
    z.kit.reveal=Math.max(z.kit.reveal,lamp.active);
  }
}

// The landing point / slash corridor is locked before the animation starts.
// Use the same segment for the telegraph, bot sidesteps and the hit check.
export function threatened(a,p,pad=0){
  if(a.name==='Leap')return distance(a,p)<=attacks.Leap.reach+pad;
  if(a.name!=='Ambush'&&a.name!=='Charge')return false;
  const x=p.x-a.sx,z=p.z-a.sz;
  const along=x*Math.sin(a.yaw)+z*Math.cos(a.yaw);
  return along>=-pad&&along<=a.length+.45+pad&&
    Math.abs(x*Math.cos(a.yaw)-z*Math.sin(a.yaw))<=attacks[a.name].reach+pad;
}
export function huntMotion(z,a,arena){
  const leap=a.name==='Leap';
  const f=Math.min(1,Math.max(0,(a.age-a.launch)/(a.impact-a.launch)));
  if(!f)return;
  // The rig adds the last 32 cm of the jump. The shared motion solver
  // retains contact with new walls, other actors and magnetic restraints.
  if(leap)z.height=4*f*(1-f)*1.58;
  const u=leap?f:f*f*(3-2*f);
  const delta=u-(a.travelled||0);a.travelled=u;
  arena.move(z,(a.x-a.sx)*delta,(a.z-a.sz)*delta);
  if(f===1)arena.separate(z);
}
