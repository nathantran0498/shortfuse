import * as T from 'three';
import {paint,scenery} from './scenario-scenery.js';
import {layout,doors,stations,spawners} from './dock-layout.js';
import {pickupOutline} from '../../effects/pickup-outline.js';
import {harbour} from './dock-harbour.js';

const steel=0x26394b,edge=0x506279,black=0x0d1a26,gold=0xf6ad39,red=0xbe4929,
  white=0xc8d6d9,aqua=0x78f2ff,amber=0xffb557,green=0x4bf6c1,pi=Math.PI;
const lamps=[[-13,-15],[0,-20],[14,-12],[-14,5],[14,5],[3,12],[-29,-21],[-18,-6],[-32,7],
  [-19,15],[-29,24],[-9,16],[7,21],[17,25],[31,14],[19,9],[32,1],[18,-7],[32,-20],[23,-26]];
const cargo=layout.walls.filter(b=>!['locked','door'].includes(b[5]));

function concrete(random){
  return paint(2048,2048,(c,w,h)=>{
    c.scale(w/68,h/56);c.translate(34,28);
    c.fillStyle='#142331';c.fillRect(-34,-28,68,56);
    for(let x=-34;x<34;x+=4)for(let z=-28;z<28;z+=4){
      c.fillStyle='hsl(209 26% '+(21+random()*5)+'%)';c.fillRect(x,z,3.97,3.97);
      c.strokeStyle='#a4c2cc29';c.lineWidth=.022;c.strokeRect(x+.04,z+.04,3.89,3.89);
    }
    for(const [x,z,a,b] of [[0,-4,29,34],[-25,-2,14,46],[7,21,49,9],[25,-8,14,36]]){
      c.strokeStyle='#b79144';c.lineWidth=.12;c.strokeRect(x-a/2,z-b/2,a,b);
      c.save();c.setLineDash([.36,.24]);c.lineWidth=.085;c.strokeStyle='#fff1bd99';
      c.strokeRect(x-a/2+.25,z-b/2+.25,a-.5,b-.5);c.restore();
    }
    // Tyre tracks, drain gratings, lane numbers and hazard paint are baked.
    for(const [x,z,l,rot] of [[0,1,44,0],[-23,0,54,0],[7,21,47,pi/2],[25,0,54,0]]){
      c.save();c.translate(x,z);c.rotate(rot);
      for(const v of [-1,1]){
        c.fillStyle='#0b141f31';
        for(let j=0;j<5;j++)c.fillRect(v*1.17+j*.095,-l/2,.07,l);
      }
      c.fillStyle='#b3cad669';
      for(let i=-l/2;i<l/2;i+=2.35)c.fillRect(-.05,i,.1,.95);
      c.restore();
    }
    for(const [x,z,rot,num] of [[0,-4,0,'07'],[-25,-9,-pi/2,'02'],[1,22,pi/2,'03'],[25,3,0,'04']]){
      c.save();c.translate(x,z);c.rotate(rot);
      c.textAlign='center';c.fillStyle='#dddad195';c.font='900 3.5px sans-serif';c.fillText(num,0,1.25);
      for(const side of [-1,1])for(let j=0;j<25;j++){
        c.fillStyle=j%2?'#b39348':'#152534';c.fillRect(-2.5+j*.2,side*2,.2,.24);
      }
      c.restore();
    }
    for(const [x,z,a,b,,kind] of cargo){
      c.fillStyle='#0408114d';c.fillRect(x-a/2-.65,z-b/2+.15,a+.3,b+.95);
      for(let j=1;j<=6;j++){
        c.fillStyle='#00091924';c.fillRect(x-a/2-j*.09,z-b/2-j*.09,a+j*.18,b+j*.18);
      }
      if(kind)continue;
      c.strokeStyle='#e3c2849c';c.lineWidth=.08;c.strokeRect(x-a/2-.27,z-b/2-.27,a+.54,b+.54);
    }
    for(const {box:[x,z,a,b]} of doors){
      c.save();c.translate(x,z);if(a<b)c.rotate(pi/2);
      for(let j=-3;j<3;j+=.5){
        c.fillStyle='#e0a448';c.beginPath();c.moveTo(j-.25,-1.4);c.lineTo(j,-1.4);c.lineTo(j+.5,1.4);c.lineTo(j+.25,1.4);c.fill();
      }
      c.restore();
    }
    // Recessed service hatches mark the entrances used by the infected.
    for(const [x,z] of spawners.flat()){
      c.fillStyle='#101d29';c.fillRect(x-.9,z-.85,1.8,1.7);
      c.strokeStyle='#7a8388';c.lineWidth=.065;c.strokeRect(x-.9,z-.85,1.8,1.7);
      c.fillStyle='#435262';
      for(let j=-4;j<=4;j++)c.fillRect(x-.84,z+j*.17,1.68,.065);
      for(const j of [-1,1]){
        c.fillStyle='#e99046';c.fillRect(x+j*.88-.041,z-.34,.082,.68);
      }
    }
    for(let j=0;j<58000;j++){
      c.fillStyle=j%3?'#00111d27':'#c1dcff17';
      c.fillRect(random()*68-34,random()*56-28,.025+random()*.13,.03+random()**5*.43);
    }
    for(const [i,[x,z]] of lamps.entries()){
      const grad=c.createRadialGradient(x,z,0,x,z,7.8);
      const rgb=i%3===0?'255,156,65':'99,205,255';
      for(const [r,a] of [[0,.51],[.36,.22],[1,0]])grad.addColorStop(r,'rgba('+rgb+','+a+')');
      c.fillStyle=grad;c.fillRect(x-8,z-8,16,16);
    }
  });
}

function container(b,x,z,w,d,h,color,number){
  const {box,sign}=b,rot=w<d?pi/2:0,len=Math.max(w,d),width=Math.min(w,d);
  function piece(u,y,v,l,a,t,tint){
    box(x+(rot?v:u),y,z+(rot?-u:v),l,a,t,tint,rot);
  }
  piece(0,h/2,0,len-.08,h-.13,width-.14,color);
  for(const s of [-1,1]){
    for(let u=-len/2+.25;u<len/2-.18;u+=.35)piece(u,h/2,s*(width/2-.055),.12,h-.27,.092,color);
    for(const y of [.1,h-.1])piece(0,y,s*(width/2-.07),len,.19,.14,steel);
    for(const j of [-1,1]){
      piece(j*(len/2-.07),h/2,s*(width/2-.08),.15,h,.16,edge);
      piece(s*(len/2-.04),h/2,j*width*.3,.08,h-.27,.068,white);
      piece(s*(len/2-.03),1.06,j*width*.3,.08,.08,.34,steel);
      piece(j*(len/2-.28),h-.36,s*width/2,.21,.26,.022,gold);
    }
    piece(s*len*.25,.52,s*width/2,.45,.19,.024,white);
  }
  for(let u=-len/2+.3;u<len/2;u+=.44)piece(u,h-.05,0,.15,.1,width-.32,color);
  if(len>=5)sign(x+(rot?width/2+.02:0),h*.62,z+(rot?0:width/2+.02),rot,2.46,.57,'SF / '+number,'#183041','#d6e1d9');
}
function machinery(b){
  const {box,cylinder,sign,light}=b;
  // Dispatch desk, receivers, displays and aerial.
  box(-10,3.76,-19,8.4,.32,6.6,steel);
  box(-10,3.35,-15.92,7,.09,.1,aqua,0,0,true);
  sign(-10,4.12,-15.67,0,5.1,1.01,'01   RADIO','#0e4156','#bbfff1');
  box(-10,.61,-21.15,3.5,1.22,1,edge);
  for(let j=-1;j<=1;j++){
    box(-10+j,1.61,-21.27,.92,.62,.16,black);
    box(-10+j,1.61,-21.18,.83,.49,.03,0x147f91,0,0,true);
    for(let i=0;i<9;i++)box(-10+j+(i-4)*.078,1.61,-21.15,.044,.04+.3*Math.abs(Math.cos(i*2+j)),.025,aqua,0,0,true);
    box(-10+j,1.27,-20.87,.77,.1,.32,black);
  }
  cylinder(-12,6.1,-19,.06,4.8,white);
  for(let i=0;i<4;i++)box(-12,6+i*.61,-19,2-i*.36,.055,.09,steel);
  light(-12,8.5,-19,0xff4021,1.8);light(-10,2,-20.84,aqua,3);
  // Diesel power pack, horizontal air intakes and exhaust stacks.
  box(-21,1.18,12,5,2.36,3,gold);
  for(let i=0;i<2;i++){
    const x=-22.83+i*3.66;
    cylinder(x,3.1,12.8,.17,1.55,edge);
    cylinder(x,3.85,12.8,.25,.21,black);
    box(x,1.2,10.47,1.03,1.92,.1,black);
    for(let j=0;j<11;j++)box(x,.42+j*.15,10.4,.96,.05,.12,edge);
    sign(x,1.93,10.32,pi,1.05,.38,i?'A':'B','#172c3c','#ffda8a');
    box(x,1.05,10.31,.38,1.23,.07,black);
  }
  for(const y of [.15,2.36])box(-21,y,12,5.05,.3,3.07,steel);
  box(-21,1.04,10.4,2.05,1.42,.25,steel);
  for(let i=-1;i<=1;i++)cylinder(-21+i*.54,1.31,10.26,.19,.06,white,pi/2);
  sign(-21,2.03,10.36,pi,2.45,.46,'GEN   /   02','#152937','#ffd275');
  // Winch and signal tower.
  box(18.5,.62,16,2,1.24,1.4,steel);
  box(18.5,1.28,16,2,.16,1.46,gold);
  for(const x of [18,19]){
    cylinder(x,1.51,16,.05,.4,edge);
    cylinder(x,1.73,16,.13,.13,red);
  }
  sign(18.5,.86,16.71,0,1.72,.43,'WINCH','#802f18','#ffe9a1');
  for(const [y,r,h,tint,top] of [[.3,1.1,.6,edge],[1.18,.87,1.3,red,.63],[2.2,.63,.84,white,.5],[3,.5,1,red,.42],[3.55,1,.16,steel],[4,.65,.84,0x6d97a4],[4.55,.86,.35,red,.17]]){
    cylinder(25,y,-11,r,h,tint,0,0,false,top);
  }
  for(let i=0;i<8;i++)cylinder(25+.69*Math.cos(i*pi/4),4,-11+.69*Math.sin(i*pi/4),.037,.85,steel);
  box(25,1.24,-10.14,.84,.95,.35,black);
  sign(25,1.44,-9.956,0,.79,.23,'LIGHT','#1c4353','#ddf3ff');
}

function bulkhead(b,[x,z,w,d,h,kind]){
  const {box}=b,rot=w<d?pi/2:0,l=Math.max(w,d),depth=Math.min(w,d);
  box(x,h/2,z,w,h,d,kind==='cabin'?0x205167:0x314758);
  for(let i=-l/2+.15;i<l/2;i+=2.8)box(x+(rot?0:i),h/2,z+(rot?-i:0),.15,h,depth+.1,steel,rot);
  for(const y of [.21,h-.18])box(x,y,z,l,.35,depth+.13,black,rot);
  box(x,h*.74,z,l,.16,depth+.1,kind==='cabin'?aqua:gold,rot);
  if(h>=5)for(let i=-l/2+.46;i<l/2-.35;i+=1.2){
    box(x+(rot?0:i),h-.91,z+(rot?-i:0),.91,.61,depth+.036,0x34586c,rot,0,true);
  }
}
function movingParts(scene,b){
  const parts=[];
  function group(draw){
    const obj=new T.Group();scene.add(obj);
    const sub=scenery(obj);draw(sub);sub.finish();return obj;
  }
  for(const {box:[x,z,w,d,h],wave,name} of doors){
    const rot=w<d?pi/2:0,len=Math.max(w,d);
    const labels=[];
    const door=group(sub=>{
      if(wave===3){
        container(sub,x,z,w,d,h,red,'0704');
        for(const dx of [-4,4])sub.box(x+dx,1,z+1.36,.28,1.92,.11,gold);
      }else{
        sub.box(x,h/2,z,w,h,d,edge);
        for(let i=.26;i<h;i+=.38)sub.box(x,i,z,len,.08,.65,steel,rot);
        for(let j=-5;j<=5;j++)sub.box(x+(rot?0:j*.51),.42,z-(rot?j*.51:0),.24,.84,.7,gold,rot,-.39);
        for(const side of [-1,1])labels.push(sub.sign(x+(rot?side*.37:0),2.65,z+(rot?0:side*.37),rot+(side<0?pi:0),3.78,.82,'LOCKED','#81271c','#ffd6ab'));
      }
    });
    if(wave<3)b.box(x,5.55,z,len+.57,1.1,1.05,steel,rot);
    for(const side of [-1,1]){
      b.sign(x+(rot?side*.56:0),5.52,z+(rot?0:side*.56),rot+(side<0?pi:0),4.66,.85,name,'#102437','#ffe5aa');
    }
    const signal=new T.Mesh(new T.BoxGeometry(len,.11,1.12),new T.MeshBasicMaterial());
    signal.position.set(x,4.98,z);signal.rotation.y=rot;scene.add(signal);
    parts.push({door,wave,signal,labels});
  }
  const cans=[stations.fuelA,stations.fuelB].map(()=>{
    const obj=group(({box,cylinder})=>{
      box(0,.4,0,.52,.8,.34,gold);
      for(const s of [-1,1])box(s*.14,.84,0,.06,.19,.15,steel);
      cylinder(-.19,.82,0,.078,.135,red);
      box(0,.94,0,.34,.064,.16,steel);
    });
    // Keep the stamped X out of the outline so it never gets an internal rim.
    const pulse=pickupOutline(obj.children[0]);
    obj.add(group(({box})=>{
      for(const s of [-1,1])box(0,.39,0,.65,.064,.361,red,0,s*.89);
    }));
    return {obj,pulse};
  });
  const gauges=[stations.tankA,stations.tankB].map(port=>{
    const mesh=new T.Mesh(new T.BoxGeometry(.29,1,.05),new T.MeshBasicMaterial());
    mesh.position.set(port.x,.5,10.24);scene.add(mesh);
    return mesh;
  });
  const led=new T.Mesh(new T.BoxGeometry(1.55,.13,.15),new T.MeshBasicMaterial());
  led.position.set(-21,.83,10.23);scene.add(led);
  const glow=b.light(25,4,-11,amber,6);
  const shaft=new T.Mesh(new T.ConeGeometry(3.8,37,30,1,true).rotateX(-pi/2).translate(0,0,18.5),
    new T.MeshBasicMaterial({color:0xffde93,transparent:true,opacity:.105,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}));
  shaft.position.set(25,4,-11);scene.add(shaft);
  const beacon=new T.Mesh(new T.CylinderGeometry(.673,.673,.72,16),new T.MeshBasicMaterial());
  beacon.position.copy(shaft.position);scene.add(beacon);
  const pins=[-4,4].map(dx=>b.light(25+dx,1,11.5,amber,2));
  const winchLEDs=Array.from({length:10},(_,i)=>{
    const led=new T.Mesh(new T.BoxGeometry(.68,.17,.05),new T.MeshBasicMaterial());
    led.position.set(21.4+i*.8,4.26,10.43);scene.add(led);return led;
  });
  const powered=[[-21,2.1,10.11],[18.5,1.4,16.64],[24,5.1,10]].map(([x,y,z])=>b.light(x,y,z,green,2.2));
  return (time,m)=>{
    const wave=m?.wave??0;
    for(const p of parts){
      const open=wave>=p.wave;
      // Raised shutters roll behind their fascia. The suspended container
      // remains visible above the pier, matching the overhead collision.
      p.door.position.y=open?5:0;
      for(const label of p.labels)label.visible=!open;
      p.signal.visible=p.wave!==3;
      p.signal.material.color.set(open?green:0xff553a);
    }
    for(const [i,{obj,pulse}] of cans.entries()){
      const can=m?.cans[i];
      const gauge=gauges[i];
      const fraction=wave>1?1:wave===1?can.filled/can.port.seconds:0;
      gauge.scale.y=1.12*fraction;gauge.visible=fraction>0;
      gauge.position.y=.49+gauge.scale.y/2;
      gauge.material.color.set(fraction===1?green:can?.filling?amber:gold);
      obj.visible=wave===1&&!can.connected&&!can.owner;
      if(obj.visible){
        obj.position.set(can.x,0,can.z);
        pulse(time);
      }
      pins[i].visible=wave===2&&m.pins.has(i?stations.pinB:stations.pinA);
    }
    for(const [i,led] of winchLEDs.entries()){
      const lit=wave>2||wave===2&&m.elapsed/m.duration*10>=i+1;
      led.material.color.set(lit?green:0x425363);
    }
    const on=wave>1||wave===1&&m.done;
    led.material.color.set(on?green:0xff6243);
    powered.forEach(o=>o.visible=on);
    shaft.visible=glow.visible=wave===3&&m.active&&m.device.hp>0;
    shaft.rotation.y=pi+.88*Math.sin(time*.8);
    beacon.material.color.set(shaft.visible?0xfff5c7:0x263d51);
  };
}
export function yard(scene){
  let seed=147;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  scene.background=new T.Color(0x091729);scene.fog=new T.FogExp2(0x18344e,.012);
  nightSky(scene);
  const moon=new T.DirectionalLight(0x9dccff,1.86);moon.position.set(10,17,-20);
  const fill=new T.DirectionalLight(0xffdebc,1.05);fill.position.set(-3,8,14);
  scene.add(moon,fill,new T.HemisphereLight(0xa3cbff,0x937f77,1.27));
  const [halfW,halfD]=layout.bounds;
  const ground=new T.Mesh(new T.PlaneGeometry(2*halfW,2*halfD),new T.MeshBasicMaterial({map:concrete(random)}));
  ground.rotation.x=-pi/2;scene.add(ground);
  const b=scenery(scene);
  for(const [i,wall] of cargo.entries()){
    const [x,z,w,d,h,kind]=wall;
    if(kind==='partition'||kind==='cabin')bulkhead(b,wall);
    if(!kind)container(b,x,z,w,d,h,[0x157389,red,0x355982,0x258481,0x467080,0x9d6130][i%6],700+i);
  }
  machinery(b);
  const move=movingParts(scene,b);
  const sail=harbour(scene,b,random);
  for(const [i,[x,z]] of lamps.entries()){
    // All poles sit outside the walking area or on the roofline.
    const tint=i%3?aqua:amber;
    b.box(x,6.65,z,.99,.14,.23,steel);
    b.box(x,6.55,z,.94,.08,.23,tint,0,0,true);
    b.light(x,6.46,z,tint,3.6);
    const onWall=Math.abs(z-14)<Math.min(28-Math.abs(z),34-Math.abs(x))&&x>-5&&x<16;
    const dx=onWall?0:(34-Math.abs(x)<28-Math.abs(z)?Math.sign(x)*(34.3-Math.abs(x)):0);
    const dz=onWall?14-z:dx?0:Math.sign(z||1)*(28.3-Math.abs(z));
    b.box(x+dx/2,6.76,z+dz/2,Math.abs(dx)+.12,.14,Math.abs(dz)+.12,steel);
    b.box(x+dx,3.4,z+dz,.17,6.8,.17,steel);
  }
  b.finish();
  const tick=(time,rail,uv,hive,m)=>{move(time,m);sail(time,m);};
  tick.waterShot=sail.waterShot;return tick;
}
export function nightSky(scene){
  const sky=new T.Mesh(new T.SphereGeometry(86,44,26),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:'varying vec3 v;void main(){ v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 v;
      float hash(vec2 p){
        vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float noise(vec2 x){
        vec2 i=floor(x),u=fract(x);u=u*u*(3.-2.*u);
        return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),u.x),u.y);
      }
      void main(){
        vec3 p=normalize(v);
        vec2 uv=p.xz/max(.25,p.y+.18);
        float cloud=noise(uv*3.)*.55+noise(uv*8.)*.29+noise(uv*20.)*.16;
        vec3 col=mix(vec3(.145,.255,.38),vec3(.011,.029,.087),smoothstep(.04,.69,p.y));
        col+=vec3(.055,.092,.14)*smoothstep(.45,.78,cloud);
        vec2 grid=uv*98.;
        col+=step(.984,hash(floor(grid)))*(1.-smoothstep(.02,.165,length(fract(grid)-.5)))*vec3(.54,.66,.81);
        float a=length(p-normalize(vec3(.62,.535,-1.)));
        col+=vec3(.32,.51,.68)*(exp(-7.*a)*.58+exp(-26.*a));
        col=mix(col,vec3(.81,.92,1.)-noise(uv*50.)*.087,1.-smoothstep(.046,.048,a));
        gl_FragColor=vec4(col,1.);
      }`
  }));sky.renderOrder=-1;sky.onBeforeRender=(_,s,c)=>{sky.position.copy(c.position);sky.updateMatrixWorld();};scene.add(sky);
}
