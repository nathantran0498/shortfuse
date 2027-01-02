import {guns} from '../../../src/weapons/loadout.js';
import {replicaForm,scanLevel} from '../../../src/modes/campaign/echo-scan.js';
import {kindOf} from '../../../src/agents/skills.js';
import {castMotion,usesDevice} from '../../../src/agents/cast-motion.js';
import {pass} from './epilogue.js';
import {docks,slab,walls} from '../../../src/maps/nexus-layout.js';
import * as T from '../../../vendor/three.module.min.js';
import {createScout} from '../../../src/agents/scout.js';
import {dress} from '../../../src/agents/uniforms.js';
import {bindArsenal} from '../../../src/weapons/armory-models.js';
import {localTravel} from '../../../src/agents/locomotion.js';
import {at,aim,d,lerp,raised} from '../../../src/modes/campaign/breach-path.js';

const V=(...args)=>new T.Vector3(...args),smooth=T.MathUtils.smoothstep;
const teal=0x60fff1,red=0xff3829,blue=0x27baff,gold=0xffae31,white=0xf1ffff;
export function scene({map,roster,assets,world,mates,animate,cam,audio,renderer,beam,shine,circle,draw,cube,ball,ring}){
  const snow=pass(world),boss=animate(assets.Architect),samples=docks.map(()=>animate(assets.Replica));
  const hardware=renderer.extensions.has('EXT_color_buffer_float');
  const cell=map.root.getObjectByName('Capacitor • shuttle');
  const nodes={},seen=new Set();
  boss.root.traverse(o=>{
    if(o.isBone)nodes[o.name]=o;
    if(o.isMesh&&!seen.has(o.material)){
      seen.add(o.material);o.material.color.multiplyScalar(.64);o.material.envMapIntensity=.63;
    }
  });
  function agent(name,copy){
    const m=createScout(assets.WeaponDriver);
    const source=copy?replicaForm(assets[name]):assets[name];
    dress(m.scene,source,name);m.band=source.band;m.guns={1:{id:'ak'},2:{id:'usp'}};
    bindArsenal(m,assets.Arsenal.scene,m.scene);m.motion.equip(1,true);
    if(copy){
      const paints=new Map();
      m.scene.traverse(o=>{
        if(!o.isMesh||o.isSkinnedMesh||!o.material.color)return;
        if(!paints.has(o.material)){
          const paint=o.material.clone();
          paint.color.multiply(new T.Color(.51,.39,.48));paint.emissive?.setHex(0x220408);
          paints.set(o.material,paint);
        }
        o.material=paints.get(o.material);
      });
    }
    world.add(m.scene);return m;
  }
  const copies=roster.map(n=>agent(n,true)),myth=agent(roster[0],false);
  let film=false,slow=0,last=-1;
  function reset(g){
    audio.stop();last=-1;film=false;slow=0;g.s.map.reflections=hardware;
    for(const m of copies){m.scene.visible=false;m.owner=null}
    myth.scene.visible=false;
  }
  function event(e,g){
    if(e.type==='doors')audio.play('stationDoors');
    if(e.type==='tap'||e.type==='third')audio.play('seat',null,null,0,1.15,e.type==='tap'?.65:.87);
    if(e.type==='cinema'){audio.music(MEDIA.score);if(e.branch==='core')audio.play('boom')}
    if(e.type==='won')audio.stop();
    if(e.type==='knock'&&g.mode==='ending'&&g.film>6)audio.stop();
    if(e.type==='doors'&&g.mode==='ending'&&g.film>9)audio.music(MEDIA.score);
    if(e.type==='copy-slash')copies[e.who.index].motion.attack(false);
    if(e.type==='cinema'){myth.guns[1].id=g.me.gun;myth.guns[2].id=g.me.sidearm||'usp';myth.motion.equip(g.me.slot,true)}
    if(e.who?.copy&&['shot','reload'].includes(e.type)){
      const m=copies[e.who.index];
      m.motion.play((guns[e.who.gun]?.slot===2?'':'AK')+(e.type==='shot'?'Fire':'Reload'));
    }
  }
  function camera(g,mode,t){
    if(mode==='title'){cam.position.set(3.5,2.14,-118.3);cam.lookAt(-.4,3.36,-131);return 54}
    if(mode==='intro'){
      cam.position.set(-1.71+t*.51,2.45-t*.15,14-t*1.3);cam.lookAt(2.3,1.6,-5);return 63;
    }
    const f=g.film;
    if(f<5){
      cam.position.set(1.15+f*.53,3.55-f*.37,-127.66+f*1.12);cam.lookAt(0,3.3-2.12*smooth(f,.24,3.7),-131);
      return 44+f*3;
    }
    if(f<12){
      cam.position.set(-1.7+(f-5)*.17,1.43,-146.3-(f-5)*.42);cam.lookAt(.28,1.4,-153);return 63;
    }
    if(f<20){
      const k=f-12;cam.position.set(1.3-k*.21,.32+k*.26,31-k*.94);cam.lookAt(0,.25+smooth(k,0,3)*2,25-k*2);return 62;
    }
    cam.position.set(-6.52,2.24,-85.54-(f-20)*.35);cam.lookAt(-8.05,1.97,-92);return 47;
  }
  function update(g,dt,mode,t){
    film=g.mode==='ending'||g.mode==='won';
    const s=g.s,m=s.map,f=g.film||0;
    if(mode==='live'&&dt>.076&&++slow>=9)m.reflections=false;
    if(mode==='intro'&&last<0)audio.music(MEDIA.score);
    if(last>=0&&mode==='live'&&!film)audio.stop();
    if(mode==='intro')last=t;else if(mode==='live')last=-1;
    const exterior=film&&f>=12&&f<20;
    m.printDoors=s.phase===3?[+(!s.step||!!m.printLock),1]:null;
    m.coreDoors=s.phase===4&&!film?[1,+(!s.step||!!m.lock)]:null;
    map.root.visible=!exterior;
    map.update(m,cam.position,g.time+(film?f:t||0));
    if(exterior)map.mirror.visible=false;
    snow(exterior,f-12);
    if(cell)cell.visible=g.points.cell.hp>0;
    if(film&&f>=20){
      world.fog.color.setHex(0x080a12);world.fog.density=.15;
      for(const o of world.children)if(o.isPointLight)o.intensity*=.047;
    }
    boss.root.visible=mode==='title'||m.show&&(!film||f<5);
    if(!boss.root.visible)return;
    const b=g.boss;
    boss.root.position.set(0,.027,-131);boss.root.rotation.y=film?0:b.yaw;
    const clip=film?g.s.result==='relay'?'Shutdown':'Collapse':b.clip;
    boss.play(clip,dt,false,film?Math.min(f,clip==='Shutdown'?4.26:4.53):clip==='Ready'||clip==='Charge'?undefined:Math.min(b.age,2.95));
    boss.root.updateMatrixWorld(true);
    ['I','II','III'].forEach((key,i)=>{
      const hub=nodes['O'+(i+1)+'_Hub'];
      hub.scale.setScalar(b.parts[key]?1:.001);
      if(g.engaged&&b.joints[key])hub.position.copy(hub.parent.worldToLocal(V().copy(b.joints[key])));
    });
  }
  function actors(g,dt){
    const {s,time:t,boss:b}=g,f=g.film||0;
    samples.forEach((m,i)=>{
      const scanning=s.phase===3&&s.step===2;
      m.root.visible=scanning;
      if(!scanning)return;
      m.root.position.set(docks[i],.555,-92);m.root.rotation.y=-docks[i]*.029;
      m.play('Scan',dt,false,s.map.scan);
      const point=raised(g.party[i],scanLevel(s.map.scan,0,2.7,.08,1.85).y);
      circle(point,.54,teal);shine(point,.048,teal);
      beam(raised(point,.14),at(docks[i],-92,3.25-2.62*s.map.scan/2.7),.01,blue,.54);
    });
    for(const m of copies)m.scene.visible=false;
    for(const e of g.enemies){
      if(!e.copy||film)continue;
      const m=copies[e.index],root=m.scene;
      if(m.owner!==e){
        m.owner=e;m.reaction.reset();m.prev={...e};m.fallen=false;
        const slot=e.gun==='knife'?3:guns[e.gun].slot;
        if(slot!==3)m.guns[slot].id=e.gun;
        m.motion.equip(slot,true);
      }
      root.visible=true;root.position.copy(e);root.rotation.y=e.yaw+Math.PI;
      if(!e.hp&&!m.fallen){m.reaction.play('HitBody','Back');m.fallen=true}
      const speed=Math.min(6,d(e,m.prev)/Math.max(.001,dt));m.prev={...e};
      if(e.hp)m.update(dt,speed,0,false);
      let cast=null;
      if(e.hp&&e.cast){
        const c=e.cast,kind=kindOf({hero:e.identity},c.key);
        if(usesDevice(kind)){
          const gesture=castMotion(kind),age=t-c.at;
          const ready=Math.max(.34,c.endTime-c.at-(kind==='laser'?1.32:.24));
          gesture.advance(Math.min(age,ready),()=>true);
          if(age>=ready){gesture.commit(true);gesture.advance(age-ready,()=>true)}
          cast={key:c.key,kind,gesture};
        }
      }
      m.band.value=e.hp&&e.hp<e.max*.25?1+.83*Math.sin(t*19):-20;
      m.reaction.update(dt);root.userData.deform.pose(dt,m.motion,0,e.y,cast);m.reaction.apply();
      if(!e.hp)continue;
      const eye=aim(raised(e,1.57),e.yaw,0,.165);
      for(const k of [-1,1])shine(aim(eye,e.yaw+k*Math.PI/2,0,.047),.026,red);
      if(e.hp<e.max*.25&&Math.cos(t*27+e.index)>.02){
        for(let j=0;j<5;j++)draw(cube,raised(e,.42+(j*.32+t)%1.31),red,.33,true).scale.set(.69,.028,.49);
      }
      if(e.cast){
        shine(aim(raised(e,1.23),e.yaw,0,.25),.137,red);
        const c=e.cast;
        if(c.kind==='beam')beam(c.from,c.end,.035,red);
        else circle(raised(c.pos,.06-c.pos.y),c.x&&!['barrage','lock'].includes(c.kind)?6:3.4,red,.7);
      }
      if(e.trap)circle(raised(e.trap,.06-e.trap.y),1.83,red,.5);
    }
    myth.scene.visible=false;
    if(!film)return;
    [myth,...mates].forEach((m,i)=>{
      const o=m.scene;o.visible=f>=5&&f<20;
      if(!o.visible)return;
      const speed=f<12?1.61:2.09;
      if(f<12)o.position.set((i%2?1:-1)*.83,0,-148-Math.min(5,Math.max(0,f-5.3-(i?i*.49:3.3))*speed));
      else o.position.set((i-1.5)*1.58,0,15.32-i*.69-(f-12)*speed);
      o.rotation.y=0;
      m.update(dt,speed,0,false,localTravel(0,-speed,0));
      if(!i)o.userData.deform.pose(dt,m.motion,0);
    });
  }
  function objects(g){
    const {s,time:t,boss:b}=g;
    if(film){
      const f=g.film;
      if(f<3&&s.result==='core'){
        const p=nodes.Lens.getWorldPosition(V());
        shine(p,.41,white,.7*(1-f/3));
        for(let i=0;i<24;i++){
          const v=aim(p,i*2.39,Math.sin(i),f*(.68+i%4));v.y-=f*f;
          if(v.y>0)shine(v,.047,gold);
        }
      }
      if(f>=20)shine(V(-7.95,2,-90.64),.072+.019*Math.sin(f*6),red);
      return;
    }
    if(g.warning)shine(raised(g.warning,2.2),.18,red);
    for(const m of b.markers){
      const u=1-m.wait/m.duration,p=lerp(m.from,m.pos,u);
      circle(m.pos,m.r,red);circle(m.pos,Math.max(.01,u*m.r),red,.59);
      p.y+=2.46*u*(1-u);shine(p,.137,gold);
    }
    for(const e of g.enemies)if(e.hp&&e.launch>0&&e.launch<1.45)circle(raised(e.point,.055),2.98,gold);
    if(s.phase===1){
      for(let i=0;i<2;i++){
        const p=g.points['pad'+i],end=at(p.x,-6.14,1.36);
        if(s.locks[i]){
          const x=i?7.31:-7.31;
          draw(cube,at(x,2.6,1.22),0x6a1829,.58).scale.set(3.28,2.44,.21);
          for(let j=0;j<9;j++)draw(cube,at(x,2.6,.14+j*.266),red,.76,true).scale.set(3.28,.024,.23);
          circle(raised(p,.046),1.2,gold,.62+.28*Math.sin(t*4));
          const q=draw(ring,end,s.laser?.good&&s.laser?.i===i?gold:red);
          q.scale.setScalar(.64);
        }else{draw(ball,end,0x0b1722).scale.set(.57,.57,.22);circle(raised(p,.046),1.2,teal)}
      }
    }
    if(s.phase===2)for(const [i,q] of [g.points.A,g.points.B].entries()){
      const on=s.stores[i]||s.auto[i]>t;circle(raised(q,.046),3.5,on?teal:gold);
    }
    if(s.phase===3&&g.points.cell.hp)shine(g.points.cell,.22,gold,.76);
    const ray=s.laser||b.ray;
    if(ray){
      const end=lerp(ray.from,ray.to,g.nav.line(ray.from,ray.to));
      // Split the beam around the eye so its near plane never masks the reticle.
      const v=V().copy(end).sub(ray.from),r=ray.fixed?.037:.012,col=ray.good?gold:red;
      const u=V().copy(cam.position).sub(ray.from).dot(v)/Math.max(.00001,v.lengthSq());
      const gap=1.05/Math.max(1,v.length());
      if(u>0&&u<1&&cam.position.distanceTo(lerp(ray.from,end,u))<.65){
        if(u>gap)beam(ray.from,lerp(ray.from,end,u-gap),r,col);
        if(u+gap<1)beam(lerp(ray.from,end,u+gap),end,r,col,.68);
      }else beam(ray.from,end,r,col);
      const pad=ray.fixed?ray.foot:ray.target;
      circle(at(pad.x,pad.z,.07),.81,red,.86);
      shine(end,.094,red);
    }
    if(s.wall){
      draw(cube,s.wall,0x29394d,.95).scale.set(3,2.1,.31);
      for(let j=0;j<5;j++)draw(cube,raised(s.wall,j*.45-.9),red,.9,true).scale.set(3,.026,.33);
    }
    if(!g.engaged)return;
    for(const [k,o] of Object.entries(b.joints)){
      if(b.parts[k])shine(o,k===b.ray?.arm?.52:.29,k===b.ray?.arm?gold:red);
      else for(let j=0;j<10;j++){
        const a=(t*.86+j*.1)%1;
        const pos=at(o.x+Math.sin(t*6+j)*a*.42,o.z+Math.cos(j*7)*.27,o.y+2.1*a);
        if(a<.37)shine(pos,.22,0xff5c1c,1-a);
        else draw(ball,pos,0x1c1e2a,(1-a)*.52).scale.setScalar(.16+.42*a);
      }
    }
    if(b.sweep?.to)beam(b.sweep.from,b.sweep.to,.063,red);
    for(const i of b.ray?.walls||[]){
      const [x,z]=slab(walls[i],s.map.slides[i]),[u,v]=slab(walls[i],1-s.map.targets[i]);
      beam(at(x,z,.06),at(u,v,.06),.088,gold);
    }
    if(b.crush)circle(b.crush.pos,3,Math.sin(t*25)>0?red:gold);
    if(b.cast){
      const c=b.cast;shine(nodes.Palm_R.getWorldPosition(V()),.32,teal);
      if(c.id==='Scout'){
        beam(c.from,c.to,.09,red);
        for(const k of [-1,1]){
          const a=Math.atan2(c.to.x-c.from.x,c.to.z-c.from.z)+k*Math.PI/2;
          beam(aim(raised(c.from,-1.33),a,0,1.25),aim(raised(c.to,-1.33),a,0,1.25),.035,red);
        }
      }
      if(!['Miro','Scout','Myth'].includes(c.id)){circle(c.pos,4.3,red);circle(c.pos,4.3*(t-c.at)/2.6,gold)}
      if(s.device?.hp){draw(cube,c.pos,0x272a39).scale.set(.65,.9,.64);shine(raised(c.pos,.46),.15,red)}
    }
    if(b.band===3||b.hot>t){
      shine(b.core,b.open?.48:.29,b.open?white:red);
      if(b.final){
        const iris=draw(ring,b.core,white);
        iris.scale.setScalar(.54+(b.remaining%3)*.19);iris.quaternion.copy(cam.quaternion);
      }
    }
  }
  return {reset,event,camera,update,actors,objects};
}
