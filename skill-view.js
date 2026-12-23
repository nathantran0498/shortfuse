import {sphericalBlast,circuitIndicator} from './blast-view.js?v=vitra78';
import {gripFor,heldCoda,codaView} from './coda-devices.js?v=blast1';
import {wildMist} from './amore-view.js?v=blast1';
import {faceEffects} from './face-effects.js?v=spectate1';
import {crossesStatic} from './speare.js';
import {staticField,surgeView,surgeImpact,energyTool,energyModel} from './speare-view.js?v=blast1';
import {tumble} from './throw-motion.js?v=vitra78';
import {wallWear,wallBreak} from './fortification.js?v=speare1';
import {grenadeField} from './grenade-view.js';
import {sandSurface,sandGather} from './sand-view.js?v=blast1';
import {duneRig,isSandTool} from './dune-motion.js?v=speare1';
import {sutureRig,isSutureAction} from './suture-motion.js?v=speare1';
import {cameraOverlay} from './vision.js?v=spectate1';
import {centreHeight,smokeDuration,smokeOpacity,smokeShading} from './smoke.js?v=blast1';
import {duration,effectBar} from './status-effects.js?v=vitra78';
import {placementView} from './placement-view.js?v=codaRig1';
import {isZone,lockWarning} from './zones.js?v=sphere1';
import {attachZone,warningIcon} from './zone-view.js?v=sphere1';
import * as T from './vendor/three.module.min.js';
import {bindCase} from './case-motion.js?v=amore1';
import {abilityBar} from './skill-icons.js?v=vitra78';
import {finish} from './finishes.js';
import {tacticalMap} from './tactical-map.js?v=lab1';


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
const beamEdges=new T.EdgesGeometry(cube);
const beamColors=new Map();
// Local -Z follows the cast, even if the shooter has since turned.
// Only the bright core is lowered slightly to keep the crosshair clear.
function beamView(g,o,color,thickness) {
  g.position.copy(o.start);
  g.rotation.set(o.pitch,o.yaw,0,'YXZ');
  if(!beamColors.has(color)) beamColors.set(color,new T.LineBasicMaterial({
    color,transparent:true,opacity:.55,depthWrite:false,blending:T.AdditiveBlending
  }));
  const frame=new T.LineSegments(beamEdges,beamColors.get(color));
  frame.position.z=-o.length/2;
  frame.scale.set(2*o.radius,2*o.radius,o.length);
  g.add(frame);
  const core=mesh(g,cylinder,color,0,-.22,-o.length/2,thickness,o.length,thickness,true);
  core.rotation.x=Math.PI/2;
  return core;
}
const torus=new T.TorusGeometry(1,.085,8,28);
const faceted=new T.CylinderGeometry(1,.93,1,8);
const ice=0x80fff0,ivory=0xe3e5d6,violet=0xcd97ff,black=0x071323;
let orbMaterial;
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
  if(energyTool(kind)) return energyModel(kind,mesh,ball,torus);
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
  if(['atomizer','perfume','wild'].includes(kind)) {
    const ruby=0xb51141,rose=0xff5381;
    const pump=kind==='atomizer',ult=kind==='wild';
    const size=ult?1.25:pump?.86:1;
    g.scale.setScalar(size);
    if(pump) {
      part(dark,0,.155,.101,.29,.29,.076);
      part(gold,0,.155,.056,.27,.27,.023);
    }
    disc(0,.038,0,.145,.066,dark);
    band(.074,.139,gold);
    mesh(g,ball,ruby,0,.156,0,.133,.114,.117);
    for(let i=0;i<6;i++) {
      const a=i*Math.PI/3;
      const petal=mesh(g,ball,i%2?ivory:gold,.102*Math.sin(a),.119,.095*Math.cos(a),.037,.082,.015);
      petal.rotation.set(-.46,a,.33,'YXZ');
    }
    band(.214,.114,gold);
    disc(0,.247,0,.069,.061,dark);
    band(.275,.078,c);
    if(pump) lens(0,.18,-.107,.065,rose);
    else {
      for(let j=0;j<(ult?3:1);j++) {
        const nozzle=disc((j-(ult?1:0))*.057,.314,0,.024,.072,gold);
        nozzle.rotation.z=ult?(1-j)*.36:0;
      }
      mesh(g,ball,rose,0,.32,0,.029,.035,.029,true);
    }
    return g;
  }
  if(isSandTool(kind)) {
    if(kind==='quicksand') {
      mesh(g,ball,0xad6741,0,0,0,.051,.059,.048);
      disc(0,.053,0,.021,.028,0xffdf98);
      band(.045,.027,gold,.009);
      for(const s of [-1,1]) part(gold,0,0,s*.048,.026,.026,.005).rotation.z=Math.PI/4;
    } else {
      const storm=kind==='sandstorm',wall=kind==='sandwall';
      const core=mesh(g,wall?cube:ball,storm?0x29173e:0xed9a3d,0,0,0,wall?.038:.047,wall?.053:.047,wall?.025:.047);
      if(wall) core.rotation.z=Math.PI/4;
      const facets=[];
      if(wall) for(const sign of [-1,1]) {
        const shard=part(gold,sign*.041,0,0,.012,.066,.009,true);
        shard.rotation.z=-sign*.14;
        facets.push(shard);
      }
      const loops=[];
      for(let i=0;i<3;i++) {
        const r=.051+i*.005;
        loops.push(mesh(g,torus,i===1?0xffdd80:gold,0,0,0,r,r,r*.63,true));
      }
      for(const s of [-1,1]) part(ice,0,0,s*.048,.017,.024,.007,true).rotation.z=Math.PI/4;
      glow(g,storm?ice:gold,0,0,0,.15);
      let a=0;
      g.userData.animate=dt=>{
        a+=dt;
        if(wall) {
          facets.forEach((m,i)=>m.position.y=.009*Math.sin(6*a+i*Math.PI));
          loops.forEach((m,i)=>{
            m.rotation.set(.1,.42*Math.sin(a*2+i),Math.PI/4);
            m.scale.set(.027+i*.005,.033+i*.006,.026);
          });
        } else if(storm) {
          loops.forEach((m,i)=>{
            m.rotation.set(1.39,.27*Math.sin(a*4+i),a);
            m.position.y=(i-1)*.033+.014*Math.sin(a*5+i);
            const r=.048+i*.017;
            m.scale.set(r,r,.033);
          });
        } else loops.forEach((m,i)=>m.rotation.set(1.1+.34*Math.cos(a+i),.61*Math.sin(a*2+i),a));
      };
    }
  } else if(kind==='warp') {
    const core=mesh(g,ball,0x8254ff,0,.047,0,.05,.05,.05,true);
    core.material=orbMaterial??=new T.ShaderMaterial({
      vertexShader:`varying vec3 local;
        void main(){local=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec3 local;
        void main(){
          vec3 n=normalize(local);
          float seam=pow(.5+.5*sin(16.*n.y+4.*sin(6.*n.x+n.z)),8.);
          float rim=pow(1.-max(0.,n.z),1.6);
          vec3 color=mix(vec3(.21,.025,.6),vec3(.5,.23,1.),.5+.5*n.y);
          gl_FragColor=vec4(color+seam*vec3(.26,.16,.48)+rim*vec3(.6,.82,.9),1.);
        }`
    });
    glow(g,0x995aff,0,.047,0,.24);
    const arcs=[];
    for(let i=0;i<3;i++) {
      const r=.055+i*.009;
      arcs.push(mesh(g,torus,[ice,ivory,violet][i],0,.047,0,r,r,r*.62,true));
    }
    const motes=Array.from({length:18},(_,i)=>mesh(g,ball,i%2?ice:violet,0,0,0,.0023,.0023,.0023,true));
    let age=0;
    g.userData.animate=dt=>{
      age+=dt;
      core.rotation.z=age*.55;
      core.scale.setScalar(.048*Math.min(1,age*3)+.003*Math.sin(age*6));
      arcs.forEach((m,i)=>m.rotation.set(age+i,age*(i+1),i));
      motes.forEach((m,i)=>{
        const a=i*2.4+age*3,r=.05+.105*((i/18+1-age%1)%1);
        m.position.set(r*Math.sin(a),.05+r*Math.cos(a),.65*r*Math.sin(i*4));
      });
    };
  } else if(kind==='rift') {
    for(const side of [-1,1]) {
      const blade=mesh(g,cube,side===1?violet:ice,side*.009,0,0,.006,.154,.006,true);
      blade.rotation.z=side*.11;
    }
    for(let i=0;i<3;i++) mesh(g,cube,ivory,0,(i-1)*.052,0,.014,.014,.014,true).rotation.z=.785;
    glow(g,violet,0,0,0,.19);
  } else if(kind==='tether') {
    for(const side of [-1,1]) disc(0,side*.051,0,.034,.01,steel);
    disc(0,0,0,.025,.1,dark);
    for(let i=-3;i<=3;i++) disc(0,i*.009,0,.027,.005,i%2?ice:violet,true);
    const cord=mesh(g,cylinder,ice,.09,.032,.016,.002,.185,.002,true);
    g.userData.thread=cord;
  } else if(kind==='echo') {
    band(0,.027,black,.125);
    for(let i=-3;i<3;i++) disc(0,i*.012,0,.028,.004,steel);
    for(const y of [-.061,.049,.077]) disc(0,y,0,.045,.009,steel);
    disc(0,.063,0,.042,.019,violet,true);
    for(let i=0;i<4;i++) {
      const a=i*Math.PI/2;
      part(steel,.036*Math.sin(a),.085,.036*Math.cos(a),.016,.06,.016);
    }
    const gem=mesh(g,cube,c,0,.1,0,.035,.035,.035,true);
    gem.rotation.x=.78;
    g.userData.animate=dt=>gem.rotation.y+=dt*3;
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
export function holdDevice(rig) {
  const holder=new T.Group(),binding=bindCase(rig,holder);
  const full=!!rig.getObjectByName('WeaponMount');
  let last,suture,dune,dust;
  return (kind,team,dt,pose)=>{
    if(last && last!==kind) {
      if(isSandTool(last)) dune.hide();
      else if(isSutureAction(last)) suture.show(false);
      else binding.show(false);
      if(gripFor[last]) holder.children[0]?.userData.dispose();
      holder.clear();
      last=null;
    }
    if(!kind || full && (kind==='prism'||kind==='optic')) return;
    if(kind!==last) {
      holder.scale.setScalar(1);
      if(kind!=='smoke' && kind!=='barrage') {
        const model=gadget(kind,palette[team]);
        if(kind==='lock') model.scale.set(.53,.39,.53);
        if(kind==='laser') model.rotation.x=-.75;
        model.userData.gripScale=model.scale.clone();
        holder.add(model);
      }
      if(isSandTool(kind)) {
        dune??=duneRig(rig,holder);
        dust??=sandGather();
        holder.add(dust);
      } else if(isSutureAction(kind)) {
        suture??=sutureRig(rig,holder);
        suture.show(true);
      } else {
        if(!gripFor[kind] && !energyTool(kind) && !isGrenade(kind) && kind!=='satchel') holder.scale.set(.62,.44,.59);
        binding.show(true);
      }
      last=kind;
    }
    holder.children[0]?.userData.animate?.(dt);
    if(isSandTool(kind)) dune.update(kind,pose);
    else if(isSutureAction(kind)) suture.update(kind,pose);
    else if(kind==='prism'||kind==='optic') {
      const gem=holder.children[0],ult=kind==='optic';
      const charge=ult && pose.windTime>=0?Math.min(1,pose.windTime/duration.channel):0;
      binding.device('flash',ult?{...pose,spent:false,drop:Math.max(pose.fold,T.MathUtils.smoothstep(charge,.92,1)),open:.64}:pose);
      holder.scale.setScalar(ult?.82+.27*charge:.8);
      gem.rotation.y+=dt*charge*8;
    } else binding.device(gripFor[kind]||kind,pose);
    if(full) pose.blend?.(pose.raise,pose.drop);
  };
}

// Fallback for older WebGL 1 devices without depth textures.
function smokeCloud(radius,sand,perfume) {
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
        vec3 tint=${perfume?'roseColor(smokeColor(vLocal,age,rim))':sand?'sandColor(smokeColor(vLocal,age,rim))':'smokeColor(vLocal,age,rim)'};
        gl_FragColor=vec4(smokeRim(tint,rim,age,hostile),opacity);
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

export function createDevice(o,createEcho,ground) {
  if(gripFor[o.kind]) return codaView(o);
  if(o.kind==='wild') return wildMist(o);
  if(o.kind==='staticField') return staticField(o);
  if(o.kind==='surge') return surgeView(o,mesh,cube,palette[o.owner.team]);
  if(o.kind==='grenade' && !o.flying) return grenadeField(o,ground);
  const g=new T.Group(),c=palette[o.owner.team];
  if(!o.flying && ['sandwall','sandstorm','quicksand'].includes(o.kind)) return sandSurface(o,c);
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
    case 'anchor':case 'optic': {
      const mark=o.kind==='anchor',radius=mark?.46:.78;
      circle(g,radius,0x62ffcf);
      circle(g,radius*.79,gold);
      const jewel=lightShard(!mark);
      jewel.visible=mark;
      g.add(jewel);
      const halo=glow(g,0x37ffc1,0,.2,0,1);
      for(let i=0;i<6;i++) {
        const a=Math.PI*i/3;
        mesh(g,prismShape,i%2?gold:0x86ffd0,radius*Math.sin(a),.13,radius*Math.cos(a),.025,.1,.025,true);
      }
      g.userData.animate=dt=>{
        const f=mark?0:Math.min(1,o.age/duration.channel);
        jewel.position.y=.33+.05*Math.sin(5*o.age)+f;
        halo.position.y=jewel.position.y;
        halo.scale.setScalar(.78+1.4*f);
        g.rotation.y+=dt*(1+5*f);
        jewel.userData.animate(dt);
      };
      break;
    }
    case 'atomizer': {
      g.add(gadget(o.kind,c));g.rotation.y=o.base;
      const eye=glow(g,0xff3366,0,.157,-.15,.22);
      g.userData.animate=()=>{
        const locking=o.locks && [...o.locks.values()].some(l=>l.aim);
        eye.visible=o.age>=1;
        eye.scale.setScalar(locking?.54+.21*Math.sin(o.age*25):.18);
      };
      break;
    }
    case 'oilJet': {
      const jet=mesh(g,ball,0xff82a4,0,0,0,.03,.24,.03,true);
      jet.quaternion.setFromUnitVectors(up,o.dir);
      jet.position.copy(o.dir).multiplyScalar(-.24);
      glow(g,0xff2b60,0,0,0,.31);
      g.userData.animate=()=>g.position.copy(o);
      break;
    }
    case 'warp': {
      beamView(g,o,violet,.042);
      for(let i=1;i<=8;i++) {
        mesh(g,torus,i%2?violet:ice,0,-.22,-o.length*i/8,.13,.13,.12,true);
      }
      glow(g,violet,0,-.22,-o.length,.78);
      g.userData.animate=()=>{g.scale.z=o.traveled/o.length;};
      return g;
    }
    case 'rift': {
      const seam=o.seam,high=o.seamHeight;
      const alongX=o.w>o.d;
      const split=new T.Group();g.add(split);split.position.copy(seam).sub(pos(o));split.position.y=0;
      if(alongX) split.rotation.y=Math.PI/2;
      for(let i=0;i<8;i++) {
        const dy=high/8;
        const slit=mesh(split,cube,i%2?ice:violet,0,(i+.5)*dy,0,.044,dy*1.13,.025,true);
        slit.rotation.z=(i%2?-1:1)*.31;
      }
      glow(split,violet,0,high*.55,0,.97);
      const panel=new T.Group();g.add(panel);
      const w=Math.max(o.w,o.d);
      if(!alongX) panel.rotation.y=Math.PI/2;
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
    case 'echo': {
      const pod=gadget('echo',c);g.add(pod);pod.position.y=.055;
      const ring=circle(g,.32,violet);
      let clone;
      g.userData.animate=dt=>{
        pod.visible=ring.visible=!o.active;
        if(!o.active) {ring.scale.setScalar(.12+o.age*.22);return;}
        if(!clone) {clone=createEcho(o);g.add(clone.scene);}
        clone.update(dt);
        if(o.fired) clone.scene.scale.y=Math.min(1,(o.fired+.26-o.age)*12);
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
    case 'smoke':g.add(smokeCloud(o.radius,o.sand,o.perfume));break;
    case 'laser':beamView(g,o,0xff572a,.018);return g;
    case 'barrage':break;
    default:
      g.add(gadget(o.kind,c));
      if(!o.flying && ['alarm','trap','lock'].includes(o.kind)) glow(g,o.kind==='trap'?ice:violet,0,o.kind==='lock'?1.1:.16,0,o.kind==='lock'?2:1);
  }
  g.position.copy(pos(o));return g;
}

export function skillView(world,player,roster,layout,hands,viewCamera,arena,depthSmoke=false,createEcho) {
  let insideStatic=false;
  const hud=document.getElementById('hud');
  hud.insertAdjacentHTML('beforeend',`
    <div id="abilityStack">
      <div id="status"></div><div id="zones"></div><div id="kit" hidden></div>
    </div>
    <div id="glare"></div>
    <div id="tablet" hidden><canvas aria-label="Bản đồ chiến thuật"></canvas></div>`);
  const el=id=>document.getElementById(id),tab=el('tablet');
  el('abilityStack').prepend(el('notice'),el('pickup'),el('toast'));
  const map=tacticalMap(tab.querySelector('canvas'),layout,player,roster,hands,viewCamera,arena);
  const faces=faceEffects(world);
  const updateBar=abilityBar(el('kit'));
  const warning=warningIcon();
  const updateEffects=effectBar(el('effects'));
  const project=placementView(world,kind=>gadget(kind,ice));
  const projectNear=placementView(world,kind=>gadget(kind,ice),0xd5baff);
  const devices=new Map(),effects=[],showFeed=cameraOverlay(hud);
  const ice='#8bf6ec';
  function effect(kind,o,r) {
    if(o.sweep || kind==='surge' || (kind==='break' && o.kind==='wall')) {
      const g=o.sweep?sphericalBlast(o):kind==='surge'?surgeImpact(o):wallBreak(o,arena.ground);
      world.add(g);effects.push({g,age:0,sparks:[]});
      return;
    }
    const g=new T.Group(),sparks=[];
    let shock,flare,beam;
    if(kind==='laser') {
      beam=beamView(g,o,0xffebb4,.076);
      for(let j=1;j<=8;j++) glow(g,0xff681d,0,-.22,-o.length*j/8,1.15);
    } else {
      g.position.copy(pos(o));
      const air=kind==='burst'||kind==='break'||kind==='flash';
      g.position.y=air?(o.y??0):arena.ground(o.x,o.z)+.075;
      const color=kind==='shatter'||kind==='reflect'||kind==='anchor'?0x61ffbd:kind==='calm'?0xff719c:kind==='pulse'?(o.kind==='trap'?0x69ffea:violet):kind==='flash'?0xffffef:kind==='boost'?gold:0xff9436;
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
          const a=j*2.4,speed=(3+j%7)*(kind==='break'?.4:1);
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
    project();
    projectNear();
    for(const g of devices.values()) {world.remove(g);g.userData.dispose?.();}
    devices.clear();
    for(const e of effects) {world.remove(e.g);e.g.userData.dispose?.();}
    effects.length=0;
    showFeed(null);
  }
  function update(skills,pov,camera,dt,active,remote,buying,zonesActive=true) {
    insideStatic=false;
    for(const [o,g] of devices) if(!skills.objects.has(o)||o.flying!==g.userData.flying||o.kind!==g.userData.kind) {
      world.remove(g);g.userData.dispose?.();devices.delete(o);
    }
    for(const o of skills.objects) {
      if(o.kind==='staticField' && crossesStatic(camera.position,camera.position,o)) insideStatic=true;
      if(depthSmoke && o.kind==='smoke') continue;
      if(!devices.has(o)) {
        const g=createDevice(o,createEcho,arena.ground);
        g.userData.flying=o.flying;g.userData.kind=o.kind;
        if(isZone(o)) attachZone(g,o,el('zones'));
        if(o.kind==='smoke') g.userData.dispose=()=>g.children[0].material.dispose();
        world.add(g);devices.set(o,g);
      }
      const g=devices.get(o);
      g.userData.animate?.(dt,pov);
      if(o.disabled || g.userData.circuit) circuitIndicator(g,o);
      if(o.flying || o.kind==='drone'||o.kind==='camera') {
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
      if(o.trigger && !o.perfume) g.scale.setScalar(1.08+.08*Math.sin(o.age*25));
      if(o.kind==='smoke') {
        const mat=g.children[0].material;
        mat.uniforms.age.value=o.age+(smokeDuration-(o.duration??smokeDuration));
        mat.uniforms.hostile.value=Number(o.owner.team!==pov.team);
        mat.uniforms.opacity.value=smokeOpacity(o.age,o.duration);
        // Draw only one face so alpha is not applied twice on the fallback sphere.
        const eye=camera.position;
        const inside=Math.hypot(eye.x-o.x,eye.y-o.y-(o.sand?0:centreHeight),eye.z-o.z)<=o.radius;
        const side=inside?T.BackSide:T.FrontSide;
        if(mat.side!==side) {mat.side=side;mat.needsUpdate=true;}
      }
    }
    for(let i=effects.length-1;i>=0;i--) {
      const e=effects[i];e.age+=dt;
      const t=Math.min(1,e.age/(e.g.userData.duration||.46));
      e.g.userData.sample?.(e.age);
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
    for(const p of roster) {
      p.kit.lockWarning=zonesActive?lockWarning(skills.objects,p):0;
      if(!p.lockIcon) {p.lockIcon=warning.clone();world.add(p.lockIcon);}
      p.lockIcon.visible=!!(p.kit.lockWarning && (p!==pov || p.model.scene.visible) &&
        (!p.group || p.group.visible) && !skills.blocked(camera.position,p));
      if(p.lockIcon.visible) p.lockIcon.position.set(p.x,(p.ground||0)+p.height+2.42-p.duck*.44,p.z);
      for(const m of p.model.scene.userData.power) m.visible=p.kit.boost;
      if(!p.aura) {
        const halo=p.aura=new T.Group();world.add(halo);
        const shell=mesh(halo,ball,palette[p.team],0,.98,0,.53,1.06,.53,true);
        shell.material=shell.material.clone();
        Object.assign(shell.material,{transparent:true,opacity:.19,depthWrite:false});
        for(const s of [-1,1]) circle(halo,.45,s<0?gold:0x74ffeb).position.y=s<0?.08:.17;
      }
      if(p.kit.reflect && !p.facets) {
        p.facets=new T.Group();p.aura.add(p.facets);
        for(let i=0;i<9;i++) {
          const a=i*2*Math.PI/9;
          const piece=mesh(p.facets,prismShape,i%3?0x7cfcd6:gold,.46*Math.sin(a),1+.35*Math.cos(3*a),.46*Math.cos(a),.034,.122,.012,true);
          piece.rotation.set(.16,a,.26);
        }
      }
      if(p.facets) p.facets.visible=!!p.kit.reflect;
      p.aura.position.set(p.x,(p.ground||0)+p.height,p.z);
      p.aura.visible=!!(p.hp && (p.kit.reflect || p.kit.armor || p.kit.haste || p.kit.flight) && (p!==player || p.model.scene.visible));
      const shell=p.aura.children[0];
      shell.visible=!!(p.kit.armor || p.kit.reflect);
      shell.material.color.setHex(p.kit.reflect?0x43ecaf:palette[p.team]);
      shell.material.opacity=p.kit.reflect?.09:.19;
      p.aura.rotation.y+=dt*2;
      p.aura.children[2].position.y=.09+.16*(1+Math.sin(p.aura.rotation.y*3));
    }
    faces(roster,pov,camera,dt,skills,buying);
    showFeed(remote);
    const k=pov.kit;
    hud.classList.toggle('armored',!!(k.armor&&pov.hp));
    hud.classList.toggle('fast',!!((k.haste||k.dash)&&pov.hp));
    updateBar(pov,skills,active,remote);
    if(active?.release) active=null;
    const placing=pov===player && player.hp && !remote && ['rift','wall','trap','alarm','camera','atomizer','perfume'].includes(active?.kind);
    const preview=placing?skills.preview(player,active.kind,player.lookYaw,player.lookPitch,buying,false,active.wallYaw):null;
    project(active?.kind,preview,dt);
    const near=placing && active.kind==='trap' && skills.preview(player,'trap',player.lookYaw,player.lookPitch,buying,true);
    // A nearby wall can leave the two holograms on top of one another.
    projectNear('trap',near && near.at.distanceTo(preview.at)>.15?near:null,dt);
    const labels=[];
    el('kit').classList.toggle('invalidAim',!!preview && !preview.valid);
    el('kit').classList.toggle('noTarget',!!active?.map && !active.targets.length);
    if(active?.kind==='laser') labels.push(Math.ceil(active.time)+' s');
    if(remote) labels.push(remote.kind==='drone'?'Drone · '+Math.ceil(8-remote.age)+'s · C để thoát':'Máy quay · E để thoát');
    updateEffects(pov);
    el('status').textContent=pov.hp?labels.join('　'):'';
    el('glare').style.opacity=pov.hp?Math.min(1,k.flash*3):0;
    tab.hidden=!active?.map;
    if(!tab.hidden) map.draw(active);
  }
  function markUtilities(outlines,eye) {
    for(const [o,g] of devices) outlines.addUtility(o,g,eye);
  }
  return {update,effect,clear,markUtilities,get insideStatic(){return insideStatic;},cursor:map.cursor,beginMap:map.begin};
}
