import * as T from './vendor/three.module.min.js';
import {batch,texture} from './map-geometry.js';
import {labLayout,labHeight as H,tank} from './lab-layout.js?v=walls1';

const pi=Math.PI,turn=pi*2,ink=0x122333,deep=0x233747,steel=0x546d7c,alloy=0x93aab2,
  ivory=0xdce6df,cyan=0x66faff,lime=0xaaff5d,amber=0xffab37,pink=0xff8bc4;
const green='#abff68',violet='#ffa6db',gold='#ffbf4a';
const fixtures=[];
for(let z=-42;z<=42;z+=7) for(const x of [-23,-16,-4,4,13,23]) {
  if(Math.hypot(x-19,z-21)>6 && Math.hypot(x+22,z-23)>5) fixtures.push([x,z]);
}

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
    c.fillStyle='#273b49';c.fillRect(-w,-l,2*w,2*l);
    for(let x=-32;x<32;x+=2) for(let z=-48;z<48;z+=2) {
      c.fillStyle=(x+z)%4?'#495963':'#4b5c66';c.fillRect(x+.018,z+.018,1.964,1.964);
      c.fillStyle='#ffffff20';c.fillRect(x+.018,z+.02,1.96,.024);
      c.fillStyle='#1a303e';c.fillRect(x+.11,z+.1,.2,.04);
    }
    c.globalCompositeOperation='screen';
    for(const [x,z] of fixtures) pool(c,x,z,5,'#b8e9ff48');
    pool(c,19,21,10,'#61ff56eb');pool(c,-21.8,23,8,'#b74fffbb');
    c.globalCompositeOperation='source-over';
    for(const [x,z,width,depth,,kind] of layout.walls) {
      if(kind==='vessel') continue;
      c.shadowBlur=28;c.shadowColor='#02121ffc';c.fillStyle='#142632';
      c.fillRect(x-width/2,z-depth/2,width,depth);c.shadowBlur=0;
    }
    function trace(color,points) {
      c.beginPath();for(const point of points)c.lineTo(...point);
      c.strokeStyle=color;c.lineWidth=.15;c.stroke();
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

function panel() {
  return texture(384,1024,c=>{
    const grad=c.createLinearGradient(0,0,0,1024);
    for(const [t,k] of [[0,'#20303d'],[.18,'#445866'],[.19,'#1a3042'],[.26,'#324754'],[.27,'#7e929c'],[.39,'#bac7c8'],[.63,'#81969b'],[.84,'#566772'],[1,'#142331']]) grad.addColorStop(t,k);
    c.fillStyle=grad;c.fillRect(0,0,384,1024);
    const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
    for(let y=0;y<1024;y+=156) {
      rect(0,y,384,3,'#213749');rect(0,y+3,384,2,'#ffffff52');
      for(let x of [12,367]) for(let v of [12,142]) rect(x,y+v,5,5,'#203040');
    }
    for(let x of [0,379])rect(x,0,5,1024,'#1d3340');
    rect(6,0,3,1024,'#ffffff40');
    rect(14,632,356,28,'#132d3e');rect(14,664,356,6,'#d6e3e3');
    rect(0,815,384,163,'#203846');rect(15,845,354,96,'#102230');
    for(let y=852;y<940;y+=10) rect(20,y,344,4,'#415765');
    rect(26,683,52,16,'#d4e3df');rect(28,685,14,12,'#ed9020');
    for(let i=0;i<6;i++)rect(48+4*i,686,2,9,'#39454f');
    for(let i=0;i<9;i++)rect(35,208+i*7,314,3,'#617888');
  });
}

function illuminate(world) {
  world.background=new T.Color(0x112132);
  world.fog=new T.FogExp2(0x294356,.022);
  world.add(new T.HemisphereLight(0xe1f9ff,0x8797b2,1.7));
  const key=new T.DirectionalLight(0xe4f5ff,1.45);
  key.position.set(-5,12,4);world.add(key);
  for(const [x,z,color] of [[19,21,0x83ff41],[-21.8,23,0xd965ff]]) {
    const lamp=new T.PointLight(color,42,13,1.55);
    lamp.position.set(x,3.3,z);world.add(lamp);
  }
}

export async function createLab() {
  await document.fonts.load('800 48px "Be Vietnam"').catch(()=>{});
  const scene=new T.Group(),layout=labLayout(),[W,L]=layout.bounds;
  scene.name=layout.name;scene.userData=layout;
  const crate=new T.BoxGeometry(),tube=new T.CylinderGeometry(.5,.5,1,16);
  const solid=batch(scene,new T.MeshLambertMaterial({vertexColors:true}));
  const trim=batch(scene,new T.MeshLambertMaterial({vertexColors:true}),false);
  const lights=batch(scene,new T.MeshBasicMaterial({vertexColors:true}),false,false);
  const panels=batch(scene,new T.MeshLambertMaterial({vertexColors:true,map:panel(),side:T.DoubleSide}),true,false);
  const box=(...p)=>trim.shape(crate,...p),lit=(...p)=>lights.shape(crate,...p);
  const tubeY=(...p)=>trim.shape(tube,...p);
  function mesh(geometry,material,x,y,z,solid=true) {
    const part=new T.Mesh(geometry,material);
    part.position.set(x,y,z);
    if(!solid) part.raycast=()=>{};
    scene.add(part);return part;
  }
  const floor=mesh(new T.PlaneGeometry(2*W,2*L),new T.MeshBasicMaterial({map:deck(layout)}),0,0,0);
  floor.rotation.x=-pi/2;
  solid.shape(crate,ink,0,H+.12,0,2*W,.24,2*L);
  for(let z=-46;z<47;z+=7) {
    box(deep,0,H-.2,z,2*W,.4,.36);
    box(steel,0,H-.405,z,2*W,.04,.4);
  }
  for(const x of [-28,-18,-6,1,11,26]) {
    box(steel,x,7.35,0,.58,.42,2*L);
    for(const side of [-1,1]) tubeY(side>0?deep:alloy,x+.54*side,7.22,0,.26,2*L,.26,0,0,pi/2);
  }
  for(const [x,z] of fixtures) {
    box(ink,x,7.02,z,1.12,.26,3.9);
    for(const dx of [-.27,.27]) lit(0xe2fcff,x+dx,6.86,z,.35,.08,3.65);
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
        panels.quad(at(-len/2,0,0),at(len/2,0,0),at(len/2,H,0),at(-len/2,H,0),0xffffff,Math.max(1,Math.round(len/3)),1);
        if(len<1) continue;
        const stripe=x>9?0x6fbf63:x<-8?0xc96085:0x1798ad;
        span(box,stripe,0,2.76,.01,len,.18,.022);
        span(box,deep,0,4.9,.06,len,.34,.13);
        const n=Math.ceil(len/5.8);
        for(let i=0;i<n;i++) {
          const u=(i+.5)*len/n-len*.5;
          span(box,ink,u,5.18,.065,len/n*.61,.21,.14);
          span(lit,x>9?0xc8ffae:x<-8?0xffcbde:0xbdefff,u,5.18,.14,len/n*.55,.11,.025);
          span(box,deep,u-len/n/2+.11,H/2,.04,.22,H,.095);
          span(box,steel,u-len/n/2+.11,2,.08,.09,3.8,.085);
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
    const bench=kind==='bench',rack=kind==='rack';
    solid.shape(crate,bench?alloy:rack?deep:0xad6233,x,h/2,z,w,h,d);
    box(bench?ivory:steel,x,h-.09,z,w+.045,.18,d+.045);
    box(ink,x,.15,z,w+.04,.3,d+.04);
    for(const sx of [-1,1]) for(const sz of [-1,1])
      box(steel,x+sx*(w/2-.09),h/2,z+sz*(d/2-.09),.22,h,.22);
    for(let side of [-1,1]) {
      const front=z+side*(d/2+.02);
      if(bench) {
        for(let i=0;i<3;i++)box(deep,x,.42+.2*i,front,w*.9,.035,.05);
      } else if(rack) {
        const count=Math.floor(w/1.18);
        for(let i=0;i<count;i++) {
          const u=x+w*((i+.5)/count-.5),a=w/count*.78;
          box(ink,u,1.83,front,a,2.74,.04);
          for(let j=0;j<9;j++) {
            box(steel,u,.65+j*.28,front+.04*side,a*.9,.09,.04);
            lit(j%4?cyan:amber,u-a*.29,.67+j*.28,front+.07*side,.12,.038,.025);
          }
        }
      } else {
        for(const a of [-1,1]) box(ink,x,h*.52,front,w*.88,.105,.06,0,a*.47);
        lit(amber,x,h-.24,front,w*.82,.08,.065);
      }
      box(ink,x+side*(w/2+.015),h*.61,z,.06,.33,d*.9);
      lit(rack?cyan:amber,x+side*(w/2+.05),h*.61,z,.018,.065,d*.67);
    }
    if(bench) {
      for(const side of [-1,1]) {
        const u=x+side*w*.26;
        box(ink,u,h+.3,z,.11,.6,.12);box(deep,u,h+.65,z,1.04,.69,.12);
        for(let a of [-1,1]) {
          lit(0x18576b,u,h+.65,z+a*.07,.92,.58,.03);
          for(let i=0;i<5;i++)lit(i===2?amber:cyan,u-.1,h+.84-i*.085,z+a*.09,.31+i%3*.12,.025,.015);
        }
        for(let j=0;j<4;j++) {
          const v=u-.26+j*.16;
          tubeY(ivory,v,h+.17,z+side*.53,.13,.34,.13);
          lights.shape(tube,j%2?pink:cyan,v,h+.2,z+side*.53,.14,.15,.14);
          tubeY(ink,v,h+.37,z+side*.53,.11,.07,.11);
        }
      }
    }
  }

  // Bulkhead at the defender entrance. The left and right leaves meet under the locking wheel.
  for(const [z,s] of [[L,-1],[-L,1]]) {
    box(ink,0,3,z+s*.07,10.4,6,.14);
    for(const i of [-1,1]) {
      box(steel,i*2.18,2.8,z+s*.13,4.26,5.6,.13);
      for(let j=0;j<6;j++)box(deep,i*2.4,.5+j*.84,z+s*.2,3.8,.3,.06);
      box(deep,i*4.64,2.85,z+s*.17,.5,5.7,.32);
      lit(amber,i*4.65,3,z+s*.34,.11,4.42,.035);
    }
    for(const [radius,color,offset] of [[1.62,ink,.2],[1.39,alloy,.27],[1.26,deep,.32],[.45,amber,.38]])
      tubeY(color,0,2.48,z+s*offset,radius*2,.13,radius*2,0,0,pi/2);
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
  const water=texture(512,512,c=>{
    const wash=c.createLinearGradient(0,0,0,512);
    for(const [t,col] of [[0,'#287949'],[.15,'#baff39'],[.45,'#65ff39'],[.7,'#16cd61'],[1,'#0b664c']])wash.addColorStop(t,col);
    c.fillStyle=wash;c.fillRect(0,0,512,512);
    for(let i=0;i<90;i++) pool(c,256+200*Math.sin(i*78.1),256+215*Math.cos(i*3.73),30+25*Math.sin(i),'#cfff5928');
  });
  water.repeat.x=3;
  mesh(new T.CylinderGeometry(r-.05,r-.05,H,72,1,true),
    new T.MeshBasicMaterial({map:water,side:T.BackSide}),x,H/2,z);
  const glass=mesh(new T.CylinderGeometry(r,r,H,72),
    new T.MeshPhongMaterial({color:0x7dfc6e,transparent:true,opacity:.16,shininess:35,specular:0xeaffff,depthWrite:false}),x,H/2,z);
  glass.renderOrder=2;
  for(const top of [false,true]) {
    const y=offset=>top?H-offset:offset;
    ring(x,y(.52),z,r+.015,1.04,ink);
    ring(x,y(.17),z,r+.19,.34,steel);
    ring(x,y(.47),z,r+.09,.09,lime,true);
    ring(x,y(.84),z,r+.15,.32,alloy);
    ring(x,y(1.04),z,r+.08,.06,0xd3ffac,true);
    for(let i=0;i<28;i++) {
      const a=i*turn/28;
      box(deep,x+Math.sin(a)*(r+.12),y(.8),z+Math.cos(a)*(r+.12),.32,.51,.18,a);
    }
  }
  for(let i=0;i<8;i++) {
    const a=turn*(i+.45)/8;
    const rib=(color,y,w,h,d,dist,fn=box)=>fn(color,x+Math.sin(a)*dist,y,z+Math.cos(a)*dist,w,h,d,a);
    rib(deep,H/2,.21,H,.21,r);
    rib(alloy,H/2,.09,H,.12,r+.1);
    for(const y of [1.45,H-1.45]) {
      rib(ink,y,.49,.93,.32,r);
      rib(lime,y,.19,.41,.064,r+.17,lit);
    }
    for(let j=0;j<9;j++) rib(0xe9ffc7,2.2+j*.23,j%4?.075:.17,.02,.03,r+.012,lit);
  }
  // Specimen 07: a pleated bell with a bioluminescent nucleus and hanging tendrils.
  const specimen=new T.Group();scene.add(specimen);
  const skin=new T.MeshPhongMaterial({color:0x163a37,specular:0x5f9965,shininess:20});
  const vein=new T.MeshBasicMaterial({color:0xb6ff3b});
  const bell=new T.SphereGeometry(1.47,54,16,0,turn,0,pi*.57),coords=bell.attributes.position;
  for(let i=0;i<coords.count;i++) {
    const angle=Math.atan2(coords.getZ(i),coords.getX(i)),f=1+.065*Math.cos(angle*9);
    coords.setXYZ(i,coords.getX(i)*f,coords.getY(i)*.83+.11*Math.sin(angle*9),coords.getZ(i)*f);
  }
  bell.computeVertexNormals();
  specimen.add(new T.Mesh(bell,skin));
  const bead=new T.SphereGeometry(1,14,9);
  for(let i=0;i<18;i++) {
    const a=i*turn/18;
    const dot=new T.Mesh(bead,vein);dot.scale.set(.13,.075,.13);
    dot.position.set(1.42*Math.sin(a),.15+.14*Math.cos(2*a),1.42*Math.cos(a));specimen.add(dot);
    const points=[];
    for(let j=0;j<=9;j++) {
      const t=j/9,angle=a+t*.88,dist=1.29-t*.31+.37*Math.sin(7*t+a*3);
      points.push(new T.Vector3(Math.sin(angle)*dist,.35-t*(2.6+.64*Math.sin(a*5)),Math.cos(angle)*dist));
    }
    specimen.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),16,i%3?.037:.085,6),skin));
  }
  const core=new T.Mesh(bead,new T.MeshBasicMaterial({color:0xf6ff87}));
  core.scale.setScalar(.69);core.position.y=-.35;specimen.add(core);
  const bubbles=new T.InstancedMesh(new T.SphereGeometry(1,6,5),new T.MeshBasicMaterial({color:0xe2ff9c}),144);
  bubbles.position.set(x,0,z);bubbles.frustumCulled=false;scene.add(bubbles);
  const transform=new T.Matrix4();
  // Opposite lab: a magnetic cage, with split crystal shards hovering inside.
  const bx=-21.8,bz=23;
  for(const y of [.7,H-.7]) {
    solid.shape(crate,deep,bx,y,bz,4.2,1.4,4.2);
    ring(bx,y<2?1.45:H-1.45,bz,2,.24,steel);
    ring(bx,y<2?1.6:H-1.6,bz,1.86,.08,pink,true);
  }
  for(const sx of [-1,1]) for(const sz of [-1,1]) {
    const u=bx+sx*1.85,v=bz+sz*1.85;
    box(ink,u,H/2,v,.5,H,.5);
    for(let j=0;j<5;j++)box(alloy,u,1.64+j*1.08,v,.54,.23,.54);
    lit(pink,u+sx*.26,H/2,v,.04,3.8,.16);
  }
  const field=texture(512,512,c=>{
    c.fillStyle='#281f54';c.fillRect(0,0,512,512);
    pool(c,256,256,290,'#eb91ff');pool(c,256,256,145,'#fffaff');
    for(let y=0;y<512;y+=5) {c.fillStyle='#7145bb40';c.fillRect(0,y,512,2);}
  });
  mesh(new T.BoxGeometry(4.12,4.65,4.12),new T.MeshBasicMaterial({map:field,side:T.BackSide}),bx,H/2,bz);
  mesh(new T.BoxGeometry(4.2,4.62,4.2),new T.MeshPhongMaterial({color:0xe0a2ff,transparent:true,opacity:.12,depthWrite:false}),bx,H/2,bz);
  const crystal=new T.Group();crystal.position.set(bx,3.73,bz);scene.add(crystal);
  const shard=new T.OctahedronGeometry(1);
  const nucleus=new T.Mesh(shard,new T.MeshPhongMaterial({color:0x50329b,emissive:0x240f44,flatShading:true}));
  nucleus.scale.set(.9,1.5,.87);nucleus.rotation.z=.33;crystal.add(nucleus);
  for(const roll of [-.62,.62]) {
    const orbit=new T.Mesh(new T.TorusGeometry(1.69,.024,6,64),new T.MeshBasicMaterial({color:0xffd7ed}));
    orbit.rotation.set(1.4,roll,0,'ZXY');orbit.rotation.z=roll;crystal.add(orbit);
  }
  for(let i=0;i<14;i++) {
    const a=i*turn/14;
    const part=new T.Mesh(shard,new T.MeshPhongMaterial({color:i%2?0xa55bea:0x734fec,emissive:0x531f70,flatShading:true}));
    part.scale.set(.2,.2+.23*Math.abs(Math.cos(a*3)),.2);
    part.position.set(1.47*Math.sin(a),.85*Math.sin(a*3),1.47*Math.cos(a));
    part.rotation.set(.3,a,.17);crystal.add(part);
  }
  function animate(time) {
    specimen.position.set(x,4.2+.18*Math.sin(time*1.2),z);
    specimen.rotation.set(.11,time*.105,.09*Math.cos(time*.8));
    crystal.rotation.y=time*.13;crystal.position.y=3.72+.16*Math.sin(time*1.4);
    for(let i=0;i<bubbles.count;i++) {
      const a=i*2.4,dist=1.9+.9*Math.abs(Math.sin(i*7.32)),s=.016+.036*Math.abs(Math.cos(i*2.531));
      transform.makeScale(s,s,s).setPosition(dist*Math.sin(a)+.08*Math.cos(time+i),1+(i*1.618+time*(.44+s*6))%5.55,dist*Math.cos(a));
      bubbles.setMatrixAt(i,transform);
    }
    bubbles.instanceMatrix.needsUpdate=true;
  }
  animate(0);
  for(const group of [solid,trim,lights,panels]) group.finish();
  Object.assign(scene.userData,{animate,illuminate});
  return {scene};
}
