import {sphericalBlast} from '../../effects/blast-view.js';
import * as T from '../../../vendor/three.module.min.js';
import {GLTFLoader} from '../../../vendor/GLTFLoader.js';
import {loadModel} from '../../core/game-assets.js';
import {sleeves} from '../../agents/uniforms.js';
import {bindCase} from '../../modes/pvp/case-motion.js';
import {castMotion} from '../../agents/cast-motion.js';
import {synthesize} from '../../audio/weapon-audio.js';
import {metre} from '../../effects/sand.js';
import {fireSensor,throwInterrupter,sensor,interrupter} from '../../agents/coda/coda-motion.js';
import {makeSensor,makeInterrupter} from '../../agents/coda/coda-devices.js';

const V=T.Vector3,up=new V(0,1,0),smooth=T.MathUtils.smoothstep;
const host=document.querySelector('canvas'),ctx=host.getContext('2d',{alpha:false});
const message=document.querySelector('#message');
const mint='#63ffdb',orange='#ff964c',white='#f6fdff';
const release=1.2;
const start=new V(-9.5,1.63,-31.85);
const sensorStart=new V(-7.5,1.45,-30.89);
const shots=['Dò Âm','Ngắt Mạch · Ném xa','Ngắt Mạch · Ném gần','Ngắt Mạch · Bật tường'];
const buttons=[...document.querySelectorAll('[data-case]')];
let audio;
function unlock(){
  audio??=new AudioContext();
  audio.resume();
}
function play(name,gain) {
  if(!audio)return;
  const source=audio.createBufferSource(),volume=audio.createGain();
  const wave=synthesize(name,audio.sampleRate);
  source.buffer=audio.createBuffer(1,wave.length,audio.sampleRate);
  source.buffer.copyToChannel(wave,0);
  volume.gain.value=gain;
  source.connect(volume).connect(audio.destination);source.start();
}

async function init() {
  const renderer=new T.WebGLRenderer({antialias:true,alpha:false});
  renderer.setSize(host.width,host.height,false);
  const world=new T.Scene(),fp=new T.Scene();
  const camera=new T.PerspectiveCamera(60,16/9,.02,150);
  const handCamera=new T.PerspectiveCamera(60,16/9,.015,3);
  world.background=new T.Color(0xafd5ee);
  world.fog=new T.Fog(0xb6d4e6,16,58);
  for(const scene of [world,fp]){
    const key=new T.DirectionalLight(0xffead7,2.3);
    key.position.set(-4,8,-5);
    scene.add(new T.HemisphereLight(0xeaffff,0xc2bfd6,1.75),key);
  }
  const loader=new GLTFLoader();
  const [map,hands]=await Promise.all(['Quay','Hands'].map(n=>loadModel(loader,renderer,n)));
  const layout=map.scene.getObjectByName('Quay').userData;
  const walls=layout.walls.map(([x,z,w,d,h,,y=0])=>new T.Box3(new V(x-w/2,y,z-d/2),new V(x+w/2,y+h,z+d/2)));
  world.add(map.scene);fp.add(hands.scene);
  sleeves(hands.scene,'Coda',1);
  const holder=new T.Group(),rig=bindCase(hands.scene,holder);
  const pulse={...interrupter,kind:'interrupter',age:0,duration:interrupter.sweep+.2,x:0,y:0,z:0};
  const shell=sphericalBlast(pulse);
  world.add(shell);
  const devices=[makeSensor(),makeInterrupter()];
  const grips=devices.map(({root},i)=>{
    const copy=root.clone();
    if(i)copy.position.y=.029;
    copy.userData.gripScale=i?new V(.76,1,.76):new V(1,1,1);
    return copy;
  });
  for(const {root} of devices)world.add(root);
  const shade=new T.Mesh(new T.CircleGeometry(1,40),new T.MeshBasicMaterial({color:0x102036,transparent:true,depthWrite:false}));
  shade.rotation.x=-Math.PI/2;world.add(shade);
  const paths=[fireSensor(sensorStart,new V(8,.08,3.85),walls),
    ...[1,2,3].map(i=>throwInterrupter(start,-Math.PI/2-(i===3?.46:0),0,i===2,walls))];
  const events=paths.map((path,i)=>{
    const sound=[[.13,'lift',.32],[.39,'catch',.38],[release-.11,'swing',.38],[release,'deploy',.37]];
    const cue=(t,name,gain)=>sound.push([release+t,name,gain]);
    if(!i) {
      cue(path.impact,'lock',.62);cue(path.impact+.2,'slide',.4);
      cue(path.ready,'confirm',.5);cue(path.ready+.05,'revealed',.23);
    }else{
      for(const hit of path.hits)cue(hit.time,hit.floor?'ground':'ricochet',Math.min(.85,hit.impact/8));
      cue(path.fuseAt-.47,'countdown',.36);cue(path.fuseAt-.24,'countdown',.46);
      cue(path.fuseAt,'staticOpen',.8);cue(path.fuseAt+.08,'interference',.35);
    }
    return sound.sort((a,b)=>a[0]-b[0]);
  });
  let index=0,clock=0,slow=true,paused=false,previous=-1;
  function timing(i,slowMotion) {
    const path=paths[i],factor=!slowMotion||!i?1:i===3?.33:.5;
    const change=i===3?.19:i?path.hits[0].time-.18:0;
    const real=t=>t<change?t:change+(t-change)/factor;
    const end=i?path.fuseAt:path.ready;
    return {factor,change,real,end,duration:release+real(end)+(i?1.12:1.56)};
  }
  function select(i) {
    index=i;clock=0;previous=-1;paused=false;
    document.querySelector('#play').textContent='Tạm dừng';
    buttons.forEach((b,n)=>b.setAttribute('aria-pressed',n===i));
    holder.clear();holder.add(grips[+!!i]);
    if(i)holder.scale.setScalar(1);
    else holder.scale.set(.62,.53,.62);
    rig.show(true);
  }
  function label(text,x,y,size,color=white,weight=700,align='left') {
    ctx.font=weight+' '+size+'px "Be Vietnam", sans-serif';ctx.fillStyle=color;
    ctx.textAlign=align;ctx.fillText(text,x,y);
  }
  function bar(x,y,w,h,color) {ctx.fillStyle=color;ctx.fillRect(x,y,w,h);}
  function project(v) {
    const p=v.clone().project(camera);
    return [(p.x+1)*640,(1-p.y)*360,p.z];
  }
  function trace(points,c,width,alpha) {
    ctx.save();ctx.globalAlpha=alpha;ctx.strokeStyle=c;ctx.lineWidth=width;
    ctx.lineJoin='round';ctx.lineCap='round';ctx.beginPath();
    let started=false;
    for(const p of points) {
      const [x,y,z]=project(p);
      if(z>1||z<0){started=false;continue;}
      if(started)ctx.lineTo(x,y);else ctx.moveTo(x,y);
      started=true;
    }
    ctx.stroke();ctx.restore();
  }
  function wave(point,normal,radius,color,fade) {
    if(fade<=0||radius<.001)return;
    const axis=new V(1,0,0).applyQuaternion(new T.Quaternion().setFromUnitVectors(up,normal));
    const arc=Array.from({length:101},(_,i)=>point.clone().addScaledVector(axis.clone().applyAxisAngle(normal,i*Math.PI/50),radius));
    trace(arc,color,12,fade*.16);trace(arc,color,3,fade);
  }
  function flare(pos,r,col,strength) {
    const [x,y,z]=project(pos);if(z>1||strength<=0)return;
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,col);g.addColorStop(1,col+'00');
    ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=Math.min(1,strength);
    bar(x-r,y-r,2*r,2*r,g);ctx.restore();
  }
  function impacts(hit,age) {
    if(age<0||age>.4)return;
    const {normal,position}=hit;
    for(let j=0;j<16;j++){
      const v=new V(Math.cos(j*4),Math.sin(j*7),Math.sin(2.2*j)).addScaledVector(normal,1.5).multiplyScalar(1.05+.55*Math.cos(j));
      const end=position.clone().addScaledVector(v,age);end.y-=age*age*2;
      trace([end,end.clone().addScaledVector(v,.037)],j%2?orange:white,2.5,1-age/.4);
    }
    flare(position,136,orange,1.1-age*8);
  }
  function view(i,t,info) {
    const path=paths[i],p=info.position;
    const origin=i?start:sensorStart;
    const eye=new V(origin.x-.42,1.64,origin.z),aim=i?start.clone().addScaledVector(new V(Math.cos(i===3?.46:0),-.045,Math.sin(i===3?.46:0)),12):path.mount.clone();
    camera.fov=60;
    if(!i && t>path.impact+.02) {
      const s=smooth(t,path.impact,path.ready+1);
      eye.copy(path.mount).add(new V(-.66+.97*s,.17+.08*Math.cos(t*2),-1.16+.13*Math.sin(t*1.6)));
      camera.fov=33;aim.copy(path.mount).add(new V(-.065,0,-.12));
    }else if(i && t>.15) {
      const last=path.hits.find(h=>h.floor);
      const k=smooth(t,last.time-.36,last.time+.18);
      const side=i===3?1:0;
      eye.copy(p).add(new V(-1.15+1.57*k,1.08+.34*k+side*1.26,-3.9+1.54*k-side*1.24));
      aim.copy(p);aim.y=Math.max(.38,p.y*.75);aim.x-=.41;
      camera.fov=45-6*k;
    }
    camera.position.copy(eye);camera.lookAt(aim);camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  function handsPose(i,t) {
    const kind=i?'grenade':'camera';
    const wind=i?0:.15,gesture=castMotion(kind);
    // Sample the same motion at an absolute time for seeking and slow replays.
    gesture.advance(Math.min(t,release-wind),()=>true);
    if(t>=release-wind){gesture.commit();gesture.advance(t-release+wind,()=>true);}
    const pose=gesture.sample();
    if(i===2){pose.push*=.62;pose.pull*=.5;pose.follow*=.5;}
    rig.device(kind,pose);
  }
  function paint(i,time,slowMotion) {
    const {factor,change,real,end,duration}=timing(i,slowMotion);
    const elapsed=time-release,scaled=elapsed>change && elapsed<real(end) && factor<1;
    const t=elapsed<=change?elapsed:elapsed<real(end)?change+(elapsed-change)*factor:end+elapsed-real(end);
    const path=paths[i],s=path.sample(Math.max(0,t));
    const was=previous;
    for(const [at,name,gain] of events[i])if(at>was && at<=release+t)play(name,gain);
    previous=release+t;
    view(i,t,s);
    const handView=t<=(i?.15:path.impact+.02);
    const device=devices[+!!i],root=device.root;
    devices[+!i].root.visible=false;
    root.visible=t>=0 && (!i||t<path.fuseAt);
    root.position.copy(s.position);
    if(i) {
      root.rotation.set(s.angle,.44*s.angle,.22+.63*s.angle,'YXZ');
      device.animate(t-path.fuseAt+interrupter.fuse);
      shade.position.set(s.position.x,.015,s.position.z);
      shade.scale.setScalar(.115+.12*s.position.y);
      shade.material.opacity=.54/(1+2*s.position.y);
    }else{
      const face=path.normal.clone();
      if(s.age<0)face.lerp(sensorStart.clone().sub(path.mount).normalize(),smooth(-s.age,0,.11)).normalize();
      root.quaternion.setFromUnitVectors(up,face);root.rotateY(13*Math.min(0,s.age));
      device.animate(s.age,s.arm,s.active);
    }
    // Ease out of the live wrist position over the first few centimetres.
    if(t>=0&&t<.07) {
      handsPose(i,release-.001);
      const wrist=holder.getWorldPosition(new V()).applyMatrix4(camera.matrixWorld);
      root.position.lerp(wrist,1-smooth(t,0,.07));
    }
    pulse.age=t-end;
    shell.visible=!!i && pulse.age>=0 && pulse.age<pulse.duration;
    if(shell.visible) {
      shell.position.copy(s.position);
      shell.userData.sample();
    }
    shade.visible=!!i&&root.visible;
    renderer.autoClear=true;renderer.render(world,camera);
    if(handView){
      handsPose(i,time);
      renderer.autoClear=false;renderer.clearDepth();renderer.render(fp,handCamera);
    }
    ctx.drawImage(renderer.domElement,0,0);
    let note='',state='',progress=0;
    if(!i) {
      const age=t-path.impact;
      if(age<0){
        note='Phóng cảm biến vào tường';state='26 m/s';
        if(t>0)trace([path.sample(Math.max(0,t-.07)).position,s.position],mint,4,.83);
      }else{
        impacts({position:path.mount,normal:path.normal},age);
        if(t<path.ready){
          state='Đang kích hoạt';progress=s.arm;
          note='Bám tường  ·  '+(age.toFixed(2)+' / 1.25 s').replaceAll('.',',');
        }else{
          state='Đang dò âm';progress=1;note='Cảm biến đã sẵn sàng';
          const centre=path.mount.clone().addScaledVector(path.normal,.17);
          for(let k=0;k<3;k++){
            const f=(t-path.ready-.25*k);
            if(f>0)wave(centre,path.normal,.10+.58*f,mint,1-f);
          }
          flare(centre,148,mint,.33+.15*Math.sin(10*t));
        }
      }
    }else{
      const floor=path.hits.find(h=>h.floor);
      const touch=path.hits.filter(h=>h.time<=t).at(-1);
      const age=t-floor.time;
      if(t>.15) {
        const track=path.path.filter(p=>p.time<t&&p.time>Math.min(t,path.fuseAt)-.58).map(v=>v.position);
        track.push(s.position);
        trace(track,mint,9,.19);trace(track,white,2.6,.8);
        for(const h of path.hits)if(h.time<=t) {
          impacts(h,t-h.time);
          const point=h.position.clone().addScaledVector(h.normal,-.094);
          wave(point,h.normal,.12+Math.min(.3,t-h.time),orange,1-(t-h.time)*1.5);
        }
      }
      const speed=(s.speed/metre).toFixed(1).replace('.',',');
      state=t>=end?'Phát xung':speed+' m/s';
      note=i===3?'Ném chéo vào tường':i===2?'Chuột phải   /   50% lực':'Chuột trái   /   Toàn lực';
      if(touch && !touch.floor)note='Bật khỏi tường  ·  Chưa tính giờ';
      if(age>=0){
        const d=Math.hypot(floor.position.x-start.x,floor.position.z-start.z)/metre;
        note='Chạm sàn sau '+d.toFixed(1).replace('.',',')+' m';
        progress=Math.min(1,age/interrupter.fuse);
        if(t>=end)note+='   /   Phát xung sau 0,5 s';
        if(t<end)flare(s.position,55,orange,.45+.27*Math.sin(t*42));
      }
      if(t>=end) {
        flare(s.position,410,mint,1.18-(t-end)*1.94);
      }
    }
    const g=ctx.createLinearGradient(0,535,0,720);
    g.addColorStop(0,'#06172300');g.addColorStop(1,'#031322eb');bar(0,535,1280,185,g);
    bar(38,30,397,87,'#031723ec');bar(38,30,4,87,mint);
    label('CODA     /     '+(i?'C':'E')+'      •      0'+(i+1)+'   /   04',62,61,16,mint,800);
    label(shots[i],61,99,29,white,800);
    if(scaled){
      bar(1000,30,243,45,'#031723ed');
      label('PHÁT CHẬM    × '+String(factor).replace('.',','),1121,59,17,mint,800,'center');
    }
    if(t<0) {
      bar(631,359,6,2,mint);bar(643,359,6,2,mint);bar(639,351,2,6,mint);bar(639,363,2,6,mint);
    }
    label(note,46,650,25);label(state,1235,650,28,mint,800,'right');
    bar(46,679,1189,4,'#91acc077');
    bar(46,679,1189*progress,4,progress===1?mint:orange);
    return duration;
  }

  const speed=document.querySelector('#speed'),toggle=document.querySelector('#play');
  function pause() {paused=!paused;toggle.textContent=paused?'Tiếp tục':'Tạm dừng';}
  toggle.onclick=()=>{unlock();pause();};
  speed.onclick=()=>{unlock();slow=!slow;speed.setAttribute('aria-pressed',slow);select(index);};
  buttons.forEach((b,i)=>b.onclick=()=>{unlock();select(i);});
  host.oncontextmenu=e=>e.preventDefault();
  host.onpointerdown=e=>{unlock();select(e.button===2?2:1);};
  window.addEventListener('keydown',e=>{
    if(e.repeat)return;
    unlock();
    if(e.code==='Space'){e.preventDefault();pause();}
    if(e.code==='KeyE')select(0);
    if(e.code==='KeyC')select(1);
  });
  message.textContent='Bấm E để phóng cảm biến. Nhấp trái để ném xa, nhấp phải để ném gần. Space để tạm dừng.';
  await document.fonts.ready;
  select(0);
  let last=performance.now();
  function animate(now){
    const dt=Math.max(0,Math.min(.1,(now-last)/1000));last=now;
    if(!paused) {
      clock+=dt;
      if(clock>=paint(index,clock,slow))select((index+1)%4);
    }
    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);
}
init().catch(e=>{console.error(e);message.textContent='Không tải được bản thử. Kiểm tra WebGL rồi mở lại trang.';});
