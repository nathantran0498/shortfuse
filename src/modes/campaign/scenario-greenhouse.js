import {greenhouseView} from './greenhouse-view.js';
import * as T from 'three';
import {paint,scenery} from './scenario-scenery.js';
import {nightSky} from './scenario-yard.js';
import {uv} from './scenario-stages.js';

const tau=Math.PI*2;
function paving(stage,rnd){
  return paint(2048,2048,(c,size)=>{
    c.scale(size/44,size/44);c.translate(22,22);
    c.fillStyle='#162635';c.fillRect(-22,-22,44,44);
    for(let i=-22;i<22;i+=2)for(let j=-22;j<22;j+=2){
      c.fillStyle=['#304450','#2a414c','#2c404a','#2c434b'][Math.floor(rnd()*4)];
      c.fillRect(i+.018,j+.018,1.964,1.964);
      c.fillStyle='#68818670';c.fillRect(i+.02,j+.02,1.96,.018);
      for(const x of [.1,1.9])for(const z of [.1,1.9]){
        c.fillStyle='#12212c';c.fillRect(i+x-.02,j+z-.02,.04,.04);
      }
    }
    for(const k of [-1,1]){
      c.fillStyle='#91dacdad';c.fillRect(k*2.23,-21,.07,33);
      c.fillStyle='#0d202c';c.fillRect(k*2.5-.13,-21,.26,33);
      for(let j=-21;j<12;j+=.13){c.fillStyle='#79969770';c.fillRect(k*2.5-.13,j,.26,.05);}
      for(let j=-21;j<21;j+=.84){c.fillStyle='#fcbe5db3';c.fillRect(j,k*3.98,.39,.075);}
    }
    c.textAlign='center';c.font='900 .83px sans-serif';c.fillStyle='#daeae8b0';
    for(const z of [-13,-3,11])c.fillText(stage.name,0,z,4);
    for(const [x,z,w,d] of stage.layout.walls){
      c.shadowColor='#021124';c.shadowBlur=42;c.shadowOffsetY=14;
      c.fillStyle='#0a1927';c.fillRect(x-w/2,z-d/2,w,d);c.fillRect(x-w/2,z-d/2,w,d);
      c.shadowBlur=c.shadowOffsetY=0;
      c.strokeStyle='#8ad4c8a0';c.lineWidth=.05;c.strokeRect(x-w/2-.25,z-d/2-.25,w+.5,d+.5);
    }
    c.globalCompositeOperation='lighter';
    function pool(x,z,w,d,rgb){
      c.save();c.translate(x,z);c.scale(w,d);
      const g=c.createRadialGradient(0,0,0,0,0,1);
      g.addColorStop(0,rgb);g.addColorStop(1,'#0000');c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
    }
    for(const [x,z] of stage.gates)pool(x,z,4.7,4.7,'#fc542077');
    for(const [x,z,w,d,,type] of stage.layout.walls){
      pool(x,z,w*.5+2.7,d*.5+2.7,type==='bed'?'#ff548030':'#21dbce46');
    }
    for(const {x,z} of uv.pads)pool(x,z,4,4,'#7938ee63');
    pool(0,-1,4,17,'#1c5f9155');
    c.globalCompositeOperation='source-over';
    for(let i=0;i<75000;i++){
      c.fillStyle=i%2?'#06151726':'#d8ffff12';c.fillRect(rnd()*44-22,rnd()*44-22,.028+rnd()*.06,.026);
    }
    for(let i=0;i<1250;i++){
      const [x,z,w,d]=stage.layout.walls[i%stage.layout.walls.length];
      c.fillStyle=i%4?'#75b28850':'#ea8e855a';
      c.beginPath();c.ellipse(x+(w+3)*(rnd()-.5),z+(d+3)*(rnd()-.5),.032,.11,rnd()*tau,0,tau);c.fill();
    }
  });
}

// Each plant is made of curved, folded leaf blades with a raised centre vein.
// The full conservatory, including the exterior canopy, shares one draw call.
function garden(scene,rnd){
  const points=[],colors=[],indices=[];
  function rosette(x,y,z,r,bloom=false){
    const count=bloom?10:14;
    const root=new T.Color(bloom?0x9c115f:0x082737);
    for(let i=0;i<count;i++){
      const angle=i*2.4+rnd()*.33,u=Math.cos(angle),v=Math.sin(angle);
      const l=r*(.62+rnd()*.46),h=l*(.49+i/count*.98);
      const tip=new T.Color(bloom?(i%2?0xff8369:0xfe5795):(i%3?0x36bc96:0x6bb765));
      const first=points.length/3;
      for(let j=0;j<=6;j++){
        const t=j/6,reach=l*t*(1.05-i/count*.61),w=l*(bloom?.21:.15)*Math.sin(Math.PI*t);
        const rise=h*t+(bloom?-.22:.41)*l*Math.sin(Math.PI*t);
        for(const k of [-1,0,1]){
          points.push(x+reach*u+w*k*v,y+rise+(k?0:w*.44),z+reach*v-w*k*u);
          const color=root.clone().lerp(tip,t).multiplyScalar((k===1?.59:1)*(bloom?1.28:.78));
          colors.push(color.r,color.g,color.b);
        }
        if(j)for(let m=0;m<2;m++){
          const a=first+3*j+m;
          indices.push(a-3,a-2,a,a,a-2,a+1);
        }
      }
    }
  }
  function finish(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);
    scene.add(new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})));
  }
  return {rosette,finish};
}

export function pad(scene,p,i){
  const r=uv.radius,group=new T.Group();
  group.position.set(p.x,.012,p.z);group.rotation.x=-Math.PI/2;scene.add(group);
  const map=paint(512,512,c=>{
    c.translate(256,256);c.fillStyle='#112033';c.fillRect(-256,-256,512,512);
    c.strokeStyle='#9579df';c.lineWidth=3;
    for(const rad of [147,154,222,248]){c.beginPath();c.arc(0,0,rad,0,tau);c.stroke();}
    c.fillStyle='#eee8ff';c.textAlign='center';c.font='900 108px sans-serif';c.fillText(i?'B':'A',0,70);
    c.font='900 44px sans-serif';c.fillText('UV',0,-41);
    for(let j=0;j<60;j++){
      c.fillStyle=j%5?'#706293':'#b5acff';c.fillRect(-3,-216,6,j%5?21:49);c.rotate(tau/60);
    }
  });
  const face=new T.Mesh(new T.CircleGeometry(r,72),new T.MeshBasicMaterial({map}));
  group.add(face);
  function ring(a,b,y,color){
    const m=new T.Mesh(new T.RingGeometry(a,b,96),new T.MeshBasicMaterial({color,side:T.DoubleSide}));
    m.position.z=y;group.add(m);return m;
  }
  const rim=ring(r-.076,r,.013,0xaf84ff),fill=ring(r-.215,r-.11,.014,0xf6ffff);
  const wave=ring(.972,1,.04,0x7dbbff);
  wave.material.transparent=true;wave.material.depthWrite=false;wave.material.blending=T.AdditiveBlending;
  const column=new T.Mesh(new T.CylinderGeometry(r,r,.8,64,1,true),new T.MeshBasicMaterial({
    map:paint(8,64,c=>{
      const g=c.createLinearGradient(0,0,0,64);g.addColorStop(0,'#af7fff00');g.addColorStop(1,'#af7fffad');
      c.fillStyle=g;c.fillRect(0,0,8,64);
    }),blending:T.AdditiveBlending,depthWrite:false,transparent:true,side:T.DoubleSide
  }));
  column.rotation.x=Math.PI/2;column.position.z=.4;group.add(column);
  return (time,lamp)=>{
    const ready=lamp?.index===i&&!lamp.cooldown;
    face.material.color.setScalar(ready?1:.32);
    rim.material.color.setHex(ready?0xecdfff:0x594579);
    column.visible=ready;
    column.material.opacity=.74+.24*Math.sin(time*5);
    fill.visible=ready&&lamp.progress>0;
    if(fill.visible)fill.geometry.setDrawRange(0,6*Math.ceil(96*lamp.progress/uv.charge));
    const age=lamp?.active?uv.expose-lamp.active:Infinity;
    wave.visible=age<1.1&&lamp.index===i;
    if(wave.visible){wave.scale.setScalar(r+age*34);wave.material.opacity=1-age/1.1;}
  };
}

export function greenhouse(scene,stage){
  let seed=912;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  scene.background=new T.Color(0x0a182b);scene.fog=new T.FogExp2(0x153346,.021);
  nightSky(scene);
  const key=new T.DirectionalLight(0xbadbff,1.94),fill=new T.DirectionalLight(0xe2fcf5,.87);
  key.position.set(9,17,-20);fill.position.set(-5,9,13);
  scene.add(key,fill,new T.HemisphereLight(0x9ae4ff,0xac807a,1.17));
  const floor=new T.Mesh(new T.PlaneGeometry(44,44),new T.MeshBasicMaterial({map:paving(stage,rnd)}));
  floor.rotation.x=-Math.PI/2;scene.add(floor);
  const {box,sign,light,finish}=scenery(scene),plants=garden(scene,rnd);
  const steel=0x26394b,edge=0x577082,ivory=0xc4dada,cyan=0x66ffe1,reef=0x156967;
  const both=[-1,1];
  for(let i=-22;i<=22;i+=4)box(0,8.32,i,44,.22,.12,steel);
  for(const k of both){
    for(let i=-22;i<=22;i+=4){
      box(i,4.1,k*22.11,.19,8.2,.22,steel);box(k*22.11,4.1,i,.22,8.2,.19,steel);
      if(k===1)box(i,8.32,0,.12,.22,44,steel);
      for(const y of [2,6]){
        box(i,(y-2)/2,k*26,.36,y-1,.36,reef);box(k*26,(y-2)/2,i,.36,y-1,.36,reef);
        plants.rosette(i,y-2,k*(25.7+rnd()*.6),3+rnd()*3.5);
        plants.rosette(k*(25.7+rnd()*.6),y-2,i,3+rnd()*3.5);
      }
    }
    for(const y of [.56,2.9,5.1,7.95]){
      const h=y<1?1.12:.19;
      box(0,y,k*22.11,44,h,.2,steel);box(k*22.11,y,0,.2,h,44,steel);
    }
    for(const i of [-18,-10,-2,6,14]){
      box(i,8.21,k*10,2.7,.055,.15,cyan,0,0,true);
      box(k*10,8.21,i,.15,.055,2.7,cyan,0,0,true);
    }
    box(k*22.1,1.14,0,.15,.05,44,cyan,0,0,true);box(0,1.14,k*22.1,44,.05,.15,cyan,0,0,true);
    for(const x of [-8,8]){
      sign(x,5.6,k*21.91,k<0?0:Math.PI,5.6,1.4,stage.name,'#0b4048','#c7f8ce');
      sign(k*21.91,5.6,x,-k*Math.PI/2,5.6,1.4,stage.name,'#0b4048','#c7f8ce');
    }
  }
  const glass=new T.Mesh(new T.BoxGeometry(44.15,8.26,44.15),new T.MeshBasicMaterial({
    color:0x2b95ba,opacity:.075,transparent:true,side:T.BackSide,depthWrite:false
  }));
  glass.position.y=4.13;scene.add(glass);
  for(const [i,[x,z]] of stage.gates.entries()){
    const a=Math.abs(x)===21?-Math.sign(x)*Math.PI/2:z<0?0:Math.PI;
    const dx=Math.cos(a),dz=-Math.sin(a),gx=x+dz,gz=z-dx;
    box(gx,2.4,gz,5,4.8,.35,steel,a);
    box(gx-dz*.19,1.86,gz+dx*.19,3.75,3.72,.06,0x050e18,a);
    for(const k of both){
      box(gx+dx*k*1.95,1.92,gz+dz*k*1.95,.28,3.84,.52,edge,a);
      box(gx+dx*k*1.9-dz*.3,1.78,gz+dz*k*1.9+dx*.3,.07,3.55,.06,0xff7754,a,0,true);
    }
    box(gx-dz*.23,3.72,gz+dx*.23,3.86,.085,.08,0xff6338,a,0,true);
    light(gx-dz*.46,3.72,gz+dx*.46,0xff5030,3.6);
    sign(gx-dz*.24,4.22,gz+dx*.24,a,2.8,.68,'GATE 0'+(i+1),'#631d29','#fff1ce');
  }
  for(const [x,z,w,d,h,type] of stage.layout.walls){
    const bed=type==='bed',vat=type==='vat',top=bed?.95:h;
    box(x,top/2,z,w-.08,top,d-.08,vat?reef:steel);
    for(const y of [.18,top-.14])box(x,y,z,w,.24,d,edge);
    for(const y of [.31,top-.29])box(x,y,z,w,.045,d,bed?0xf58b8b:cyan,0,0,true);
    for(const k of both)for(const j of both)box(x+k*(w/2-.08),top/2,z+j*(d/2-.08),.18,top,.18,ivory);
    if(bed){
      const dx=w>d?1:0,dz=1-dx;
      for(let j=-2;j<=2;j++){
        const u=x+j*dx,v=z+j*dz;
        plants.rosette(u,.87,v,.86);plants.rosette(u+.24,.88,v-.24,.79);
        plants.rosette(u,1.41,v,.44,true);
      }
      light(x,1.8,z,0xff4077,2.3);
    }else{
      for(const k of both){
        for(const y of [top*.35,top*.62]){
          box(x,y,z+k*(d/2-.02),w-.35,.105,.045,reef);
          box(x+k*(w/2-.02),y,z,.045,.105,d-.35,reef);
        }
        const f=vat?'BIO  /  09':k>0?(x<0?'← UV  A':'UV  B →'):(x<0?'UV  A →':'← UV  B');
        sign(x,top*.51,z+k*(d/2+.022),k>0?0:Math.PI,w*.75,w*.18,f,'#143747','#aaffed');
        sign(x+k*(w/2+.022),top*.51,z,k*Math.PI/2,d*.71,d*.18,stage.name,'#0e5257','#bcffeb');
        if(vat)for(let j=-3;j<=3;j++){
          box(x+j*.32,2.35,z+k*1.54,.045,3.8,.045,cyan,0,0,true);
          box(x+k*1.54,2.35,z+j*.32,.045,3.8,.045,cyan,0,0,true);
        }
      }
      if(vat)light(x,h,z,0x48ffd5,4.2);
    }
  }
  plants.finish();finish();
  const pads=uv.pads.map((p,i)=>pad(scene,p,i));
  const dots=new T.BufferGeometry();
  dots.setAttribute('position',new T.Float32BufferAttribute(Array.from({length:450},(_,i)=>i%3===1?rnd()*6+.5:rnd()*42-21),3));
  const pollen=new T.Points(dots,new T.PointsMaterial({size:.027,color:0xffdf97,opacity:.7,transparent:true,depthWrite:false}));
  scene.add(pollen);
  const view=greenhouseView(scene,light);
  return (time,rail,lamp,hive,mission)=>{
    view(time,mission,lamp);
    for(const update of pads)update(time,lamp);
    pollen.position.set(.42*Math.cos(time*.32),.23*Math.sin(time*.65),.34*Math.sin(time*.4));
  };
}
