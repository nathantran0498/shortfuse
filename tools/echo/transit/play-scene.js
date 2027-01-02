import * as T from '../../../vendor/three.module.min.js';
import {createGriffinEffects} from '../../../src/modes/campaign/echo-griffin.js';
import {createScout} from '../../../src/agents/scout.js';
import {dress} from '../../../src/agents/uniforms.js';
import {localTravel} from '../../../src/agents/locomotion.js';
import {at,clamp,lerp,raised} from '../../../src/modes/campaign/breach-path.js';

const V=(...args)=>new T.Vector3(...args),smooth=T.MathUtils.smoothstep;
const signal=0x74ffef,alert=0xff4525,amber=0xffb134;
export function scene({map,roster,assets,world,mates,animate,cam,audio,renderer,beam,shine,circle,draw,cube,ball,ring}){
  const ship=animate(assets.Griffin),root=ship.root,fx=createGriffinEffects(world,root,{});
  const shutter=new T.Group();world.add(shutter);
  function panel(group,x,y,z,w,h,l,color,lit=false){
    const material=lit?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color,roughness:.44,metalness:.61});
    const part=new T.Mesh(cube,material);part.scale.set(w,h,l);part.position.set(x,y,z);group.add(part);
    return part;
  }
  const leaves=[-1,1].map(s=>{
    const leaf=new T.Group();shutter.add(leaf);
    panel(leaf,0,1.36,0,1.28,2.72,.12,0x192b3a);
    for(const y of [.62,1.93])panel(leaf,0,y,0,1.18,1.13,.16,0x536878);
    for(const z of [-.093,.093]){
      panel(leaf,-s*.59,1.36,z,.036,2.67,.024,alert,true);
      panel(leaf,0,1.26,z,.66,.042,.026,amber,true);
    }
    return leaf;
  });
  const tailSeal=shutter.clone();world.add(tailSeal);tailSeal.position.z=62.54;
  tailSeal.scale.set(1.93,1.24,1);
  const flank=[-4.2,4.2].map(z=>{
    const frame=new T.Group();map.coaches[4].add(frame);frame.position.set(-2.34,0,z);
    panel(frame,0,1.31,0,.215,2.62,2.76,0x32485e);
    for(const sign of [-1,1]){
      panel(frame,.115,1.28,sign*1.24,.032,2.52,.058,amber,true);
      panel(frame,.124,1.31,sign*.11,.11,.41,.23,alert,true);
      for(const y of [.42,2.17])panel(frame,.12,y,sign*.62,.043,.065,1.12,0x8aa2b9);
    }
    return frame;
  });
  // One mission-local security still. It is never read back from the GPU or written to disk.
  const feed=new T.WebGLRenderTarget(384,216);
  const security=new T.PerspectiveCamera(58,16/9,.09,26);
  const monitor=new T.Mesh(new T.PlaneGeometry(1.39,.782),new T.MeshBasicMaterial({map:feed.texture,color:0x95eded}));
  const screen=new T.Group();world.add(screen);screen.position.set(0,2.07,36);
  panel(screen,0,0,0,1.49,.88,.094,0x172339);
  panel(screen,0,-.55,0,.21,.31,.083,0x394b60);
  panel(screen,.56,-.408,.06,.21,.019,.02,signal,true);
  monitor.position.z=.051;screen.add(monitor);
  const reverse=monitor.clone();reverse.rotation.y=Math.PI;reverse.position.z=-.051;screen.add(reverse);
  let captured=false,observer,roll=0,rotor=0;
  const copies=[];
  function duplicate(hero){
    const m=createScout(assets.WeaponDriver);
    dress(m.scene,assets[hero],hero);m.motion.equip(1,true);
    const ghost=new T.MeshBasicMaterial({color:0x132538,transparent:true,opacity:.94});
    m.scene.traverse(o=>{if(o.isMesh&&!o.material.uniforms)o.material=ghost});
    world.add(m.scene);return {m,ghost};
  }
  let last=-1,mode,cinema,opened=0;
  function reset(){
    fx.resetDamage();ship.mixer.stopAllAction();ship.play('Pursuit',.2,true);
    audio.stop();opened=roll=rotor=0;last=-1;captured=false;screen.visible=false;
    for(const door of flank)door.position.y=0;
    for(const {m} of copies)m.scene.visible=false;
  }
  function event(e,g){
    if(e.type==='break-module')fx.breakModule(e.id,g.time);
    if(e.type==='griffin-down'){fx.defeat(g.time);audio.play('boom',null,null,0,1.5,.62)}
    if(e.type==='cinema'){audio.music(MEDIA.score);audio.play('stationRoll')}
    if(e.type==='doors')audio.play('stationDoors');
    if(e.type==='static'||e.type==='split'){
      audio.play('wall',null,null,0,.82,.54);audio.play('wall',null,null,.24,.72,.76);
    }
    if(e.type==='won')audio.stop();
  }
  function camera(g,tag,time){
    const t=g.film;
    if(tag==='title'){cam.position.set(9.32,3.22,-17.9);cam.lookAt(-2.44,.48,-2.3);return 55}
    if(tag==='intro'){
      cam.position.set(-11+time*.53,6.1-time*.52,102-time*2.3);cam.lookAt(-18.7,2.85,79);return 59;
    }
    if(t<4){
      cam.position.set(3.65-t*.18,2.07+.3*Math.sin(.9*t),-18+t*1.27);cam.lookAt(0,1.59,-6.8);return 55;
    }
    if(t<8.65){
      cam.position.set(3.34+.34*(t-4),1.48,-4.95+.47*(t-4));cam.lookAt(7.91,1.07,.1);return 53;
    }
    if(t<12.94){
      cam.position.set(5.04+(t-8.65)*.17,1.56,.36);cam.lookAt(6.91,1.43,-.24);return 48;
    }
    if(t<14.18){
      cam.position.set(-.37,1.58,4.05-(t-13)*1.3);cam.lookAt(.13,1.31,8.48);return 52;
    }
    cam.position.set(.32,2,-11.24-(t-14.18)*2);cam.lookAt(0,3.59,-21.55);return 54;
  }
  function pointBone(joint,next,direction,weight){
    if(!joint||!next)return;
    const axis=next.getWorldPosition(V()).sub(joint.getWorldPosition(V())).normalize();
    const base=joint.parent.getWorldQuaternion(new T.Quaternion());
    const delta=new T.Quaternion().setFromUnitVectors(axis,direction.normalize());
    const relative=base.clone().invert().multiply(delta).multiply(base);
    joint.quaternion.premultiply(new T.Quaternion().slerp(relative,weight));
    joint.updateWorldMatrix(true,true);
  }
  function projections(g,dt){
    const t=g.film;
    if(!copies.length)for(const p of g.party)copies.push(duplicate(p.hero));
    for(const [i,{m,ghost}] of copies.entries()){
      const body=m.scene;
      body.visible=!!g.party[i].hp&&t>=4&&t<12.48;
      if(!body.visible)continue;
      const a=smooth(t,4+i*.21,8.55),turn=smooth(t,8.16,9.21);
      body.position.set(7.96+i*.36+(i===0?-1.05*turn:0),.02,[-.28,1.41,-2.02,2.91][i]+(1-a)*2.97);
      body.rotation.y=Math.PI+(i===0?turn*Math.PI*.5:0);
      const speed=a<.998?1.34:0;
      m.update(dt,speed,0,false,localTravel(0,-speed,body.rotation.y));
      body.userData.deform.pose(dt,m.motion,0);
      if(i===0){
        const wave=smooth(t,8.91,9.47)*(1-smooth(t,10.5,11.35));
        const pulse=Math.cos((t-9.6)*16.53)*.17;
        const bone=id=>body.userData.deform.root.getObjectByName('R_'+id);
        const wrist=bone('Hand');
        pointBone(bone('Upperarm'),bone('Forearm'),V(-.41,-.59,-.23),wave);
        pointBone(bone('Forearm'),wrist,V(-.68-pulse,.73,-.21),wave);
        const tap=wrist?.getWorldPosition(V())||V(6.5,1.42,-.1);
        for(const at of [9.6,9.98])if(t>at&&t<at+.58){
          const f=(t-at)/.58;
          const shimmer=draw(ring,V(6.42,tap.y,tap.z),signal,1-f,true);
          shimmer.rotation.y=Math.PI*.5;shimmer.scale.setScalar(.045+f*.49);
        }
      }
      ghost.opacity=(.91+.048*Math.sin(t*37+i))*(1-smooth(t,11.04,12.42));
    }
  }
  function update(g,dt,tag){
    mode=tag;cinema=g.mode==='ending'||g.mode==='won';
    const s=g.s,t=g.film||0;
    const step=cinema?t<4?6:11:s.step;
    if(step!==last){renderer.shadowMap.needsUpdate=true;last=step}
    map.update({time:g.time+t,step,local:s.local,dist:s.dist+(cinema?t*15:0),view:cam.position,hero:tag==='title',split:s.split});
    if(s.boarded&&s.phase===1)map.coaches[5].getObjectByName('Boarding door').visible=true;
    for(const door of flank)door.position.y=s.flank?Math.min(2.83,door.position.y+dt*6):0;
    tailSeal.visible=!!g.arenaLocked;
    shutter.visible=cinema||s.phase===4;
    shutter.position.z=8.48;
    opened=cinema?smooth(t,13,14):s.open?Math.min(1,opened+dt*1.6):0;
    for(const [i,leaf] of leaves.entries())leaf.position.x=(i?1:-1)*(.64+1.32*opened);
    if(cinema)projections(g,dt);
    if(!cinema)for(const o of copies)o.m.scene.visible=false;
    screen.visible=!cinema&&s.phase===3&&captured&&s.step<9;
    if(mode==='live'&&s.phase>1){
      if(g.time>=roll){audio.play('stationRoll',null,null,0,.14,.86);roll=g.time+.78}
      if(g.engaged&&g.boss.hp&&g.time>=rotor){
        audio.play('stationRoll',g.boss,null,0,1.64,1.52);
        rotor=g.time+.36;
      }
    }
  }
  function actors(g,dt){
    if(cinema||mode==='title')for(const m of mates)m.scene.visible=false;
    if(!captured&&g.s.seen&&g.s.phase===2&&mode==='live'){
      observer??=duplicate(roster[0]);
      const m=observer.m;
      m.scene.visible=true;m.scene.position.copy(g.me);m.scene.rotation.y=g.me.yaw;
      m.update(.1,2);m.scene.userData.deform.pose(.1,m.motion,0);
      security.position.set(0,g.me.up?5.98:2.97,73);
      security.lookAt(g.me.x,g.me.y+.96,g.me.z);
      renderer.setRenderTarget(feed);renderer.clear();renderer.render(world,security);
      renderer.setRenderTarget(null);m.scene.visible=false;captured=true;
    }
    const b=g.boss,fall=b.hp?0:g.time-b.dead;
    root.visible=g.engaged&&fall<3.5&&!cinema;
    if(!root.visible){
      if(b.dead&&!b.clearedEffects){fx.resetDamage();b.clearedEffects=true}
      return;
    }
    root.position.set(b.x-b.side*fall*1.8,b.y-2.85-3.7*fall*fall,b.z+fall*3.7);
    root.rotation.set(-fall*.34,b.yaw+fall*.56,b.side*(Math.sin(b.clock*2.1)*.075+fall*1.19),'YXZ');
    ship.play(b.hp?b.clip:'Collapse',dt);root.updateMatrixWorld(true);
    if(b.hp){
      const offsets=b.offsets={};
      for(const key of ['Hull',...Object.keys(b.parts)]){
        const side=key.endsWith('L')?1:-1;
        const point=key.startsWith('Pod')?V(side*.13,.14,.9):key.startsWith('Engine')?V(side*.25,.29,.55):V(0,.54,.18);
        offsets[key]=root.getObjectByName(key).localToWorld(point).sub(b);
      }
      const spots=b.sockets();
      if(b.lock){
        const pt=spots.Hull;
        const color=b.lock.wait>.63?amber:alert;beam(pt,b.lock.point,.022,color);shine(pt,.21,color);
        circle(at(b.lock.point.x,b.lock.point.z,.069),2.8,alert,.74);
      }
      for(const [id,value] of Object.entries(b.parts))if(value)shine(spots[id],.09,id.startsWith('Engine')?amber:alert,.8);
    }
    fx.sample(b.clip,0,g.time);
  }
  function objects(g){
    if(cinema||mode==='title')return;
    const {s,boss:b}=g,t=g.time;
    if(s.phase===2&&!s.flank&&!s.split)for(const lock of g.mission.latches)shine(lock,.101+.022*Math.sin(t*7),alert);
    if(g.me.up&&s.beam<18)for(const x of [-2,2])shine(V(x,5.21,g.me.z-s.beam+.5),.14,amber,.61+.33*Math.sin(t*22));
    if(g.engaged&&b.hp)for(const z of [18,54])shine(V(Math.sign(b.x)*2.18,1.1,z),.12,amber,.68+.3*Math.sin(t*13));
    if(s.split)for(const sign of [-1,1])for(let i=0;i<8;i++){
      const a=(t*1.4+i/8)%1;
      draw(ball,V(sign*(1.05+a),.19+1.6*a,62.8+a*4),0xbadcfa,(1-a)*s.split*.31).scale.setScalar(.19+a*.62);
    }
    for(const m of b.markers){
      const k=1-m.wait/m.duration;
      circle(m.pos,m.r,alert);circle(m.pos,k*m.r,alert,.78);
      const point=lerp(m.from,m.pos,k);
      point.y+=(m.grenade?2.46:15)*k*(1-k);
      shine(point,.16,m.grenade?amber:alert);beam(point,raised(point,.31),.068,amber);
    }
    for(const e of g.enemies)if(e.hp&&e.launch>0&&e.launch<1.45)circle(raised(e.point,.055),2.98,amber);
    if(g.warning)shine(raised(g.warning,2.1),.12+.055*Math.sin(t*13),alert);
    if(g.me.boost&&g.me.hp)circle(raised(g.me,.065),.62,0xffd853);
    if(s.broken)for(let i=0;i<5;i++){
      const f=(i/5+t*.43)%1;
      draw(ball,V(.07*Math.cos(t+i),1.56+f*1.19,36),0x324051,(1-f)*.48).scale.setScalar(.12+.32*f);
    }
    if(!g.task)return;
    const o=g.task,c=o.id==='reserve'?amber:o.id==='repair'?alert:signal;
    const q=raised(o,1.48+.055*Math.sin(4.6*t));shine(q,.088,c);
    if(o.id==='key'){
      const key=draw(cube,q,0xffd594);key.scale.set(.31,.19,.043);key.rotation.y=t*2;
    }
    if(o.id==='reserve'||o.id==='main'){
      const f=(t*1.3)%1;
      for(let i=0;i<9;i++){
        const a=(f+i)/9;
        draw(cube,V(Math.sign(o.x)*1.17,.043,36+a*(o.z-36)),c,.9).scale.set(.13,.018,.38);
      }
    }
  }
  return {update,actors,objects,camera,event,reset};
}
