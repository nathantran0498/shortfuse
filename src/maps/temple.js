import * as T from '../../vendor/three.module.min.js';
import {templeLayout,bridge,peakDistance,galleryRoof,portals,galleryBeams,tunnelBeams} from './temple-layout.js';
import {ornaments} from './temple-art.js';
import {templeMaterials,templeLighting,sky,springWater} from './temple-materials.js';

// Static architecture is batched by material. No per-block draw calls.
function batch(root,material) {
  const positions=[],colors=[],uv=[];
  function tri(a,b,c,color,w=1,h=1,flip=false) {
    positions.push(...a,...b,...c);
    for(let i=0;i<3;i++) colors.push(color.r,color.g,color.b);
    if(flip) uv.push(0,0,w,h,0,h);else uv.push(0,0,w,0,w,h);
  }
  function quad(a,b,c,d,color,w=1,h=1) {
    tri(a,b,c,color,w,h);tri(a,c,d,color,w,h,true);
  }
  function patch(a,b,c,d,color,left,low,right,high) {
    quad(a,b,c,d,color);
    uv.splice(uv.length-12,12,left,low,right,low,right,high,left,low,right,high,left,high);
  }
  // Tapered polygonal columns, square slabs and projecting ledges.
  function block(x,y,z,w,h,d,color,taper=1,sides=4) {
    const tint=typeof color==='number'?new T.Color(color):color;
    const ring=(i,t,dy)=>{
      const a=Math.PI*(2*i+1)/sides,r=.5*t/Math.cos(Math.PI/sides);
      return [x+w*Math.cos(a)*r,y+dy,z+d*Math.sin(a)*r];
    };
    for(let i=0;i<sides;i++) {
      const a=ring(i,1,0),b=ring(i+1,1,0),c=ring(i+1,taper,h),e=ring(i,taper,h);
      quad(b,a,e,c,tint,Math.hypot(a[0]-b[0],a[2]-b[2])/4,h/4);
      // Ground bounce falls away inside the plinth recess.
      if(h>1.6 && y<.4) for(const offset of [18,15,9])
        for(let j=0;j<3;j++) colors[colors.length-offset+j]*=.63;
      if(sides>4) {
        tri([x,y+h,z],c,e,tint);
        tri([x,y,z],a,b,tint);
      }
    }
    if(sides===4) {
      const top=i=>ring(i,taper,h),bottom=i=>ring(i,1,0);
      quad(top(3),top(2),top(1),top(0),tint,w/4,d/4);
      quad(bottom(0),bottom(1),bottom(2),bottom(3),tint,w/4,d/4);
    }
  }
  function finish() {
    const g=new T.BufferGeometry();
    for(const [name,data,count] of [['position',positions,3],['color',colors,3],['uv',uv,2]])
      g.setAttribute(name,new T.Float32BufferAttribute(data,count));
    g.computeVertexNormals();
    const mesh=new T.Mesh(g,material);
    root.add(mesh);return mesh;
  }
  return {tri,quad,block,patch,finish};
}

function plate(root,text,x,y,z,w,h,ink,angle=Math.PI,flat=false) {
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=Math.round(512*h/w);
  const c=canvas.getContext('2d'),H=canvas.height;
  const single=text==='A'||text==='B';
  if(!flat) {
    // A lacquered, clipped plaque with two bands of gilt inlay.
    const border=(pad,r,color)=>{
      const u=512-pad,v=H-pad;
      c.beginPath();c.moveTo(pad+r,pad);c.lineTo(u-r,pad);c.lineTo(u,pad+r);
      c.lineTo(u,v-r);c.lineTo(u-r,v);c.lineTo(pad+r,v);c.lineTo(pad,v-r);
      c.lineTo(pad,pad+r);c.closePath();c.fillStyle=color;c.fill();
    };
    const round=single&&w===h,cut=round?.27:.11;
    border(0,H*cut,'#301f1b');
    border(.018*H,H*cut,'#d5974b');
    border(.033*H,H*cut,'#3c2a23');
    border(.068*H,H*cut,'#ffdc8c');
    border(.076*H,H*cut,text==='A'?'#732a21':'#123d42');
    if(!round) for(const x of [.146*H,512-.146*H]) {
      c.fillStyle='#f1bf66';c.beginPath();c.arc(x,H*.5,H*.029,0,Math.PI*2);c.fill();
    }
  }
  c.fillStyle=ink;c.textAlign='center';c.textBaseline='middle';
  c.font='800 '+Math.floor(H*(flat?.8:single?.665:.58))+'px "Be Vietnam",sans-serif';
  c.fillText(text,256,H*.471,flat?495:512-.41*H);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const panel=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
  panel.raycast=()=>{}; // Transparent lettering is never cover.
  panel.rotation.y=angle;if(flat) panel.rotateX(-Math.PI/2);
  panel.position.set(x,y,z);root.add(panel);
}

export async function createTemple(world) {
  let seed=5491;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const scene=new T.Group(),layout=templeLayout();
  scene.name='Temple';scene.userData=layout;
  const {layers,parts}=await templeMaterials();
  const clock={value:0};
  layout.animate=t=>{clock.value=t;};
  layout.illuminate=templeLighting;
  const masonry=(key,roughness)=>new T.MeshStandardMaterial({
    map:layers[key],normalMap:layers[key+'-n'],vertexColors:true,roughness
  });
  const rock=batch(scene,masonry('ashlar',.91)),tiles=batch(scene,masonry('paving',.78));
  const trim=batch(scene,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  const lamp=batch(scene,new T.MeshBasicMaterial({vertexColors:true}));
  const dark=0x293d42,bronze=0xb5773d,gold=0xefba68,moss=0x6c824c;
  const brick=rock.block,band=trim.block;
  const art=ornaments(scene,batch,layers,parts,band);
  function glow(x,y,z,color,power,reach) {
    const light=new T.PointLight(color,power,reach,1.7);
    light.position.set(x,y,z);scene.add(light);
  }
  const tint=(color,f)=>new T.Color(color).multiplyScalar(f);
  function ground(left,right,near,far,start=0,end=start,c=0xeee8e3) {
    // Anchor the paving to world space across ramps and all floor strips.
    tiles.patch([left,start,near],[left,end,far],[right,end,far],[right,start,near],
      new T.Color(c),near/4,left/4,far/4,right/4);
  }
  ground(-31,-8,-43,43);ground(-8,-1,-43,-20);ground(-8,-1,5,43);
  ground(-8,-1,-20,5,0,0,0x9bb8bb);
  ground(-1,1,-43,43);ground(8,31,-43,43);
  ground(1,8,-43,-20);ground(1,8,5,43);
  for(let i=1;i<bridge.levels.length;i++) {
    const [z,y]=bridge.levels[i-1],[z2,y2]=bridge.levels[i];
    ground(1,8,z,z2,y,y2,0xffefcf);
    for(const x of [1.32,7.64]) trim.quad([x,y+.015,z],[x,y2+.015,z2],[x+.11,y2+.015,z2],[x+.11,y+.015,z],new T.Color(bronze));
  }
  for(let z=-19;z<5;z++) for(const x of [1.35,7.7]) {
    const y=layout.ground(x,z);
    band(x,y,z,.26,.25,.5,dark);
    if(z%4===0) band(x,y,z,.24,.54,.24,gold,.6);
  }
  function lantern(x,y,z) {
    band(x,y-.08,z,.48,.13,.48,dark,.8);
    lamp.block(x,y,z,.31,.46,.31,0xffc36b,1,8);
    for(const t of [.04,.31,.42]) band(x,y+t,z,.345,.03,.345,bronze,1,8);
    art.cap(x,y+.45,z);
    for(const u of [-.128,.128]) for(const v of [-.128,.128])
      band(x+u,y,z+v,.023,.46,.023,dark);
  }
  function tower(x,y,z,width,levels) {
    for(let i=0;i<levels;i++) {
      const w=width*(1-i*.155),h=.36*w;
      brick(x,y,z,w*.63,h,w*.63,0xcab7a6,.91);
      for(const k of [-1,1]) for(const j of [-1,1])
        band(x+k*w*.28,y,z+j*w*.28,.27,h,.27,0x763c2e);
      for(const k of [-1,1]) for(let j=-1;j<=1;j++)
        lamp.block(x+j*w*.15,y+.19*h,z+k*w*.313,w*.074,h*.52,.045,0xffb558);
      band(x,y+h-.18,z,w*.82,.2,w*.82,bronze,1.12);
      if(width<7) art.eaves(x,y+h+.13,z,w,w,.232*w,6);
      else {
        band(x,y+h,z,w,.18,w,gold,.97);
        band(x,y+h+.18,z,w,.24*w,w,0x30474d,.49);
      }
      y+=h+.18+.23*w;
    }
    for(let i=0;i<5;i++) band(x,y+i*.25,z,1.5-i*.26,.42,1.5-i*.26,i%2?gold:dark,.6,8);
    band(x,y+1.1,z,.26,1.65,.26,gold,.02,8);
  }
  function pillar(x,z,w,h) {
    const y=layout.ground(x,z),size=h-y;
    // A square stone key closes the taper against each gallery wall.
    const canopy=layout.canopies.find(([cx,cz,width,depth])=>Math.abs(x-cx)<width/2 && Math.abs(z-cz)<depth/2);
    if(canopy) {
      const face=x+Math.sign(x-canopy[0])*w/2;
      brick((x+face)/2,y,z,Math.abs(x-face)+.02,size,w*.58,0x817769);
    }
    brick(x,y,z,w*.88,size,w*.88,0xe3dcd3,.93,8);
    for(const [a,d,t] of [[0,.34,1],[.42,.18,.96],[size-.67,.22,.96],[size-.34,.34,1]]) {
      band(x,y+a,z,w*t,d,w*t,d>.3?dark:bronze,1,8);
      band(x,y+a+d,z,w*t,.046,w*t,gold,1,8);
    }
    for(let i=0;i<8;i++){
      const a=Math.PI*i/4;
      band(x+Math.cos(a)*w*.421,y+.68,z+Math.sin(a)*w*.421,.072,size-1.5,.072,0x787564);
    }
    band(x,h,z,w,.09,w,moss,.97,8);
    for(let i=0;i<8;i++) {
      const angle=i*Math.PI/4;
      const at=(u,v)=>[x+.483*w*Math.sin(angle)+u*Math.cos(angle),v,
                       z+.483*w*Math.cos(angle)-u*Math.sin(angle)];
      const a=w*.198;
      trim.quad(at(-a,h-.661),at(a,h-.661),at(a,h-.46),at(-a,h-.46),tint(0x306569,1));
      trim.tri(at(0,h-.73),at(-.094,h-.56),at(.094,h-.56),tint(gold,1));
    }
    if(h>4 && h<6.8 && random()>.45) lantern(x,h+.12,z);
  }
  // Weathered stone courses with a flat cap. All solid parts stay inside
  // the collision envelope, including the projecting rim.
  function stoneCover(x,z,w,d,h,perch) {
    const enamel=perch?(x>0?0x923c28:0x216268):0x324d4c;
    const stoneColor=perch?0xddd3be:0x9cb1ae;
    brick(x,0,z,w,.24,d,0x727674,.97);
    // Keep a solid core behind the recessed trim all the way to the wall.
    brick(x,.01,z,w-.036,h-.02,d-.036,stoneColor);
    // The three screens terminate against a wall in the aqueduct. Close
    // both end faces flush so a ray along that wall cannot graze past.
    if(!perch) for(const side of [-1,1])
      brick(x+side*(w/2-.045),.01,z,.09,h-.02,d,stoneColor);
    art.fascia(x,h-.48,z,w-.021,d-.021,.22);
    band(x,.25,z,w,.09,d,dark);
    band(x,h-.47,z,w-.04,.16,d-.04,enamel);
    band(x,h-.34,z,w,.045,d,bronze);
    brick(x,h-.29,z,w,.21,d,0xaba386,.97);
    brick(x,h-.08,z,w-.06,.08,d-.06,0xe1d7bd);
    for(const side of [-1,1]) {
      for(const edge of [-1,1]) {
        const u=x+side*(w/2-.165),v=z+edge*(d/2-.165);
        brick(u,.34,v,.32,h-.81,.32,0xa2a392);
        for(const y of [.35,h-.65]) band(u,y,v,.33,.075,.33,bronze);
      }
      // Eight-point rosette in a recessed diamond on each face.
      for(const lateral of [false,true]) {
        const span=lateral?d:w;
        const face=(u,v,depth)=>lateral?[x+side*(w/2-depth),v,z+u]:[x+u,v,z+side*(d/2-depth)];
        const mid=(h-.14)/2,r=Math.min(span*.26,h*.25);
        const ring=(a,k,depth)=>face(r*k*Math.cos(a),mid+r*k*Math.sin(a),depth);
        for(let i=0;i<8;i++) {
          const a=i*Math.PI/4,b=a+Math.PI/4;
          trim.tri(face(0,mid,.013),ring(a,1,.013),ring(b,1,.013),new T.Color(dark));
          trim.tri(ring(a-.28,.32,.009),ring(a,.89,.009),ring(a+.28,.32,.009),new T.Color(i%2?bronze:gold));
          trim.tri(face(0,mid,.005),ring(a,.25,.005),ring(b,.25,.005),new T.Color(enamel));
        }
        for(let i=0;i<8;i++) {
          const a=i*Math.PI/4;
          trim.quad(ring(a,1.06,.01),ring(a+.785,1.06,.01),ring(a+.785,.99,.01),ring(a,.99,.01),tint(gold,1));
        }
      }
    }
  }
  function wall(x,z,w,d,h,kind) {
    if(kind==='perch' || kind==='screen') return stoneCover(x,z,w,d,h,kind==='perch');
    if(kind==='pillar') return pillar(x,z,w,h);
    brick(x,0,z,w,h,d,tint(0xfff6ee,.79+random()*.26));
    band(x,.01,z,w+.12,.24,d+.12,dark);
    band(x,h-.32,z,w+.16,.19,d+.16,dark);
    band(x,h-.11,z,w+.24,.075,d+.24,bronze);
    band(x,h,z,w+.27,.17,d+.27,0x646962,.98);
    if(h>3.9 && kind!=='edge') art.fascia(x,h-.63,z,w+.022,d+.022,.31);
    if(kind!=='bell' && kind!=='spring') art.ivy(x,z,w,d,h,random);
    if(kind==='shrine' || kind==='bell') {
      for(const s of [-1,1]) {
        art.timber(x+s*(w/2-.19),.23,z,.28,h-.54,d+.135,red);
        for(const y of [.32,h-.81])band(x+s*(w/2-.19),y,z,.34,.18,d+.172,gold);
      }
    }
    if(kind==='shrine') tower(x,h+.12,z,Math.min(w,d)*1.22,2);
  }
  const red=0xb84b30,teal=0x21686a,slate=0x203b44;
  // Longitudinal ridge, tiled eaves and painted crossbeams. The underside
  // is exactly the collision ceiling used by movement and projectiles.
  const [cx,cz,width,length,top,soffit]=galleryRoof;
  band(cx,soffit,cz,width,top-soffit,length,0x934730);
  art.fascia(cx,soffit+.035,cz,width+.022,length+.022,.39);
  for(const s of [-1,1]) {
    const lip=cx+s*(width/2+.45);
    band(lip,top-.13,cz,.44,.21,length+.6,gold);
    for(let i=0;i<10;i++) {
      const x=lip-s*.45*i;
      band(x,top+i*.138,cz,.56,.22,length+.84,slate);
      for(const z of [-20.41,5.41])
        band(x,top+i*.138,z,.56,.09,.09,bronze);
    }
    for(const offset of [1.48,2.86,3.4])
      band(cx+s*offset,soffit-.015,cz,.075,.02,length,gold);
  }
  band(cx,top+1.4,cz,.61,.41,length+1,gold,.8);
  for(const z of galleryBeams) {
    band(cx,soffit-.04,z,7.15,.06,.36,red);
    for(const s of [-1,1]) {
      const x=cx+s*3.48,y=layout.ground(x,z);
      art.timber(x,y,z,.28,soffit-y,.42,red);
      for(let i=0;i<4;i++)
        band(x-s*.13*i,soffit-1.04+.25*i,z,.45+.29*i,.24,.58,i%2?teal:bronze);
      if(z>=-16 && z<=0) {
        const u=x-s*.39;
        band(u,soffit-.65,z,.04,.65,.04,gold);
        lantern(u,soffit-1.33,z);
      }
    }
  }
  // A cast-bronze temple bell and two vermilion standards above A.
  function bell(x,z,h) {
    for(const s of [-1,1]) {
      art.timber(x+s*2.88,h,z,.46,4.6,.52,red);
      for(const offset of [.04,.36,3.67,4])band(x+s*2.88,h+offset,z,.53,.12,.58,gold);
      for(let i=0;i<3;i++)band(x+s*2.88,h+3.75+.19*i,z,.67+i*.36,.18,1.22+i*.22,i%2?gold:teal);
      band(x+s*2.88,h+4.15,z,.98,.26,1.21,gold);
      art.timber(x+s*2.26,h+.87,z,.74,3.61,.08,red);
      for(const off of [-.318,.318]) band(x+s*2.26+off,h+.91,z,.025,3.46,.097,gold);
      for(let i=0;i<3;i++)art.fascia(x+s*2.26,h+1.48+i*.71,z,.61,.107,.16);
      for(const dy of [1.08,3.84]) band(x+s*2.26,h+dy,z,.75,.07,.09,gold);
      lantern(x+s*2.88,h+.32,z-.63);
    }
    band(x,h+4.43,z,7.65,.38,1.44,red);
    art.fascia(x,h+4.44,z,7.67,1.46,.36);
    art.eaves(x,h+5.03,z,8.78,4.55,1.47,16);
    band(x,h+3.81,z,.19,.84,.19,dark);
    art.bell(x,h+.71,z);
    glow(x-1.4,h+2.75,z-2.66,0xffd492,10,5.6);
  }
  // The spring faces the planting court. The thin water surfaces are
  // visual only, so shots still hit the masonry behind them.
  const water=batch(scene,springWater(clock));
  function spring(x,z,w,d,h) {
    const lateral=w<d,dir=z>20?-1:1;
    const at=(u,y,v)=>lateral?[x+w/2+v,y,z+u]:[x+u,y,z+dir*(d/2+v)];
    const ledge=(u,y,v,a,b,c,color)=>band(...at(u,y,v),lateral?c:a,b,lateral?a:c,color);
    const span=lateral?d:w;
    ledge(0,h-.93,.05,span,.89,.15,teal);
    for(const y of [h-.98,h-.18,.18]) ledge(0,y,.1,span,.07,.19,gold);
    for(const sign of [-1,1]) {
      ledge(sign*(span*.5-.33),0,.05,.43,h,.19,slate);
      lantern(...at(sign*(span*.5-.34),h+.29,0));
    }
    art.fascia(x,h-.93,z,w+.36,d+.36,.66);
    if(z>20) glow(...at(0,1.46,1.7),0x86efff,8.6,5.2);
    for(const s of [-1,1]) {
      for(const y of [.22,.48,h-1.1,h-1.36]) ledge(s*(span*.5-.33),y,.095,.47,.094,.22,bronze);
      ledge(s*(span*.5-.33),.56,.149,.19,h-1.99,.07,teal);
    }
    for(const u of [-1.5,0,1.5]) {
      const lip=h-1.49;
      art.nozzle(at(u,lip,.085),lateral?Math.PI/2:dir>0?0:Math.PI);
      // Constant outlet velocity, vertical drop proportional to flight time squared.
      const path=(s,t)=>at(u+s*(.27+.14*t+.27*t**6),lip-(lip-.023)*t*t,.214+.39*t);
      for(let i=0;i<14;i++) {
        const a=i/14,b=(i+1)/14;
        water.patch(path(-1,a),path(1,a),path(1,b),path(-1,b),new T.Color(0),0,a,1,b);
      }
    }
    water.quad(at(-2.7,.021,.1),at(2.7,.021,.1),at(2.7,.021,1.56),at(-2.7,.021,1.56),new T.Color(0x00ff00));
  }
  for(const a of layout.walls) {
    wall(...a);
    const [x,z,w,d,h,kind]=a;
    if(kind==='bell') bell(x,z,h);
    if(kind==='spring') spring(x,z,w,d,h);
  }
  const streams=water.finish();
  streams.userData.unlit=true;
  streams.raycast=()=>{};
  tower(.3,10.77,16.3,6.2,3);
  // A low, wet covered passage under the west colonnade.
  const [tx,tz,tw,td,th,ty]=layout.roof;
  brick(tx,ty,tz,tw,th-ty,td,0x566667);
  for(const z of tunnelBeams) {
    band(-4.5,3.125,z,7.2,.025,.52,0x443534);
    for(const side of [-1,1]) {
      band(-4.5+side*3.36,0,z,.25,3,.6,0x38444a);
      band(-4.5+side*3,2.63,z,.82,.36,.6,0x715338,1.48);
    }
    const x=z%8===-3?-1.48:-7.52;
    lantern(x,1.82,z);
    glow(x,2,z+.18,0xffbc7c,8,5.65);
    if(z%8===-3) tower(-4.5,3.67,z,4,1);
    for(let i=0;i<13;i++) {
      const px=-7.8+random()*6.6;
      const len=random()**3*.64+.09;
      trim.tri([px-.08,3.15,z],[px+.09,3.15,z],[px,3.15-len,z+.03],tint(moss,.47+random()*.7));
    }
  }
  const puddle=new T.MeshStandardMaterial({color:0x498994,roughness:.14,metalness:.26,transparent:true,opacity:.54,depthWrite:false});
  for(let i=0;i<25;i++) {
    const pool=new T.Mesh(new T.CircleGeometry(1,24),puddle);
    const rim=pool.geometry.attributes.position;
    for(let j=1;j<=25;j++) {
      const r=.89+.14*Math.sin(j*Math.PI/3+i)+.1*Math.cos(j*Math.PI/2);
      rim.setXY(j,rim.getX(j)*r,rim.getY(j)*r);
    }
    pool.raycast=()=>{};pool.rotation.x=-Math.PI/2;pool.scale.set(.17+random()*.77,.3+random()*1.22,1);
    pool.position.set(-6.6+random()*4.2,.014,-19+random()*22);scene.add(pool);
  }
  // Stone gateways carry a different textile on each route.
  function gate(x,z,w,h,ink) {
    for(const s of [-1,1]) {
      const a=x+s*w/2;
      band(a,h-.38,z,.4,.7,.9,dark);
      band(a,h-.2,z,.57,.14,1.12,gold);
      lantern(a,h+.78,z);
      band(a-s*.45,h-1.25,z,.52,1.4,.036,ink);
      band(a-s*.45,h-1.11,z,.53,.065,.05,gold);
    }
    band(x,h,z,w+1,.5,.82,0x77372a);
    art.fascia(x,h+.04,z,w+1.02,.845,.38);
    band(x,h+.51,z,w+1.4,.15,1.1,dark);
    band(x,h+.66,z,w+1.5,.055,1.15,gold);
    if(Math.abs(x)>10) art.eaves(x,h+.84,z,w+1.55,1.76,.59);
    const rope=i=>[x-w/2+i*w/10,h-.2-.27*Math.sin(i*Math.PI/10),z];
    for(let i=0;i<10;i++) {
      const [u,v]=rope(i),[p,q]=rope(i+1);
      trim.quad([u,v,z],[p,q,z],[p,q+.035,z],[u,v+.035,z],new T.Color(bronze));
    }
    for(let i=1;i<10;i++) {
      const [a,t]=rope(i);
      trim.tri([a-.18,t,z],[a+.18,t,z],[a,t-.36-random()*.27,z],new T.Color([ink,gold,0x763736][i%3]));
    }
  }
  for(const [x,z,w,h] of portals) gate(x,z,w,h,x>0?red:teal);
  for(const s of [-1,1]) {
    for(let x=-30;x<=30;x+=5) wall(x,43.4*s,5,.8,5.8);
    for(let z=-40;z<=40;z+=5) wall(31.4*s,z,.8,5,6.4);
    for(let i=0;i<4;i++) tower((i%2?1:-1)*(36+random()*4),0,s*(8+i*9),6+random()*4,3+i%2);
    tower(-10,0,49*s,11,4);
    lantern(s*4.2,.18,-29.5);
  }
  const amber='#ffca79',jade='#8cefe4';
  for(const {name,x,z} of layout.sites) {
    const ink=name==='A'?amber:jade;
    for(const s of [-1,1]) {
      band(x+s*2.98,.016,z,.09,.017,6,new T.Color(ink));
      band(x,.016,z+s*2.98,6,.017,.09,new T.Color(ink));
    }
    plate(scene,name,x,.042,z,3.8,3.8,ink,Math.PI,true);
  }
  plate(scene,'A',21,1.99,21.67,3.15,3.15,amber);
  plate(scene,'A',21,1.99,25.53,3.15,3.15,amber,0);
  plate(scene,'B',-18.7,2.45,27.73,3.6,3.6,jade,0);
  for(const [x,z,h,name,ink] of [[21.5,8,5.8,'A',amber],[20.5,-29,4.5,'A',amber],
      [-16.55,9.6,5.6,'B',jade],[-20.2,-26.2,5.6,'B',jade],[-18.7,24.3,5.4,'B',jade]]) {
    plate(scene,name,x,h+.12,z-.66,2.16,1.39,ink);
  }
  plate(scene,'←  A     MID     B  →',0,2,-29.24,7.11,1.35,'#ffe4a1');
  plate(scene,'← B     MID     A →',-1,1.8,34.34,6.6,1.18,'#ffe4a1',0);
  plate(scene,'←  A      B  →',.3,2,8.21,4.2,1,'#ffdd9d');
  plate(scene,'HẦM',-4.5,3.38,-20.64,3.6,.8,jade);
  plate(scene,'CẦU',4.5,7.14,-20.64,3.6,.8,amber);
  rock.finish();trim.finish();lamp.finish().userData.unlit=true;art.finish();
  const terrace=tiles.finish();
  // Bake contact shade in world space, independent of repeating paving UVs.
  const occlusion=document.createElement('canvas');
  occlusion.width=1240;occlusion.height=1720;
  const ctx=occlusion.getContext('2d');
  ctx.fillStyle='white';ctx.fillRect(0,0,1240,1720);
  ctx.translate(620,860);ctx.scale(20,20);
  for(const [x,z,w,d,,kind] of layout.walls) {
    const k=kind==='pillar'?.82:1;
    ctx.fillStyle='#363636';ctx.shadowColor='#151515c2';ctx.shadowBlur=19;
    ctx.fillRect(x-w*k/2,z-d*k/2,w*k,d*k);
    ctx.shadowBlur=5;ctx.fillRect(x-w*k/2,z-d*k/2,w*k,d*k);
  }
  const ao=new T.CanvasTexture(occlusion);
  ao.channel=1;
  const points=terrace.geometry.attributes.position;
  const uv=new Float32Array(points.count*2);
  for(let i=0;i<points.count;i++) {
    uv[i*2]=points.getX(i)/62+.5;
    uv[i*2+1]=.5-points.getZ(i)/86;
  }
  terrace.geometry.setAttribute('uv1',new T.BufferAttribute(uv,2));
  terrace.material.aoMap=ao;terrace.material.aoMapIntensity=.87;

  // Broken skyline and snow-lit peaks behind the dark foreground pines.
  const distant=batch(world,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  for(let i=0;i<152;i++) {
    const a=i*2.39996,r=1/Math.max(Math.abs(Math.cos(a))/34,Math.abs(Math.sin(a))/46)+random()*11;
    const x=r*Math.cos(a),z=r*Math.sin(a),h=4+random()*9;
    distant.block(x,-1,z,.45,h,.45,0x342632,.42);
    for(let j=0;j<7;j++) {
      const size=h*(.29-.029*j);
      distant.block(x,h*(.12+j*.113),z,size,.27*h,size,j%2?0x26494a:0x244040,.03,7);
    }
  }
  for(let i=0;i<78;i++) {
    const a=i*2.39996,radius=56+random()*18,h=10+random()*21,w=9+random()*13;
    const r=peakDistance(a,radius,w,layout.bounds);
    const x=r*Math.cos(a),z=r*Math.sin(a);
    const peak=[x,h,z];
    const rim=Array.from({length:12},(_,j)=>[x+w*Math.cos(j*Math.PI/6),0,z+w*Math.sin(j*Math.PI/6)]);
    const snow=rim.map(p=>p.map((v,k)=>peak[k]+(v-peak[k])*(.13+random()*.23)));
    for(let j=0;j<12;j++) {
      const k=(j+1)%12;
      distant.tri(peak,snow[j],snow[k],tint(0xf2e0de,.68+.31*random()));
      distant.quad(snow[j],rim[j],rim[k],snow[k],tint(0x685978,.55+.55*random()));
    }
  }
  distant.finish();sky(world);
  return {scene};
}
