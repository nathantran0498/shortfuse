import {placementView} from './placement-view.js';
import {isZone} from './zones.js';
import {attachZone} from './zone-view.js';
import * as T from './vendor/three.module.min.js';
import {bindCase} from './case-motion.js?v=place1';
import {agents,keys,full} from './agents.js';
import {finish} from './finishes.js';
import {tacticalMap} from './tactical-map.js';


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
function line(root,o,r,c) {
  // Emit just below the sight line. A beam starting at the eye covers the
  // entire screen when the shooter looks down its axis.
  const start=o.start.clone().lerp(o.end,.011);
  start.y-=.22;
  const dir=o.end.clone().sub(start),mid=start.clone().lerp(o.end,.5);
  const m=mesh(root,cylinder,c,mid.x,mid.y,mid.z,r,dir.length(),r,true);
  m.quaternion.setFromUnitVectors(up,dir.normalize());
  return m;
}
const torus=new T.TorusGeometry(1,.085,8,28);
const faceted=new T.CylinderGeometry(1,.93,1,8);
const ice=0x80fff0,ivory=0xe3e5d6,violet=0xcd97ff,black=0x071323;
function gadget(kind,c) {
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
  if(kind==='laser') {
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
  } else if(kind==='flash'||kind==='grenade') {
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
  if(kind==='grenade') g.scale.set(.22,.35,.22);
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
  let last;
  return (kind,team,dt)=>{
    const small=kind==='grenade'||kind==='satchel';
    if(kind!==last) {
      if(small) holder.scale.setScalar(1);
      else holder.scale.set(.62,.44,.59);
      holder.clear();
      if(kind && kind!=='smoke' && kind!=='barrage') {
        const model=gadget(kind,palette[team]);
        if(kind==='lock') model.scale.set(.53,.39,.53);
        if(kind==='flash') model.rotation.x=-.5;
        if(kind==='laser') model.rotation.x=-.75;
        holder.add(model);
      }
      binding.show(!!kind);
      last=kind;
    }
    if(kind) binding.update(dt,0,kind==='smoke'||kind==='barrage',small?kind:null,['wall','alarm','camera','trap'].includes(kind));
  };
}

// Fallback for older WebGL 1 devices without depth textures.
function smokeCloud(radius) {
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{age:{value:0}},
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
      uniform float age;
      float hash(vec3 a) {
        a=fract(a*.1031);
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float noise(vec3 p) {
        vec3 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        vec3 x=vec3(1,0,0),y=x.zxy,z=x.yzx;
        return mix(mix(mix(hash(i),hash(i+x),f.x),mix(hash(i+y),hash(i+x+y),f.x),f.y),
          mix(mix(hash(i+z),hash(i+x+z),f.x),mix(hash(i+y+z),hash(i+x+y+z),f.x),f.y),f.z);
      }
      void main() {
        vec3 p=vLocal*4.-vec3(.09,.24,.05)*age;
        float a=noise(p);
        float b=noise(p*2.4+a*1.4+.19*age);
        float l=.47*a+.26*b+.11*noise(p*6.+b)+.35*vLocal.y;
        vec3 rgb=mix(vec3(.029,.05,.084),vec3(.22,.29,.36),smoothstep(.25,.82,l));
        rgb+=vec3(.14,.17,.2)*smoothstep(.71,.93,l);
        rgb+=vec3(.10,.16,.18)*pow(1.-abs(vEye.z),3.);
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }`
  });
  const cloud=new T.Mesh(ball,mat);
  cloud.position.y=.45;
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

function createDevice(o) {
  const g=new T.Group(),c=palette[o.owner.team];
  switch(o.kind) {
    case 'wall': {
      const width=Math.max(o.w,o.d),w=width/7;
      if(o.d>o.w) g.rotation.y=Math.PI/2;
      for(let i=-3;i<=3;i++) {
        mesh(g,cube,steel,i*w,o.h/2,0,w-.018,o.h,.315);
        mesh(g,cube,dark,i*w,o.h*.58,0,w*.85,o.h*.69,.33);
        mesh(g,cube,c,i*w,o.h*.8,0,w*.85,.085,.346,true);
        for(let j=0;j<3;j++) mesh(g,cube,steel,i*w,.79+j*.126,0,w*.5,.045,.34);
        mesh(g,cube,gold,i*w,.14,0,w,.085,.34);
        for(const side of [-1,1]) {
          mesh(g,cube,dark,i*w+side*w*.42,.32,0,.14,.64,.39);
          mesh(g,cube,steel,i*w+side*.13,1.36,0,.27,.05,.342).rotation.z=.64*side;
        }
      }
      break;
    }
    case 'smoke':g.add(smokeCloud(o.radius));break;
    case 'laser':line(g,o,.018,0xff572a);return g;
    case 'barrage':break;
    default:
      if(o.kind!=='grenade' || o.flying) g.add(gadget(o.kind,c));
      if(!o.flying && ['alarm','trap','lock','grenade'].includes(o.kind)) glow(g,o.kind==='trap'?ice:violet,0,o.kind==='lock'?1.1:.16,0,o.kind==='lock'?2:1);
      if(!o.flying && o.kind==='grenade') circle(g,o.radius,gold);
  }
  g.position.copy(pos(o));return g;
}

export function skillView(world,player,roster,layout,hands,viewCamera,arena,depthSmoke=false) {
  const hud=document.getElementById('hud');
  hud.insertAdjacentHTML('beforeend',`
    <div id="zones"></div>
    <div id="kit" hidden></div><div id="status"></div><div id="glare"></div>
    <div id="tablet" hidden><canvas aria-label="Bản đồ chiến thuật"></canvas></div>`);
  const el=id=>document.getElementById(id),tab=el('tablet');
  const map=tacticalMap(tab.querySelector('canvas'),layout,player,roster,hands,viewCamera,arena);
  const project=placementView(world,kind=>gadget(kind,ice));
  const devices=new Map(),effects=[],tags=new Map();
  const ice='#8bf6ec';
  function effect(kind,o,r) {
    const g=new T.Group(),sparks=[];
    let shock,flare,beam;
    if(kind==='laser') {
      beam=line(g,o,.076,0xffebb4);
      const dir=o.end.clone().sub(o.start).normalize();
      for(let j=1;j<=8;j++) {
        const pt=o.start.clone().addScaledVector(dir,1.9*j);
        glow(g,0xff681d,pt.x,pt.y-.2,pt.z,1.15);
      }
    } else {
      g.position.copy(pos(o));
      const air=kind==='burst'||kind==='break'||kind==='flash';
      g.position.y=air?Math.max(.12,o.y||0):.075;
      const color=kind==='pulse'?(o.kind==='trap'?0x69ffea:violet):kind==='flash'?0xffffef:kind==='boost'?gold:0xff9436;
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
    for(const g of devices.values()) {world.remove(g);g.userData.dispose?.();}
    devices.clear();
    for(const e of effects) world.remove(e.g);
    effects.length=0;
    for(const tag of tags.values()) tag.hidden=true;
  }
  function update(skills,pov,camera,dt,active,remote,buying,zonesActive=true) {
    for(const [o,g] of devices) if(!skills.objects.has(o)||o.flying!==g.userData.flying) {
      world.remove(g);g.userData.dispose?.();devices.delete(o);
    }
    for(const o of skills.objects) {
      if(depthSmoke && o.kind==='smoke') continue;
      if(!devices.has(o)) {
        const g=createDevice(o);
        g.userData.flying=o.flying;
        if(isZone(o)) attachZone(g,o,el('zones'));
        if(o.kind==='smoke') g.userData.dispose=()=>g.children[0].material.dispose();
        world.add(g);devices.set(o,g);
      }
      const g=devices.get(o);
      if(o.flying || o.kind==='drone'||o.kind==='camera') {
        g.position.copy(pos(o));g.rotation.y=o.yaw;
      }
      g.visible=o!==remote && (!buying || o.owner.team===pov.team) && skills.detectable(o,pov.team,camera.position);
      if(o.flying) g.rotation.x=o.age*9;
      if(o.kind==='wall') {
        g.userData.rise=(g.userData.rise||0)+dt;
        g.scale.y=.1+.9*T.MathUtils.smoothstep(g.userData.rise,0,.24);
      }
      if(g.userData.updateZone) {
        g.visible=g.visible && zonesActive;
        if(o.kind==='lock') g.children[0].rotation.y=o.age*.68;
        g.userData.updateZone(pov,camera);
      }
      if(o.trigger) g.scale.setScalar(1.08+.08*Math.sin(o.age*25));
      if(o.kind==='smoke') g.children[0].material.uniforms.age.value=o.age;
    }
    for(let i=effects.length-1;i>=0;i--) {
      const e=effects[i];e.age+=dt;
      const t=Math.min(1,e.age/.46);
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
      if(t>=1) {world.remove(e.g);effects.splice(i,1);}
    }
    for(const p of roster) {
      for(const m of p.model.scene.userData.power) m.visible=p.kit.boost;
      if(!p.aura) {
        const halo=p.aura=new T.Group();world.add(halo);
        const shell=mesh(halo,ball,palette[p.team],0,.98,0,.53,1.06,.53,true);
        shell.material=shell.material.clone();
        Object.assign(shell.material,{transparent:true,opacity:.19,depthWrite:false});
        for(const s of [-1,1]) circle(halo,.45,s<0?gold:0x74ffeb).position.y=s<0?.08:.17;
      }
      p.aura.position.set(p.x,p.height,p.z);
      p.aura.visible=!!(p.hp && (p.kit.armor || p.kit.haste || p.kit.flight) && (p!==player || p.model.scene.visible));
      const shell=p.aura.children[0];
      shell.visible=!!p.kit.armor;
      shell.material.color.setHex(palette[p.team]);
      p.aura.rotation.y+=dt*2;
      p.aura.children[2].position.y=.09+.16*(1+Math.sin(p.aura.rotation.y*3));
      const marked=p.hp && p.team!==pov.team && p.kit.reveal>0 && !buying;
      if(marked && !tags.has(p)) {
        const tag=document.createElement('span');tag.className='revealed';
        tag.textContent=p.hero;tags.set(p,tag);hud.append(tag);
      }
      const tag=tags.get(p);
      if(!tag) continue;
      tag.hidden=!marked;
      if(marked) {
        const pt=new T.Vector3(p.x,p.height+1.15-p.duck*.4,p.z).project(camera);
        tag.hidden=Math.abs(pt.z)>1;
        tag.style.left=(pt.x+1)*50+'%';tag.style.top=(1-pt.y)*50+'%';
      }
    }
    const k=pov.kit;
    hud.classList.toggle('armored',!!(k.armor&&pov.hp));
    hud.classList.toggle('fast',!!(k.haste&&pov.hp));
    const kit=el('kit');
    kit.hidden=!pov.hp;
    const html=keys.map(key=>{
      const a=agents[pov.hero][key];
      const n=k[key],label=key==='R'?n+'/'+full(pov):n?'●'.repeat(n):key==='E'&&k.cooldown?Math.ceil(k.cooldown)+'s':
        key==='E'&&pov.hero==='Myth'?k.kills+'/2':key==='E' || (pov.hero==='Scout'&&key==='Q'&&skills.owned(pov,'satchel'))?'↻':'—';
      return `<div class="${active?.key===key||remote?.key===key?'active':n && (key!=='R'||n===a.max)?'ready':''}"><kbd>${key}</kbd><span>${a.name}<b>${label}</b></span></div>`;
    }).join('');
    if(kit.dataset.html!==html) {kit.innerHTML=html;kit.dataset.html=html;}
    const placing=pov===player && player.hp && !remote && ['wall','trap','alarm','camera'].includes(active?.kind);
    const preview=placing?skills.preview(player,active.kind,player.lookYaw,player.lookPitch,buying):null;
    project(active?.kind,preview,dt);
    const labels=[];
    if(active && !active.map) labels.push(active.key==='R' && pov.hero==='Scout'?'Bắn laser · '+Math.ceil(active.time)+'s':'Chuột trái · '+agents[player.hero][active.key].name);
    if(preview) {
      labels[0]=preview.valid?'Chuột trái · '+agents[player.hero][active.key].name+'　/　Chuột phải · Huỷ':preview.reason;
    }
    el('status').classList.toggle('invalid',!!preview && !preview.valid);
    if(remote) labels.push(remote.kind==='drone'?'Drone · '+Math.ceil(8-remote.age)+'s · C để thoát':'Máy quay · E để thoát');
    for(const [name,label] of Object.entries({stun:'Choáng',armor:'Giáp −50%',haste:'Tốc độ +35%',slow:'Khoá chân',flight:'Phi Bộ',reveal:'Bị lộ'})) {
      if(k[name]>0) labels.push(label+' '+Math.ceil(k[name])+'s');
    }
    if(k.boost) labels.push('Tăng lực · '+(k.regen?'Tạm ngưng hồi máu':'Hồi máu'));
    el('status').textContent=pov.hp?labels.join('　'):'';
    el('glare').style.opacity=!pov.hp?'0':k.flash?Math.min(1,k.flash*3):k.stun?.35:0;
    tab.hidden=!active?.map;
    if(!tab.hidden) map.draw(active);
  }
  return {update,effect,clear,cursor:map.cursor,beginMap:map.begin};
}
