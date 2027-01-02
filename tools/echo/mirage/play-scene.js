import * as T from '../../../vendor/three.module.min.js';
import {createScout} from '../../../src/agents/scout.js';
import {dress} from '../../../src/agents/uniforms.js';
import {bindArsenal} from '../../../src/weapons/armory-models.js';
import {localTravel} from '../../../src/agents/locomotion.js';
import {at,aim,d,lerp,raised} from '../../../src/modes/campaign/breach-path.js';

const V=(...args)=>new T.Vector3(...args),smooth=T.MathUtils.smoothstep;
const teal=0x60fff1,red=0xff3829,blue=0x27baff,gold=0xffae31,white=0xf1ffff;
export function scene({map,roster,assets,world,mates,animate,cam,audio,renderer,beam,shine,circle,draw,cube,ball,ring}){
  const twins=[animate(assets.Alpha),animate(assets.Beta)],decoys=Array.from({length:4},()=>animate(assets.Engineer));
  const burst=[],parts=new Map();
  const myth=createScout(assets.WeaponDriver);
  dress(myth.scene,assets[roster[0]],roster[0]);
  myth.guns={1:{id:'ak'},2:{id:'usp'}};
  bindArsenal(myth,assets.Arsenal.scene,myth.scene);
  myth.motion.equip(1,true);world.add(myth.scene);
  const panel=(parent,x,y,z,w,h,l,c,lit=false)=>{
    const m=new T.Mesh(cube,lit?new T.MeshBasicMaterial({color:c}):new T.MeshStandardMaterial({color:c,metalness:.62,roughness:.4}));
    m.position.set(x,y,z);m.scale.set(w,h,l);parent.add(m);return m;
  };
  const frame=new T.Group();
  for(const sign of [-1,1]){
    panel(frame,sign*1.53,3,0,3.06,6,.18,0x182537);
    for(const y of [.9,3.05,5.18])panel(frame,sign*1.53,y,0,2.91,1.92,.21,0x475768);
    panel(frame,sign*.15,2.94,0,.048,5.86,.223,red,true);
    panel(frame,sign*1.59,1.54,0,2.57,.066,.223,red,true);
    for(const j of [-1,1])panel(frame,sign*.62,1.06,j*.116,.71,.061,.021,gold,true).rotation.z=j*.705;
  }
  const seals=[-.34,-11.9,-54,-60,-96.58,-131.42,-136.03].map(z=>{
    const door=frame.clone();door.position.z=z;world.add(door);return door;
  });
  const curtain=new T.Group();world.add(curtain);curtain.position.z=-117;
  const glass=panel(curtain,0,1.05,0,5,2.1,.14,0x79beee);
  Object.assign(glass.material,{transparent:true,opacity:.32,depthWrite:false});
  for(const x of [-2.45,2.45])panel(curtain,x,1.05,0,.073,2.09,.178,0x425475);
  for(const y of [.07,1.24,2.06])panel(curtain,0,y,0,4.97,.033,.173,blue,true);
  const lift=map.root.getObjectByName('NEXUS / lift'),arms=new T.Group();lift.add(arms);
  for(let j=-1;j<=1;j++){
    const arm=new T.Group();arms.add(arm);arm.position.set(j*2.44,4.8,-5.1);
    panel(arm,0,-.78,0,.23,1.74,.26,0x374051);
    panel(arm,0,-1.66,0,.42,.38,.35,0x151f31);
    panel(arm,0,-1.65,.19,.24,.049,.032,red,true);
    panel(arm,.38,-2.14,0,.19,1.25,.27,0x101727).rotation.z=.68;
    for(const k of [-1,1])panel(arm,.81+k*.142,-2.7,0,.075,.52,.15,0x525768).rotation.z=.48+k*.51;
  }
  const optical=map.root.getObjectByName('Focus ray');
  const hw=renderer.extensions.has('EXT_color_buffer_float');
  let film=false,slow=0,last=-1;
  function reset(g){
    audio.stop();film=false;last=-1;burst.length=0;myth.scene.visible=false;
    for(const m of [...twins,...decoys]){m.root.visible=false;m.serial=-1}
    curtain.position.y=0;g.s.map.reflections=hw;
  }
  function event(e,g){
    if(e.type==='doors')audio.play('stationDoors');
    if(e.type==='shatter'){
      burst.push({pos:e.pos,t:g.time});
      audio.play('wall',e.pos,null,0,1.55,1.42);audio.play('zArc',e.pos,null,.06,1.1,.81);
    }
    if(e.type==='cinema'){myth.guns[1].id=g.me.gun;myth.guns[2].id=g.me.sidearm||'usp';myth.motion.equip(g.me.slot,true);audio.music(MEDIA.score)}
    if(e.type==='won')audio.stop();
    if(e.type==='collapse'||e.type==='sever')audio.play('boom',null,null,0,1,.65);
    if(e.type==='relink'||e.type==='mist'||e.type==='static')audio.play('zArc',e.pos,null,0,.81,e.type==='mist'?.49:1.2);
    if(e.type==='step'||e.type==='countdown')audio.play('lock',null,null,0,.92,e.type==='step'?1.24:.88);
    if(e.type==='echo-steps'){
      const pos=aim(e.pos,g.me.yaw+2.05,0,4);
      for(let i=0;i<4;i++)audio.play('ground',pos,null,.29*i,.89,.95+i%2*.19);
    }
  }
  function camera(g,tag,t){
    if(tag==='title'){cam.position.set(-3.4,2.22,-16.7);cam.lookAt(-1.8,3.45,-25);return 62}
    if(tag==='intro'){
      if(t<2.36){cam.position.set(2.45-t*.65,2.91-t*.37,23.26-t*2);cam.lookAt(-7.23,1.4,13.2);return 57}
      cam.position.set(2.53,1.65,7.46-t*.87);cam.lookAt(.43,1.73,.45);return 48;
    }
    t=g.film;
    if(t<1.72){
      const p=bone(twins[t<.85?0:1],'Core');
      cam.position.copy(p).add(V(.65-(t%.85)*.24,1.02,1.31));cam.lookAt(p.add(V(0,-.12,0)));return 47;
    }
    if(t<4){cam.position.set(2.13,1.83,-130-(t-1.72)*2.1);cam.lookAt(0,1.31,-139.6);return 59}
    if(t<8){cam.position.set(-3.94+(t-4)*.33,2.1,4.42-(t-4)*.38);cam.lookAt(-1.36,1.27,.85);return 48}
    if(t<10.74){cam.position.set(-3.2+.44*(t-8),2.45,-142.99);cam.lookAt(.07,1.18,-139.11);return 66}
    if(t<13.25){cam.position.set(-1.53,1.64,-141.98+(t-10.74)*.19);cam.lookAt(-1.14,1.59,-140.8);return 41}
    const fall=smooth(t,12.7,15.77);
    cam.position.set(0,2.16-6*fall,-141.02-1.43*fall);cam.lookAt(0,2-6*fall,-146);return 84;
  }
  function update(g,dt,mode,t){
    film=g.mode==='ending'||g.mode==='won';
    const {s}=g,m=s.map,f=g.film||0;
    if(mode==='live'&&dt>.074&&++slow>=10)m.reflections=false;
    if(mode==='intro'&&last<0)audio.music(MEDIA.score);
    if(last>=0&&mode==='live'&&!film)audio.stop();
    last=mode==='intro'?t:-1;
    if(film&&f>=12.42)audio.stop();
    m.descent=film?6*smooth(f,12.7,15.77):0;
    m.body=s.courier?.hp?s.courier:null;m.dial=s.dial;m.dead=s.cores.map(c=>!c.hp);
    if(optical)optical.visible=!m.dead[2]&&s.dial===3;
    arms.visible=film&&f>=13.1;
    arms.children.forEach((o,i)=>{o.rotation.z=(i-1)*.27+.48*(1-smooth(f,13.26,15.3))});
    const state=[s.phase===1,s.phase>1,s.phase===2,s.phase>=3,s.locked,!s.done,film&&f>9.6];
    seals.forEach((o,i)=>{
      o.visible=state[i]&&Math.abs(cam.position.z-o.position.z)<43;
      if(i===6)o.position.y=4.7*(1-smooth(f,9.6,11.4))-m.descent;
    });
    curtain.position.y=T.MathUtils.damp(curtain.position.y,s.shifted?-2.3:0,7,dt);
    curtain.visible=cam.position.z< -83&&curtain.position.y> -2.12;
    map.update(m,cam.position,g.time+(film?f:t||0));
  }
  function bone(m,name){
    if(!parts.has(m))parts.set(m,{});
    const b=parts.get(m);b[name]??=m.root.getObjectByName(name);
    return (b[name]||m.root).getWorldPosition(V());
  }
  function actors(g,dt){
    const f=g.film||0;
    twins.forEach((m,i)=>{
      const e=g.boss.twins[i],o=m.root;
      o.visible=cam.position.z< -77&&(!film||f<2);
      if(!o.visible)return;
      if(e){o.position.copy(e);o.rotation.y=e.yaw}
      else{o.position.set(i?7.35:-7.35,i?3.88:.28,-123.77);o.rotation.y=i?-.53:.53}
      m.play(e?.clip||'Ready',dt,e?.serial!==m.serial,e?.clip==='Fall'?Math.min(e.age,2.225):e?.age);
      m.serial=e?.serial;
    });
    decoys.forEach((m,i)=>{
      const e=g.s.copies[i],o=m.root;
      const replay=film&&f>=4&&f<8;
      o.visible=!!(replay||g.s.phase===3&&(g.s.courier?.hp||!film&&g.time-g.s.fell<2.23)&&!e.real&&g.time>=e.off);
      if(!o.visible)return;
      if(replay){
        if(!i){
          o.position.set(-1.36,0,2.52-3.5*smooth(f,4,7.85));
          o.rotation.y=Math.PI-.92*(1-smooth(f,5.7,7.4));
          m.play(f<5.92?'Repair':'Walk',dt);
          const q=bone(m,'Wrist_R');shine(q,.072,gold);
          for(const t of [4.78,5.16])if(f>t&&f<t+.55){
            const h=(f-t)/.55;draw(ring,q,white,1-h).scale.setScalar(h*.44);
          }
        }else{
          o.position.set((i-2)*1.72,0,-2.78);o.rotation.y=Math.PI*(1-smooth(f,5.27,6.27));
          m.play('Ready',dt);
        }
      }else{
        o.position.copy(e);o.rotation.y=e.yaw;
        if(g.s.courier.hp){m.play('Run',dt);badge(m,false)}
        else m.play('Fall',dt,false,g.time-g.s.fell);
      }
    });
    myth.scene.visible=film;
    if(!film)return;
    [myth,...mates].forEach((m,i)=>{
      const root=m.scene;root.visible=f>=1.7&&(f<4||f>=8&&f<13.24);
      if(!root.visible)return;
      const u=smooth(f,1.43+i*.23,4.6+i*.2),speed=u<1?2.34:0;
      root.position.set(i%2?1.14:-1.14,-g.s.map.descent,-139.2-(i<2?1.6:0)+(1-u)*6.4);
      root.rotation.y=(i-1.5)*.154;
      m.update(dt,speed,0,false,localTravel(0,-speed,root.rotation.y));
      root.userData.deform.pose(dt,m.motion,0);
      if(f>8+i*.29)circle(raised(root.position,.055),.62,teal);
    });
  }
  function badge(m,found){
    const p=bone(m,'Wrist_L');
    const q=draw(cube,p,found?gold:teal,.95);q.scale.set(.105,.15,.069);
    if(found)shine(p,.084,gold);
  }
  function unit(g,e,m){
    if(!e.carrier||!e.hp)return;
    const found=g.s.found>g.time;badge(m,found);
    if(found){
      circle(raised(e,.058),.64,gold);
      const p=raised(e,1.11),q=draw(ring,p,gold,.71);q.scale.set(.58,1.09,1);q.quaternion.copy(cam.quaternion);
    }
  }
  function geminiFX(g){
    const b=g.boss,t=g.time;
    const cores=twins.map(m=>bone(m,'Core'));
    b.twins.forEach((e,i)=>{
      const m=twins[i],c=i?blue:red,pt=cores[i],u=e.age;
      if(!e.hp)return;
      shine(pt,e.clip==='Hit_Body'?.17:.078,e.hit>0?white:c);
      if(e.aim){
        if(i){
          const src=bone(m,'Emit_R'),dest=lerp(src,e.aim,g.nav.line(src,e.aim));
          beam(src,dest,u>1.24?.026:.011,c);shine(dest,.11,c);
          circle(at(dest.x,dest.z,g.nav.floor(dest.x,dest.z)+.08),.66,blue);
        }else{
          const a=raised(e.origin,.12),end=raised(e.aim,.12);
          const q=lerp(a,end,g.nav.line(a,end));
          for(const k of [-1,1]){
            const off=v=>aim(v,e.yaw+Math.PI/2,0,k*.5);
            beam(off(a),off(q),.025,red,.86);
          }
          if(u>.51)for(const side of ['L','R']){
            const jet=bone(m,'Jet_'+side);shine(jet,.19,c);
            beam(jet,aim(jet,e.yaw,0,-1.3),.056,c,.68);
          }
        }
      }
      if(e.clip==='Flash'&&u<1.23)shine(bone(m,'Palm_R'),.045+.23*smooth(u,.3,1.03),gold);
      if(e.clip==='Combo')for(const [j,when] of [.45,.97,1.67].entries()){
        const k=1-Math.abs(u-when)/.21;
        if(k>0){
          const p=bone(m,j===1?'Palm_L':'Palm_R');
          shine(p,.19,c,k);beam(p,aim(p,e.yaw+(j===1?-1:1),.14,.77),k*.051,c,k);
        }
      }
      if(e.guard){
        for(let j=-3;j<=3;j++){
          const a=e.yaw+j*.296,q=aim(raised(e,1.07),a,0,1.1);
          const shield=draw(cube,q,c,.3);shield.scale.set(.31,1.99,.04);shield.rotation.y=a;
          for(const sign of [-1,1]){
            const edge=draw(cube,raised(q,.99*sign),c,.92,true);
            edge.scale.set(.34,.026,.04);edge.rotation.y=a;
          }
        }
      }
      if(e.healing){
        const source=bone(m,'Emit_L');
        beam(source,cores[0],.033,teal);
        shine(lerp(source,cores[0],t*2%1),.131,teal);
      }
      if(e.clip==='Revive')circle(raised(e,.05),1+u*.4,white,.76);
    });
    if(b.down){
      const col=b.remaining>3?white:red;
      beam(...cores,.018,col,.79);
      for(let j=0;j<4;j++)shine(lerp(cores[+!b.twins[0].hp],cores[+!!b.twins[0].hp],(j*.25+t*.65)%1),.087,col);
      circle(raised(b.down,.086),1.04+.08*Math.sin(t*9),col);
    }
  }
  function objects(g){
    const {s,time:t}=g;
    if(film){
      const f=g.film;
      if(f<1.72)twins.forEach((m,i)=>shine(bone(m,'Core'),.063,i?blue:red,1-smooth(f,.85*i,.85*(i+1))));
      if(f>=1.72&&f<4)shine(V(0,.072,-131-(f-1.72)*4),.162,teal);
      return;
    }
    for(const fx of burst){
      const v=(t-fx.t)/.68;
      if(v>=1)continue;
      for(let j=0;j<22;j++){
        const p=aim(fx.pos,j*2.377,Math.sin(j*7.3)*.99,1.59*v);
        p.y+=v*(1.9-4*v);
        if(p.y<0)continue;
        const q=draw(cube,p,j%3?teal:white,1-v,true);
        q.scale.set(.038,.129,.013);q.rotation.set(j+v*7,j*.71,v*8);
      }
    }
    while(burst.length&&burst[0].t<t-.68)burst.shift();
    if(g.warning)shine(raised(g.warning,2.2),.14+.066*Math.sin(t*14),red);
    if(g.me.boost)circle(raised(g.me,.07),.64,gold);
    for(const m of g.boss.markers){
      const k=1-m.wait/m.duration,p=lerp(m.from,m.pos,k);
      circle(m.pos,m.r,red);circle(m.pos,k*m.r,red,.69);
      p.y+=2.46*k*(1-k);shine(p,.137,gold);
    }
    for(const e of g.enemies)if(e.hp&&e.launch>0&&e.launch<1.45)circle(raised(e.point,.055),2.98,gold);
    if(s.phase===1&&s.step===1&&s.vehicle)circle(raised(s.vehicle,.087),3,teal,.57);
    if(s.phase===2){
      for(const c of s.cores)if(c.hp&&c.until>t)shine(raised(c,2.23),.4,teal,.63);
      if(s.cores[0].hp)for(let j=0;j<3;j++){
        const q=draw(cube,V(-12.68-j*1.334,.099,-24),j<s.plates?teal:gold,j===s.plates?.46+Math.sin(t*5)*.14:.21,true);
        q.scale.set(1,.009,3.48);
      }
      if(s.cores[1].hp)[g.points.left,g.points.right].forEach((p,i)=>shine(at(p.x-.236,p.z,p.y),.17,s.mic[i]>t?teal:red));
      if(s.cores[2].hp){
        const src=raised(g.points.dish,1.47),dest=V(3.658+(s.dial-3)*1.56,1.47,-50.4);
        beam(src,dest,.021,teal);shine(dest,.118,teal);
      }
    }
    if(s.phase===3){
      const person=s.courier;
      if(person.hp&&Math.abs(person.z+71.3)<.77){
        const lane=Math.round(person.x/8)*8;
        if(Math.abs(lane-person.x)<2.1)draw(cube,V(lane,.058,-71.3),gold,.46,true).scale.set(4.06,.014,1.37);
      }
      for(const v of s.projectors)if(v.hp&&s.courier.hp)shine(v,.128,teal);
      for(const [i,p] of s.tracks.entries()){
        const a=1-(t-p.at)/3.42;if(a<=0)continue;
        const v=aim({...p,y:.024},p.yaw+Math.PI/2,0,(i%2?1:-1)*.098);
        const mark=draw(ball,v,gold,a*.74);mark.scale.set(.077,.009,.158);mark.rotation.y=p.yaw;
      }
      if(s.step===1){
        const p=raised(g.points.key,.53+.089*Math.sin(t*4));
        const card=draw(cube,p,gold);card.scale.set(.34,.19,.055);card.rotation.y=t*2;
        shine(p,.21,gold,.54);beam(p,raised(p,1.32),.013,gold);
      }
    }
    if(g.engaged)geminiFX(g);
  }
  return {reset,event,camera,update,actors,unit,objects};
}
