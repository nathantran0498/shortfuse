import * as T from '../../vendor/three.module.min.js';
import {resonanceCore,fieldTexture} from './lab-crystal.js';
import {specimen07} from './lab-specimen.js';
import {glazing,broth,bubbleCloud,waterSurface} from './lab-glass.js';
import {equipment,labMaterials} from './lab-equipment.js';
import {batch,texture} from './map-geometry.js';
import {labLayout,labHeight as H,tank,fixtures,rails,crossbars} from './lab-layout.js';

const pi=Math.PI,turn=pi*2,ink=0x122333,deep=0x233747,steel=0x546d7c,alloy=0x93aab2,
  lime=0xaaff5d,amber=0xffab37,pink=0xff8bc4;
const green='#abff68',violet='#ffa6db',gold='#ffbf4a';
function pool(ctx,x,z,r,color) {
  const glow=ctx.createRadialGradient(x,z,0,x,z,r);
  glow.addColorStop(0,color);glow.addColorStop(1,'transparent');
  ctx.fillStyle=glow;ctx.fillRect(x-r,z-r,r*2,r*2);
}

// Paint in world coordinates. Floor marking edges coincide with Objective.siteAt.
function deck(layout) {
  const [w,l]=layout.bounds;
  return texture(2048,3072,(c,width,height)=>{
    c.translate(width/2,height/2);c.scale(width/(2*w),height/(2*l));
    c.fillStyle='#596872';c.fillRect(-w,-l,2*w,2*l);
    for(let x=-32;x<32;x+=2) for(let z=-48;z<48;z+=2) {
      c.fillStyle=(x+z)%4?'#5e6e7b':'#647580';c.fillRect(x,z,2,2);
    }
    c.globalCompositeOperation='screen';
    for(const [x,z] of fixtures) {
      pool(c,x,z,5.2,'#a5d5ee78');
      pool(c,x,z,2.84,'#ebfaff5c');
    }
    for(const [x,z] of layout.canopies) pool(c,x,z,2.65,x>0?'#a8ff6472':'#ff98d56c');
    pool(c,19,21,9.5,'#60ff9265');pool(c,-21.8,23,8,'#be65ff62');
    c.globalCompositeOperation='source-over';
    for(const [x,z,width,depth,,kind] of layout.walls) {
      if(kind==='vessel') continue;
      c.shadowBlur=36;c.shadowColor='#02121ffc';c.fillStyle='#142632';
      c.fillRect(x-width/2,z-depth/2,width,depth);
      c.shadowBlur=7;c.fillRect(x-width/2,z-depth/2,width,depth);c.shadowBlur=0;
    }
    for(const [x,z,r] of [[19,21,3.28],[-21.8,23,2.42]]) {
      pool(c,x,z,r+1.86,'#061520fe');
      c.shadowColor='#06121f';c.shadowBlur=20;
      c.beginPath();c.arc(x,z,r,0,turn);c.fill();c.shadowBlur=0;
    }
    function trace(color,points) {
      c.beginPath();for(const point of points)c.lineTo(...point);
      c.strokeStyle='#18344488';c.lineWidth=.245;c.stroke();
      c.strokeStyle=color;c.lineWidth=.156;c.stroke();
    }
    const {routes}=layout;
    for(const [site,side,color] of [['A',1,'#a6ed72'],['B',-1,'#f989ba']]) {
      trace(color,[[side,-44],[side,-39.5],...routes[site]]);
      c.setLineDash([.85,.42]);
      trace(color,routes.short[site]);
      c.setLineDash([.28,.18]);
      trace(color,routes.crossovers[site]);
      c.setLineDash([]);
    }
    trace('#6edbec',[[0,-38],...routes.mid]);
    for(const branch of Object.values(routes.links)) trace('#6edbec',[routes.mid.at(-1),...branch]);
    for(const [x,z,r] of [[19,21,3.72],[-21.8,23,3.35]]) {
      c.strokeStyle='#17252d';c.lineWidth=.45;c.beginPath();c.arc(x,z,r,0,turn);c.stroke();
      c.strokeStyle=gold;c.lineWidth=.34;c.setLineDash([.38,.32]);c.stroke();c.setLineDash([]);
    }
    for(const {name,x,z} of layout.sites) {
      c.save();c.translate(x,z);c.rotate(pi);
      c.strokeStyle=name==='A'?green:violet;
      c.lineWidth=.15;c.strokeRect(-3,-3,6,6);c.fillStyle=c.strokeStyle+'28';c.fillRect(-3,-3,6,6);
      c.fillStyle='#ffffffce';c.font='900 3px sans-serif';c.textAlign='center';c.fillText(name,0,1);
      for(const i of [-1,1])for(const j of [-1,1]) {
        c.fillRect(i*3,j*3,-i*.94,-j*.22);c.fillRect(i*3,j*3,-i*.22,-j*.94);
      }
      c.restore();
    }
  });
}

// One diffuse light map for all panel bays. Keep the brightest band beside
// the recessed strip at 5.18 m without a live light for every wall fixture.
function stripBounce() {
  return texture(256,512,(c,w,h)=>{
    const band=c.createLinearGradient(0,h,0,0);
    for(const [y,col] of [[0,'#050a11'],[1.7,'#4d6477'],[4,'#829dae'],
      [5.18,'#d4f5ff'],[5.56,'#accbdc'],[H,'#050a11']]) band.addColorStop(y/H,col);
    c.fillStyle=band;c.fillRect(0,0,w,h);
    const ends=c.createLinearGradient(0,0,w,0);
    ends.addColorStop(0,'#0009');ends.addColorStop(.28,'#0000');
    ends.addColorStop(.72,'#0000');ends.addColorStop(1,'#0009');
    c.fillStyle=ends;c.fillRect(0,0,w,h);
  });
}

function illuminate(world) {
  world.background=new T.Color(0x112132);
  world.fog=new T.FogExp2(0x233d50,.018);
  world.add(new T.HemisphereLight(0xe6f6ff,0xb2b9c1,1.79));
  const key=new T.DirectionalLight(0xe7f5ff,1.16);
  key.position.set(-3,12,3);world.add(key);
  // Cool overhead fill keeps silhouettes legible outside the two chambers.
  // Local colour drops off before reaching the adjoining corridor.
  for(const [x,z,color,power] of [[19,21,0x78ff76,36],[-21.8,23,0xdc86ff,30]]) {
    const lamp=new T.PointLight(color,power,12,1.6);
    lamp.position.set(x,3.65,z);world.add(lamp);
  }
}

export async function createLab() {
  const [maps]=await Promise.all([labMaterials(),document.fonts.load('800 48px "Be Vietnam"').catch(()=>{})]);
  const scene=new T.Group(),layout=labLayout(),[W,L]=layout.bounds;
  scene.name=layout.name;scene.userData=layout;
  const crate=new T.BoxGeometry(),tube=new T.CylinderGeometry(.5,.5,1,16);
  const solid=batch(scene,new T.MeshLambertMaterial({vertexColors:true}));
  const trim=batch(scene,new T.MeshLambertMaterial({vertexColors:true}),false);
  const lights=batch(scene,new T.MeshBasicMaterial({vertexColors:true}),false,false);
  const panels=batch(scene,new T.MeshPhongMaterial({map:maps.wall,lightMap:stripBounce(),lightMapIntensity:1.12,
    specular:0x29353c,shininess:27,side:T.DoubleSide}),true,false);
  const box=(...p)=>trim.shape(crate,...p),lit=(...p)=>lights.shape(crate,...p);
  const tubeY=(...p)=>trim.shape(tube,...p);
  const kit=equipment(scene,maps,{box,lit,tubeY});
  function mesh(geometry,material,x,y,z,solid=true) {
    const part=new T.Mesh(geometry,material);
    part.position.set(x,y,z);
    if(!solid) part.raycast=()=>{};
    scene.add(part);return part;
  }
  // The fine detail repeats every two world units, independently of the
  // layout-sized paint mask. Keep its joints locked to the route coordinates.
  maps.deck.repeat.set(W,L);
  maps.deck.offset.set(-W/2,-L/2);
  const floor=mesh(new T.PlaneGeometry(2*W,2*L),new T.MeshPhongMaterial({
    map:deck(layout),aoMap:maps.deck,bumpMap:maps.deck,bumpScale:.027,
    specular:0x2a353d,shininess:26
  }),0,0,0);
  floor.rotation.x=-pi/2;
  solid.shape(crate,ink,0,H+.12,0,2*W,.24,2*L);
  maps.roof.repeat.set(Math.round(W/1.42),Math.round(L/2.84));
  const ceiling=mesh(new T.PlaneGeometry(2*W,2*L),new T.MeshBasicMaterial({map:maps.roof}),0,H-.006,0,false);
  ceiling.rotation.x=pi/2;
  for(const z of crossbars) {
    box(deep,0,H-.2,z,2*W,.4,.36);
    box(steel,0,H-.405,z,2*W,.04,.4);
  }
  for(const x of rails) {
    box(steel,x,7.35,0,.58,.42,2*L);
    for(const side of [-1,1]) tubeY(side>0?deep:alloy,x+.54*side,7.22,0,.26,2*L,.26,0,0,pi/2);
  }
  for(const [x,z] of fixtures) {
    box(ink,x,7.02,z,1.12,.26,3.9);
    for(const dx of [-.27,.27]) {
      box(steel,x+dx,6.88,z,.414,.065,3.72);
      lit(0xe2fcff,x+dx,6.84,z,.34,.04,3.58);
    }
    for(const dz of [-1.13,1.13]) box(deep,x,6.811,z+dz,1.03,.025,.055);
  }

  // Mount a backlit sign flush to the structural wall behind it.
  function sign(x,y,z,yaw,w,h,title,accent,sub='') {
    const tex=texture(768,Math.round(768*h/w),(c,u,v)=>{
      c.fillStyle='#0c1b26';c.fillRect(0,0,u,v);
      c.fillStyle=accent;c.fillRect(0,0,u*.028,v);
      for(let i=0;i<5;i++) c.fillRect(u-86+i*14,16,7,24);
      c.textAlign='center';c.textBaseline='middle';
      c.font='800 '+(sub?.57:.67)*v+'px "Be Vietnam",sans-serif';
      c.fillText(title,u*.51,v*(sub?.36:.46),u*.82);
      if(sub) {
        c.fillStyle='#f1f8ff';c.font='700 '+v*.16+'px "Be Vietnam",sans-serif';
        c.fillText(sub,u*.51,v*.82,u*.89);
      }
    });
    mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex}),x,y,z,false).rotation.y=yaw;
  }

  function wall(x,z,w,d) {
    for(const side of [-1,1]) {
      for(const rotate of [false,true]) {
        const len=rotate?d:w,margin=(rotate?w:d)*.5;
        const at=(u,y,v)=>rotate?[x+side*(margin+v),y,z-side*u]:[x+side*u,y,z+side*(margin+v)];
        const span=(fn,color,u,y,v,a,b,c)=>fn(color,...at(u,y,v),rotate?c:a,b,rotate?a:c);
        panels.quad(at(-len/2,0,0),at(len/2,0,0),at(len/2,H,0),at(-len/2,H,0),0xffffff,len<2?len/2.75:Math.round(len/3),1);
        if(len<1) continue;
        const stripe=x>9?0x6fbf63:x<-8?0xc96085:0x1798ad;
        span(box,stripe,0,2.76,.01,len,.136,.022);
        span(box,deep,0,.175,.024,len,.35,.049);
        span(box,steel,0,.344,.041,len,.046,.061);
        span(box,deep,0,4.9,.06,len,.34,.13);
        const n=Math.ceil(len/5.8);
        for(let i=0;i<n;i++) {
          const u=(i+.5)*len/n-len*.5;
          span(box,ink,u,5.18,.065,len/n*.61,.21,.14);
          span(lit,x>9?0xc8ffae:x<-8?0xffcbde:0xbdefff,u,5.18,.14,len/n*.55,.11,.025);
          span(box,deep,u-len/n/2+.11,H/2,.04,.22,H,.095);
          span(box,steel,u-len/n/2+.11,2,.08,.115,3.8,.085);
          span(box,ink,u-len/n/2+.11,.56,.105,.206,.51,.071);
        }
      }
    }
  }

  // The same lintels cap movement, thrown gear and bullet rays.
  for(const [x,z,w,d,top,bottom] of layout.canopies) {
    const a=x>0,site=a?'A':'B',accent=a?green:violet,light=a?lime:pink;
    solid.shape(crate,deep,x,(top+bottom)/2,z,w,top-bottom,d);
    lit(light,x,bottom-.012,z,w-.35,.025,.18);
    for(const side of [-1,1]) {
      const face=x+side*w/2;
      const lane=side===Math.sign(x)?'SHORT':'LONG';
      sign(face+side*.04,bottom+.59,z,side*pi/2,d-.32,1,lane+'  '+site,accent,'CROSSOVER   /   07');
      for(const end of [-1,1]) {
        const edge=z+end*(d/2+.14);
        box(ink,face+side*.045,bottom/2,edge,.10,bottom,.28);
        lit(light,face+side*.105,bottom/2,edge,.025,bottom-.26,.09);
      }
    }
  }
  for(const [x,z,w,d,h,kind] of layout.walls) {
    if(kind==='vessel'||kind==='reactor') continue;
    if(kind==='wall'||kind==='edge') {wall(x,z,w,d);continue;}
    solid.shape(crate,kind==='bench'?alloy:kind==='rack'?deep:0xad6233,x,h/2,z,w,h,d);
    kit.cover(x,z,w,d,h,kind);
  }

  // Bulkhead at the defender entrance. The left and right leaves meet under the locking wheel.
  for(const [z,s] of [[L,-1],[-L,1]]) {
    box(ink,0,3,z+s*.07,10.4,6,.14);
    for(const i of [-1,1]) {
      box(steel,i*2.18,2.8,z+s*.13,4.26,5.6,.13);
      box(deep,i*4.64,2.85,z+s*.17,.5,5.7,.32);
      lit(amber,i*4.65,3,z+s*.34,.11,4.42,.035);
    }
    kit.airlock(z,s);
    sign(0,6.22,z+s*.21,s===1?0:pi,8,1.22,s===1?'CARGO   /   07':'BUNKER   /   07',gold);
  }
  sign(0,2.16,-31.11,pi,6.6,1.84,'←  A     MID     B  →',gold,'SECTOR  07     /     RESTRICTED ACCESS');
  sign(-1,2.7,37.56,0,8.4,2,'←  B      A  →',gold,'CHECKPOINT    /    07');
  // Suspended signs span the two forks, read from the cargo concourse.
  for(const [x,z,title,sub,color] of [[19,-29,'← LONG A    /    SHORT A →','BIOLOGICAL CONTAINMENT',green],
      [-17.5,-28,'← SHORT B    /    LONG B →','ANOMALY RESEARCH',violet]]) {
    sign(x,3.92,z-.16,pi,10,1.55,title,color,sub);
    box(ink,x,3.92,z-.08,10.12,1.68,.12);
    for(const k of [-4,4]) box(steel,x+k,6.15,z-.08,.07,2.9,.07);
  }
  sign(22.9,2.95,-20.16,pi,5.25,1.45,'LONG A   ←',green,'CRYO STORAGE');
  sign(12.1,3,-17.16,pi,3.9,1.36,'SHORT A   ←',green,'CLEAN ROOM');
  sign(-25.25,3,-19.16,pi,5,1.42,'LONG B   →',violet,'FREIGHT DOCK');
  sign(-11,3,-18.16,pi,3.72,1.4,'←   SHORT B',violet,'DECONTAMINATION');
  sign(-3,3,-20.16,pi,6.15,2.7,'←   MID','#79eff9','RELAY STATION');
  sign(0,3.2,6.85,pi,2.76,1.62,'← A    B →','#83f2fa');
  sign(19.35,3,10.17,0,7.9,1.72,'← SHORT    /    LONG →',green,'SECTOR A');
  sign(-18.35,3,10.17,0,8.4,1.72,'← LONG    /    SHORT →',violet,'SECTOR B');
  sign(6.75,2.1,16.64,pi,2.2,1.25,'A  →','#86ebff','RELAY');
  sign(-2.7,2.1,14.63,pi,2.16,1.25,'B  →','#86ebff','RELAY');
  sign(25.5,4.16,29.82,pi,7.4,2.55,'A    /    07',green,'QUARANTINE   •   DO NOT OPEN');
  sign(W-.17,3.45,21,-pi/2,6,2.85,'A',green,'BIOHAZARD');
  sign(-W+.17,3.2,19,pi/2,7,3.2,'B',violet,'ANOMALY RESEARCH');
  sign(-10.7,4.2,28.83,pi,5.6,2.1,'LAB   B',violet,'RESONANCE');
  sign(-17.5,4.8,22.92,pi,3.3,1.12,'B   /   02',violet);
  // Bracket for the hanging marker above the specimen bench.
  for(const x of [-18.9,-16.1]) box(steel,x,6.48,23,.06,2.24,.06);
  box(ink,-17.5,4.8,23,3.42,1.25,.12);

  function ring(x,y,z,r,h,color,light=false) {
    (light?lights:trim).shape(ringMesh,color,x,y,z,r*2,h,r*2);
  }
  const ringMesh=new T.CylinderGeometry(.5,.5,1,64);
  const {x,z,r}=tank;
  // An opaque back wall of liquid and a reflective front glass surface. The
  // specimen inside has depth from every angle, but cannot reveal players behind it.
  const clock={value:0};
  mesh(new T.CylinderGeometry(r-.05,r-.05,H,72,1,true),
    new T.MeshBasicMaterial({map:broth(),side:T.BackSide}),x,H/2,z);
  const glass=mesh(new T.CylinderGeometry(r,r,H,72),glazing(clock,true),x,H/2,z);
  glass.renderOrder=3;
  const interfaceMesh=waterSurface(clock,r-.012);
  interfaceMesh.position.set(x,H/2+2.337,z);
  scene.add(interfaceMesh);
  for(const top of [false,true]) {
    const y=offset=>top?H-offset:offset;
    ring(x,y(.52),z,r+.015,1.04,ink);
    ring(x,y(.17),z,r+.19,.34,steel);
    ring(x,y(.47),z,r+.09,.09,lime,true);
    ring(x,y(.84),z,r+.15,.32,alloy);
    ring(x,y(1.04),z,r+.08,.06,0xd3ffac,true);
    ring(x,y(1.074),z,r-.08,.018,deep);
    ring(x,y(1.09),z,r-.33,.018,lime,true);
    ring(x,y(1.106),z,r-.44,.018,ink);
    ring(x,y(1.122),z,r-1.05,.018,steel);
    ring(x,y(1.138),z,r-1.11,.018,lime,true);
    ring(x,y(1.154),z,r-1.16,.018,deep);
    for(let i=0;i<16;i++) {
      const a=i*turn/16;
      box(steel,x+Math.sin(a)*2.38,y(1.12),z+Math.cos(a)*2.38,.12,.04,.6,a);
    }
    for(let i=0;i<28;i++) {
      const a=i*turn/28;
      box(deep,x+Math.sin(a)*(r+.12),y(.8),z+Math.cos(a)*(r+.12),.32,.51,.18,a);
      box(steel,x+Math.sin(a)*(r+.22),y(.76),z+Math.cos(a)*(r+.22),.185,.29,.04,a);
      lit(i%4?0x93e8ab:amber,x+Math.sin(a)*(r+.243),y(.73),z+Math.cos(a)*(r+.243),.105,.04,.02,a);
    }
  }
  for(let i=0;i<8;i++) {
    const a=turn*(i+.45)/8;
    const rib=(color,y,w,h,d,dist,fn=box)=>fn(color,x+Math.sin(a)*dist,y,z+Math.cos(a)*dist,w,h,d,a);
    rib(deep,H/2,.21,H,.21,r);
    rib(alloy,H/2,.092,H,.085,r+.133);
    rib(lime,H/2,.019,4.12,.018,r+.18,lit);
    for(const y of [1.45,H-1.45]) {
      rib(ink,y,.49,.93,.32,r);
      rib(steel,y,.355,.67,.06,r+.18);
      rib(deep,y,.283,.53,.04,r+.22);
      rib(lime,y,.144,.36,.035,r+.25,lit);
    }
    for(let j=0;j<9;j++) rib(0xe9ffc7,2.2+j*.23,j%4?.075:.17,.02,.014,r+.19,lit);
  }
  const specimen=specimen07(),{bubbles,rise}=bubbleCloud(x,z);
  scene.add(specimen,bubbles);
  // Opposite lab: a magnetic cage, with split crystal shards hovering inside.
  const bx=-21.8,bz=23;
  for(const y of [.7,H-.7]) {
    solid.shape(crate,deep,bx,y,bz,4.2,1.4,4.2);
    ring(bx,y<2?1.45:H-1.45,bz,2,.24,steel);
    const up=y<2?1:-1;
    ring(bx,y+up*.9,bz,1.86,.08,pink,true);
    ring(bx,y+up*.94,bz,1.72,.05,deep);
    ring(bx,y+up*.98,bz,.91,.046,0xd7b9ff,true);
    ring(bx,y+up*1.02,bz,.84,.05,steel);
    ring(bx,y+up*1.06,bz,.53,.045,0xffc9fd,true);
    for(let j=0;j<4;j++) {
      const a=j*pi/2;
      for(const k of [-1,0,1]) kit.face('lock',bx+Math.sin(a)*2.11+Math.cos(a)*k*1.08,y,
        bz+Math.cos(a)*2.11-Math.sin(a)*k*1.08,1.06,1.07,a);
      lit(pink,bx+Math.sin(a)*2.12,y+up*.61,bz+Math.cos(a)*2.12,3.13,.043,.024,a);
    }
  }
  for(const sx of [-1,1]) for(const sz of [-1,1]) {
    const u=bx+sx*1.85,v=bz+sz*1.85;
    box(ink,u,H/2,v,.5,H,.5);
    for(let j=0;j<5;j++) {
      box(steel,u,1.64+j*1.08,v,.551,.224,.551);
      box(alloy,u,1.64+j*1.08,v,.573,.065,.573);
    }
    lit(pink,u,H/2,v+sz*.26,.16,3.8,.04);
    lit(pink,u+sx*.26,H/2,v,.04,3.8,.16);
  }
  const field=fieldTexture();
  mesh(new T.BoxGeometry(4.12,4.65,4.12),new T.MeshBasicMaterial({map:field,side:T.BackSide}),bx,H/2,bz);
  mesh(new T.BoxGeometry(4.2,4.62,4.2),glazing(clock,false),bx,H/2,bz);
  const crystal=resonanceCore();crystal.position.set(bx,3.73,bz);scene.add(crystal);
  function animate(time) {
    clock.value=time;
    const pulse=.5+.5*Math.sin(time*1.67);
    for(const piece of specimen.children) piece.morphTargetInfluences[0]=pulse;
    specimen.position.set(x,4.32+.135*Math.sin(time*1.67-.77),z);
    specimen.rotation.set(.11,time*.105,.09*Math.cos(time*.8));
    crystal.rotation.y=time*.13;crystal.position.y=3.72+.16*Math.sin(time*1.4);
    rise(time);
  }
  kit.finish();
  animate(0);
  for(const group of [solid,trim,lights,panels]) group.finish();
  Object.assign(scene.userData,{animate,illuminate});
  return {scene};
}
