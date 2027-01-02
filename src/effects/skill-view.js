import {wardenHands,fieldDevice} from '../agents/warden/warden-live.js';
import {wardenKeys} from '../agents/warden/warden.js';
import {setDeviceContact} from '../agents/device-contact.js';
import {glare,flashColors} from './flash.js';
import {viewKit} from './remote-effects.js';
import {anchorView,refraction,opticalBurst} from '../agents/vitra/vitra-optics.js';
import {roseDevice} from '../agents/amore/amore-gear.js';
import {cocoonCore,cocoonView} from '../agents/suture/cocoon-view.js';
import {warpFlight} from '../agents/suture/suture-flight.js';
import {warpOrb,riftLights} from '../agents/suture/suture-light.js';
import {alloyBreak} from './alloy-view.js';
import {ultimateWarnings} from '../ui/ultimate-warnings.js';
import {laserEffect,laserWarning} from './laser-view.js';
import {laserHands,laserGun} from '../agents/scout/scout-gear.js';
import {sphericalBlast,circuitIndicator} from './blast-view.js';
import {gripFor,heldCoda,codaView} from '../agents/coda/coda-devices.js';
import {wildMist} from '../agents/amore/amore-view.js';
import {bodyEffects} from './status-vfx.js';
import {faceEffects} from './face-effects.js';
import {crossesStatic} from '../agents/speare/speare.js';
import {staticField,surgeView,surgeImpact,energyTool,energyModel} from '../agents/speare/speare-view.js';
import {tumble} from '../agents/throw-motion.js';
import {wallWear,wallBreak} from './fortification.js';
import {grenadeField} from './grenade-view.js';
import {sandForm} from './sand-forms.js';
import {sandSurface} from './sand-view.js';
import {duneRig,isSandTool} from '../agents/dune/dune-motion.js';
import {sutureRig,isSutureAction} from '../agents/suture/suture-motion.js';
import {cameraOverlay} from '../core/vision.js';
import {centreHeight,smokeDuration,smokeOpacity,smokeShading,perfumeDelay,perfumeDuration} from './smoke.js';
import {duration,effectBar} from './status-effects.js';
import {placementView,hasPlacement} from './placement-view.js';
import {isZone,lockWarning} from './zones.js';
import {attachZone,warningIcon} from './zone-view.js';
import * as T from '../../vendor/three.module.min.js';
import {bindCase} from '../modes/pvp/case-motion.js';
import {abilityBar} from '../ui/skill-icons.js';
import {droneTime} from '../agents/skills.js';
import {finish} from '../weapons/finishes.js';
import {tacticalMap} from '../ui/tactical-map.js';


const palette=[0x50dfff,0xff6461],gold=0xffbc45,steel=0x597183,dark=0x152738;
const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(1,20,14),cylinder=new T.CylinderGeometry(1,1,1,24);
const ring=new T.RingGeometry(.975,1,72);
const up=new T.Vector3(0,1,0),pos=o=>new T.Vector3(o.x,o.y??.03,o.z);
const mats=new Map();
function mesh(root,geo,c,x,y,z,w,h,d,flat=false) {
  const id=c+'-'+flat;
  if(!mats.has(id)) mats.set(id,flat?new T.MeshBasicMaterial({color:c,side:T.DoubleSide}):
    new T.MeshStandardMaterial({color:c,roughness:.45,metalness:.23}));
  const material=mats.get(id);
  if(!flat && !material.name) {
    material.name=c===steel?'Brushed':c===dark?'Graphite':'Rubber';
    finish(material);
  }
  const m=new T.Mesh(geo,material);
  m.position.set(x,y,z);m.scale.set(w,h,d);root.add(m);return m;
}
function circle(root,r,c) {
  const m=mesh(root,ring,c,0,.055,0,r,r,r,true);m.rotation.x=-Math.PI/2;
  m.userData.radius=r;return m;
}
const torus=new T.TorusGeometry(1,.085,8,28);
const faceted=new T.CylinderGeometry(1,.93,1,8);
const ice=0x80fff0,ivory=0xe3e5d6,violet=0xcd97ff,black=0x071323;

const isGrenade=kind=>kind==='grenade'||kind==='flash';
const prismShape=new T.OctahedronGeometry(1);
function lightShard(large=false) {
  const shard=new T.Group();
  const core=mesh(shard,prismShape,0x15a67c,0,0,0,.046,.099,.042);
  mesh(core,prismShape,0xa2ffda,0,.32,0,.73,.8,.86,true);
  for(let i=0;i<3;i++) {
    const arm=new T.Group();
    arm.rotation.y=i*Math.PI*2/3;
    mesh(arm,prismShape,0xfac275,.039,-.009,0,.014,.067,.026);
    mesh(arm,prismShape,0x12372d,.049,-.01,0,.009,.044,.017);
    shard.add(arm);
  }
  glow(shard,0x50ffbd,0,.065,0,.16);
  if(large) {
    shard.scale.setScalar(1.42);
    for(let i=0;i<2;i++) {
      const halo=circle(shard,.088+i*.016,i?gold:0x8bffdc);
      halo.position.y=0;halo.rotation.x=.82+i*1.5;
    }
  }
  shard.userData.animate=dt=>{shard.rotation.y+=dt*2.5;};
  return shard;
}
function gadget(kind,c) {
  if(kind==='prism'||kind==='optic') return lightShard(kind==='optic');
  if(gripFor[kind]) return heldCoda(kind);
  if(energyTool(kind)) return energyModel(kind);
  const g=new T.Group();
  const part=(...args)=>mesh(g,cube,...args);
  const disc=(x,y,z,r,h,color,lit=false)=>mesh(g,cylinder,color,x,y,z,r,h,r,lit);
  const band=(y,r,color,h=.015)=>mesh(g,faceted,color,0,y,0,r,h,r);
  const lens=(x,y,z,r,col)=>{
    disc(x,y,z,r,.042,steel).rotation.x=Math.PI/2;
    disc(x,y,z-.022,r*.87,.014,black).rotation.x=Math.PI/2;
    mesh(g,ball,col,x,y,z-.029,r*.59,r*.59,r*.26,true);
    mesh(g,ball,ivory,x-r*.21,y+r*.21,z-.041,r*.13,r*.13,r*.09,true);
  };
  if(['atomizer','perfume','wild'].includes(kind)) return roseDevice(kind);
  if(isSandTool(kind)) return sandForm(kind);
  if(kind==='warp') {
    return warpOrb();
  } else if(kind==='rift') {
    return riftLights();
  } else if(kind==='tether') {
    for(const side of [-1,1]) disc(0,side*.051,0,.034,.01,steel);
    disc(0,0,0,.025,.1,dark);
    for(let i=-3;i<=3;i++) disc(0,i*.009,0,.027,.005,i%2?ice:violet,true);
    const cord=mesh(g,cylinder,ice,.09,.032,.016,.002,.185,.002,true);
    g.userData.thread=cord;
  } else if(kind==='cocoon') {
    return cocoonCore();
  } else if(kind==='laser') {
    part(dark,0,.14,-.18,.32,.29,.87);
    for(const s of [-1,1]) {
      part(steel,s*.16,.15,-.19,.083,.23,.92);
      part(c,s*.16,.269,-.29,.046,.012,.61,true);
      for(let j=0;j<5;j++) part(black,s*.123,.293,-.14-j*.059,.045,.018,.029);
      part(steel,s*.076,.351,-.23,.026,.147,.12).rotation.z=-s*.22;
    }
    for(let i=0;i<4;i++) part(gold,0,.29,-i*.12,.122,.02,.03,true);
    part(dark,0,.36,-.29,.13,.13,.18);
    part(black,0,.36,-.19,.118,.11,.035);
    part(ice,0,.36,-.17,.075,.006,.004,true);
    part(ice,0,.36,-.17,.006,.069,.004,true);
    for(const z of [-.67,-.72,-.76]) disc(0,.144,z,.143,.044,z===-.72?gold:steel).rotation.x=Math.PI/2;
    lens(0,.144,-.79,.135,ice);
  } else if(kind==='lock') {
    band(.16,.335,dark,.32);
    disc(0,.61,0,.16,.76,violet,true);
    for(let i=0;i<6;i++) {
      const a=i*Math.PI/3;
      part(steel,.226*Math.cos(a),.6,.226*Math.sin(a),.085,.83,.127).rotation.y=-a;
    }
    for(const y of [.15,.3,.94]) band(y,.31,gold,.033);
    for(const y of [.44,.68,.82]) band(y,.193,black,.043);
    band(1,.268,dark,.105);
    disc(0,1.06,0,.15,.026,c,true);
    disc(0,1.08,0,.105,.029,black);
    mesh(g,ball,violet,0,1.091,0,.07,.038,.07,true);
  } else if(isGrenade(kind)) {
    const flash=kind==='flash',col=flash?0xffdf56:violet;
    band(.134,.144,flash?ivory:dark,.232);
    for(const y of [.02,.245]) band(y,.159,steel,.046);
    for(const y of [.064,.198]) disc(0,y,0,.145,.014,col,true);
    for(let i=0;i<8;i++) {
      const a=i*Math.PI/4;
      part(black,.131*Math.sin(a),.132,.131*Math.cos(a),.054,.091,.025).rotation.y=a;
      part(col,.145*Math.sin(a),.132,.145*Math.cos(a),.026,.062,.009,true).rotation.y=a;
    }
    band(.29,.093,black,.059);
    part(steel,.055,.331,0,.208,.029,.079);
    part(steel,.16,.205,0,.026,.265,.074).rotation.z=.097;
    mesh(g,torus,gold,-.102,.325,.034,.061,.061,.061).rotation.x=-.63;
    part(c,0,.347,0,.047,.005,.048,true);
  } else if(kind==='drone'||kind==='alarm'||kind==='camera') {
    const drone=kind==='drone',alarm=kind==='alarm';
    const col=drone?ice:violet;
    part(dark,0,.104,0,.32,.14,.237);
    part(drone?steel:ivory,0,.178,0,.298,.041,.216);
    for(const s of [-1,1]) {
      if(drone) for(const a of [-1,1]) {
        const wheel=(r,x,w,t)=>disc(x*s,.092,a*.103,r,w,t).rotation.z=Math.PI/2;
        wheel(.093,.187,.08,black);wheel(.066,.229,.01,steel);wheel(.035,.236,.007,c);
      }
      if(alarm) {
        part(dark,s*.11,.242,0,.047,.149,.075).rotation.z=-s*.43;
        part(c,s*.14,.31,0,.042,.03,.081,true).rotation.z=-s*.43;
      }
      part(black,s*.109,.196,.032,.046,.014,.112);
      for(let j=0;j<3;j++)part(col,s*.109,.204,j*.03,.032,.004,.008,true);
    }
    if(kind==='camera') {
      part(steel,0,.135,.137,.073,.093,.15);
      part(dark,0,.133,.205,.248,.225,.033);
    }
    mesh(g,ball,dark,0,.183,-.058,.101,.092,.107);
    lens(0,.188,-.159,.083,col);
    disc(0,.264,-.046,.043,.026,c,true);
    disc(0,.279,-.046,.031,.009,black);
  } else if(kind==='wall') {
    part(black,0,.071,0,.355,.145,.251);
    for(let i=-2;i<=2;i++) {
      part(i===0?steel:dark,i*.07,.159,0,.065,.063,.252);
      part(c,i*.07,.194,-.051,.056,.009,.012,true);
      for(const j of [-1,1]) disc(i*.07,.194,j*.102,.009,.009,steel);
      part(gold,i*.07,.196,.039,.043,.009,.013).rotation.y=-.65;
    }
    for(const s of [-1,1]) part(steel,s*.173,.085,0,.033,.15,.289);
  } else {
    const low=kind==='trap',h=low?.072:.154;
    part(dark,0,h*.5,0,.334,h,.247);
    part(steel,0,h,0,.324,.032,.238);
    for(const s of [-1,1]) {
      part(black,.127*s,h+.018,0,.054,.043,.267);
      for(let j=-2;j<=2;j++) part(j===0?c:steel,.127*s,h+.042,j*.044,.033,.009,.018);
      part(low?ivory:gold,0,h+.021,s*.11,.194,.035,.029);
    }
    disc(0,h+.032,0,.098,.046,black);
    disc(0,h+.06,0,.078,.012,low?ice:gold,true);
    disc(0,h+.069,0,.064,.009,dark);
    if(low) mesh(g,ball,ice,0,h+.076,0,.041,.019,.041,true);
    else for(const s of [-1,1])part(gold,s*.016,h+.08,0,.013,.01,.062,true).rotation.y=.48;
  }
  // The same palm-sized model is used in both rigs, in flight and on impact.
  if(isGrenade(kind)) g.scale.set(.22,.35,.22);
  if(kind==='satchel') {
    for(const s of [-1,1]) {
      part(steel,s*.112,.082,.126,.026,.151,.012);
      part(gold,s*.04,.089,.127,.074,.026,.011,true).rotation.z=s*.43;
    }
    part(c,0,.045,.127,.11,.009,.013,true);
    g.scale.set(.229,.46,.235);
  }
  return g;
}
import {isWeather,weatherRig} from '../agents/bruma/bruma-motion.js';
import {stormView,mistView,pressureView} from '../agents/bruma/bruma-view.js';
export function holdDevice(rig,animations) {
  const holder=new T.Group(),binding=bindCase(rig,holder);
  const full=!!rig.getObjectByName('WeaponMount');
  let last,suture,dune,laser,weather,warden;
  return (kind,team,dt,pose,customModel)=>{
    if(!full && last!==kind) setDeviceContact(rig,null);
    if(last && last!==kind) {
      if(wardenKeys[last]) warden?.hide();
      else if(isWeather(last)) weather?.hide();
      else if(isSandTool(last)) dune.hide();
      else if(isSutureAction(last)) suture.show(false);
      else binding.show(false);
      if(last==='optic') holder.getObjectByName('OpticCharge')?.userData.dispose();
      if(gripFor[last] || isSandTool(last) || last==='wild') holder.children[0]?.userData.dispose?.();
      holder.clear();
      last=null;
    }
    if(wardenKeys[kind]) {
      if(!full) {
        warden??=wardenHands(rig,true);
        warden.show(kind,pose);last=kind;
      }
      return;
    }
    if(isWeather(kind)) {
      if(!full) {
        weather??=weatherRig(rig,true);
        weather.update(kind,pose);last=kind;
      }
      return;
    }
    if(!kind || full && ((gripFor[kind] && rig.userData.deform) || ((energyTool(kind)||isSutureAction(kind)) && rig.userData.deform) || kind==='prism'||kind==='optic'||(kind==='laser' && rig.userData.deform))) return;
    if(kind!==last) {
      holder.scale.setScalar(1);
      if(kind!=='smoke' && kind!=='barrage') {
        const model=customModel??(kind==='atomizer'?roseDevice(kind,true):kind==='laser' && animations?laserGun():gadget(kind,palette[team]));
        if(kind==='lock') model.scale.set(.53,.39,.53);
        if(kind==='laser' && !animations) model.rotation.x=-.75;
        model.userData.gripScale=model.scale.clone();
        holder.add(model);
      }
      if(isSandTool(kind)) {
        dune??=duneRig(rig,holder);
      } else if(isSutureAction(kind)) {
        suture??=sutureRig(rig,holder);
        suture.show(true);
      } else {
        if(!gripFor[kind] && !energyTool(kind) && !isGrenade(kind) && kind!=='satchel') holder.scale.set(.62,.44,.59);
        binding.show(true);
      }
      last=kind;
    }
    if(!energyTool(kind) && !isSandTool(kind)) holder.children[0]?.userData.animate?.(dt);
    if(kind==='laser' && animations) {
      laser??=laserHands(rig,animations);
      laser(holder,pose);
    } else if(isSandTool(kind)) dune.update(kind,pose);
    else if(isSutureAction(kind)) suture.update(kind,pose);
    else if(kind==='prism'||kind==='optic') {
      if(binding.optical(kind,pose)) return;
      const gem=holder.children[0],ult=kind==='optic';
      const charge=ult && pose.windTime>=0?Math.min(1,pose.windTime/duration.channel):0;
      binding.device('flash',ult?{...pose,spent:false,drop:Math.max(pose.fold,T.MathUtils.smoothstep(charge,.92,1)),open:.64}:pose);
      holder.scale.setScalar(ult?.82+.27*charge:.8);
      gem.rotation.y+=dt*charge*8;
    } else binding.device(gripFor[kind]||kind,pose,gripFor[kind]?kind:null);
    if(!full && !isSandTool(kind)) {
      const release=kind==='aftershock'?0:T.MathUtils.smoothstep(pose.open,.06,.88);
      const weight=T.MathUtils.smoothstep(pose.raise,.06,.78)*(1-pose.drop)*(1-release);
      setDeviceContact(rig,holder,kind,weight);
    }
    if(full) pose.blend?.(pose.raise,pose.drop);
  };
}

// Fallback for older WebGL 1 devices without depth textures.
function smokeCloud(radius,sand,perfume,cold) {
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{age:{value:0},opacity:{value:1},hostile:{value:0}},
    vertexShader:`
      varying vec3 vLocal;
      varying vec3 vEye;
      void main() {
        vLocal=position;
        vec4 eye=modelViewMatrix*vec4(position,1.);
        vEye=normalize(normalMatrix*normal);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec3 vLocal;
      varying vec3 vEye;
      uniform float age,opacity,hostile;
      ${smokeShading}
      void main() {
        float rim=pow(1.-abs(vEye.z),3.);
        vec3 tint=${perfume?'roseColor(smokeColor(vLocal,age,rim),vLocal,age,rim)':cold?'coldColor(vLocal,age,rim,hostile)':sand?'sandColor(smokeColor(vLocal,age,rim))':'smokeColor(vLocal,age,rim)'};
        gl_FragColor=vec4(${perfume?'roseRim':'smokeRim'}(tint,rim,age,hostile),opacity);
        #include <colorspace_fragment>
      }`
  });
  const cloud=new T.Mesh(ball,mat);
  cloud.position.y=sand?0:centreHeight;
  cloud.scale.setScalar(radius);
  return cloud;
}
const flareTexture=(()=>{
  const data=new Uint8Array(64*64*4);
  for(let i=0;i<4096;i++) {
    const d=Math.hypot(i%64-31.5,(i>>6)-31.5)/32;
    data.set([255,255,255,255*Math.pow(Math.max(0,1-d),2.4)],i*4);
  }
  const t=new T.DataTexture(data,64,64);
  t.magFilter=T.LinearFilter;t.needsUpdate=true;
  return t;
})();
const sprites=new Map();
function glow(g,color,x,y,z,size) {
  if(!sprites.has(color)) sprites.set(color,new T.SpriteMaterial({map:flareTexture,color,
    blending:T.AdditiveBlending,transparent:true,depthWrite:false}));
  const light=new T.Sprite(sprites.get(color));
  light.position.set(x,y,z);light.scale.setScalar(size);g.add(light);return light;
}

function smokeSide(cloud,eye,o) {
  const inside=Math.hypot(eye.x-o.x,eye.y-o.y-cloud.position.y,eye.z-o.z)<=cloud.scale.x;
  const side=inside?T.BackSide:T.FrontSide;
  if(cloud.material.side!==side) {cloud.material.side=side;cloud.material.needsUpdate=true;}
}

export function createDevice(o,ground) {
  if(o.kind==='cocoon') return cocoonView(o);
  if(wardenKeys[o.kind]||o.kind==='gateEnd') return fieldDevice(o,ground);
  if(o.kind==='mistJet') return mistView(o);
  if(o.kind==='cyclone') return stormView(o);
  if(o.kind==='pressure') return pressureView(o,ground);
  if(gripFor[o.kind]) return codaView(o);
  if(o.kind==='wild') return wildMist(o);
  if(o.kind==='staticField') return staticField(o);
  if(o.kind==='surge') return surgeView(o,mesh,cube,palette[o.owner.team]);
  if(o.kind==='grenade' && !o.flying) return grenadeField(o,ground);
  const g=new T.Group(),c=palette[o.owner.team];
  if(!o.flying && ['sandwall','sandstorm','quicksand'].includes(o.kind)) return sandSurface(o,c,ground);
  switch(o.kind) {
    case 'prism': {
      const shard=lightShard();
      g.add(shard);
      g.userData.animate=dt=>{
        shard.userData.animate(dt);
        if(o.fuse!==undefined) shard.scale.setScalar(1+.18*Math.sin(o.fuse*54));
      };
      break;
    }
    case 'anchor':return anchorView(o);
    case 'optic': {
      circle(g,.78,0x62ffcf);circle(g,.61,gold);
      const halo=glow(g,0x37ffc1,0,.2,0,1);
      const pieces=Array.from({length:12},(_,i)=>mesh(g,prismShape,i%2?gold:0x86ffd0,0,0,0,.025,.1,.025,true));
      g.userData.animate=dt=>{
        const f=Math.min(1,o.age/duration.channel);
        halo.scale.setScalar(.78+1.4*f);
        g.rotation.y+=dt*(1+5*f*f);
        pieces.forEach((m,i)=>{
          const t=(i/12+o.age*.7+f*f)%1,a=i*Math.PI/6,r=.78-.44*t;
          m.position.set(r*Math.sin(a),.08+t*(.53+.55*f),r*Math.cos(a));
          m.scale.set(.022,.085+.12*f,.022).multiplyScalar(Math.sin(t*Math.PI));
        });
      };
      break;
    }
    case 'perfume': {
      // A translucent plume during the existing fuse. At ignition the regular
      // smoke shell takes over with identical coordinates and shader time.
      const device=roseDevice('perfume');
      g.add(device);
      let plume;
      g.userData.animate=(_,eye,camera)=>{
        if(!o.trigger) {if(plume) plume.visible=false;return;}
        if(!plume) {
          plume=smokeCloud(o.radius,false,true);
          plume.name='RoseBloom';
          g.add(plume);
        }
        const t=T.MathUtils.smoothstep(o.age,0,perfumeDelay);
        const radius=.05+(o.radius-.05)*t;
        plume.scale.setScalar(radius);
        plume.position.y=.28+(centreHeight-.28)*t;
        const mat=plume.material;
        mat.uniforms.age.value=smokeDuration-perfumeDuration+o.age-perfumeDelay;
        mat.uniforms.hostile.value=Number(!!eye && eye.team!==o.owner.team);
        mat.uniforms.opacity.value=t*(.38+.62*t*t*t);
        if(camera) smokeSide(plume,camera.position,o);
      };
      g.userData.dispose=()=>plume?.material.dispose();
      break;
    }
    case 'atomizer': {
      const flower=roseDevice(o.kind);
      g.add(flower);g.rotation.set(o.tilt||0,o.base,0,'YXZ');
      g.userData.animate=()=>flower.userData.status(o);
      g.userData.animate();
      break;
    }
    case 'oilJet': {
      const jet=mesh(g,ball,0xffbed7,0,0,0,.03,.24,.03,true);
      jet.quaternion.setFromUnitVectors(up,o.dir);
      jet.position.copy(o.dir).multiplyScalar(-.24);
      glow(g,0xff94bd,0,0,0,.22);
      g.userData.animate=()=>g.position.copy(o);
      break;
    }
    case 'warp': return warpFlight(o);
    case 'rift': {
      const high=o.seamHeight,alongX=o.w>o.d;
      const split=new T.Group();g.add(split);
      split.position.copy(o.seam).sub(pos(o));
      split.position.y-=.15;
      split.rotation.set(o.seamTilt||0,o.seamYaw,0,'YXZ');
      const foot=split.position.clone(),rise=new T.Vector3(0,1,0).applyQuaternion(split.quaternion);
      const edges=[0,.045,-.015,.027,-.075,-.04,-.115,-.043,-.093,0];
      function fissure(x,y,toX,toY,width,color) {
        const length=Math.hypot(toX-x,toY-y);
        const part=mesh(split,cube,color,(x+toX)/2,(y+toY)/2,0,width,length+.008,.012,true);
        part.rotation.z=Math.atan2(x-toX,toY-y);
      }
      for(let i=1;i<edges.length;i++) {
        const h=high/(edges.length-1),x=edges[i-1],y=(i-1)*h;
        fissure(x,y,edges[i],y+h,.026,violet);
        if(i%2===0) fissure(x,y,x+(i%4?.137:-.14),y+.64*h,.009,ice);
      }
      const glint=glow(split,violet,0,0,0,.5);
      const panel=new T.Group();g.add(panel);
      const w=Math.max(o.w,o.d);
      panel.rotation.y=o.yaw+(alongX?0:Math.PI/2);
      const glass=mesh(panel,cube,0x833cf8,0,o.h/2,0,w,o.h,.095,true);
      glass.material=glass.material.clone();
      Object.assign(glass.material,{opacity:.22,transparent:true,depthWrite:false});
      g.userData.dispose=()=>glass.material.dispose();
      for(const n of [-1,1]) {
        mesh(panel,cube,ice,0,n<0?.03:o.h,0,w,.034,.115,true);
        mesh(panel,cube,violet,n*w/2,o.h/2,0,.033,o.h,.115,true);
      }
      const sweep=mesh(panel,cube,violet,0,0,0,w,.019,.12,true);
      g.userData.animate=()=>{
        const progress=o.barrier || o.disabled?1:T.MathUtils.smoothstep(o.age,0,.125);
        split.visible=!o.barrier && progress>0;
        split.position.copy(foot).addScaledVector(rise,high*(1-progress));
        split.scale.y=progress;
        glint.visible=progress<1;
        panel.visible=!!o.barrier;
        panel.scale.y=Math.min(1,o.age*6);
        sweep.position.y=(o.age*.7%1)*o.h;
      };
      break;
    }
    case 'tether': {
      circle(g,.44,violet);circle(g,.33,ice);
      glow(g,violet,0,.12,0,.84);
      const thread=mesh(g,cylinder,ice,0,0,0,.012,1,.012,true);
      g.userData.animate=()=>{
        const q=o.target,d=pos(q).sub(pos(o));d.y=(q.ground||0)-o.y+q.height+.85-.32*q.duck;
        thread.position.copy(d).multiplyScalar(.5);
        thread.scale.y=d.length();
        thread.quaternion.setFromUnitVectors(up,d.normalize());
      };
      break;
    }
    case 'wall': {
      const w=o.w/7,rails=[];
      g.rotation.y=o.yaw;
      for(let i=-3;i<=3;i++) {
        mesh(g,cube,steel,i*w,o.h/2,0,w-.018,o.h,.315);
        mesh(g,cube,dark,i*w,o.h*.58,0,w*.85,o.h*.69,.33);
        rails.push(mesh(g,cube,c,i*w,o.h*.8,0,w*.85,.085,.346,true));
        for(let j=0;j<3;j++) mesh(g,cube,steel,i*w,.79+j*.126,0,w*.5,.045,.34);
        mesh(g,cube,gold,i*w,.14,0,w,.085,.34);
        for(const side of [-1,1]) {
          mesh(g,cube,dark,i*w+side*w*.42,.32,0,.14,.64,.39);
          mesh(g,cube,steel,i*w+side*.13,1.36,0,.27,.05,.342).rotation.z=.64*side;
        }
      }
      wallWear(g,o,rails,c);
      break;
    }
    case 'smoke':g.add(smokeCloud(o.radius,o.sand,o.perfume,o.cold));break;
    case 'laser':return laserEffect(o);
    case 'barrage':break;
    default:
      g.add(gadget(o.kind,c));
      if(isSandTool(o.kind)) g.userData.dispose=g.children[0].userData.dispose;
      if(!o.flying && ['alarm','trap','lock'].includes(o.kind)) glow(g,o.kind==='trap'?ice:violet,0,o.kind==='lock'?1.1:.16,0,o.kind==='lock'?2:1);
  }
  if(o.kind==='camera') g.rotation.set(o.tilt||0,o.base,0,'YXZ');
  g.position.copy(pos(o));return g;
}

export function placementProjector(world,ground,color=0x13ffca) {
  return placementView(world,kind=>gadget(kind,ice),color,ground);
}

// Rehearsals and matches share the same world-space devices and impacts.
// The gallery has no match HUD, combat prompts or ability inventory.
export function skillVisuals(world,player,arena,{socket,depthSmoke=false,hud,zones}={}) {
  let insideStatic=false;
  const devices=new Map(),effects=[];
  function effect(kind,o,r) {
    if(kind==='depart'||kind==='arrive') {
      const g=refraction(o,kind==='arrive');
      world.add(g);effects.push({g,age:0,sparks:[]});
      return;
    }
    if(kind==='alloyBreak') {
      const g=alloyBreak(o);
      world.add(g);effects.push({g,age:0,sparks:[]});
      if(hud && o===player && o.hp) hud.animate([
        {boxShadow:'inset 0 0 65px #95dfff80'},
        {boxShadow:'inset 0 0 28px #ffcb7680',offset:.16},
        {boxShadow:'inset 0 0 0 transparent'}
      ],{duration:360});
      return;
    }
    if(o.sweep || kind==='surge' || (kind==='break' && o.kind==='wall')) {
      const g=o.sweep?sphericalBlast(o):kind==='surge'?surgeImpact(o):wallBreak(o,arena.ground);
      if(o.kind==='optic' && o.sweep) opticalBurst(g,o);
      world.add(g);effects.push({g,age:0,sparks:[]});
      return;
    }
    if(kind==='laser') {
      const g=laserEffect(o,true);
      world.add(g);effects.push({g,age:0,sparks:[],laser:true});
      return;
    }
    const g=new T.Group(),sparks=[];
    if(kind==='splash') {
      g.position.copy(pos(o));
      for(let i=0;i<18;i++) {
        const a=i*2.4,size=.008+i%5*.004;
        const m=mesh(g,ball,i%3?0xffb3d3:0xffdfec,0,0,0,size,size*2,size,true);
        const v=new T.Vector3(Math.sin(a)*1.45,1+i%7*.56,Math.cos(a)*1.45);
        m.quaternion.setFromUnitVectors(up,v.clone().normalize());
        sparks.push({m,v});
      }
      world.add(g);effects.push({g,age:0,sparks});
      return;
    }
    let shock,flare,beam;
    {
      g.position.copy(pos(o));
      const sonic=kind==='pulse' && o.kind==='aftershock';
      const air=sonic||kind==='burst'||kind==='break'||kind==='flash';
      g.position.y=air?(o.y??0):arena.ground(o.x,o.z)+.075;
      const color=kind==='shatter'||kind==='reflect'||kind==='anchor'?0x61ffbd:kind==='calm'?0xff719c:kind==='pulse'?(sonic?0x56ffde:o.kind==='trap'?0x69ffea:violet):kind==='flash'?(flashColors[o.kind]||flashColors.atomizer).light:kind==='boost'?gold:0xff9436;
      shock=circle(g,r,color);
      const impact=kind==='strike';
      const theta=(o.ticks||0)*2.4;
      const x=impact?Math.sin(theta)*r*.48:0,z=impact?Math.cos(theta)*r*.48:0;
      if(impact) {
        beam=mesh(g,cylinder,0xffefd2,x,11,z,.14,22,.14,true);
        for(let j=1;j<8;j++) glow(g,0xff6525,x,j*1.25,z,3.3);
      }
      const size=impact?6:air?Math.min(r*1.3,5):1.6;
      flare=glow(g,color,x,impact?.62:.15,z,size);
      if(kind==='shatter') {
        g.position.y+=1.22-.44*o.duck;
        for(let j=0;j<18;j++) {
          const a=j*2.4;
          const m=mesh(g,prismShape,j%3?color:gold,.38*Math.sin(a),0,.38*Math.cos(a),.025,.11,.026,true);
          m.rotation.z=a;
          sparks.push({m,v:new T.Vector3(2*Math.sin(a),1+j%6,2*Math.cos(a))});
        }
      }
      if(kind==='calm') {
        g.position.y+=1.36-.44*o.duck;
        shock.userData.radius=.29;
        for(let i=0;i<22;i++) {
          const a=i*2.4;
          const m=glow(g,color,0,0,0,.085);
          sparks.push({m,v:new T.Vector3(Math.cos(a),4+i%3,Math.sin(a))});
        }
      }
      if(air||impact||kind==='jump'||kind==='boost') {
        for(let j=0;j<24;j++) {
          const a=j*2.4,speed=(3+j%7)*(sonic?.53:kind==='break'?.4:1);
          const v=new T.Vector3(Math.sin(a)*speed,1+j%9,Math.cos(a)*speed);
          const m=mesh(g,cube,j%3?color:0xfff6cd,x,.04,z,.024,.12+j%4*.08,.024,true);
          m.quaternion.setFromUnitVectors(up,v.clone().normalize());
          sparks.push({m,v});
        }
      }
    }
    world.add(g);effects.push({g,age:0,shock,beam,flare,sparks});
  }
  function clear() {
    for(const g of devices.values()) {world.remove(g);g.userData.dispose?.();}
    devices.clear();
    for(const e of effects) {world.remove(e.g);e.g.userData.dispose?.();}
    effects.length=0;
  }
  function update(skills,pov,camera,dt,remote,buying=false,zonesActive=true) {
    insideStatic=false;
    for(const [o,g] of devices) if(!skills.objects.has(o)||o.flying!==g.userData.flying||o.kind!==g.userData.kind) {
      devices.delete(o);
      if(zonesActive && (o.kind==='warp' && o.traveled>=o.length || o.expired && g.userData.sample)) {
        effects.push({g,age:0,sparks:[]});
      } else {world.remove(g);g.userData.dispose?.();}
    }
    for(const o of skills.objects) {
      if(o.kind==='staticField' && crossesStatic(camera.position,camera.position,o)) insideStatic=true;
      if(depthSmoke && o.kind==='smoke') continue;
      if(!devices.has(o)) {
        const g=createDevice(o,arena.ground);
        g.userData.flying=o.flying;g.userData.kind=o.kind;
        if(isZone(o)) attachZone(g,o,zones);
        if(o.kind==='smoke') g.userData.dispose=()=>g.children[0].material.dispose();
        world.add(g);devices.set(o,g);
      }
      const g=devices.get(o);
      if(o.kind==='cocoon') g.userData.animate(dt,pov,camera,socket);
      else g.userData.animate?.(dt,pov,camera);
      if(o.disabled || g.userData.circuit) circuitIndicator(g,o);
      if(o.flying || o.kind==='drone') {
        g.position.copy(pos(o));g.rotation.y=o.yaw;
      }
      g.visible=o!==remote && (!buying || o.owner.team===pov.team) && skills.detectable(o,pov.team,camera.position);
      if(o.flying) tumble(g,o);
      if(energyTool(o.kind) && o.kind!=='surge') {
        g.children[0].userData.animate(dt);
        if(o.fuse!==undefined) g.scale.setScalar(1+.17*Math.sin(o.fuse*59));
      }
      if(o.kind==='sandorb' || (o.kind==='quicksand' && o.flying)) {
        const item=g.children[0];
        item.userData.animate?.(dt);
        if(!o.flying) {
          // The attached seed swells and spins up during its 450 ms fuse.
          const bloom=T.MathUtils.smoothstep(o.age,0,.45);
          item.scale.setScalar(1+2.6*bloom);
          item.rotation.y=8*bloom;
        }
      }
      if(o.kind==='wall') {
        g.userData.rise=(g.userData.rise||0)+dt;
        g.scale.y=.1+.9*T.MathUtils.smoothstep(g.userData.rise,0,.24);
      }
      if(g.userData.updateZone) {
        g.visible=g.visible && zonesActive;
        if(o.kind==='lock') g.children[0].rotation.y=o.age*.68;
        g.userData.updateZone(pov,camera);
      }
      if(o.trigger && o.kind!=='gate' && !o.perfume && o.kind!=='perfume') g.scale.setScalar(1.08+.08*Math.sin(o.age*25));
      if(o.kind==='smoke') {
        const mat=g.children[0].material;
        mat.uniforms.age.value=o.age+(smokeDuration-(o.duration??smokeDuration));
        mat.uniforms.hostile.value=Number(o.owner.team!==pov.team);
        mat.uniforms.opacity.value=smokeOpacity(o.age,o.duration);
        // Draw only one face so alpha is not applied twice on the fallback sphere.
        smokeSide(g.children[0],camera.position,o);
      }
    }
    for(let i=effects.length-1;i>=0;i--) {
      const e=effects[i];e.age+=dt;
      const t=Math.min(1,e.age/(e.g.userData.duration||.46));
      e.g.userData.sample?.(e.age);
      if(e.laser) e.g.userData.animate(dt,pov,e.age);
      if(e.shock) {
        e.shock.scale.setScalar((1-(1-t)**3)*e.shock.userData.radius);
        e.shock.visible=t<.82;
      }
      if(e.flare) e.flare.scale.multiplyScalar(Math.exp(-dt*4.7));
      if(e.beam) e.beam.scale.x=e.beam.scale.z=.12*(1-t)**2;
      for(const {m,v} of e.sparks) {
        v.y-=dt*24;
        m.position.addScaledVector(v,dt);
        m.scale.y*=Math.exp(-dt*5);
      }
      if(t>=1) {world.remove(e.g);e.g.userData.dispose?.();effects.splice(i,1);}
    }
  }
  return {update,effect,clear,devices,setArena(next){arena=next;},get insideStatic(){return insideStatic;}};
}

export function skillView(world,player,roster,layout,hands,viewCamera,arena,depthSmoke=false,spectator) {
  const hud=document.getElementById('hud');
  const warnLaser=laserWarning(hud);
  hud.insertAdjacentHTML('beforeend',`
    <div id="abilityStack">
      <div id="status"></div><div id="zones"></div><div id="ultWarnings" hidden></div><div id="kit" hidden></div>
    </div>
    <div id="debuffEdges"></div><div id="glare"></div>
    <div id="tablet" hidden><canvas aria-label="Bản đồ chiến thuật"></canvas></div>`);
  const el=id=>document.getElementById(id),tab=el('tablet');
  el('abilityStack').prepend(el('notice'),el('pickup'),el('toast'));
  // The view rig and arena use different lenses. Match their projected
  // socket once at release, before the view or hands can recoil.
  function socket(o,camera,pov) {
    const rig=o.owner===player && pov===player && !player.model?.scene?.visible?hands:spectator?.(o.owner);
    if(rig) {
      const core=rig.getObjectByName('CocoonCore');
      if(!core) return;
      const offset=core.getWorldPosition(new T.Vector3());
      const scale=Math.tan(camera.fov*Math.PI/360)/Math.tan(viewCamera.fov*Math.PI/360);
      offset.x*=scale;offset.y*=scale;
      return offset.applyQuaternion(camera.quaternion).add(camera.position);
    }
    return o.owner.model?.scene?.getObjectByName('Suture_X')?.getWorldPosition(new T.Vector3());
  }
  const visuals=skillVisuals(world,player,arena,{socket,depthSmoke,hud,zones:el('zones')});
  let map;
  function changeArena(nextLayout,nextArena) {
    arena=nextArena;visuals.setArena(arena);
    map=tacticalMap(tab.querySelector('canvas'),nextLayout,player,roster,hands,viewCamera,arena);
  }
  changeArena(layout,arena);
  const faces=faceEffects(world),bodies=bodyEffects(world);
  const updateBar=abilityBar(el('kit'));
  const warnUlt=ultimateWarnings(el('ultWarnings'));
  const warning=warningIcon();
  const updateEffects=effectBar(el('effects'));
  const project=placementProjector(world,arena.ground);
  const projectNear=placementProjector(world,arena.ground,0xd5baff);
  const showFeed=cameraOverlay(hud);
  function clear() {
    project();projectNear();visuals.clear();
    showFeed(null);warnLaser([],null);warnUlt(null,null);
  }
  function update(skills,pov,camera,dt,active,remote,buying,zonesActive=true) {
    warnLaser(skills.objects,pov);
    warnUlt(zonesActive && !buying?skills:null,pov);
    visuals.update(skills,pov,camera,dt,remote,buying,zonesActive);
    for(const p of roster) {
      p.kit.lockWarning=zonesActive?lockWarning(skills.objects,p):0;
      if(!p.lockIcon) {p.lockIcon=warning.clone();world.add(p.lockIcon);}
      p.lockIcon.visible=!!((p.kit.lockWarning||p.kit.disarmWarning) && (p!==pov || p.model.scene.visible) &&
        (!p.group || p.group.visible) && !skills.blocked(camera.position,p));
      if(p.lockIcon.visible) p.lockIcon.position.set(p.x,(p.ground||0)+p.height+2.42-p.duck*.44,p.z);
      if(!p.aura) {
        const halo=p.aura=new T.Group();world.add(halo);
        for(const s of [-1,1]) circle(halo,.45,s<0?gold:0x74ffeb).position.y=s<0?.08:.17;
      }
      p.aura.position.set(p.x,(p.ground||0)+p.height,p.z);
      p.aura.visible=!!(p.hp && (p.kit.haste || p.kit.flight) && (p!==player || p.model.scene.visible));
      p.aura.rotation.y+=dt*2;
      p.aura.children[1].position.y=.09+.16*(1+Math.sin(p.aura.rotation.y*3));
    }
    bodies(roster,pov,camera,dt,skills,buying);
    faces(roster,pov,camera,dt,skills,buying);
    showFeed(remote);
    const k=pov.kit;
    hud.classList.toggle('armored',!!(k.armor&&pov.hp));
    hud.classList.toggle('fast',!!((k.haste||k.dash)&&pov.hp));
    updateBar(pov,skills,active,remote);
    if(active?.release) active=null;
    const placing=pov===player && player.hp && !remote && hasPlacement(active?.kind);
    const preview=placing?skills.preview(player,active.kind,player.lookYaw,player.lookPitch,buying,false,active.wallYaw):null;
    project(active?.kind,preview,dt);
    const near=placing && active.kind==='trap' && skills.preview(player,'trap',player.lookYaw,player.lookPitch,buying,true);
    // A nearby wall can leave the two holograms on top of one another.
    projectNear('trap',near && near.at.distanceTo(preview.at)>.15?near:null,dt);
    const labels=[];
    if(k.cocoon) {
      for(const shell of skills.objects) if(shell.kind==='cocoon' && shell.target===pov) {
        labels.push('BỊ GIAM TRONG KÉN · '+k.cocoon.toFixed(1).replace('.',',')+' s · '+Math.ceil(shell.hp)+' HP');
        break;
      }
    }
    el('kit').classList.toggle('invalidAim',!!preview && !preview.valid);
    el('kit').classList.toggle('noTarget',!!active?.map && !active.targets.length);
    if(active?.kind==='laser' && !active.release) labels.push(Math.ceil(active.time)+' s');
    if(remote) labels.push(remote.kind==='drone'?'Drone · '+Math.ceil(droneTime-remote.age)+'s · C để thoát':'Máy quay · E để thoát');
    const feedKit=viewKit(pov);
    updateEffects(remote?{hp:pov.hp,shield:pov.shield,kit:feedKit}:pov);
    const status=el('status'),text=pov.hp?labels.join('　'):'';
    if(status.textContent!==text)status.textContent=text;
    const edge=el('debuffEdges');
    edge.classList.toggle('cocooned',!!(pov.hp && k.cocoon));
    edge.classList.toggle('fractured',!!(pov.hp && !buying && feedKit.weak));
    edge.classList.toggle('silenced',!!(pov.hp && !buying && feedKit.suppressed));
    edge.classList.toggle('locked',!!(pov.hp && !buying && feedKit.slow));
    glare(el('glare'),feedKit,pov.hp);
    tab.toggleAttribute('hidden',!active?.map);
    if(!tab.hidden) map.draw(active);
    // Share this frame's aim with the radar, including the wall-clipped mist.
    return preview?.kind?preview:null;
  }
  function markUtilities(outlines,eye) {
    for(const [o,g] of visuals.devices) outlines.addUtility(o,g,eye);
  }
  return {update,effect:visuals.effect,clear,markUtilities,get insideStatic(){return visuals.insideStatic;},changeArena,get cursor(){return map.cursor;},get beginMap(){return map.begin;}};
}
