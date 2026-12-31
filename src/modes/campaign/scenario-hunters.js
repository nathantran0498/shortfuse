import {distance} from '../../maps/arena.js';
import {uv,types,attacks} from './scenario-stages.js';

export const hunter=z=>types[z.type]?.cloak;
// An ability can mark a hunter but only the shared UV field gives it a body.
// Read the live field so a newly spawned hunter obeys the same cutoff as the pack.
export const concealed=z=>!!(hunter(z)&&z.hp>0&&!z.uvField?.active);
export const onPad=(p,pad)=>p.hp>0&&p.height<.12&&distance(p,pad)<=uv.radius;

export function scan(s,dt,event,random=Math.random){
  const lamp=s.uv;
  if(!lamp)return;
  // Cooldown counts down to the next charge, including the live scan.
  const remaining=lamp.cooldown;
  lamp.active=lamp.active>dt+1e-8?lamp.active-dt:0;
  lamp.cooldown=remaining>dt+1e-8?remaining-dt:0;
  lamp.helper=null;
  if(!lamp.cooldown){
    if(remaining){
      lamp.index=random()<.5?0:1;
      // Never spend a scan on a completed tower while the other still has locks.
      if(s.nest?.needsLight&&s.nest.towers[lamp.index].charge===2)lamp.index=1-lamp.index;
      if(s.garden?.seekUV||s.nest?.needsLight||s.mobs.some(concealed)){
        event(s.nest?'nest':'garden','Bước lên máy UV '+(lamp.index?'B':'A')+' để quét');
      }
    }
    const pad=uv.pads[lamp.index];
    const teaching=s.garden?.tutorial&&s.me.hp;
    const inside=teaching?onPad(s.me,pad):s.party.some(p=>onPad(p,pad));
    lamp.progress=inside?Math.min(uv.charge,lamp.progress+Math.max(0,dt-remaining)):0;
    if(lamp.progress>=uv.charge-1e-8){
      lamp.progress=0;lamp.active=uv.expose;lamp.cooldown=uv.expose+uv.recharge;
      if(s.garden)s.garden.tutorial=false;
      event('scan',pad);
    }else if(!teaching&&!inside&&((s.garden?.needsLight||s.nest?.needsLight)&&s.clock>=1.6||s.mobs.some(concealed))){
      lamp.helper=s.bots.filter(p=>p.hp&&!p.remote&&!p.action&&!p.kit.stun)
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
