import {agents} from '../agents/agents.js';
import {inAftershock} from '../agents/coda/coda.js';
import {aftershock} from '../agents/coda/coda-motion.js';
import {inSurge,surge} from '../agents/speare/speare.js';
import {opticalDistance} from '../agents/vitra/vitra.js';
import {wardenSpec} from '../agents/warden/warden-devices.js';
import {storm,stormEnd} from '../agents/bruma/bruma.js';
import {inWild,wildDuration} from '../agents/amore/amore.js';
import {duration} from '../effects/status-effects.js';
import {beams,hitsAgent} from '../effects/beams.js';
import {sand} from '../effects/sand.js';
import {zoneState} from '../effects/zones.js';
import {distance,feet} from '../maps/arena.js';
import {skillIcon} from './agent-symbols.js';

const left=(age,total)=>Math.max(0,1-age/total);

// The warning belongs to the threatened body, including while controlling
// a camera. No line-of-sight test for attacks that travel through cover.
export function warningFraction(o,p) {
  if(!p?.hp || !o.owner || o.owner.team===p.team || o.disabled || o.flying || o.hp<=0)return 0;
  switch(o.kind) {
    case 'surge':
      return o.owner.hp && inSurge(p,o)?left(o.age,surge.delay):0;
    case 'aftershock':
      return o.owner.hp && inAftershock(o,p)?left(o.age,aftershock.delay):0;
    case 'optic': {
      const d=opticalDistance(o,o.sweep?o.y:feet(o.owner)+.95,p);
      if(d>o.radius+1e-8)return 0;
      if(!o.sweep)return o.owner.hp?left(o.age,duration.channel):0;
      // A released pulse survives its caster, but cannot hit a player twice.
      return o.hit.has(p)?0:left(o.age,o.sweep);
    }
    case 'lock':case 'barrage': {
      const state=zoneState(o,p);
      return state.inside?state.fraction:0;
    }
    case 'laser':
      return o.owner.hp && hitsAgent(o,p)?left(o.age,beams.laser.delay):0;
    case 'disarm': {
      const {fuse,sweep}=wardenSpec.X;
      const d=Math.hypot(distance(o,p),feet(p)-o.y);
      if(d>o.radius+1e-8 || d<(o.front??0)-1e-8 || o.scanned?.has(p))return 0;
      return o.age<fuse?left(o.age,fuse):left(o.age-fuse,sweep);
    }
    case 'cyclone': {
      const d=distance(o,p);
      return d>=storm.eye && d<=storm.outer?left(o.age,stormEnd):0;
    }
    case 'sandstorm':
      return distance(o,p)<=o.radius?left(o.age,sand.stormTime):0;
    case 'wild':
      // Predict the fully expanded mist, respecting the clipped wall edges.
      return !o.fading && feet(p)+1.86-.44*p.duck>=o.y &&
        inWild(o,p.x,Math.max(o.y,feet(p)),p.z,o.radius)?left(o.age,wildDuration):0;
    default:return 0;
  }
}

// Cache one glyph per agent. Overlapping copies show the nearest deadline.
export function ultimateWarnings(row) {
  const badges=new Map();
  function check(o,p) {
    const fraction=warningFraction(o,p);
    if(!fraction)return;
    const hero=o.owner.hero;
    let badge=badges.get(hero);
    if(!badge) {
      const el=document.createElement('span');
      el.setAttribute('role','img');
      el.setAttribute('aria-label','Cảnh báo '+(agents[hero].label||hero)+' · '+agents[hero].X.name);
      el.dataset.hero=hero;
      el.innerHTML=skillIcon(hero,'X')+'<i aria-hidden="true">!</i>';
      row.append(el);
      badges.set(hero,badge={el});
    }
    badge.fraction=Math.min(badge.fraction||1,fraction);
  }
  return (skills,p)=>{
    if(skills && p?.hp) {
      for(const o of skills.objects)check(o,p);
      for(const wave of skills.blasts)if(wave.kind==='optic')check(wave,p);
    }
    let visible=false;
    for(const badge of badges.values()) {
      const {el,fraction}=badge;
      const hidden=!fraction;
      if(el.hidden!==hidden)el.hidden=hidden;
      if(fraction) {
        visible=true;
        el.style.setProperty('--remaining',Math.ceil(fraction*360)+'deg');
        badge.fraction=0;
      }
    }
    const hidden=!visible;
    if(row.hidden!==hidden)row.hidden=hidden;
  };
}
