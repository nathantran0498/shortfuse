import {nestEffects} from './hivemind-effects.js';
import {wire} from './hivemind-feed.js';
import {baitView} from './hivemind-guide-view.js';
import * as T from 'three';
import {pickupOutline} from '../../effects/pickup-outline.js';
import {paint,scenery} from './scenario-scenery.js';
import {vents,feeds,coils,bandHalf,warningSeconds} from './hivemind-mission.js';

const V=(...p)=>new T.Vector3(...p),pi=Math.PI;
const steel=0x34475d,dark=0x101523,trim=0xbc7336,amber=0xffa437,uv=0xd783ff;
function part(g,geo,material,x,y,z){
  const o=new T.Mesh(geo,material);g.add(o);o.position.set(x,y,z);return o;
}
const lit=color=>new T.MeshBasicMaterial({color});
function plate(g,x,y,z,r,col){
  const ring=part(g,new T.RingGeometry(r-.06,r,64),lit(col),x,y,z);
  ring.rotation.x=-pi/2;
  return ring;
}
function hatch(scene,v,fx){
  const g=new T.Group();scene.add(g);
  g.position.set(v.x,0,v.z);g.rotation.y=Math.atan2(v.dx,v.dz);
  const {box,cylinder,finish,light,sign}=scenery(g);
  const shutter=new T.Group();g.add(shutter);
  const slats=scenery(shutter);
  for(let i=0;i<12;i++){
    slats.box(0,.18+.36*i,-1.9,4.33,.35,.18,i%2?steel:0x415873);
    slats.box(0,.096+.36*i,-1.8,4.31,.064,.035,dark);
  }
  for(let i=-7;i<=7;i++)slats.box(i*.28,.23,-1.78,.11,.32,.06,amber,0,-.47);
  slats.finish();
  box(2.86,.81,0,.19,1.62,.19,steel);box(2.86,1.35,0,.92,.82,.49,trim);
  box(2.86,1.35,.25,.83,.74,.052,dark);
  sign(2.86,1.57,.29,0,.69,.158,'SEAL  0'+v.gate,'#142238','#fff1ce');
  const status=lit(amber);
  part(g,new T.BoxGeometry(.64,.076,.03),status,2.86,1.07,.29);
  cylinder(2.86,1.294,.32,.175,.1,steel,pi/2);
  part(g,new T.CylinderGeometry(.141,.141,.08,14),status,2.86,1.294,.399).rotation.x=pi/2;
  const beacon=light(2.86,1.34,.45,amber,1.84);
  part(g,new T.BoxGeometry(4.2,.105,.08),status,0,4.08,-1.72);
  const halo=light(0,4.08,-1.57,amber,4.8);
  const steam=[-1,1].map(k=>fx.vapour(g,1.92*k,.14,-1.43,0x9ad2dd,1.17));
  const latch=part(g,new T.BoxGeometry(4.23,.065,.045),lit(0xbafff2),0,.22,-1.63);
  const marker=plate(g,2.86,.03,0,1.13,amber);
  finish();
  return (t,d)=>{
    const panel=d.panels.find(p=>p.gate===v.gate);
    const shut=d.sealed.has(v.gate),called=d.boss?.callAt||d.boss?.action?.name==='HiveCall';
    shutter.position.y=4.32*(1-(shut?.75+.25*T.MathUtils.smoothstep(t-(panel.closedAt??-1),0,.27):panel.held/panel.seconds*.75));
    shutter.visible=shutter.position.y<4.32;
    shutter.scale.y=Math.max(.001,1-shutter.position.y/4.32);
    const sealedAt=t-panel.closedAt-.25;
    for(const jet of steam)jet(sealedAt);
    latch.visible=sealedAt>=0&&sealedAt<.52;
    if(latch.visible){
      latch.position.y=.17+sealedAt*7.37;
      latch.scale.x=1-T.MathUtils.smoothstep(sealedAt,.34,.52);
    }
    status.color.setHex(shut?0x5bfbd1:called?0xff4141:amber);
    halo.material.color.copy(status.color);beacon.material.color.copy(status.color);
    halo.material.opacity=shut?.04:called?.68+.31*Math.sin(t*25):.27;
    beacon.material.opacity=.49+.35*Math.sin(t*4);
    marker.visible=!shut&&d.wave===0&&!d.done;
  };
}

function cleaver(scene){
  const g=new T.Group();scene.add(g);
  const blade=new T.Shape();
  blade.moveTo(-.39,.09);blade.lineTo(.48,.095);blade.lineTo(.42,-.34);
  blade.quadraticCurveTo(.06,-.46,-.37,-.27);blade.closePath();
  const sharp=part(g,new T.ExtrudeGeometry(blade,{depth:.046,bevelSize:.013,bevelThickness:.012,bevelSegments:2}),
    new T.MeshStandardMaterial({color:0xc6e0e9,metalness:.66,roughness:.32}),0,0,0);
  const outline=pickupOutline(sharp);
  const {box,cylinder,light,finish}=scenery(g);
  box(.06,.07,.021,.86,.069,.091,steel);
  cylinder(-.63,.02,.021,.061,.55,dark,0,pi/2);
  for(let i=0;i<6;i++)cylinder(-.85+.086*i,.02,.021,.07,.028,trim,0,pi/2);
  light(0,-.15,0,amber,1.65);finish();
  return (t,axe)=>{
    g.visible=!!axe;
    if(axe){
      g.position.set(axe.x,.78+.093*Math.sin(t*3.15),axe.z);
      g.rotation.set(.16,t*1.47,.24);outline(t);
    }
  };
}

function tower(scene,q,fx){
  const g=new T.Group();scene.add(g);g.position.set(q.x,0,q.z);
  const {box,cylinder,sign,light,finish}=scenery(g);
  const status=lit(uv);
  for(let j=0;j<4;j++){
    const a=j*pi/2,x=Math.sin(a),z=Math.cos(a);
    sign(1.84*x,3.15,1.84*z,a,2.63,.635,'UV   /   '+q.sign,'#21163f','#f2deff');
    for(const y of [.78,2.41,5.92]){
      part(g,new T.BoxGeometry(3.74,.091,.067),status,x*1.858,y,z*1.858).rotation.y=a;
    }
    for(const k of [-1,1]){
      const u=1.58*k;
      box(x*1.82+u*z,3.3,z*1.82-u*x,.25,5.49,.26,steel,a);
      part(g,new T.BoxGeometry(.094,5.29,.06),status,x*1.98+u*z,3.3,z*1.98-u*x).rotation.y=a;
    }
  }
  const targets=[-.63,.63].map(x=>{
    cylinder(x,1.57,1.9,.53,.23,dark,pi/2);
    cylinder(x,1.57,2,.456,.095,trim,pi/2);
    const orb=part(g,new T.IcosahedronGeometry(.39,1),lit(0xff433b),x,1.57,2.09);
    const edge=part(g,new T.TorusGeometry(.44,.025,6,32),lit(0xff9887),x,1.57,2.21);
    const beam=light(x,1.57,2.5,0xff2916,2.4);
    const fragments=fx.burst(g,'UV lock rupture',0xff474f,.58,{sparks:23,chips:12});
    return {orb,edge,beam,fragments};
  });
  finish();
  const wave=plate(g,0,.048,0,2.7,uv);
  const discharge=light(0,2.4,2.38,uv,9);
  const start=V(q.x-Math.sign(q.x)*1.89,4.74,q.z-1.83),end=V(0,5.63,-21.26);
  const proof=fx.arc(scene,'Tower sync');
  const shocks=[fx.arc(scene,'UV overload'),fx.arc(scene,'UV return')];
  const impact=fx.burst(scene,'Tower impact',0xbc71ff,1.08,{chips:9,sparks:58});
  const terminal=V(),contact=V(),surge=light(0,0,0,0xba74ff,7.6);
  const line=part(scene,new T.PlaneGeometry(.16,9.54).rotateX(-pi/2),lit(uv),q.x,.046,-2.78);
  const chevrons=[];
  for(let i=0;i<4;i++)for(const k of [-1,1]){
    const arrow=part(scene,new T.BoxGeometry(.58,.02,.115),line.material,q.x+k*.2,.055,0);
    arrow.rotation.y=-k*.73;chevrons.push({arrow,i});
  }
  return (t,tower,d)=>{
    g.visible=d.wave>=2;
    const sync=1.24-d.proof;
    proof(sync,start,end,T.MathUtils.smoothstep(sync,0,.12)*T.MathUtils.smoothstep(d.proof,0,.34));
    const age=t-tower.shock;
    const hit=tower.contact;
    const energy=hit&&age>=0?1-T.MathUtils.smoothstep(age,.32,1.16):0;
    if(energy){
      const x=hit.x-q.x,z=hit.z-q.z,k=1.96/Math.max(Math.abs(x),Math.abs(z),.01);
      // Wrap the discharge around the shoulders, clear of the exposed core.
      const yaw=Math.atan2(x,z);
      for(const [i,shock] of shocks.entries()){
        const side=i?1:-1,angle=yaw+side*(1.08+.54*Math.sin(age*14));
        terminal.set(q.x+x*k,4.47+.54*Math.sin(12*age+i),q.z+z*k);
        contact.set(hit.x+1.18*Math.sin(angle),1.86+.82*Math.sin(age*17+i*2),hit.z+1.18*Math.cos(angle));
        shock(age+i,terminal,contact,energy);
      }
      surge.position.set(x,1.98,z);
    }else for(const shock of shocks)shock(age,terminal,contact,0);
    surge.visible=!!energy;surge.material.opacity=energy*.65;
    impact(hit?age:-1,hit?.x,1.61,hit?.z);
    line.visible=!!d.lock&&tower.locks.includes(d.lock);
    for(const {arrow,i} of chevrons){
      arrow.visible=line.visible;
      if(line.visible)arrow.position.z=1.8-((t*3.5+i*2.3)%9.2);
    }
    if(!g.visible)return;
    const live=tower.charge===2&&!tower.timer;
    status.color.setHex(live?0xcb83ff:tower.timer?0x405670:0x685687);
    const chargeAge=t-tower.locks[1].flash;
    const priming=live&&chargeAge>=0&&chargeAge<.74;
    wave.visible=live||age<.73;
    wave.position.y=priming?.05+chargeAge*7.2:.048;
    wave.scale.setScalar(age<.73?1+age*2:1+.02*Math.sin(3*t));
    wave.material.color.setHex(priming?0xf6d6ff:uv);
    discharge.material.opacity=age<.7?1-age/.7:d.proof?.9:live?.17:0;
    targets.forEach(({orb,edge,beam,fragments},i)=>{
      const target=tower.locks[i],hit=t-target.flash<.113;
      fragments(target.hp?-1:t-target.flash,orb.position.x,1.57,2.23);
      const on=target===d.lock;
      orb.visible=tower.charge<=i;
      orb.rotation.set(.8,t,0);
      orb.material.color.setHex(hit?0xffffff:on?0xff3316:0x412632);
      edge.material.color.setHex(on?0xffb291:live?uv:0x62536c);
      beam.visible=on;beam.material.opacity=.63+.26*Math.sin(t*9);
    });
  };
}

function infection(scene){
  // Clip the honeycomb texture to the same 4.4 m strip used for damage.
  const map=paint(256,512,(c,w,h)=>{
    c.fillStyle='#da29084a';c.fillRect(0,0,w,h);
    c.lineWidth=3.1;c.strokeStyle='#ff9658';
    for(let row=-1;row<10;row++)for(let col=-1;col<6;col++){
      c.beginPath();
      for(let i=0;i<6;i++){
        const a=pi/6+i*pi/3;
        c.lineTo(64*col+(row%2)*32+35*Math.cos(a),row*h/10+33*Math.sin(a));
      }
      c.closePath();c.stroke();
    }
    c.fillStyle='#ffdf91';
    for(const x of [0,w-6])c.fillRect(x,0,6,h);
    c.strokeStyle='#fff1b4';c.lineWidth=7;
    for(const k of [-1,1])for(const y of [100,356]){
      c.beginPath();c.moveTo(128+52*k,y-30);c.lineTo(128+83*k,y);c.lineTo(128+52*k,y+30);c.stroke();
    }
  });
  map.wrapT=T.RepeatWrapping;map.repeat.y=6;
  const geo=new T.PlaneGeometry(2*bandHalf,48).rotateX(-pi/2);
  const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  const strips=Array.from({length:3},()=>part(scene,geo,mat,0,.06,0));
  return d=>{
    const w=d.storm||d.burst;
    for(const [i,m] of strips.entries()){
      m.visible=!!w&&i<w.bands.length;if(!m.visible)continue;
      const x=w.axis==='x',at=w.bands[i];m.rotation.y=x?0:pi/2;
      m.position.set(x?at:0,.06,x?0:at);
      mat.opacity=d.burst?1:.56+.39*(1-w.left/warningSeconds);
      mat.color.setScalar(d.burst?3.5:1+.3*Math.sin(w.left*20));
    }
  };
}

// The two halves follow the actual cables. A direct wave start shows the
// same broken shell as a continuous run, without replaying the cuts.
function shell(scene,fx){
  const g=new T.Group();scene.add(g);g.position.set(0,5.63,-22.21);
  const pulse=part(g,new T.IcosahedronGeometry(1.01,1),lit(0xffc343),0,0,0);
  const crown=part(g,new T.TorusGeometry(1.27,.09,6,6),lit(amber),0,0,0);
  const glow=scenery(g).light(0,0,1,amber,5.5);
  const ignition=fx.burst(g,'UV core flare',uv,1.57,{chips:12,sparks:68});
  const plates=[-1,1].map(k=>{
    const mount=new T.Group();g.add(mount);
    const face=new T.Shape();
    face.moveTo(0,1.66);face.lineTo(k*1.67,.89);face.lineTo(k*1.68,-.88);
    face.lineTo(k*.08,-1.74);face.lineTo(k*.33,-.61);face.lineTo(k*.16,.7);face.closePath();
    const panel=part(mount,new T.ExtrudeGeometry(face,{depth:.19,bevelSize:.058,bevelThickness:.09,bevelSegments:3}),
      new T.MeshStandardMaterial({color:0x98512c,roughness:.48,metalness:.59}),0,0,.91);
    const tint=lit(amber);
    for(let i=0;i<4;i++){
      const x=.78+(i%2)*.39,y=.72-i*.47;
      part(mount,new T.TorusGeometry(.242,.033,5,6),tint,x*k,y,1.21);
    }
    panel.rotation.y=k*.062;
    const crack=fx.burst(g,'Plate fracture',0xff9e3a,1.23,{chips:23,sparks:41,smoke:true});
    return {mount,tint,k,crack};
  });
  return (t,d)=>{
    g.visible=d.wave<3;
    if(!g.visible)return;
    ignition(d.proof>0?1.24-d.proof-.12:-1,0,0,1.18);
    pulse.rotation.y=.71*t;
    pulse.scale.setScalar(.93+.066*Math.sin(t*5));
    glow.material.opacity=d.proof?1:d.wires.length?.14:.58+.18*Math.sin(5*t);
    crown.material.color.setHex(d.proof?uv:amber);
    for(const [i,{mount,tint,k,crack}] of plates.entries()){
      const q=d.strands[i],u=q.cut?T.MathUtils.smoothstep(t-(q.cutAt??-1),0,.81):0;
      crack(t-q.cutAt-.13,k*.91,.15,1.4);
      mount.position.set(k*u*1.83,-u*.32,-u*1.05);mount.rotation.z=-k*u*.56;
      tint.color.setHex(q.cut?0x613e39:amber);
    }
  };
}

export function nestView(scene){
  const fx=nestEffects();
  const shield=shell(scene,fx),guide=baitView(scene);
  const gates=vents.map(q=>hatch(scene,q,fx)),lines=feeds.map(q=>wire(scene,q,fx));
  const columns=coils.map(q=>tower(scene,q,fx)),weapon=cleaver(scene),warning=infection(scene);
  return (t,d)=>{
    if(!d)return;
    gates.forEach(draw=>draw(t,d));
    lines.forEach((draw,i)=>draw(t,d.strands[i]));
    columns.forEach((draw,i)=>draw(t,d.towers[i],d));
    guide(t,d.guide);shield(t,d);weapon(t,d.axe);warning(d);
  };
}
