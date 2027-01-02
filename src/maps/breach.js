import * as T from '../../vendor/three.module.min.js';
import {GLTFLoader} from '../../vendor/GLTFLoader.js';
import {walls,roofs,doors,level,gateBase,yard,truckX} from './breach-layout.js';
import {workshop,signage,surfaces,generator} from './breach-geometry.js';
import {equipment} from './breach-equipment.js';
import {carrier} from './breach-truck.js';
import {accumulation} from './breach-frost.js';
import {shutter} from './breach-shutters.js';
import {transit,transitLength} from './breach-transit.js';
import {alpine,weather} from './breach-alpine.js';

const PI=Math.PI,white=0xe4f4ff,snow=0xecf5ff,blue=0x33465d,coal=0x182534,steel=0x516683,light=0x99aec0,red=0xc7371c,orange=0xff6935,
  warm=0xffc989,cyan=0x65f5ff,gold=0xffb33a,ice=0x9fbfcf;
function group(parent,name,x=0,y=0,z=0){
  const g=new T.Group();g.name=name;parent.add(g);g.position.set(x,y,z);return g;
}
export async function buildBreach(scene,load=key=>'./assets/'+key,reference=null){
  const gltf=new GLTFLoader(),random=generator(481);
  const [{mats,blur,sky},jersey,dish,wheel,sentinel]=await Promise.all([
    surfaces(load),gltf.loadAsync(load('models/breach/jersey.glb')),gltf.loadAsync(load('models/breach/dish.glb')),
    gltf.loadAsync(load('models/breach/wheel.glb')),reference?gltf.loadAsync(reference):null
  ]);
  const root=group(scene,'BREACH'),terrain=group(root,'Ridgeline'),roof=group(root,'Cutaway'),
    site=group(root,'Fortress'),roofArt=workshop(roof,mats),art=workshop(site,mats);
  const {box:b,bar:r,patch:shadow}=art,sign=signage(site),mark=sign.mark;
  const gear=equipment(art,mats,mark);
  const sheet=roofArt.box,lamps=[],sweeps=[],monitors={},shutters={},glows=[];
  const post=(x,y,z,h,radius=.1,c=coal)=>r([x,y,z],[x,y+h,z],radius,c);
  function lightPool(x,y,z,w=6,h=5,c=warm){
    shadow(x,y+.024,z,w,h,c,'pool');
  }
  function glow(parent,x,y,z,color,sz){
    const m=new T.SpriteMaterial({map:blur,color,transparent:true,opacity:.66,depthWrite:false,blending:T.AdditiveBlending});
    const s=new T.Sprite(m);s.scale.setScalar(sz);s.position.set(x,y,z);parent.add(s);glows.push(s);return s;
  }
  function lamp(x,y,z,w=1.4,color=warm,parent=site){
    const a=parent===roof?sheet:b;
    a(x,y+.095,z,w+.19,.23,.36,coal);
    a(x,y,z+.042,w,.135,.35,color,'lit');
    glow(parent,x,y-.07,z+.25,color,w*1.45);
  }
  function paintDeck(x,z,w,d,color,y=level(x,z)){b(x,y+.008,z,w,.012,d,color,'flat')}
  function shadowFoot(x,y,z,w,d){
    shadow(x,y+.016,z,w*1.65+1.3,d*1.56+1.25);
  }
  function cable(a,k,d,depth){
    let p=a;
    for(let i=1;i<=16;i++){
      const t=i/16,q=[a[0]*(1-t)+d[0]*t,a[1]*(1-t)+d[1]*t-4*t*(1-t)*depth,a[2]*(1-t)+d[2]*t];
      r(p,q,k,coal);p=q;
    }
  }
  function install(asset,parent,x,y,z,angle=0){
    const model=asset.scene.clone(true);parent.add(model);
    model.position.set(x,y,z);model.rotation.y=angle;
    model.traverse(m=>{if(m.isMesh){m.castShadow=m.receiveShadow=true}});
    return model;
  }
  function stack(x,y,z,w,d,h,container){
    const accent=container?(x<0?0xb3432a:0x30536a):(random()<.65?0x435569:0x7e6248);
    b(x,y+h/2,z,w-.06,h-.05,d-.05,accent,container?'sheet':'enamel');
    for(const s of [-1,1]){
      for(const t of [-1,1]){
        b(x+s*(w/2-.075),y+h/2,z+t*(d/2-.08),.15,h,.17,coal);
        b(x+s*(w/2-.075),y+h-.13,z+t*(d/2-.09),.17,.27,.19,gold);
      }
      for(const yy of [.09,h-.09]){
        b(x,y+yy,z+s*(d/2-.06),w,.18,.14,coal);
        b(x+s*(w/2-.05),y+yy,z,.13,.18,d,coal);
      }
      for(const t of [-.34,-.11,.11,.34]){
        b(x+t*w,y+h*.5,z+s*(d/2-.02),.075,h-.32,.09,light);
        if(container)b(x+t*w,y+.86,z+s*(d/2+.011),.18,.36,.08,steel);
      }
      const n=Math.max(1,Math.round(d/1.7));
      for(let i=1;i<n;i++)b(x+s*(w/2-.02),y+h*.5,z+d*(i/n-.5),.095,h-.29,.086,coal);
      b(x-w*.24,y+h*.69,z+s*(d/2+.017),w*.18,.26,.02,ice);
      if(w>2&&z<38)b(x,y+h*.16,z+s*(d/2+.02),w*.29,.07,.025,orange);
    }
    for(const s of [-1,1]){
      const face=z+s*(d*.5+.064),size=container?.91:.61;
      mark(x+w*.225,y+h*.37,face,size,.25,container?'H–07':'HL 42','#1d2e38','#d7dfdd',s<0?PI:0);
      for(let j=0;j<4;j++)b(x-w*.21,y+.29+j*.105,face-s*.038,w*.12,.048,.035,coal);
      for(const t of [-1,1]){
        b(x+w*.415*t,y+h*.5,face-.051*s,.095,h-.32,.08,coal);
        b(x+w*.415*t,y+h*.5,face-.006*s,.17,.31,.043,light);
      }
    }
    if(z<38||z>52)b(x,y+h+.036,z,w+.035,.079,d+.025,snow,'snow');
  }
  function station(x,y,z,w,d){
    const west=x<0,accent=west?0xf08725:0x1d9fad;
    b(x,y+2.25,z,w,4.5,d,steel,'sheet');
    for(const s of [-1,1]){
      for(let i=0;i<7;i++)b(x+2.86*s,y+.41+i*.123,z+2.231,1.19,.068,.13,coal);
      b(x+2.86*s,y+1.42,z+2.225,1.1,.083,.11,light);
      b(x+1.64*s,y+3.66,z+2.31,.25,.14,.082,light);
    }
    b(x,y+2.22,z+d/2+.02,w,.95,.065,accent);
    b(x,y+2.1,z+d/2+.045,4,3.62,.13,coal);
    for(const i of [-1,1]){
      b(x+3.82*i,y+2.27,z+2.17,.28,4.54,.41,coal);
      b(x+i*1.9,y+1.94,z+2.26,.125,3.64,.17,accent,'lit');
    }
    b(x,y+4.62,z,w+.4,.26,d+.6,blue);
    lamp(x,y+3.92,z+2.5,3,west?warm:cyan);
    lightPool(x,y,z+3.75,7,6,west?0xf57028:0x3fafff);
    mark(x,y+2.76,z+2.331,1.45,1.79,west?'A':'B');
    mark(x+(west?3:-3),y+2.22,z+2.32,1.48,.38,west?'OPTICS':'RELAY');
    const led=new T.Mesh(new T.BoxGeometry(1.34,.12,.1),new T.MeshBasicMaterial({color:gold}));
    led.position.set(x,y+1.82,z+2.34);led.name=west?'A':'B';site.add(led);monitors[led.name]=led;
  }
  function tower(x,y,z,w,d){
    const plus=x<0;
    b(x,y+4.8,z,w-.28,9.6,d-.3,blue,'sheet');
    for(const s of [-1,1]){
      for(const t of [-1,1])b(x+s*(w/2-.15),y+5,z+t*(d/2-.15),.38,10,.38,coal);
      for(let i=0;i<3;i++){
        const yy=y+1.62+i*2.86;
        r([x-w*.41,yy-1.38,z+d*.48*s],[x+w*.41,yy+1.38,z+d*.48*s],.12,steel);
        r([x+w*.41,yy-1.38,z+d*.48*s],[x-w*.41,yy+1.38,z+d*.48*s],.12,steel);
      }
    }
    for(const s of [-1,1]){
      const xx=x+s*w/2;
      for(let i=0;i<3;i++){
        b(xx,y+2+i*.29,z,.06,.113,d*.7,light);
        b(xx,y+4.5,z+i*.42,.13,6,.17,steel);
        b(xx,y+4.6,z-1.5,.087,1.78,.75,red);
      }
    }
    b(x,y+9.15,z,w+1.45,.49,d+1.45,coal);
    b(x,y+9.6,z,w+.75,.61,d+.76,red);
    b(x,y+10.72,z,w+.55,1.63,d+.6,0x1e3950,'black');
    for(let i=-2;i<=2;i++){
      b(x+i*1.24,y+10.72,z+d/2+.36,.1,1.7,.16,coal);
      if(i<2)b(x+i*1.24+.62,y+11.38,z+d/2+.32,1.09,.085,.07,warm,'lit');
    }
    // Open firing gallery beyond the observation cabin.
    b(x,y+9.26,z+3.67,5.9,.21,1.66,steel,'sheet');
    for(let i=-2;i<=2;i++)post(x+1.42*i,y+9.35,z+4.46,.78,.047,coal);
    for(const t of [9.64,10.13])b(x,y+t,z+4.46,5.83,.06,.075,steel);
    b(x,y+9.17,z+4.46,5.87,.18,.09,red);
    b(x,y+11.78,z,w+1.55,.43,d+1.6,coal);b(x,y+12.06,z,w+1.6,.15,d+1.68,snow,'snow');
    lamp(x,y+8.75,z+3.1,2,warm);
    mast(x+1.8,y+12.13,z-1.5,6,.54);
    if(plus)install(dish,site,x,y+12.13,z,.4);
    else mast(x,y+12.13,z,12,1.2);
  }
  function mast(x,y,z,h,w){
    for(let i=0;i<3;i++){
      const pt=(j,t)=>[x+Math.sin(j*2.094)*w*(1-t*.78),y+h*t,z+Math.cos(j*2.094)*w*(1-t*.78)];
      r(pt(i,0),pt(i,1),.067,coal);
      for(let j=0;j<9;j++)r(pt(i,j/9),pt(i+1,(j+1)/9),.042,j%3?light:red);
    }
    post(x,y+h,z,1.2,.054);post(x,y+h+1.2,z,.29,.13,0xff3322);
    lamps.push(glow(site,x,y+h+1.36,z,0xff3016,2.7));
  }
  // Ground and the bridge. All exposed walking surfaces use world elevations.
  // Continuous snow apron under the tree line hides the outside of the floor.
  // Join both ridge skirts beyond the compound, including the cutaway view.
  b(0,-6.75,0,220,.7,356,0xb9cee0,'snow');
  for(const s of [-1,1]){
    b(41*s,-1.6,61,54,2.65,48,snow,'snow');
    b(48*s,-1.6,7.5,42,2.65,59,snow,'snow');
    b(45*s,yard-1.72,-55,32,2.5,65,snow,'snow');
    b(24*s,-2.15,-10,14,3.94,23,snow,'snow');
    b(19*s,-3.2,-26,27,5.89,8,snow,'snow');
    b(25*s,yard-.68,-82,41,1.26,16,snow,'snow');
  }
  b(0,yard-.69,-97,86,1.26,18,white,'snow');
  b(0,-.52,90,44,.82,16,white,'snow');
  b(0,-.28,60,28.9,.56,44,white,'snow');
  b(truckX,.003,67,6.4,.01,30,0xd5dfee,'road');
  for(const s of [-1,1]){
    paintDeck(truckX+3.24*s,67,.12,29,0xf9b646);
    for(const z of [59,64.3,74.8])b(truckX+s*3.63,.042,z,.31,.09,.26,coal);
  }
  b(0,.005,45,28,.06,14,0xcad4e0,'deck');
  b(0,-.275,20,55,.55,36,white,'snow');
  b(0,.003,20,7,.01,36,0xe8edf7,'road');
  b(0,-.32,-10.24,35,.64,24.54,0xb4c1d4,'deck');
  b(0,yard-.32,-52,61,.64,44,0xe2eefe,'snow');
  for(let i=-1;i<=1;i++) b(i*6.4,yard+.001,-52,6.4,.006,44,0xc9d7e2,'road');
  for(const [x,z,w,d,top,kind,y] of walls){
    const h=top-y;
    // This edge remains in the collision layout only. The rail bed continues beyond it.
    if(kind==='edge'&&z===-88)continue;
    if(kind==='shell'&&z===-81){
      b(x,y+h/2,z,w,h,d,steel,'cement');
      continue;
    }
    if(kind!=='rail'&&kind!=='edge'&&kind!=='footing')shadowFoot(x,y,z,w,d);
    if(kind==='barrier'){
      const obj=install(jersey,site,x,y,z);
      obj.traverse(m=>{if(m.isMesh){const g=m.geometry,uv=[];
        for(let i=0;i<g.attributes.position.count;i++){
          const p=g.attributes.position,n=g.attributes.normal;
          uv.push((Math.abs(n.getX(i))>.6?p.getZ(i):p.getX(i))*.42+.41,
            (Math.abs(n.getY(i))>.8?p.getZ(i):p.getY(i))*.42+.13);
        }
        if(!g.userData.cement){
          g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
          g.userData.cement=true;
        }
        m.material=new T.MeshStandardMaterial({color:0xbdc4c8,map:mats.cement.map,normalMap:mats.cement.normalMap,roughnessMap:mats.cement.roughnessMap,roughness:.96})}});
      b(x,y+1.105,z,3.36,.055,.29,snow,'snow');
      for(const s of [-1,1])mark(x,y+.778,z+s*.244,2.09,.23,'hazard','#f5a543','#2b3239',s<0?PI:0);
    }else if(kind==='cargo'||kind==='container')stack(x,y,z,w,d,h,kind==='container');
    else if(kind==='junction'){
      b(x,y+h/2,z,w,h,d,steel,'sheet');
      for(const t of [-1,1]){
        const front=z+d*.5*t;
        b(x,y+h*.75,front,w-.23,h*.29,.064,coal);
        for(let i=0;i<7;i++)b(x,y+h*.64+i*.108,front+.046*t,w-.36,.048,.09,blue);
        b(x,y+1.14,front,w,.24,.093,orange);
        mark(x,y+.59,front+.062*t,1.38,.42,'H V','#e4f7ff','',t<0?PI:0);
      }
      b(x,top,z,w+.12,.12,d+.12,white,'snow');
    }else if(kind==='tower')tower(x,y,z,w,d);
    else if(kind==='station')station(x,y,z,w,d);
    else if(kind==='console')gear.consoleBox(x,y,z,w,d,h);
    else if(kind==='pier'){
      b(x,y+h/2,z,w,h,d,0xa6adb5,'cement');
      b(x,y+h*.65,z,w+.02,.42,d+.025,red);
      b(x,y+h,z,w+.2,.19,d+.18,white,'snow');
      for(const s of [-1,1]){
        b(x,y+.26,z+s*d/2,w+.04,.48,.13,coal);
        b(x,y+h*.65,z+s*d/2,w*.44,.13,.043,warm,'lit');
      }
    }else if(kind==='shell'||kind==='interior'){
      const along=w>d,ex=along?.03:.1,ez=along?.1:.03;
      b(x,y+h/2,z,w,h,d,kind==='shell'?0xc1cbd6:0x5c7283,'cement');
      if(kind==='shell'){
        b(x,y+h*.79,z,w+ex,h*.33,d+ez,blue,'sheet');
        b(x,y+h*.61,z,w+ex+.02,.18,d+ez+.02,red);
        b(x,top-.04,z,w+ex+.2,.24,d+ez+.2,coal);
        b(x,top+.115,z,w+ex+.2,.1,d+ez+.2,white,'snow');
      }
      b(x,y+.34,z,w+ex+.11,.68,d+ez+.11,blue,'cement');
      const n=Math.ceil(Math.max(w,d)/4.65);
      for(let j=0;j<=n;j++){
        const f=j/n-.5;
        b(x+(along?w*f:0),y+h*.47,z+(along?0:d*f),along?.16:w+.29,h*.94,along?d+.29:.16,steel);
      }
    }else if(kind==='fence'||kind==='edge'){
      const a=w>d;
      b(x,y+h/2,z,w,h,d,0x748396,'cement');
      b(x,top-.06,z,w+.18,.23,d+.18,white,'snow');
      const count=Math.ceil(Math.max(w,d)/3.1);
      for(let j=0;j<=count;j++){
        const t=j/count-.5;
        b(x+(a?w*t:0),y+h*.5+.54,z+(!a?d*t:0),a?.15:w+.16,h+1.11,a?d+.16:.15,blue);
      }
      for(let j=0;j<4;j++)b(x,top+.28+.24*j,z,a?w:.028,.024,a?.028:d,coal);
    }else if(kind==='glass'){
      b(x,.55,z,w,1.1,d,steel);
      b(x,2.61,z,w,3,.08,0x66cedb,'glass');
      b(x,5.18,z,w,2.16,d,blue,'sheet');
      for(let j=-6;j<=6;j+=2)b(j,2.6,z,.085,3.1,.16,coal);
      lamp(x,3.98,z+.38,5,cyan);
    }else if(kind==='rack'){
      b(x,y+h/2,z,w,h,d,coal);
      const along=w>d,n=Math.ceil(Math.max(w,d)/.96);
      for(let i=0;i<n;i++){
        const f=(i+.5)/n-.5,xx=x+(along?f*w:0),zz=z+(!along?f*d:0);
        for(let j=0;j<6;j++){
          b(xx,y+.28+j*.31,zz,along?w/n-.13:w+.035,.21,along?d+.035:d/n-.13,blue,'grille');
          b(xx,y+.28+j*.31,zz,along?w/n-.16:w+.048,.032,along?d+.048:d/n-.16,j%4?0x243949:cyan,j%4?'flat':'lit');
        }
      }
    }else if(kind==='ops')gear.desk(x,y,z,w,d,h);
  }
  // Bridge A. The slab follows the same two linear ramps as the walk surface.
  for(const [z,len,slope,height] of [[8,4,1.4/4,.7],[18,16,0,1.4],[29,6,-1.4/6,.7]]){
    const ang=-Math.atan(slope),depth=len/Math.cos(ang);
    b(-19,height-.118,z,8,.235,depth,0xbacada,'grip',0,0,ang);
    for(const s of [-1,1]){
      for(const h of [.115,.58,1.04])b(-19+4*s,height+h,z,.09,.086,depth,h===1.04?gold:blue,'steel',0,0,ang);
      b(-19+3.59*s,height+.012,z,.125,.016,depth,gold,'steel',0,0,ang);
    }
  }
  for(let i=0;i<=13;i++)for(const x of [-23,-15])post(x,level(x,6+i*2),6+i*2,1.07,.069,coal);
  b(-19,.55,18,7.99,1.1,16,coal,'sheet');
  for(const [x,z,w,d,y] of roofs){
    // Keep the tunnel shell under the snow even in the survey cutaway.
    // The interior lighting is baked only for views along the track.
    if(z===-81){
      const length=transitLength,mid=-74-length/2;
      b(x,y+.17,mid,w+.96,.35,length,steel,'cement');
      b(x,y+.427,mid,w+1.12,.166,length,white,'snow');
      for(const side of [-1,1]){
        b(x+side*5,yard+3,mid-d/2,.8,6,length-d,steel,'cement');
        b(x+side*5.16,y+.277,mid,.148,.46,length,blue);
      }
      continue;
    }
    sheet(x,y+.19,z,w,.38,d,blue,'sheet');
    sheet(x,y+.44,z,w+.07,.13,d+.07,white,'snow');
    for(let j=1;j<d/4;j++)sheet(x,y-.08,z-d*.5+4*j,w,.22,.2,coal);
    for(const s of [-1,1])sheet(x+s*(w/2-.05),y+.25,z,.18,.56,d,steel);
  }
  // Inspection port and security cabin.
  b(5.45,1.81,55.25,4.45,3.6,5.5,blue,'sheet');
  b(5.45,2.35,55.25,4.49,1.36,5.56,0x26415a,'black');
  for(let x of [3.35,4.78,6.11,7.53])b(x,2.36,58.05,.096,1.51,.16,coal);
  b(5.45,3.64,55.25,5,.33,6,coal);b(5.45,3.86,55.25,5.05,.16,6.04,white,'snow');
  b(5.45,1.48,58.02,4.43,.16,.1,orange);
  b(5.45,1.715,58.12,4.52,.08,.267,coal);
  for(let j=0;j<7;j++)b(3.977,.323+j*.093,58.043,.556,.044,.071,coal);
  for(const x of [4.08,5.45,6.81])b(x,2.516,58.041,1.22,.915,.018,0x628093,'visor');
  gear.reader(6.45,1.347,58.171,'post');
  gear.reader(6.6,1.427,38.627,'reader');
  mark(4.8,.9,58.09,1.82,.43,'SECURITY');lamp(5.4,3.2,58.12,3.5);lightPool(5.4,0,59.8,6,6);
  function portal(x,z,w,h,y,d,label){
    b(x,y+h+.87,z,w+.44,1.74,1.15,blue,'sheet');
    b(x,y+h+.11,z,w+.24,.25,1.4,coal);
    for(const s of [-1,1]){
      const xx=x+s*(w*.5+.16);
      b(xx,y+h*.5,z,.48,h,1.45,steel);
      const terminal=label==='TRANSIT'&&s>0;
      const start=terminal?.394:.17;
      b(xx,y+h*(.97+start)*.5,z+.732,.29,h*(.97-start),.076,coal);
      b(xx,y+h*(.95+start)*.5,z+.779,.058,h*(.95-start),.022,orange,'lit');
      for(const t of terminal?[.63,.92]:[.32,.63,.92]){
        b(xx,y+h*t,z+.81,.428,.197,.161,0x647788,'enamel');
        for(const k of [-1,1])r([xx+k*.13,y+h*t,z+.882],[xx+k*.13,y+h*t,z+.914],.034,coal);
      }
      const track=x+s*(w*.5-.071);
      b(track,y+h*.5,z+.44,.121,h,.138,coal);
      b(track,y+h*.5,z+.505,.047,h,.056,light);
      b(xx,y+h+.14,z+.754,.61,.619,.183,coal);
      b(xx,y+h+.14,z+.851,.535,.509,.05,steel,'grille');
      b(xx,y+.68,z,.69,1.35,terminal?1.19:1.63,coal);
      if(!terminal)mark(xx,y+.84,z+.824,.62,.39,'hazard','#eda540','#192435');
    }
    lamp(x,y+h-.15,z+.62,w*.68);
    mark(x,y+h+.95,z+.59,w*.84,1.23,label);
    lightPool(x,y,z+1.2,w*1.5,6,0xff9342);
    if(d>h+1.72)b(x,y+(h+1.74+d)*.5,z,w,d-h-1.74,1,0x697889,'cement');
  }
  portal(truckX,52,7.8,5.8,0,7.5,'HELIOS');
  portal(9.7,52,3.4,3.45,0,7,'02');
  portal(0,38,11,5.8,0,7,'SECURITY');
  portal(0,2,7,5,0,8,'CONTROL');
  portal(0,-22.5,10.5,4.8,0,6.5,'FREIGHT   //   04');
  portal(0,-30,10.5,4.8,yard,13,'04   /   LIFT');
  portal(0,-74,9,5.3,yard,12,'TRANSIT');
  for(const x of [-8,8]){
    b(x,5.34,-10.4,4,1.72,.85,coal);
    mark(x,5.1,-9.945,3,.73,x<0?'WEST':'EAST');
    lamp(x,4.31,-10,3,x<0?cyan:warm);
  }
  for(const s of [-1,1]){
    // Recessed cassettes, guide rollers, and steel safety rings in the shaft.
    for(let i=0;i<4;i++){
      const z=-23.48-i*1.83;
      b(5.032*s,.82,z,.35,10.16,.19,coal);
      b(4.82*s,.76,z,.104,10.3,.081,light);
      for(let k=0;k<3;k++){
        b(4.85*s,-3.45+k*3.46,z,.25,.45,.36,steel);
        b(4.71*s,-3.45+k*3.46,z,.047,.27,.24,orange,'lit');
      }
    }
    mark(s*2.79,1.8,-29.45,3.2,1.1,'LIFT   04','#ffd190','#152a38');
    mark(s*2.89,-2.55,-22.71,3.34,1.12,'OPS   03','#c7fffb','#152a38',PI);
    // A separate line of high windows and inspection lights under the warehouse roof.
    for(const z of [40,44,48]){
      b(13.93*s,4.82,z,.21,1.06,3.26,0x243d55,'black');
      for(let k=-1;k<=1;k++)b(13.77*s,4.82,z+k*.85,.17,1.16,.068,coal);
      b(13.78*s,5.32,z,.19,.068,3.19,warm,'lit');
    }
    for(let i=0;i<11;i++){
      b(s*5.66,.047,51.35-i*1.3,.55,.014,.21,gold,'flat',s*.69);
    }
    mark(s*4.9,.05,45.1,1.15,2.7,s>0?'02':'01','#faeee1','',0,-PI/2);
    b(s*3.87,.05,45,.093,.017,13.59,gold);
    // The maintenance trenches keep the walking centre clear.
    for(let k=0;k<7;k++){
      const z=-39.4-k*4.58;
      b(s*19,yard+.013,z,3.79,.027,4.52,light,'grip');
      for(const j of [-1,1])b(s*19+1.86*j,yard+.033,z,.094,.046,4.49,gold);
    }
    for(const z of [-64,-55,-46]){
      b(15.23*s,yard+1.16,z,.166,2.31,.3,coal);
      b(15.119*s,yard+1.54,z,.097,.82,.17,warm,'lit');
    }
    // Reflective safety stripe wraps the outer catwalk at the gantry.
    b(23.36*s,8.61,-58.8,.94,.41,3.14,blue);
    for(let j=0;j<7;j++)b(23.36*s,5.9-j*.47,-57.23,1.05,.08,.13,steel);
    for(const i of [-1,1])b(23.36*s+i*.44,4.57,-57.26,.071,3.79,.086,steel);
    b(13*s,7.43,-57.36,4.46,.79,.21,coal);
    mark(13*s,7.43,-57.238,4.29,.71,'hazard','#e6aa4c','#263046');
  }
  // Separate lift deck, lane shutters and access doors keep transforms editable.
  for(const [id,[x,z,w,d,h]] of Object.entries(doors)){
    const deck=shutters[id]=group(root,id,x,gateBase(id),z);
    shutter(deck,mats,w,d,h,id==='tunnel');
  }
  const elevator=group(root,'Freight platform',0,0,-26.25),platform=workshop(elevator,mats);
  platform.box(0,-.175,0,10.5,.35,7.55,0xc1cdd5,'grip');
  for(const s of [-1,1]){
    platform.box(s*4.55,.009,0,.13,.01,7.52,gold);
    platform.box(0,.01,s*3.27,9,.013,.12,gold);
    platform.box(s*5.08,.49,0,.28,.98,7.5,coal);
    platform.box(s*5.075,1,0,.31,.055,7.5,warm,'lit');
  }
  platform.finish();
  // Two separate plateaus with a sealed shaft between them.
  b(0,yard*.5-.22,-22.46,10.5,-yard-.44,.4,coal,'sheet');
  for(const s of [-1,1]){
    b(s*4.21,2.8,-26.2,.15,4.75,.23,steel);
    b(s*4.2,4.68,-26.2,.17,.21,.25,warm,'lit');
  }
  for(const [z,c] of [[47,warm],[41,warm],[-2,cyan],[-7,cyan],[-14,cyan],[-19,cyan]]){
    for(const s of [-1,1]){
      const x=s*6.5;
      lamp(x,5.51,z,4.8,c,roof);
      lightPool(x,0,z,10,9,c===cyan?0x509ddd:0xff9253);
      sheet(x,5.89,z,.06,.68,.074,steel);
    }
  }
  // Suspended cable runs and anchor plates for the emptied server bays.
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      const x=s*(9.2+i*.4);
      cable([x,5.4,-13.1],.036,[x,3.7,-21.86],1.9+i*.48);
      b(s*2.85,1.7+i*.57,-10.11,.1,.098,.042,cyan,'lit');
    }
    for(let i=0;i<5;i++){
      b(s*10.3,.023,-12.5-i*1.64,2.6,.04,1.2,blue);
      b(s*10.3,.049,-12.5-i*1.64,2.45,.03,.92,coal);
    }
    b(5.45+s*1.966,.663,58.09,.134,1.32,.128,steel);
    for(const z of [59,64.3,74.8]){
      post(truckX+3.63*s,.01,z,.63,.067,coal);
      post(truckX+3.63*s,.42,z,.14,.073,gold);
    }
  }
  for(let j=0;j<10;j++)for(const s of [-1,1]){
    paintDeck(s*5.87,51.34-j*1.4,.12,.85,gold,.035);
    paintDeck(s*7.93,.78-j*1.04,.11,.8,light);
  }
  for(let i=-4;i<=4;i++)b(i*3.3,.011,-10.25,.024,.015,24,coal);
  for(let i=0;i<8;i++)b(0,.01,-1-i*3.1,34,.016,.024,coal);
  for(const s of [-1,1]){
    b(s*5,.026,-16,.078,.014,10,cyan,'lit');
    b(0,.026,-16+s*5,10,.014,.078,cyan,'lit');
    gear.wallScreen(s*8);
    for(const z of [-3.4,-6.6,-9.3,-13.2,-17.4,-21]){
      b(s*16.73,3.7,z,.34,.23,2.42,0x5bc8ef,'lit');
      sheet(s*12,5.76,z,.39,.56,2.25,steel);
    }
    for(let k=0;k<4;k++){
      const x=s*(9.5+k*.44);
      roofArt.bar([x,5.35,1.8],[x,5.35,-22],.15,k===2?red:light);
      roofArt.bar([x,5.75,51.67],[x,5.75,38],.11,k===1?red:light);
    }
    for(const z of [-40,-49,-60,-68]){
      lamp(s*19,yard+3.12,z,3.6,warm,roof);
      lightPool(s*19,yard,z,6,9,0xff9e57);
    }
  }
  // A separate high bay behind the front parapet and upper wall closes the
  // ceiling seam while the rear side of the elevator stays entirely below it.
  b(0,7.18,2,6.94,1.59,.91,blue,'sheet');
  b(0,5.14,-30,10.5,6.74,.99,blue,'sheet');
  b(0,5.27,-74,9,4.46,.99,blue,'sheet');
  // The inner walls are cabled to the correct relay on the exterior.
  for(const s of [-1,1]){
    const tint=s===-1?0xffaa45:cyan;
    for(let j=0;j<3;j++)r([s*(4.5+j*.29),.055,37.5],[s*(4.5+j*.29),.055,26.4],.042,j===1?tint:coal,j===1?'lit':'steel');
    r([s*4.79,.053,26.4],[s*13,.053,24.1],.073,tint,'lit');
    r([s*13,.053,24.1],[s*13,.053,12],.073,tint,'lit');
    r([s*13,.053,12],[s*15,.053,12],.073,tint,'lit');
    mark(s*8.2,3.12,2.628,4.85,1.18,'HELIOS','#33475d');
    if(s<0)mark(s*10.4,3.2,52.685,3.42,1.35,'07');
    mark(s*12,2.2,38.63,4.44,1.46,'HELIOS','#384c60', '', PI);
    mark(s*13.3,6.21,-73.37,9,2.1,'HELIOS');
    mark(s*12.8,-1.45,-73.37,4.44,3.8,'04','#404e61');
    mark(s*13,1.44,-30.656,8,2,'HELIOS','#fef9ff','',PI);
    for(let j=0;j<4;j++){
      const x=s*(18.5+j*2.2);
      b(x,6.4,-73.1,.23,2,.52,coal);b(x,5.68,-72.94,.15,1.5,.25,warm,'lit');
    }
    for(const z of [54,38,2,-31,-73]){
      const x=(z>41?12:z>0?22.5:26)*s,y=z>0?0:yard;
      const H=z<0?14.3:10.5;
      post(x,y,z,H,.15,steel);post(x,y,z,1.4,.24,coal);
      b(x,y+H,z,2.34,1.31,.34,coal);
      for(let i=-2;i<=2;i++)for(let j of [-1,1]){
        b(x+i*.43,y+H+.29*j,z,.34,.42,.46,warm,'lit');
      }
      glow(site,x,y+H,z+.25,warm,5.5);
      glow(site,x,y+H,z-.25,warm,5.5);
      lightPool(x,y,z+(z>0?2:4),12,13,0xffab49);
    }
    mast(s*11.2,7.33,52,5,.7);mast(s*8,8,1.9,7,.82);
    mast(s*23.4,7.5,-74,8,.98);
    cable([s*11,11.6,52],.026,[s*22.5,10.3,38],2.1);
    for(let i=0;i<2;i++){
      cable([s*22.5,10.3-i*.31,38],.029,[s*13.25,12-i*.45,6.5],4);
      cable([s*26,9.35-i*.4,-31],.032,[s*26,9.35-i*.42,-73],4.1);
      cable([s*13.25,11.8-i*.47,6.5],.032,[s*8,11.72-i*.4,2],1.1);
    }
  }
  // The overhead cargo truss has enough height to clear the 3.77 m vehicle.
  for(const z of [-60,-57.6]){
    for(const s of [-1,1]){
      b(s*23.35,1.91,z,.62,12.82,.68,red);
      b(s*23.35,-3.22,z,1.15,2.54,1.18,coal);
      r([s*23.35,3,z],[s*18,6.65,z],.26,red);
    }
    for(const yy of [6.7,8.23])b(0,yy,z,47.5,.3,.41,red);
    for(let n=-11;n<=11;n++)r([2*n-1,n%2?6.7:8.23,z],[2*n+1,n%2?8.23:6.7,z],.11,red);
  }
  b(0,8.46,-58.8,47.6,.15,3.14,white,'snow');
  b(-9,6.74,-58.8,4.3,1.79,3.2,0xc55a19);
  for(const s of [-1,1])post(-9+s*.6,3.3,-58.8,3.2,.038,coal);
  b(-9,3.2,-58.8,1.8,.43,.76,gold);lamp(-8.9,5.8,-57.3,3.5,warm);
  install(dish,roof,-8,6.94,-8.1,-.55);
  install(dish,site,-10,7.5,-74,1.31);
  for(const s of [-1,1]){
    for(const z of [-55,-47]){
      b(s*11.6,yard+.02,z,3.15,.023,.093,gold);
      mark(s*11.6,yard+.046,z+.73,2.85,.92,'hazard','#e5aa45','#4a4b52',0,-PI*.5);
    }
    for(const d of [-1,1])b(s*19+2.09*d,yard+.013,-53,.095,.019,31.6,gold);
    for(let j=0;j<9;j++)b(3.04*s,yard+.019,-35-j*4,.16,.024,1.56,0xf0ae4f);
  }
  const bore=transit(root,mats);
  // Parked vehicle is a scale reference for this design pass.
  let vehicle=null;
  if(sentinel){
    vehicle=install(sentinel,root,0,yard,-54);
    vehicle.name='Sentinel / scale reference';
    shadowFoot(0,yard,-54,4.9,7.4);
    glow(vehicle,-.77,1.42,3.26,orange,.72);
  }
  const {truck,wheels}=carrier(root,mats,wheel);
  for(const s of [-1,1]){
    glow(truck,s*1.077,1.18,3.808,0xff3311,.79);
    glow(truck,s*1.095,1.376,-3.851,warm,1.8);
  }
  accumulation(site,roof,mats);
  art.finish();roofArt.finish();sign.finish();alpine(terrain,mats);
  for(const [id,x,y,z,angle] of [['gate',-6.6,5.1,53,-.52],['A',-13,8.14,10.55,-.37],['B',13,8.14,10.55,.49]]){
    const g=group(root,'Searchlight '+id,x,y,z),o=workshop(g,mats);
    o.box(0,.71,0,.19,.84,.22,steel);
    o.box(-.43,.45,.18,.31,.42,1.02,blue);
    o.bar([-.43,.45,.64],[-.43,.45,.92],.133,coal);
    o.bar([-.43,.45,.92],[-.43,.45,.95],.083,0xff3427,'lit');
    o.box(0,.19,0,.75,.57,1.15,coal);o.box(0,.16,.57,.56,.37,.036,warm,'lit');o.finish();
    const distance=y*1.85,radius=distance*.195;
    const tube=new T.Mesh(new T.ConeGeometry(radius,distance,24,1,true),new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 v;void main(){gl_FragColor=vec4(1.,.82,.64,.02+.18*pow(v.y,3.));}`
    }));
    tube.position.set(0,-y*.5,distance*.42);tube.rotation.x=-Math.acos(y/distance);g.add(tube);
    const spot=new T.Mesh(new T.PlaneGeometry(radius*3.8,radius*5.5),new T.MeshBasicMaterial({map:blur,color:warm,transparent:true,opacity:.82,blending:T.AdditiveBlending,depthWrite:false}));
    spot.position.set(0,-y+.043,distance*.84);spot.rotation.x=-PI/2;g.add(spot);
    glow(g,0,.15,.69,warm,1.84);
    sweeps.push({g,angle,spot,x,y,z,distance});
  }
  const updateWeather=weather(scene,sky);
  const sun=new T.DirectionalLight(0xffbc8e,2.29);
  const hemi=new T.HemisphereLight(0xc3dcff,0x909fbe,1.39);
  const rim=new T.DirectionalLight(0xa7d2ff,.89);rim.position.set(20,16,30);
  sun.position.set(-40,65,-44);sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-67,right:67,top:100,bottom:-100,near:.5,far:300});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.00013;sun.shadow.normalBias=.042;
  sun.position.multiplyScalar(1.45);scene.add(sun,hemi,rim);
  scene.fog=new T.FogExp2(0xaebfd9,.012);
  const local=new T.PointLight(0x92cfff,39,13,1.72);local.position.set(0,4.67,-16);scene.add(local);
  function update(t,cam,wide,cutaway,offline){
    roof.visible=!cutaway;
    if(vehicle)vehicle.visible=wide||cam.z< -20||cam.y>7;
    truck.visible=wide||cam.z>18||cam.y>7;
    for(const hub of wheels)hub.rotation.x=(truck.position.z-67)/.665;
    terrain.visible=wide||cam.z>1.2||cam.z< -22||cam.y>7;
    scene.fog.density=wide?.0034:.0117;
    bore.visible=wide||cam.z< -73.5||shutters.tunnel.position.y>yard;
    gear.update(offline);
    for(const [key,m] of Object.entries(monitors))m.material.color.set(offline[key]?0x35ffaa:gold);
    for(const [i,s] of sweeps.entries()){
      s.g.visible=!offline.A&&!wide;
      s.g.rotation.y=s.angle+Math.sin(.65*t+i*1.57)*.53;
      const xx=s.x+Math.sin(s.g.rotation.y)*s.distance*.84,zz=s.z+Math.cos(s.g.rotation.y)*s.distance*.84;
      s.spot.position.y=-s.y+.045+level(xx,zz);
    }
    for(const s of lamps)s.material.opacity=.45+.41*Math.sin(t*3.5);
    updateWeather(t,cam,wide);
  }
  return {root,truck,shutters,vehicle,elevator,update,roof,terrain,glows};
}
