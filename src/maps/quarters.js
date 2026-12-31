import * as T from '../../vendor/three.module.min.js';
import {GLTFLoader} from '../../vendor/GLTFLoader.js';
import {batch,texture} from './map-geometry.js';
import {streets} from './quarters-plan.js';
import {quartersLayout,marketHeight,spans,stairs,landing} from './quarters-layout.js';
import {trainPoster,shopPrint,emporium,filigree,roofTiles,leaves,sprayPaint} from './quarters-art.js';

import {bankReflections} from './bank-materials.js';
import {parkedBike} from './quarters-bike.js';
import {hangFabrics} from './quarters-fabric.js';
import {growTrees} from './quarters-trees.js';
import {rainLight,skyDay} from './quarters-light.js';

const pi=Math.PI,ivory=0xffedbd,dark=0x2c3b38,metal=0x2c6661,clay=0xb4603f,teal=0x357f7c,
  timber=0x78402a,red=0xb0371e,steel=0xbbccce;
// Wall midpoint, bay number, destination and direction as seen from the lane.
// Bay numbers run left to right. On the north side the arrows reverse.
const marks=[
  [11.5,-26,2,'A',-1],[-7,-26,0,'B',1],        // attacker split
  [0,-14.45,0,'A',-1],[0,-14.45,2,'B',1],       // Phố Trà split
  [5,30,0,'A',1],[-4.25,30,0,'B',-1],          // defender split
  [23.525,-.5,0,'A',-1],                        // silk approach
  [-21.5,-12.5,1,'B',1],[-28.25,-3,0,'B',-1,'stacked'],  // market bends
  [-21.75,6,0,'B',1],
  [7,18,0,'A',-1],[-11,18,0,'B',1],           // short lanes
  [27,29.5,0,'A',0],[-25.75,28.5,0,'B',0]      // destination walls
];
function routePaint(x,z,bay){
  const tag=marks.find(([a,b,i])=>i===bay&&Math.abs(x-a)<.001&&Math.abs(z-b)<.001);
  if(tag)return {site:tag[3],dir:tag[4],end:!tag[4],stacked:tag[5]==='stacked'};
}
const textures=['street','street-n','street-s','silk','silk-n','silk-s','kiln','lime','wood','stone','damask','iron','light-map','clouds','leaf-map','bark','loom','loom-n','canvas'];
async function resources(url) {
  const {scene}=await new GLTFLoader().loadAsync(url('models/QuartersKit.glb'));
  const kit={},maps={},loader=new T.TextureLoader();
  scene.traverse(m=>{
    if(!m.isMesh)return;
    const g=kit[m.name]=m.geometry;
    if(!g.attributes.uv)g.setAttribute('uv',new T.BufferAttribute(new Float32Array(2*g.attributes.position.count),2));
  });
  await Promise.all(textures.map(async key=>{
    const t=maps[key]=await loader.loadAsync(url('textures/quarters/'+key+'.webp'));
    if(!key.includes('-')) t.colorSpace=T.SRGBColorSpace;
    t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;
  }));
  return {maps,kit};
}

export async function createQuarters(url=path=>'./assets/'+path) {
  const [{maps,kit}]=await Promise.all([resources(url),document.fonts.load('800 32px "Be Vietnam"').catch(()=>{})]);
  const scene=new T.Group(),layout=quartersLayout();
  scene.name=layout.name;scene.userData=layout;layout.illuminate=skyDay;
  const layers=[];
  const opts={vertexColors:true,side:T.DoubleSide};
  function layer(mat,physical=false,shade=true) {
    const l=batch(scene,mat,physical,shade);layers.push(l);return l;
  }
  const lit=(solid=false,map)=>layer(new T.MeshLambertMaterial({...opts,map:map||null}),solid);
  const solid=lit(true),plaster=lit(true,maps.lime),brick=lit(false,maps.kiln);
  const brightWall=lit(false,maps.lime);
  const trim=lit(),shutters=lit(false,shopPrint());
  const bright=layer(new T.MeshBasicMaterial(opts),false,false);
  const reflections=bankReflections();
  const chrome=layer(new T.MeshPhongMaterial({...opts,shininess:58,specular:0xe1dfdb,
    envMap:reflections,combine:T.MixOperation,reflectivity:.64}),false);
  // World scale UVs also suit the turned Bob parts, which have no UV seam.
  function clad(key,size=2){
    const l=layer(new T.MeshLambertMaterial({...opts,map:maps[key]}),false,false);
    const finish=l.finish;
    l.finish=()=>{
      const m=finish(),{position:p,normal:n,uv}=m.geometry.attributes;
      m.userData.unlit=false;
      for(let i=0;i<p.count;i++){
        uv.setXY(i,(Math.abs(n.getX(i))>.6?p.getZ(i):p.getX(i))/size,
          (Math.abs(n.getY(i))>.6?p.getZ(i):p.getY(i))/size);
      }
      return m;
    };
    return l;
  }
  const ashlar=clad('stone',2.4),board=clad('wood'),tin=clad('iron',2.12),cloth=clad('damask',1.6);
  const stone=(...a)=>ashlar.shape(cube,...a),plank=(...a)=>board.shape(cube,...a);
  const lattice=map=>layer(new T.MeshLambertMaterial({...opts,map,alphaTest:.42}),false);
  const foliage=lattice(leaves(false)),ivy=lattice(leaves(true)),grill=lattice(filigree());
  const rolls=lit(false,emporium(false)),tins=lit(false,emporium(true)),tile=lit(false,roofTiles());
  const halo=layer(new T.MeshBasicMaterial({...opts,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    map:texture(128,128,c=>{
      const r=c.createRadialGradient(64,64,0,64,64,64);
      r.addColorStop(0,'#fff4c8ab');r.addColorStop(.2,'#ffbf6b54');r.addColorStop(1,'#ff995000');
      c.fillStyle=r;c.fillRect(0,0,128,128);
    })}),false,false);
  const contact=layer(new T.MeshBasicMaterial({...opts,transparent:true,depthWrite:false,
    map:texture(96,96,c=>{
      const g=c.createRadialGradient(48,48,0,48,48,48);
      g.addColorStop(0,'#181208bb');g.addColorStop(.6,'#170e074a');g.addColorStop(1,'#17100000');
      c.fillStyle=g;c.fillRect(0,0,96,96);
    })}),false,false);
  const cube=new T.BoxGeometry(),tube=new T.CylinderGeometry(.5,.5,1,10);
  const sculpt=(...a)=>solid.shape(cube,...a);
  const detail=(...a)=>trim.shape(cube,...a);
  const line=(...a)=>bright.shape(cube,...a);
  const pole=(...a)=>trim.shape(tube,...a);

  let seed=12826;
  function rand(){return (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;}
  function floor(l,x1,z1,x2,z2,y,c,w=1,h=1){
    l.quad([x1,y,z2],[x2,y,z2],[x2,y,z1],[x1,y,z1],c,w,h);
  }
  function shadow(x,z,w,d,y=.009){floor(contact,x-w/2,z-d/2,x+w/2,z+d/2,y,0xffffff);}
  // Front plane normal is +Z. Angles face the lane, including reverse walls.
  function plane(l,x,y,z,width,height,angle,c,tx=1,ty=1){
    const dx=Math.cos(angle)*width/2,dz=-Math.sin(angle)*width/2;
    const t=y+height/2,b=y-height/2;
    l.quad([x-dx,b,z-dz],[x+dx,b,z+dz],[x+dx,t,z+dz],[x-dx,t,z-dz],c,tx,ty);
  }
  // Keep the graphics on the masonry itself. None of these layers is
  // raycastable or casts shadows. A negative width flips only the arrow.
  const pigment=new Map();
  function sprayLayer(site,arrow=false){
    const key=site+(arrow?'-arrow':'');
    if(!pigment.has(key)){
      const mat=new T.MeshLambertMaterial({...opts,map:sprayPaint(site,arrow),
        transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
      pigment.set(key,layer(mat,false,false));
    }
    return pigment.get(key);
  }
  function cord(a,b,dip,r=.02,c=dark){
    let [x,y,z]=a;
    for(let n=1;n<=7;n++){
      const p=n/7,u=a[0]+(b[0]-a[0])*p,v=a[1]+(b[1]-a[1])*p-4*dip*p*(1-p),w=a[2]+(b[2]-a[2])*p;
      const dx=u-x,dy=v-y,dz=w-z,l=Math.hypot(dx,dy,dz);
      detail(c,(x+u)/2,(y+v)/2,(z+w)/2,r,r,l+.012,Math.atan2(dx,dz),0,-Math.asin(dy/l));
      x=u;y=v;z=w;
    }
  }
  // A single continuous road under all lots. The two courtyards have their
  // own tile orientation, while street thresholds stay perfectly flush.
  const rain=rainLight(maps);
  const pavement=key=>layer(rain.tile(key,opts),true,false);
  const road=pavement('street'),silk=pavement('silk');
  floor(road,-34,-42,34,42,0,0xb0a99e,17,21);
  floor(silk,13,12.01,33,29.5,.004,0xe78b68,5,4.4);
  floor(silk,-32.5,11.5,-13,28.5,.004,0xbbb9b5,4.9,4.3);
  for(const {x,z} of layout.sites) {
    for(const s of [-1,1]) {
      line(ivory,x+s*2.965,.019,z,.07,.012,6);
      line(ivory,x,.019,z+s*2.965,6,.012,.07);
      for(const k of [-1,1]) {
        line(ivory,x+s*2.71,.02,z+k*2.71,.22,.015,.22,pi/4);
      }
    }
  }

  // Full-height buildings seal all non-walkable pockets. Keep ornaments
  // separate from the solid core so a window frame cannot catch an ability.
  for(const [x,z,w,d,h,kind] of layout.walls) if(kind==='wall'){
    plaster.shape(cube,0xdbb27b,x,h/2-.04,z,w,h+.08,d);
  }
  function pendant(x,y,z,length,r=1){
    pole(dark,x,y+length*.5,z,.026,length,.026);
    trim.shape(kit.shade,0x2b4b47,x,y,z,r,r,r);
    bright.shape(tube,0xffefb8,x,y-.025,z,.43*r,.045,.43*r);
    for(const a of [0,pi*.5])plane(halo,x,y-.07,z,r*1.7,r*1.4,a,0xfff0ce);
  }
  function street(x,z,w,a,index) {
    const c=Math.cos(a),s=Math.sin(a),u=34-x,v=42-z;
    const market=u>=46.9&&v<32&&v>12;
    const awning=(u<30&&v>=18&&v<=30&&u>=20)||(u>=43&&u<47&&v>=24&&v<32);
    const courtyard=x>12&&z>10&&z<32,arcade=courtyard&&x>=29;
    const local=(offset,d)=>[x+offset*c+d*s,z-offset*s+d*c];
    function bar(color,t,y,out,l,h,d,model=detail,pitch=0){
      const [px,pz]=local(t,out);
      model(color,px,y,pz,l,h,d,a,0,pitch);
    }
    function face(l,color,t,y,out,width,height,tx=1,ty=1){
      const [px,pz]=local(t,out);
      plane(l,px,y,pz,width,height,a,color,tx,ty);
    }
    function eave(p,y,bay,depth){
      const at=(k,out,h)=>{const [x,z]=local(p+k*bay/2,out);return [x,h,z];};
      tile.quad(at(-1,depth,y-.26),at(1,depth,y-.26),at(1,0,y),at(-1,0,y),0xf2e7d5,bay/2.6,1);
      bar(0x64321d,p,y-.318,depth-.064,bay,.119,.15,plank);
    }
    const n=Math.max(1,Math.round(w/4.4)),bay=w/n;
    const curtains=[0x216659,0x254d45,0x48574b,0x73523b,0x345d65];
    for(let i=0;i<n;i++){
      const p=(i+.5)*bay-w/2,seq=index+i;
      const tint=market?0xe9bd80:courtyard?0xffc977:[0xf3c075,0xffdc93,0xf4e2ba,0xe9ac6d,0xa5bfb0,0xecc777][seq%6];
      const paint=market?0x377a75:curtains[seq%5];
      const h=8.8;
      face(brightWall,tint,p,h/2,.012,bay,h,bay/4.5,1.5);
      bar(0x998875,p,.278,.023,bay,.56,.046,stone);
      const route=routePaint(x,z,i);
      const teaFront=x===0 && Math.abs(z+14.45)<.001 && i===1;
      if(route?.end){
        const silk=route.site==='A';
        face(sprayLayer(route.site),0xffffff,p+(silk?.48:0),silk?3.99:2.96,.016,
          silk?3.48:3.07,silk?3.77:3.33);
        if(silk){
          eave(p,7.86,bay,.62);
          for(let j=-2;j<=2;j++)bar(0x654431,p+j*.25,6.1,.038,.145,.32,.055);
        }
        continue;
      }
      bar(market?metal:0xd8b277,p,3.3,.085,bay,.22,.19,stone);
      if(bay<1.82||Math.abs(z-28.5)<.01&&x< -23.4)continue;
      const stall=bay>=2.9&&(arcade||market&&seq%2===1||seq%9===3);
      bar(0xffe0a8,p-bay*.47,1.78,.058,.21,3.24,.124,stone);
      if(route?.stacked){
        // The tall crate at the second market bend hides the right half of this bay.
        face(sprayLayer(route.site),0xffffff,p-.84,2.29,.016,1.46,1.63);
        face(sprayLayer(route.site,true),0xffffff,p-.84,1.204,.016,route.dir*1.53,1.06);
      }else if(route){
        const {site,dir}=route,k=Math.min(1,bay/4.25);
        face(sprayLayer(site),0xffffff,p-dir*.74*k,2.11,.016,1.83*k,2.05*k);
        face(sprayLayer(site,true),0xffffff,p+dir*.84*k,2.085,.016,dir*1.65*k,1.45*k);
      }else if(teaFront){
        // A warm shutter and paired lamps identify the attack face from the gate.
        face(shutters,0xef886b,p,1.42,.07,3.3,2.84);
        bar(timber,p,2.93,.13,3.72,.21,.24,plank);
        bar(0xf1b758,p,2.86,.254,3.62,.03,.03);
        for(const side of [-1,1]){
          bar(0x682e21,p+side*1.68,1.42,.088,.17,2.84,.19,plank);
          const [lx,lz]=local(p+side*1.12,.51);
          pendant(lx,2.66,lz,.88,1);
        }
      }else if(seq%5!==0 || market||stall){
        const width=bay*(stall?.84:.72);
        bar(dark,p,1.44,.035,width+.17,2.89,.094);
        if(stall){
          face(market?tins:rolls,0xfff3db,p,1.4,.09,width,2.8);
          for(const k of [-1,1])bar(market?metal:0x8b512c,p+k*width*.5,1.45,.138,.141,2.88,.24,plank);
          bar(paint,p,2.58,.131,width,.095,.17);
          if(arcade){
            for(let k=0;k<3;k++){
              const [tx,tz]=local(p,.268);
              cloth.shape(tube,[0xe14229,0xffb957,0xb12e21][k],tx,.66+k*.506,tz,.42,width*.82,.42,a,pi/2);
              bar(0x975431,p,.41+k*.506,.26,width*.95,.08,.34,plank);
            }
          }
          const [lx,lz]=local(p,.48);
          pendant(lx,2.84,lz,.61,.85);
        }else if(market){
          const [tx,tz]=local(p,.103);
          tin.shape(cube,0x4c9a91,tx,1.4,tz,width,2.8,.023,a);
          for(let j=0;j<3;j++)bar(metal,p,.12+j*1.22,.15,width,.054,.065);
        }else face(shutters,seq%3===2?0x84b2ac:0xa4d0b2,p,1.4,.09,width,2.8);
        bar(paint,p,2.88,.11,width+.23,.21,.17);
        bar(0x403b33,p,3.02,.084,width+.06,.082,.09);
      }
      if(awning)continue;
      const rails=!market&&(seq%3!==0||arcade);
      const win=Math.min(1.58,bay*.47);
      bar(0x4e493a,p,4.99,.047,win+.34,2.28,.085);
      face(shutters,0x8abaab,p,4.99,.102,win,2.08);
      bar(0xf2deac,p,6.13,.115,win+.5,.16,.22,stone);
      bar(0xf8dda5,p,3.89,.14,win+.52,.11,.27);
      eave(p,6.86,bay,.54);
      if(rails) {
        const b=arcade?bay:bay*.85;
        bar(0xccb285,p,3.62,.37,b,.18,.77,stone);
        bar(dark,p,4.49,.72,b,.065,.065);
        face(grill,0x39534a,p,4.105,.72,b,.77,Math.max(1,Math.round(b/2.6)));
        for(const k of [-1,1]){
          bar(dark,p+b*k*.5,4.49,.37,.043,.05,.73);
          bar(dark,p+b*k*.5,4.1,.71,.043,.82,.046);
        }
        if(seq%3===1||arcade) {
          const t=p+bay*.27,[px,pz]=local(t,.46);
          trim.shape(kit.planter,clay,px,3.71,pz,1,1,1);
          face(foliage,0xdbea98,t,4.32,.62,1.65,1.24);
          face(ivy,0xf7ffdb,t,3.64,.817,1.18,1.76);
        }
        if(arcade||seq%4===2)eave(p,3.61,bay,.98);
      }
      if(bay>3&&seq%4===0){
        bar(0xe6dfbf,p-bay*.335,5.45,.21,.77,.52,.418);
        for(let j=0;j<5;j++)bar(0x687165,p-bay*.335,5.29+j*.073,.423,.63,.027,.024);
      }
      const rise=(seq%4===3&&bay>3.5?1.6:0);
      if(rise){
        bar(0xead5b5,p,9.44,-.68,bay,1.42,1.39,stone);
        face(shutters,0x73837a,p,8.65,.031,win*.91,1.79);
      }else if(seq%3!==0)face(shutters,0x668784,p,7.81,.029,win*.93,1.22);
      bar(0xa64c32,p,8.71+rise*.85,.2,bay,.19,.45,plank);
      if(seq%4===3){
        const [px,pz]=local(p,-.89);
        chrome.shape(tube,steel,px,9.55+rise,pz,1.42,1.52,1.42);
        for(let j=0;j<4;j++)pole(0x65797a,px,8.94+rise+j*.388,pz,1.49,.06,1.49);
        pole(dark,px+.98,9.81+rise,pz,.033,2.44,.033);
        for(let j=0;j<3;j++)detail(dark,px+.98,10.68+rise+j*.16,pz,1.29-j*.24,.022,.03,a);
      }
      if(seq%3===1){
        const [dx,dz]=local(p-bay*.425,.13);
        for(let j=0;j<3;j++)trim.shape(kit.shoe,0x55504a,dx,j*2.82,dz,1,2.82,1);
      }
    }
  }
  let idx=0;
  for(const ring of streets)for(let i=1;i<ring.length;i++){
    const [u,v]=ring[i-1],[a,b]=ring[i];
    if(v===34&&b===34&&u===38)continue;
    const w=Math.hypot(a-u,b-v);
    if(w>.8)street(34-(a+u)/2,42-(v+b)/2,w,Math.atan2(v-b,a-u),idx++);
  }

  const glazing=layer(new T.MeshBasicMaterial({...opts,map:maps.stone}),false,false);
  // Finite roof slabs and skylight openings are exactly those queried by Q.
  for(const [x,z,w,d,top,bottom] of layout.canopies.slice(0,layout.bridgeStart)) {
    const m=x<=-13&&z>10&&z<31;
    const glass=m&&Math.abs(x+22.75)<3.2;
    sculpt(glass?0xb9e9ed:m?0x739b93:0x896147,x,(top+bottom)/2,z,w,top-bottom,d);
    if(glass){
      glazing.shape(cube,0xfff9e9,x,bottom-.015,z,w,.016,d);
      detail(0x41665d,x-w/2,bottom-.027,z,.034,.086,d);
    }else if(m)tin.shape(cube,0x959789,x,bottom-.018,z,w,.037,d);
    else detail(timber,x,bottom-.025,z,w,.06,.1);
  }
  // Ring trusses follow the vault in elevation. The columns stand on wall
  // lines, leaving both staircases, the centre aisle and B Main clear.
  const ringSteel=new T.TorusGeometry(.5,.047,4,12);
  for(const [x,z,w,d,top,bottom] of layout.overhangs){
    sculpt(0xe6e3c9,x,(top+bottom)/2,z,w,top-bottom,d);
    for(const k of [-1,1]){
      plane(glazing,x,(top+bottom)/2,z+k*(d/2+.006),w,top-bottom,k===1?0:pi,
        rand()<.5?0xfff8e2:0xf2f6f2,.51,1.2);
    }
    detail(metal,x-w/2,(bottom+top)/2,z,.053,top-bottom,.139);
  }
  for(const z of [13.19,16.8,20.75,24.7,27.53]){
    const end=z===27.53;
    for(let i=0;i<24;i++){
      const u=47+i*.8125,next=u+.8125,x=34-u-.40625;
      const y=marketHeight(u)-.19,y1=marketHeight(next)-.19;
      const l=Math.hypot(.8125,y1-y),a=Math.atan2(y-y1,.8125);
      for(const offset of [0,.71])detail(0x286f65,x,(y+y1)/2-offset,z,l+.055,.107,.192,0,a);
      trim.shape(ringSteel,0x3d8d80,x,(y+y1)/2-.353,z,.648,.648,.53);
    }
    if(end){
      for(const y of [4.5,5.15,5.86])detail(metal,-22.75,y,z,14.69,.083,.147);
    }
    for(const x of [-17.8,-27.52])pendant(x,4.23,z,1.86,1.33);
  }
  for(let k=-6;k<=6;k++){
    const x=-22.75+k*1.44;
    detail(0x3c6058,x,marketHeight(34-x)-.177,20.5,.086,.15,17.73);
  }
  for(const [x,z] of [[-13,20.75],[-15,13.19],[-16,24.97],[-31,16.8],[-32.49,20.75],[-32.49,24.7],[-28,27.5]]){
    const h=marketHeight(34-x)-.6;
    trim.shape(kit.column,0x408677,x,0,z,1.21,h/3.8,1.21);
    for(const k of [0,.2,.94])detail(k>0?metal:0x9b967b,x,k*h+.05,z,.56,.117,.56);
    const side=Math.sign(-22-x);
    detail(metal,x+.6*side,h-.34,z,2.11,.112,.13,0,.931*side);
    trim.shape(ringSteel,0x558b74,x+.42*side,h-.29,z,.65,.65,.65);
  }
  stone(0xa09783,-21.975,landing/2,27.114,11.555,landing+.012,2.27);
  sculpt(0x7d988c,-21.975,landing/2,27.115,11.55,landing,2.25);
  for(const [a,b] of stairs) for(let k=1;k<=5;k++){
    const h=k*landing/5,z=24.38+(k-.5)*1.62/5;
    sculpt(0x949786,34-(a+b)/2,h/2,z,b-a,h,1.62/5);
    stone(0x9f9989,34-(a+b)/2,h/2,z,b-a+.001,h+.006,1.62/5+.007);
    detail(ivory,34-(a+b)/2,h-.022,z-.163,b-a,.038,.015);
  }
  // The two open spans use the exact same stepped soffit as the grenade
  // and placement tests. Keep all architectural relief above the routes.
  for(const [x,z,w,d,top,bottom] of layout.canopies.slice(layout.bridgeStart)){
    sculpt(0x756858,x,(bottom+top)/2,z,w,top-bottom,d);
    stone(0xb5a891,x,(bottom+top)/2,z-.03,w+.001,top-bottom,d+.035);
  }
  for(const [left,right] of spans){
    const point=(a,z)=>[(left+right)*.5-(right-left)*.5*Math.cos(a),2.71+3.03*Math.sin(a),z];
    for(let i=0;i<36;i++){
      const a=i*pi/36,b=(i+1)*pi/36;
      ashlar.quad(point(a,7.782),point(b,7.782),point(b,9.04),point(a,9.04),0xa39a88,.15,.55);
    }
  }
  plane(brick,0,3.55,7.965,8,7.1,pi,0xe39775,2.6,2.2);
  function ring(x,r,h,rise){
    for(let i=0;i<17;i++){
      const a=pi*(i+.5)/17;
      // Rotate in arch space, then scale the radius and spring separately.
      const block=kit.stone.clone().rotateZ(a).scale(r/3.1,rise/3.1,1);
      ashlar.shape(block,i%2?0xc4bba4:0xb7b3a5,x,h,7.81,1,1,1);
      block.dispose();
    }
    stone(0xcbc0ad,x,h+rise+.22,7.71,.49,.67,.21);
  }
  ring(0,3.1,2.73,3.1);
  for(const [left,right] of spans)ring((left+right)/2,(right-left)/2,2.85,3.03);
  for(const side of [-1,1]){
    const x=side*3.53;
    stone(0x827c6d,x,1.5,7.87,.94,3,.25);
    for(let n=0;n<6;n++)stone(0xb9b4a6,x,.235+n*.467,7.758,.91,.45,.166);
    for(const y of [.27,.66,2.72,2.94])stone(0xa19887,x,y,7.73,1.04,y===.27?.52:.134,.36);
  }
  const tram=layer(new T.MeshLambertMaterial({...opts,map:trainPoster(),transparent:true,depthWrite:false}),false,false);
  plane(tram,0,2.92,7.922,6.22,5.24,pi,0xffeed3);
  for(const [y,h,d,c] of [[6.48,.16,.42,0x908d84],[6.79,.48,.28,0xbab7ab],[7.12,.22,.65,0x918f82]]){
    stone(c,-1.23,y,7.91,23.55,h,d);
  }
  // A parapet above the bricked up central bay.
  stone(0x807c72,0,7.96,8,8,1.68,.22);
  for(let i=-6;i<=5;i++){
    const x=i*1.96-.25;
    detail(metal,x,7.77,7.68,.063,1.26,.071);
    plane(grill,x+.98,7.73,7.72,1.96,1.01,pi,0x364a45);
    if(i%2===0)plane(ivy,x+.47,6.36,7.52,1.52,1.9,pi,0xecefa1);
  }
  for(const y of [7.28,8.23,8.38])detail(0x334842,-1.22,y,7.68,23.59,.076,.095);
  // Under the viaduct each arch pier carries its own vertical tag.
  for(const [x,site,dir] of [[3.53,'A',-1],[-3.53,'B',1]]){
    plane(sprayLayer(site),x,2.055,7.67,1.01,1.2,pi,0xffffff);
    plane(sprayLayer(site,true),x,1.205,7.67,dir*1.005,.819,pi,0xffffff);
  }
  for(let i=0;i<5;i++)cord([10.5,6.94+i*.125,4.23],[-13,6.22+i*.075,5.82],.8+.09*i,.026,0x262824);
  growTrees(layout,{wood:lit(true,maps.bark),limbs:lit(false,maps.bark),leaves:foliage,stone,pole,shadow});
  layout.animate=hangFabrics(scene,maps,{cord,detail,pole});
  // Stacks of hand-pressed metal trays on the two street-side stalls.
  for(let i=0;i<3;i++){
    const r=.91+i*.11;
    chrome.shape(kit.tray,0xb7b6b2,-30.88,.34*r,14.23+.84*i,r,r,r,0,1.29);
    chrome.shape(kit.tray,0xb7b6b2,-13.09,.34*r,21.24+.85*i,r,r,r,0,-1.29);
  }
  // A second layer of roof tanks and aerials above the alley parapets.
  for(const [x,z] of [[25,32],[13.35,27.6],[31.66,27.7],[-2.19,15],[5.23,22]]){
    stone(0xcaba9d,x,9.16,z,3.17,1.43,2.61);
    detail(0x795a42,x,9.91,z,3.35,.104,2.77);
    chrome.shape(tube,steel,x,10.77,z,1.23,1.53,1.23);
    for(let j=0;j<4;j++)pole(0x566864,x,10.11+.41*j,z,1.29,.051,1.29);
    pole(dark,x-.96,10.86,z,.031,2.12,.031);
    for(let j=0;j<5;j++)detail(dark,x-.96,11.4+.11*j,z,1.172,.018,.022);
  }
  for(const z of [-27,-13,-5,12.2,24,34]) {
    for(let j=0;j<4;j++)cord([-33,7.45,z-.12*j],[33,8.15,z+3.1],1.2+j*.13,.024);
  }
  for(const x of [19,1])cord([x,8.75,-40],[x+1,9.1,40],2.55,.024);
  // Recess the shutter into the existing footprint to accommodate the handlebars.
  function workshop(x,z,w,d,h){
    const inset=.445,front=x+w/2-inset+.017;
    stone(0xab916b,x-inset*.5,h/2,z,w-inset+.01,h+.01,d+.01);
    plank(0x755035,front+.208,h-.097,z,.466,.21,d+.026);
    for(const k of [-1,1])plank(0x68472d,front+.205,h/2,z+k*(d/2-.057),.45,h,.12);
    shadow(front+.17,z,1.55,2.9);
    plane(shutters,front,1.28,z,2.39,2.53,pi/2,0x749d87);
    plane(shutters,x,1.28,z-d/2-.02,w-.31,2.46,pi,0x649980);
    for(const side of [-1,1]){
      plank(0x5c3b24,x+side*(w/2-.08),1.32,z-d/2-.044,.136,h,.11);
      detail(metal,x+side*(w/2-.08),h,z,.23,.11,d+.19);
    }
    const axle=x+w/2-.057;
    parkedBike(scene,kit,reflections,axle,z);
    for(const k of [-1,1])shadow(axle,z+.652*k,.48,.76,.012);
  }
  function parcels(x,z,w,d,h) {
    const lift=.17,n=h>2?3:h<1.2?1:2,m=w>2.8?3:2;
    for(let k=0;k<n;k++)for(let j=0;j<m;j++) {
      const hh=(h-lift)/n,xx=x-w*.5+(j+.5)*w/m;
      cloth.shape(kit.bale,[0xd3372c,0xb7281d,0xd24a31,0xcd2419][(k+j)%4],
        xx,lift+(k+.5)*hh,z,(w/m)-.026,hh-.023,d);
      for(const s of [-1,1]){
        const at=xx+s*w/m*.27;
        detail(0xe7b773,at,lift+(k+.5)*hh,z,.033,hh+.01,d+.028);
      }
      detail(0xc79350,xx,lift+(k+.5)*hh,z,w/m+.021,.034,d+.036);
    }
    for(const s of [-1,1]){
      for(const y of [.135,h*.51]) {
        plank(0xc49166,x,y,z+s*d*.5,w+.13,.152,.119);
        plank(0x996642,x+s*w*.5,y,z,.123,.16,d+.13);
      }
      for(const t of [-1,1]){
        const xx=x+s*w*.495,zz=z+t*d*.495;
        plank(0xb2855e,xx,h*.29,zz,.158,h*.56,.16);
        detail(0x705745,xx,h*.52,zz,.16,.115,.182);
        detail(0xcaa985,xx,h*.52,zz+t*.092,.039,.045,.012);
      }
    }
    for(const k of [-1,1]){
      for(const f of [-.315,.32]){
        detail(0xc0905b,x+k*(w/2+.012),h*.52,z+f*d,.05,h*.95,.052);
      }
      for(let j=0;j<n;j++)detail(0xb27e46,x+k*(w/2+.016),lift+(j+.5)*(h-lift)/n,z,.055,.034,d);
      plank(0xab7855,x+k*(w/2+.026),h*.277,z,Math.hypot(h*.39,d*.68),.081,.054,pi/2,.47*k);
    }
    for(let j=-1;j<=1;j++)plank(0x69472e,x+j*w*.32,.077,z,.201,.154,d+.058);
  }
  function teaCounter(x,z,w,d,h){
    plank(0x9c3829,x,h/2,z,w+.01,h,d+.01);
    plank(timber,x,h-.04,z,w+.04,.084,d+.04);
    for(const y of [.1,h-.14])detail(0xe4b46d,x,y,z-d/2-.013,w,.036,.024);
    for(const s of [-1,0,1])plank(0x653825,x+s*(w/2-.06),h*.45,z-d/2-.014,.07,h*.9,.038);
    chrome.shape(kit.kettle,steel,x+.62,h,z-.036,1.15,1.15,1.15,pi-.3);
    chrome.shape(kit.tray,0xbf965e,x-.52,h,z-.045,.71,.71,.71);
    for(const s of [-1,1])for(const t of [-1,1]){
      const px=x-.52+s*.098,pz=z-.045+t*.089;
      pole(ivory,px,h+.078,pz,.125,.12,.125);
      pole(0x824727,px,h+.139,pz,.102,.005,.102);
    }
  }
  function vendor(x,z,w,d,h,id) {
    const tea=id===13;
    if(tea)stone(0x9caa8a,x,h*.5,z,w,h,d);
    else tin.shape(cube,0x458f85,x,h*.5,z,w,h,d);
    chrome.shape(cube,0x9e9382,x,h-.044,z,w+.08,.1,d+.08);
    for(const k of [-1,1]){
      detail(0x504331,x,h-.15,z+k*d*.5,w,.075,.062);
      detail(0x5e4830,x+k*w*.5,h-.15,z,.062,.075,d);
      for(const j of [-1,1])detail(0x635b4c,x+k*w*.495,h*.5,z+j*d*.49,.092,h,.093);
    }
    if(tea){
      for(let j=-2;j<=2;j++)plank(0xb5956d,x,h+.007,z+j*d/5,w+.032,.012,d/5-.006);
      chrome.shape(kit.kettle,steel,x+.9,h,z-.96,1.59,1.59,1.59,.12);
      chrome.shape(kit.tray,0xb0afa9,x-.65,h,z-1.01,.91,1,.91);
      for(let i=0;i<4;i++){
        const xx=x-.88+i*.164;
        pole(0xf7dfb5,xx,h+.111,z-1.04,.134,.15,.134);
        pole(0x7f4e1c,xx,h+.187,z-1.04,.104,.004,.104);
        trim.shape(kit.stool,red,x+(i-1.5)*.9,0,z-d*.5-.13,1.15,1.15,1.15,.14*i);
      }
      return;
    }
    if(h>2){
      for(const s of [-1,1]){
        plane(grill,x,h-.31,z+s*(d*.5+.035),w-.12,.31,s===1?0:pi,0x293a33,2);
        detail(metal,x,h-.48,z+s*(d*.5+.049),w,.095,.088);
        plane(tins,x+s*(w*.5+.009),1.05,z,d-.26,1.93,s*pi/2,0xffffff);
        for(let j=0;j<4;j++)detail(0x846b53,x+s*(w*.5+.044),.141+j*.424,z,.106,.052,d-.1);
      }
      return;
    }
    for(let i=0;i<4;i++){
      const xx=x+(i-1.5)*w/4;
      if(i%2)chrome.shape(kit.kettle,steel,xx,h,z+.42,1.48,1.58,1.48,.34);
      else chrome.shape(kit.pot,steel,xx,h,z+.44,1.5,1.52,1.5);
      if(i===3)chrome.shape(kit.tray,0xc5ccce,xx,h+.38,z-.43,1,1,1,.45,0,-1.28);
      else for(let j=0;j<3;j++)chrome.shape(kit.bowl,0xe1e3db,xx,h+.083*j,z-.45,1.3,1.36,1.3);
    }
  }
  for(const [x,z,w,d,h,kind,,id] of layout.walls) {
    if(kind!=='perch'||id==='platform')continue;
    shadow(x,z,w*1.86,d*1.9);
    const fabric=id>=4&&id<=8;
    const market=id>=9&&id<=12;
    // Core includes the full contact surface, even for bevelled bales.
    if(id===14)sculpt(0x80674b,x-.2225,h/2,z,w-.445,h,d);
    else sculpt(fabric?0x8f301d:market||id===13?metal:0x916744,x,h/2,z,w,h,d);
    if(id===14)workshop(x,z,w,d,h);
    else if(id===26)teaCounter(x,z,w,d,h);
    else if(fabric&&id!==6&&id!==5)parcels(x,z,w+.01,d+.01,h);
    else if(market||id===13)vendor(x,z,w+.01,d+.01,h,id);
    else {
      const color=id%3===0?0x597871:id%3===1?0x995738:0x897351;
      plank(color,x,h/2,z,w+.012,h+.01,d+.012);
      for(const k of [-1,1]){
        detail(0x4e4538,x,h/2,z+k*d*.367,w+.032,h+.032,.077);
        detail(0x443b2e,x+k*w*.344,h/2,z,.079,h+.034,d+.042);
      }
      for(let i=0;i<2;i++)plank(0xc6975e,x,i*(h-.15)+.075,z,w+.08,.134,d+.08);
      for(const k of [-1,1]){
        plank(0xb78759,x,h*.5,z+k*(d*.5+.027),Math.hypot(w*.65,h*.77),.132,.068,0,k*Math.atan2(h*.77,w*.65));
        plank(0xb78759,x+k*(w*.5+.026),h*.5,z,Math.hypot(d*.65,h*.77),.131,.059,pi/2,-k*Math.atan2(h*.77,d*.65));
      }
      detail(ivory,x,h*.63,z-d/2-.033,.49,.28,.015);
    }
  }
  // Stage the cable bundles above the silk gallery and at the tea junction.
  for(let j=0;j<3;j++)cord([33,8+j*.11,18.2], [13,7.25+j*.16,27.83],.72+j*.13,.023,0x292931);
  for(let j=0;j<3;j++)cord([10.5,6.54+j*.145,1.2],[-6.04,6.61+j*.14,2.5],1.44-j*.064,.019);
  for(const l of layers){
    const mesh=l.finish();
    // Omit the most numerous narrow fittings and glazed panels from the
    // low-resolution mirror. They cover less than one reflected pixel.
    if(l===trim||l===chrome||l===grill||l===ivy||l===glazing)mesh.userData.skipMirror=true;
  }
  rain.finish(scene);
  return {scene};
}
