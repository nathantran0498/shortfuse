import * as T from '../../vendor/three.module.min.js';
import {mergeGeometries} from '../../vendor/BufferGeometryUtils.js';
import {startKit} from '../agents/agents.js';

const navy=0x203847,steel=0x48616a,white=0xf5f1dc,orange=0xff642e,blue=0x1cbdc7;
const cube=new T.BoxGeometry();
function part(root,geo,color,x,y,z,w,h,d) {
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({color}));
  mesh.position.set(x,y,z);
  mesh.scale.set(w,h,d);
  mesh.castShadow=mesh.receiveShadow=true;
  root.add(mesh);
  return mesh;
}

// Batch static pieces while keeping each hittable zone as its own raycast mesh.
function batch(group,parts) {
  const geometries=parts.map(m=>{
    m.updateMatrix();
    const g=m.geometry.clone().applyMatrix4(m.matrix);
    const colors=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3) m.material.color.toArray(colors,i);
    g.setAttribute('color',new T.BufferAttribute(colors,3));
    m.removeFromParent();
    return g;
  });
  const mesh=new T.Mesh(mergeGeometries(geometries),new T.MeshStandardMaterial({vertexColors:true}));
  mesh.castShadow=mesh.receiveShadow=true;
  group.add(mesh);
  return mesh;
}

// Seam lines and paint grain are baked into one repeating floor tile.
function paving() {
  const c=document.createElement('canvas');c.width=c.height=512;
  const ctx=c.getContext('2d'),tile=ctx.createImageData(512,512);
  let seed=991;
  for(let i=0;i<tile.data.length;i+=4) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const shade=seed%26;
    tile.data.set([124+shade,139+shade,149+shade,255],i);
  }
  ctx.putImageData(tile,0,0);
  ctx.strokeStyle='#394a5399';ctx.lineWidth=3;ctx.strokeRect(0,0,512,512);
  ctx.strokeStyle='#e1f7ff66';ctx.lineWidth=1;ctx.strokeRect(2,2,508,508);
  for(const x of [15,497]) for(const y of [15,497]) {
    ctx.fillStyle='#32434b88';ctx.beginPath();ctx.arc(x,y,2,0,Math.PI*2);ctx.fill();
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(12,14);map.anisotropy=4;
  const floor=new T.Mesh(new T.PlaneGeometry(48,56),new T.MeshStandardMaterial({map}));
  floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;
  return floor;
}

function skyline(world) {
  const sky=new T.Mesh(new T.SphereGeometry(90,32,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:`varying float h;
      void main(){h=normalize(position).y;
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.0);}`,
    fragmentShader:`varying float h;
      void main(){gl_FragColor=vec4(mix(vec3(.92,.93,.86),vec3(.115,.45,.79),smoothstep(.04,.67,h)),1.);
        #include <colorspace_fragment>
      }`
  }));
  sky.frustumCulled=false;sky.renderOrder=-1;world.add(sky);
  const peaks=[];
  for(let i=0;i<34;i++) {
    const angle=2*Math.PI*i/34,r=49+4*Math.cos(5*i);
    const height=12+6*Math.sin(7*i)+3*Math.cos(i*3);
    const peak=part(world,new T.ConeGeometry(1,1,7),i%2?0x658597:0x63818c,
      r*Math.cos(angle),0,r*Math.sin(angle),19,height*2,18);
    peak.rotation.y=i;peaks.push(peak);
  }
  batch(world,peaks).castShadow=false;
}

function sign(root,text,color,x,y,z,w,h,back=false) {
  const canvas=document.createElement('canvas');
  canvas.width=Math.round(128*w/h);canvas.height=128;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#102633';ctx.fillRect(0,0,canvas.width,128);
  ctx.fillStyle='#'+color.toString(16).padStart(6,'0');ctx.fillRect(0,0,18,128);
  ctx.fillStyle='#fffcee';ctx.font='900 76px "Be Vietnam", sans-serif';
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(text,canvas.width/2+6,67,canvas.width-65);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const face=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));
  face.position.set(x,y,z);
  if(back) face.rotation.y=Math.PI;
  root.add(face);
  return face;
}

function bullseye(x,z) {
  const t=new T.Group();
  t.position.set(x,0,z);
  const disk=new T.CylinderGeometry(1,1,1,48);
  part(t,cube,navy,0,.035,0,1.25,.07,.64);
  part(t,cube,steel,0,.72,0,.14,1.4,.14);
  [navy,white,orange,white,orange,navy,orange].forEach((color,i)=>{
    const r=[.68,.63,.55,.43,.32,.21,.105][i];
    const m=part(t,disk,color,0,1.56,.1+i*.008,r,i?.016:.12,r);
    m.rotation.x=Math.PI/2;
    if(!i) m.position.z=.04;
  });
  batch(t,t.children.slice(2)).userData.target=t;
  return t;
}

function mannequin(x,z,slot) {
  const root=new T.Group(),round=new T.CylinderGeometry(.84,1,1,10);
  const p={model:{scene:root},group:root,hero:'Scout',team:1,slot,x,z,home:[x,z],
    height:0,ground:0,duck:0,rise:0,armor:0,hp:100,shield:0,lookYaw:Math.PI};
  startKit(p,true,false);
  root.position.set(x,0,z);root.rotation.y=Math.PI;
  function plate(zone,geo,color,...coords) {
    const m=part(root,geo,color,...coords);
    m.userData.zone=zone;
    return m;
  }
  plate('head',round,orange,0,1.68,0,.157,.3,.157);
  plate('head',cube,navy,0,1.7,-.127,.247,.085,.068);
  plate('head',cube,white,0,1.7,-.164,.145,.017,.008);
  plate('body',round,navy,0,1.45,0,.09,.18,.09);
  plate('body',round,white,0,1.244,0,.275,.49,.176).rotation.z=Math.PI;
  plate('body',cube,navy,0,1.26,-.153,.245,.26,.04);
  plate('body',cube,orange,0,1.26,-.177,.136,.14,.016);
  plate('body',round,steel,0,.936,0,.213,.197,.154);
  for(const s of [-1,1]) {
    plate('body',round,blue,s*.291,1.37,0,.092,.2,.111);
    plate('body',round,white,s*.303,1.137,0,.074,.274,.075);
    plate('body',round,navy,s*.325,.874,-.028,.067,.27,.074);
    plate('legs',round,navy,s*.119,.665,0,.096,.394,.113);
    plate('legs',round,blue,s*.129,.456,0,.097,.103,.099);
    plate('legs',round,steel,s*.14,.252,0,.084,.33,.093);
    plate('legs',cube,navy,s*.14,.062,-.05,.16,.124,.259);
  }
  return p;
}

export function createRange(world) {
  const architecture=new T.Group(),details=new T.Group(),batches=new Map();
  world.add(architecture,details);
  const walls=[],canopies=[],bounds=[24,27];
  function box(color,x,y,z,w,h,d) {
    if(!batches.has(color)) batches.set(color,[]);
    batches.get(color).push(cube.clone().scale(w,h,d).translate(x,y,z));
  }
  function wall(color,x,z,w,d,h) {
    walls.push([x,z,w,d,h]);
    box(color,x,h/2,z,w,h,d);
  }
  architecture.add(paving());skyline(world);
  for(const x of [-1,1]) {
    // Striped approach into the dedicated ability court.
    for(let z=11;z<=24;z++) box(orange,5*x,.005,z,.14,.01,.64);
    for(const z of [-24,24]) {
      box(navy,19*x,5,z,.14,10,.14);
      box(steel,19*x,10,z,2.75,.16,.32);
      for(const i of [-1,0,1]) box(white,19*x+i*.73,10.28,z,.64,.38,.26);
    }
  }
  for(const side of [-1,1]) {
    wall(0xbcc5bc,side*24.25,0,.5,55,5);
    wall(0x91a6a8,0,side*27.25,49,.5,6);
    box(navy,side*24,4.86,0,.36,.34,54);
    box(navy,0,5.83,side*27,48,.36,.38);
    for(let i=-24;i<=24;i+=4) {
      box(steel,i,3,side*27,.19,6,.4);
      box(steel,side*24,2.5,i,.36,5,.18);
      box(navy,i,1,side*27,3.92,2,.12);
      box(navy,side*24,1,i,.14,2,3.94);
      if(i>-24 && i<24) {
        box(0x627886,i,3,side*26.96,3.7,1.42,.13);
        box(side>0?orange:blue,i,2.3,side*26.87,3.7,.11,.065);
        for(let j=-1;j<=1;j++) box(navy,i+j,3,side*26.88,.089,1.39,.08);
      }
      // Factory silhouettes above the yard.
      const height=7+Math.sin(i*3+side)*2.3;
      box(0x728b96,i,height/2,side*36,4.1,height,7);
      box(0xcad5cd,i,height,side*36,4.2,.25,7.3);
      box(steel,i,height+1,side*36,.65,2,.64);
    }
    const tint=side<0?orange:blue;
    for(const x of [1,19]) wall(navy,x*side,-4,.36,.5,5.5);
    canopies.push([side*10,-4,18,.45,5.49,5.07],[side*10,-4,18,.48,5.545,5.455]);
    box(steel,side*10,5.28,-4,18,.42,.45);
    box(tint,side*10,5.5,-4,18,.09,.48);
    sign(details,side<0?'01    /    BẮN BIA':'02    /    SÁT THƯƠNG',tint,side*6.85,4.68,-3.74,6.8,1.05);
    for(let x=2;x<19;x+=2) {
      box(steel,x*side,5.48,-4,.095,.44,.39);
      box(steel,x*side,5.68,-4,2.06,.095,.39);
    }
    for(const x of [1,19]) {
      box(tint,x*side,1,-3.74,.24,1.95,.025);
      box(white,x*side,2.2,-3.74,.24,.19,.025);
    }
    for(const x of [1,19]) box(tint,side*x,.004,-8,.12,.008,36);
    for(let i=0;i<9;i++) {
      box(white,side*(1.15+i*2.15),.005,10,.93,.01,.17);
      box(tint,side*(1.15+i*2.15),.005,10.24,.93,.01,.085);
    }
    for(let m=5;m<=35;m+=5) {
      const z=10-m;
      box(0xc5cdc4,side*10,.002,z,17.86,.004,.052);
      for(const x of [2.5,6,10,14]) box(white,x*side,.005,z,.075,.01,.42);
      box(tint,side*18.4,.004,z,1,.009,.22);
      if(side===1) {
        wall(navy,17.7,z,1.3,.25,.66);
        sign(details,m+' m',blue,17.7,.36,z+.127,1.26,.48);
      }
    }
    for(let i=0;i<3;i++) {
      const x=side*(21.67-i*.17),z=-16+13*i,h=2.7+i%2;
      wall(i%2?0xb05c3c:0x285566,x,z,3,7,h);
      for(let j=-3;j<=3;j+=.5) box(steel,x-side*1.5,h/2,z+j,.08,h,.085);
      box(navy,x,h,z,3.1,.16,7.1);
    }
    // Short cover and parallel faces for wall-mounted gadgets.
    wall(steel,side*7,19,1,8,3.2);
    wall(0x376677,side*13,22,3,4,2.6);
    wall(navy,side*3,23,2.8,1.45,1.15);
    box(orange,side*7,3.17,19,1.02,.12,8.04);
    box(blue,side*3,1.15,23,2.82,.06,1.47);
    for(let j=0;j<5;j++) box(white,side*(2+j*1.1),.006,14,.64,.012,.12);
  }
  wall(0x405860,0,-17,.5,18,3.2);
  box(white,0,3.19,-17,.54,.12,18.04);
  sign(details,'03    /    KỸ NĂNG',orange,0,4.2,26.72,9,1.3,true);
  for(const [color,geos] of batches) {
    const mesh=new T.Mesh(mergeGeometries(geos),new T.MeshStandardMaterial({color}));
    mesh.castShadow=mesh.receiveShadow=true;
    architecture.add(mesh);
  }
  const targets=[[-3,1],[-7,-4],[-13,-7],[-2.7,-14],[-6.9,-21]].map(([x,z])=>bullseye(x,z));
  const dummies=[[3,4],[6,0],[12,-5],[4,-10],[10,-20],[-4.4,20],[8.7,18]].map(([x,z],i)=>mannequin(x,z,i));
  for(const p of dummies) if(p.z>10) p.group.rotation.y=0;
  const ally=mannequin(2.5,14,1);
  ally.team=0;ally.group.rotation.y=0;
  for(const m of ally.group.children) if(m.material.color.getHex()===orange) m.material.color.setHex(0x54fcb0);
  ally.label=sign(details,'ĐỒNG ĐỘI',0x54fcb0,ally.x,2.13,ally.z,1.46,.34,true);
  dummies.push(ally);
  for(const p of dummies) for(const zone of ['head','body','legs']) {
    const parts=p.group.children.filter(m=>m.userData.zone===zone);
    batch(p.group,parts).userData={zone,dummy:p};
  }
  world.add(...targets,...dummies.map(p=>p.group));
  const layout={bounds,walls,canopies,targets:[...targets,...dummies.filter(p=>p.team).map(p=>p.group)]};
  return {architecture,layout,dummies,targets};
}
