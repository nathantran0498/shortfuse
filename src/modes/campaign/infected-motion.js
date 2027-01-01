import * as T from 'three';

const {smoothstep,damp,clamp}=T.MathUtils;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const mix=(x,y,f)=>x+(y-x)*f;
const heavy=new Set(['brute','butcher','hive','bloater']);
const punches=new Set(['AttackL','AttackR','GroundSlam','Quake','Cleave']);
const skip=new Set(['Leap','Ambush','Charge','Pounce']);
const height={alpha:1.39,brute:1.38,butcher:1.42,hive:1.9,bloater:1.16};
const prone=new Set(['walker','leap','stalker','alpha','screamer']);

// Retime the anticipation and follow-through independently. The striking
// frame itself stays fixed, including when a slow changes midway through a hit.
export function sampleStrike(action,clip,contact){
  const {age,duration,impact,name}=action;
  const x=clamp(age/duration,0,1);
  if(!Number.isFinite(impact)||skip.has(name)||!(contact>0&&contact<clip.duration))return x*clip.duration;
  const before=age<impact;
  const t=clamp(before?age/impact:(age-impact)/(duration-impact),0,1);
  const speed=punches.has(name)?.43:.16;
  const u=before?t-speed*t*t*(1-t):t+speed*t*(1-t)*(1-t);
  return before?contact*u:mix(contact,clip.duration,u);
}

// Each GLB has its own local bone axes. Convert anatomical rotations from
// character space into the parent frame, restoring the previous sample before
// using the mixer's cached keyframes again.
function adjustments(root){
  const frame=new T.Quaternion(),delta=new T.Quaternion(),xyz=new T.Euler();
  const rest=new Map(),changed=[];
  function turn(bone,x,y,z){
    if(!bone||Math.abs(x)+Math.abs(y)+Math.abs(z)<.00005)return;
    if(!changed.includes(bone)){
      changed.push(bone);
      if(!rest.has(bone))rest.set(bone,bone.quaternion.clone());
      else rest.get(bone).copy(bone.quaternion);
    }
    frame.identity();
    for(let b=bone.parent;b&&b!==root;b=b.parent)frame.premultiply(b.quaternion);
    delta.setFromEuler(xyz.set(x,y,z)).multiply(frame).premultiply(frame.invert());
    bone.quaternion.premultiply(delta);
  }
  return {turn,restore(){for(const bone of changed)bone.quaternion.copy(rest.get(bone));changed.length=0;}};
}

// Solve in the sagittal plane, using each mesh's own thigh and calf.
function stance(root,nodes,turn){
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  const angle=(y,z)=>Math.atan2(z,-y);
  const law=(x,y,z)=>Math.acos(clamp((x*x+y*y-z*z)/(2*x*y),-1,1));
  function relative(bone,out){
    out.set(0,0,0);
    for(let n=bone;n!==root;n=n.parent)out.applyQuaternion(n.quaternion).add(n.position);
    return out;
  }
  return (prefix,sink,lift)=>{
    const thigh=nodes[prefix+'Thigh'],calf=nodes[prefix+'Calf'],foot=nodes[prefix+'Foot'];
    relative(thigh,a);relative(calf,b);relative(foot,c);
    c.sub(b);b.sub(a);
    const y=b.y+c.y+(sink+lift)/root.scale.y,z=b.z+c.z;
    const upper=Math.hypot(b.y,b.z),lower=Math.hypot(c.y,c.z),reach=Math.hypot(y,z);
    if(reach<.12||upper<.05||lower<.05)return;
    const target=angle(y,z);
    const hip=wrap(angle(b.y,b.z)-target-law(reach,upper,lower));
    const shin=wrap(angle(c.y,c.z)-target+law(reach,lower,upper));
    turn(thigh,hip,0,0);turn(calf,shin-hip,0,0);turn(foot,-shin,0,0);
  };
}

function settle(turn,nodes,fallTime,fall){
  const side=fall.side,knee=fall.zone==='legs',head=fall.zone==='head';
  const fold=Math.sin(Math.PI*fallTime)**2;
  const down=smoothstep(fallTime,.37,.8);
  const jolt=Math.sin(Math.PI*smoothstep(fallTime,.03,.32));
  // Roll a shoulder into the floor, then let the hands settle separately.
  turn(nodes.Waist,knee?.13*fold:0,side*.12*fold,side*(knee?.18:.11)*fold);
  turn(nodes.Head,head?-.32*jolt:0,side*(.26*down+.18*fold),0);
  turn(nodes.L_Upperarm,0,.27*down,.15*side*fold);
  turn(nodes.R_Upperarm,0,-.23*down,-.11*side*fold);
}

// The final cutscene samples its own timeline and has no live actors. Keep
// the same shoulder roll without advancing the simulation or moving the camera.
export function cinematicFall(root,nodes,mixer,clip,side){
  const {turn,restore}=adjustments(root);
  const fall={side,zone:'body'};
  return seconds=>{
    restore();
    const time=clamp(seconds,0,clip.duration-.001);
    mixer.setTime(time);
    settle(turn,nodes,time/clip.duration,fall);
  };
}

function fallHeading(z,arena,side){
  // Choose the clear side near cover so the head does not fall through a wall.
  const reach=(height[z.type]||1)*1.32*(prone.has(z.type)?1:-1);
  const twist=side*(z.wound?.zone==='legs'?.58:z.wound?.zone==='head'?.36:.18);
  for(const angle of [twist,-twist,0,side*.86,-side*.86,side*1.35,-side*1.35]){
    const end={x:z.x+Math.sin(z.yaw+angle)*reach,z:z.z+Math.cos(z.yaw+angle)*reach};
    if(arena.open(z,end,.13)&&arena.clear(end.x,end.z))return angle;
  }
  return twist;
}

export function infectedMotion(root,nodes,asset,type,game){
  const mixer=new T.AnimationMixer(root),tracks=new Map();
  const meta=asset.animationMeta??asset.parser?.json?.animations??[];
  for(const clip of asset.animations){
    const extras=meta.find(a=>a.name===clip.name)?.extras;
    const a=mixer.clipAction(clip);
    a.setLoop(T.LoopOnce,1);a.clampWhenFinished=true;
    tracks.set(clip.name,{clip,a,contact:extras?.actionTime,stride:root.scale.y*clip.duration*(extras?.speedMps||asset.userData.speed||1)});
  }
  const {turn,restore}=adjustments(root),plant=stance(root,nodes,turn);
  const big=heavy.has(type),scale=height[type]||root.scale.y;
  const walk=tracks.get('Walk'),run=tracks.get('Run');
  const cadence=walk.stride/walk.clip.duration,runSpeed=run.stride/run.clip.duration;
  let lastX,lastZ,yaw,phase,gait,drive,bank,state,transition,fall,rootY=0,stunned=0;
  const recoil=[];
  let lastWound;
  function reset(z){
    restore();mixer.stopAllAction();recoil.length=0;lastWound=null;
    tracks.forEach(v=>{v.weight=0;v.start=0;v.time=0;});
    yaw=z.yaw;lastX=z.x;lastZ=z.z;phase=(z.id*.381966)%1;
    bank=gait=drive=stunned=0;fall=state=null;transition=1;
    pose(z,0);
  }
  function pose(z,dt){
    restore();
    const dx=z.x-lastX,dz=z.z-lastZ,dist=Math.hypot(dx,dz);
    lastX=z.x;lastZ=z.z;
    const dead=!z.hp,disabled=!dead&&(z.kit.cocoon||z.kit.stun||z.kit.flash||z.kit.disarmed);
    const action=!dead&&!disabled&&z.action;
    const name=dead?'Death':disabled?'Hit':action?.name||'move';
    const change=state!==name;
    if(change){
      transition=state?0:1;state=name;
      for(const v of tracks.values())v.start=v.weight;
      if(dead){
        const side=z.wound?.side??(z.id%2?1:-1);
        fall={side,yaw:fallHeading(z,game.arena,side),zone:z.wound?.zone,drop:Math.max(0,rootY-(z.ground||0))};
      }
      if(disabled)stunned=0;
    }
    const age=dead?Math.max(0,1.8-z.dead):0;
    const moving=name==='move';
    const speed=moving&&dt>0?Math.min(dist/dt,runSpeed*2):0;
    const target=dead?z.yaw+fall.yaw*smoothstep(age,0,.68):z.yaw;
    const angle=wrap(target-yaw);
    yaw+=angle*(1-Math.exp(-dt*(action?32:big?10:16)));
    bank=damp(bank,clamp(angle,-.65,.65),11,dt);
    drive=damp(drive,smoothstep(speed,.025,.38),speed>.1?21:15,dt);
    gait=damp(gait,smoothstep(speed,cadence*.89,runSpeed*.94),15,dt);
    if(moving){
      // Feet touch down at phase 0 and .5 on both authored cycles.
      const stride=mix(walk.stride,run.stride,gait);
      phase=(phase+Math.min(dist,dt*runSpeed*1.95)/stride)%1;
    }
    transition=Math.min(1,transition+dt/(dead?.13:action?.095:.14));
    const blend=smoothstep(transition,0,1);
    const fallTime=dead?clamp(age/(big?1.47:1.19),0,1):0;
    const fallPhase=fall?.zone==='legs'?fallTime+.56*fallTime*(1-fallTime)**2:
      fall?.zone==='head'?fallTime-.095*Math.sin(fallTime*Math.PI*2):fallTime;
    for(const [key,v] of tracks){
      let weight=0;
      if(moving){
        if(key==='Walk'||key==='Run'){
          weight=drive*(key==='Walk'?1-gait:gait);
          v.time=phase*v.clip.duration;
        }else if(key==='Idle'){
          weight=1-drive;v.time=(z.life+z.id*.37)%v.clip.duration;
        }
      }else if(key===name){
        weight=1;
        if(dead)v.time=fallPhase*v.clip.duration;
        else if(disabled){stunned+=dt;v.time=Math.min(stunned,v.clip.duration*.41);}
        else v.time=sampleStrike(action,v.clip,v.contact);
      }
      const w=mix(v.start,weight,blend);
      if(w>.00001){
        if(!v.weight){v.a.reset().play();v.a.paused=true;}
        v.a.time=Math.min(v.clip.duration-.00001,v.time);
        v.a.setEffectiveWeight(w);
        v.weight=w;
      }else if(v.weight){v.a.stop();v.weight=0;}
    }
    mixer.update(0);
    let sink=0;
    if(moving){
      const beat=Math.sin(phase*2*Math.PI),ease=drive*blend;
      turn(nodes.Waist,.052*gait*ease,.066*beat*ease,-.18*bank*ease);
      turn(nodes.Head,-.028*ease,.28*bank*ease,.05*beat*ease);
    }else if(dead){
      settle(turn,nodes,fallTime,fall);
      sink=scale*1.05*smoothstep(age,1.54,1.8);
    }else if(action&&punches.has(name)){
      const swing=name==='AttackL'?1:name==='AttackR'||name==='Cleave'?-1:0;
      const wind=Math.sin(Math.PI*smoothstep(action.age,0,action.impact));
      const follow=Math.sin(Math.PI*smoothstep(action.age,action.impact,action.duration));
      turn(nodes.Waist,-.095*wind+.09*follow,swing*(.17*wind-.13*follow),swing*.062*wind);
      turn(nodes.Head,.055*wind,-swing*.13*wind,0);
    }else if(disabled){
      turn(nodes.Waist,.15+.035*Math.sin(stunned*6),0,.06*Math.sin(stunned*4));
    }
    // Crossfade rapid follow-up hits instead of snapping the previous limb
    // back to rest when another region takes a shot.
    if(z.wound&&z.wound!==lastWound&&!dead){
      lastWound=z.wound;
      if(recoil.length===3)recoil.shift();
      recoil.push(lastWound);
    }
    while(recoil.length&&game.time-recoil[0].at>=.4)recoil.shift();
    let bend=0,leg=0,remaining=dead?0:1;
    for(let i=recoil.length-1;i>=0&&remaining>.001;i--){
      const w=recoil[i];
      const age=Math.max(0,game.time-w.at)+.018;
      const kick=duration=>smoothstep(age,0,.064)*(1-smoothstep(age,.085,duration));
      // Add impacts over the current swing, never restart its clock.
      const k=(big?.58:1)*(action?.56:1)*w.force*remaining,side=w.side;
      remaining*=1-smoothstep(age,0,.064);
      if(w.zone==='head'){
        const h=k*kick(.29);
        turn(nodes.NeckTwist01,-.21*h,.18*h*side,0);
        turn(nodes.Head,-.25*h,.19*h*side,.14*h*side);
        turn(nodes.Spine02,-.105*h,0,0);
      }else if(w.zone==='legs'){
        const h=k*kick(.39);
        bend+=.063*scale*h;leg+=side*.073*scale*h;
        turn(nodes.Spine01,.19*h,0,.12*h*side);
      }else{
        const h=k*kick(.34);
        turn(nodes.Spine01,-.16*h,.22*h*side,.11*h*side);
        turn(nodes.Spine02,-.11*h,.11*h*side,0);
        turn(nodes[(side>0?'L_':'R_')+'Upperarm'],.27*h,0,0);
      }
    }
    if(bend>.0001&&z.height<.04){
      plant('L_',bend,Math.max(0,leg));
      plant('R_',bend,Math.max(0,-leg));
    }
    rootY=(z.ground||0)+(dead?Math.max(0,fall.drop-6.3*age*age):z.height)-sink-bend;
    root.position.set(z.x,rootY,z.z);root.rotation.y=yaw;
    root.updateMatrixWorld(true);
  }
  return {reset,pose};
}
