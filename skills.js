import {duration} from './status-effects.js';
import {obscured,smokeDuration} from './smoke.js?v=fade1';
import {barrageDelay,barrageDuration,lockDelay,lockHealth} from './zones.js';
import {Box3,Vector3,Ray,Line3,MathUtils} from './vendor/three.module.min.js';
import {agents,full,useSkill,tickKit} from './agents.js';
import {distance} from './arena.js?v=agents1';

export const metre=1.82/1.7;
const v=(x,y,z)=>new Vector3(x,y,z);
const clamp=MathUtils.clamp;
const type={
  Scout:{Q:'satchel',C:'drone',E:'trap',R:'laser'},
  Bastion:{Q:'armor',C:'wall',E:'smoke',R:'barrage'},
  Myth:{Q:'haste',C:'flash',E:'jump',R:'boost'},
  Miro:{Q:'alarm',C:'grenade',E:'camera',R:'lock'}
};
export const kindOf=(p,key)=>type[p.hero][key];
const strength={wall:600,lock:lockHealth,drone:40,camera:30,trap:20,alarm:35};
export const bastionRange=16;
export const radii={smoke:3.75,barrage:5.25,lock:24,alarm:3.75,trap:5,satchel:4.5,grenade:4.5};
const vec=p=>v(p.x,p.y??0,p.z);
const eyes=p=>v(p.x,1.63+p.height-.44*p.duck,p.z);
const forward=(yaw,pitch=0)=>v(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
const angle=p=>p.group?.rotation.y??p.lookYaw??0;
const within=(p,e,r)=>distance(p,e)<=r*metre+1e-8;
export const inCastRange=(player,target)=>within(player,target,bastionRange);
export function pruneTargets(player,targets) {
  for(let i=targets.length-1;i>=0;i--) {
    if(!inCastRange(player,targets[i])) targets.splice(i,1);
  }
}
const aimRay=new Ray(),contact=new Vector3();
function boxFor(e) {
  const w=e.w/2,d=e.d/2;
  return new Box3(v(e.x-w,e.y,e.z-d),v(e.x+w,e.y+e.h,e.z+d));
}

export function createSkills({roster,arena,layout,walls,objective,damage,alert,fx,sound,onUltimate}) {
  const objects=new Set(),base=walls.length;
  const owned=(p,kind)=>[...objects].find(o=>o.owner===p && o.kind===kind);
  const blocked=(a,b)=> {
    const start=a.y!==undefined?a:eyes(a),end=b.y!==undefined?b:eyes(b);
    for(const e of objects) if(e.kind==='smoke' && obscured(start,end,e)) return true;
    return false;
  };
  function rebuild() {
    const blocks=[...objects].filter(o=>o.kind==='wall');
    walls.splice(base,Infinity,...blocks.map(o=>o.box));
    arena.setWalls(blocks.map(o=>[o.x,o.z,o.w,o.d,o.h]));
    for(const p of roster) p.plan=0;
  }
  function remove(o,refund=false) {
    if(!objects.delete(o)) return;
    const p=o.owner;
    if(p.remote===o) p.remote=null;
    if(o.kind==='wall') rebuild();
    if(o.reserved) p.kit.placed[o.key]--;
    if(refund) p.kit[o.key]=Math.min(agents[p.hero][o.key].max,p.kit[o.key]+1);
    else if(o.kind==='trap'||o.kind==='camera') p.kit.cooldown=45;
    if(o.hp!==undefined && !refund) fx('break',o,.48);
  }
  function clear() {
    for(const p of roster) p.remote=null;
    objects.clear();
    if(walls.length>base) rebuild();
  }
  function hitObject(o,value) {
    if(o.hp===undefined || !objects.has(o)) return;
    o.hp-=value;
    if(o.hp<=0) remove(o);
  }
  function intersect(ray,max) {
    let found;
    for(const o of objects) {
      if(o.box && ray.intersectBox(o.box,contact)) {
        const d=ray.origin.distanceTo(contact);
        if(d<=max+.0001) {max=d;found={o,d};}
      }
    }
    return found;
  }
  function wallHit(origin,dir,range) {
    aimRay.set(origin,dir);
    let nearest=null;
    for(const box of walls) if(aimRay.intersectBox(box,contact)) {
      const d=origin.distanceTo(contact);
      if(d<=range) {
        range=d;
        const horizontal=Math.abs(contact.y-box.max.y)<.001;
        const yaw=Math.abs(contact.x-box.max.x)<.001?-Math.PI/2:Math.abs(contact.x-box.min.x)<.001?Math.PI/2:
          Math.abs(contact.z-box.max.z)<.001?Math.PI:0;
        nearest={pos:contact.clone(),yaw,horizontal};
      }
    }
    return nearest;
  }
  function floor(p,yaw,pitch,range) {
    const d=clamp((1.63+p.height-.44*p.duck)/Math.tan(Math.max(.01,-pitch)),.5,range);
    const pos=eyes(p).addScaledVector(forward(yaw),d);
    pos.y=.03;
    return pos;
  }
  function canPlace(pos,buying,p) {
    return arena.clear(pos.x,pos.z) && (!buying || (p.team?pos.z<-23:pos.z>24));
  }
  function recallable(p,view,gun=false) {
    let best,score=-Infinity;
    const dir=view.getWorldDirection(new Vector3());
    for(const o of objects) if(o.owner===p && within(p,o,8) && !o.flying) {
      const delta=vec(o).add(v(0,o.h/2,0)).sub(view.position);
      const n=dir.dot(delta.clone().normalize())-.003*delta.length();
      if(n>score && (!gun || n>.96)) {best=o;score=n;}
    }
    return best;
  }
  // Resolve both the hologram and the real click against current obstacles.
  function placement(p,kind,yaw,pitch,buying) {
    if(kind==='camera') {
      const start=eyes(p),hit=wallHit(start,forward(yaw,pitch),12*metre);
      if(!hit) return {valid:false,reason:'Ngắm vào tường trong phạm vi 12 m'};
      const valid=!hit.horizontal && hit.pos.y>=.22 && hit.pos.y<=2.75*metre && hit.pos.y<=start.y+2.95;
      const pos=hit.pos.addScaledVector(forward(hit.yaw),.18);
      const allowed=!buying || (p.team?pos.z<-23:pos.z>24);
      return {valid:valid && allowed,reason:!allowed?'Ngoài khu vực mua đồ':'Chọn mặt tường cao tối đa 2,75 m',
        at:{x:pos.x,y:pos.y-.13,z:pos.z,yaw:hit.yaw,base:hit.yaw,w:.29,h:.3,d:.29}};
    }
    const pos=floor(p,yaw,pitch,kind==='drone'?1:kind==='wall'?5:6);
    const at={x:pos.x,z:pos.z,y:pos.y};
    let valid=canPlace(pos,buying,p) && arena.open(p,pos,.14);
    if(kind==='wall') {
      const horizontal=Math.abs(Math.cos(yaw))>.707;
      Object.assign(at,{w:horizontal?7*metre:.34,h:2*metre,d:horizontal?.34:7*metre,y:0});
      const box=boxFor(at);
      if((objective && !objective.carrier && box.distanceToPoint(vec(objective.position))<.65) ||
        Math.abs(at.x)+at.w/2>layout.bounds[0] || Math.abs(at.z)+at.d/2>layout.bounds[1] ||
        roster.some(q=>q.hp && Math.abs(q.x-at.x)<at.w/2+.35 && Math.abs(q.z-at.z)<at.d/2+.35) ||
        (buying && (p.team?box.max.z>=-23:box.min.z<=24))) valid=false;
    }
    if(kind==='lock') Object.assign(at,{w:.65,h:1.05,d:.65});
    return {valid,at,reason:'Không thể đặt ở đây'};
  }
  function launch(p,kind,yaw,pitch) {
    const start=eyes(p),velocity=forward(yaw,pitch).multiplyScalar(kind==='trap'?9:13);
    velocity.y+=1.3;
    return {x:start.x,y:start.y-.08,z:start.z,flying:true,velocity};
  }
  // Keep trap prediction independent of the display refresh rate. Only the
  // live projectile creates a collider, consumes a charge and makes noise.
  const trapStep=1/90;
  function preview(p,kind,yaw,pitch,buying=false) {
    if(kind!=='trap') return placement(p,kind,yaw,pitch,buying);
    const probe={kind,owner:p,...launch(p,kind,yaw,pitch)};
    const path=[vec(probe)];
    for(let i=1;i<=270 && probe.flying;i++) {
      moveProjectile(probe,trapStep,buying);
      if(i%5===0 || !probe.flying) path.push(vec(probe));
    }
    return {valid:!probe.flying,at:vec(probe),path,reason:'Không thể đặt ở đây'};
  }
  // Human and bot casts share this point, after targeting and placement checks.
  function commit(p,key) {
    useSkill(p,key);
    if(key==='R') onUltimate?.(p);
  }
  function cast(p,key,yaw,pitch,buying=false,target) {
    const k=p.kit,kind=kindOf(p,key);
    if(!type[p.hero][key] || (key==='R' && k.boost)) return false;
    if(!p.hp || k.stun || !k[key] || (key==='R' && k.R<full(p))) return false;
    if(buying && !['wall','trap','alarm','camera','satchel','grenade','flash'].includes(kind)) return false;
    if(['armor','haste','jump','boost'].includes(kind)) {
      if(kind==='boost') k.boost=true;
      else if(kind==='jump') k.flight=duration.flight;
      else k[kind]=duration[kind];
      commit(p,key);fx(kind,p,1);sound('confirm',p);return true;
    }
    const o={kind,key,owner:p,x:p.x,z:p.z,y:.03,yaw,pitch:0,age:0,radius:(radii[kind]||0)*metre,
      hp:strength[kind],w:.48,h:.34,d:.48};
    const start=eyes(p),dir=forward(yaw,pitch);
    if(['smoke','barrage'].includes(kind)) {
      if(!target || !inCastRange(p,target) || !arena.clear(target.x,target.z)) return false;
      o.x=target.x;o.z=target.z;o.ticks=0;
    } else if(kind==='laser') {
      o.start=start;
      o.end=start.clone().addScaledVector(dir,100);
      o.line=new Line3(start,o.end);
    } else if(['satchel','flash','grenade','trap'].includes(kind)) {
      Object.assign(o,launch(p,kind,yaw,pitch));
      if(kind==='trap') o.pending=0;
    } else {
      const {valid,at}=placement(p,kind,yaw,pitch,buying);
      if(!valid) return false;
      Object.assign(o,at);
    }
    if(o.hp!==undefined && !o.flying) o.box=boxFor(o);
    commit(p,key);
    if(buying) {
      o.reserved=true;
      k.placed[key]=(k.placed[key]||0)+1;
    }
    objects.add(o);
    if(kind==='wall') rebuild();
    if(kind==='drone') p.remote=o;
    sound('deploy',o);
    return true;
  }
  function moveProjectile(o,dt,buying) {
    o.velocity.y-=17*dt;
    const start=vec(o),vel=o.velocity;
    const hit=wallHit(start,vel.clone().normalize(),vel.length()*dt+.025);
    let pos=start.clone().addScaledVector(vel,dt);
    const side=pos.z;
    if(buying) sideLimit(pos,o.owner.team);
    const edge=Math.abs(pos.x)>layout.bounds[0]-.2||Math.abs(pos.z)>layout.bounds[1]-.2||side!==pos.z;
    if(hit || edge || pos.y<=.1) {
      if(hit?.horizontal) {pos=hit.pos;pos.y+=.055;o.flying=false;}
      else if(hit || edge) {
        pos=hit?hit.pos.addScaledVector(vel.clone().normalize(),-.06):start;
        if(['grenade','trap'].includes(o.kind) && pos.y>.12) {
          vel.set(0,Math.min(vel.y,0),0);
          if(hit) pos.addScaledVector(forward(hit.yaw),.15);
          pos.y=Math.max(.1,pos.y-.04);
        } else o.flying=false;
      } else {pos.y=.08;o.flying=false;}
    }
    o.x=pos.x;o.y=Math.max(.06,pos.y);o.z=pos.z;
  }
  function sideLimit(pos,team) {pos.z=team?Math.min(-23.2,pos.z):Math.max(24.2,pos.z);}
  function area(o,base,friendly,falloff=false) {
    const amount=q=>(q.team===o.owner.team?friendly:base)*(falloff?Math.max(0,1-distance(o,q)/o.radius):1);
    for(const q of roster) if(q.hp && distance(o,q)<=o.radius && amount(q)>0)
      damage(q,o.owner,amount(q),o.key);
    for(const other of objects) if(other!==o && other.box && other.box.distanceToPoint(vec(o))<=o.radius)
      hitObject(other,base);
  }
  function burst(o) {
    const flash=o.kind==='flash';
    for(const p of roster) {
      if(!p.hp) continue;
      const to=vec(o).sub(eyes(p)),d=to.length();
      if(!flash && distance(p,o)>o.radius) continue;
      if(flash && (wallHit(eyes(p),to.clone().normalize(),d-.12) || blocked(p,o))) continue;
      const k=p.kit;
      const direct=forward(angle(p),p.lookPitch??p.pitch).dot(to.normalize())>.65;
      const stun=flash && !direct?duration.glance:duration.stun;
      if(stun>=k.stun) {
        k.stunDuration=stun;
        k.stun=stun;
      }
      if(flash) k.flash=Math.max(k.flash,stun);
      else {
        k.push=v(p.x-o.x,0,p.z-o.z).normalize().multiplyScalar(12);
        p.rise=Math.max(p.rise,3.5);
      }
    }
    fx(flash?'flash':'burst',o,o.radius||2);
    sound('boom',o);remove(o);
  }
  function detectable(o,team,eye) {
    if(o.owner.team===team || o.age<1.25 || o.trigger) return true;
    const range=o.kind==='trap'?4.5:o.kind==='alarm'?5.25:0;
    return !range || within(o,eye,range);
  }
  function drive(o,dt,x,z) {
    const scale=dt*8/Math.max(1,Math.hypot(x,z)),y=o.yaw;
    arena.move(o,(x*Math.cos(y)+z*Math.sin(y))*scale,(z*Math.cos(y)-x*Math.sin(y))*scale);
    o.box=boxFor(o);
  }
  function tick(dt,buying) {
    for(const p of roster) {
      if(!buying) tickKit(p,dt);
      const force=p.kit.push;
      if(force && p.hp) {
        arena.move(p,force.x*dt,force.z*dt);
        force.multiplyScalar(Math.exp(-5*dt));
        if(force.length()<.05) p.kit.push=null;
      }
    }
    for(const o of [...objects]) {
      if(!objects.has(o)) continue;
      if(!buying && o.reserved) {o.owner.kit.placed[o.key]--;o.reserved=false;}
      if(!buying || o.flying || ['alarm','trap'].includes(o.kind)) o.age+=dt;
      else if(o.kind==='satchel') o.age=Math.min(.5,o.age+dt);
      if(o.flying) {
        if(o.kind==='trap') {
          o.pending+=dt;
          while(o.flying && o.pending>=trapStep) {
            moveProjectile(o,trapStep,buying);
            o.pending-=trapStep;
          }
        } else moveProjectile(o,dt,buying);
        if(!o.flying) {
          o.age=0;
          if(o.kind==='trap') {o.h=.15;o.box=boxFor(o);}
          sound('catch',o);
        }
        if(o.kind==='flash' && o.flying && o.age>=2 && !buying) burst(o);
        continue;
      }
      if(buying) continue;
      const p=o.owner,t=o.age+1e-8;
      switch(o.kind) {
        case 'drone': if(t>=8 || !p.hp) remove(o);break;
        case 'wall': if(t>=45) remove(o);break;
        case 'smoke': if(t>=smokeDuration) remove(o);break;
        case 'satchel': if(t>=5) burst(o);break;
        case 'flash': if(t>=.85) burst(o);break;
        case 'grenade':
          o.ticks??=0;
          while(o.ticks<10 && t>=(o.ticks+1)*.5) {area(o,2,1);o.ticks++;fx('pulse',o,o.radius);}
          if(t>=5) remove(o);
          break;
        case 'trap':
        case 'alarm': {
          const trap=o.kind==='trap';
          if(!o.trigger && t>=1.25 && roster.some(q=>q.hp && q.team!==p.team && within(q,o,trap?.7:4.5) && (!trap || q.height<.25))) {
            o.trigger=t+(trap?.5:2.5);
            sound('beep',o);alert(p.team,trap?'Bẫy Ảnh đã kích hoạt':'Robot phát hiện địch',o);
          }
          if(t>=o.trigger) {
            if(trap) {
              for(const q of roster) if(q.hp && q.team!==p.team && within(q,o,5)) q.kit.reveal=duration.reveal;
            } else area(o,75,35,true);
            fx(trap?'pulse':'burst',o,o.radius);sound(trap?'confirm':'boom',o);remove(o);
          }
          break;
        }
        case 'lock':
          if(t>=lockDelay) {
            for(const q of roster) if(q.hp && q.team!==p.team && within(q,o,radii.lock)) q.kit.slow=duration.slow;
            fx('pulse',o,o.radius);sound('boom',o);remove(o);
          }
          break;
        case 'laser':
          if(t>=1.5) {
            for(const q of roster) if(q.hp && q!==p) {
              const center=v(q.x,q.height+.85-q.duck*.2,q.z);
              const near=o.line.closestPointToPoint(center,true,new Vector3());
              if(distance(near,q)>.68 || near.y<q.height-.35 || near.y>q.height+2.15-.44*q.duck) continue;
              if(q.team!==p.team) q.kit.reveal=duration.reveal;
              damage(q,p,q.team===p.team?65:100,o.key);
            }
            const beam=new Ray(o.start,o.end.clone().sub(o.start).normalize());
            for(const other of objects) if(other.box && beam.intersectsBox(other.box)) hitObject(other,100);
            sound('boom',o);fx('laser',o,1);remove(o);
          }
          break;
        case 'barrage':
          while(o.ticks<barrageDuration*3 && t>=barrageDelay+o.ticks/3) {
            o.ticks++;area(o,30,15);fx('strike',o,o.radius);sound('boom',o);
          }
          if(t>=barrageDelay+barrageDuration) remove(o);
          break;
      }
    }
  }
  return {objects,preview,detectable,owned,blocked,intersect,hitObject,cast,remove,clear,tick,burst,drive,recallable};
}
