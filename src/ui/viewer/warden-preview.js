import * as T from '../../../vendor/three.module.min.js';
import {metre} from '../../effects/sand.js';
import {wardenView} from '../../agents/warden/warden-view.js';
import {wardenDevice,wardenSpec} from '../../agents/warden/warden-devices.js';
import {skillIcon} from '../agent-symbols.js';

const $=s=>document.querySelector(s),canvas=$('canvas'),slider=$('input');
const scene=new T.Scene(),cam=new T.PerspectiveCamera(34,1,.003,120);
const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
const V=T.Vector3,smooth=T.MathUtils.smoothstep,lerp=T.MathUtils.lerp;
const names={Q:'Thiết Bị Đánh Chặn',C:'Bom Từ Trường',E:'Cổng Từ',X:'Tước Khí Giới'};
const spec=wardenSpec;
const rangeX=spec.X.radius.toLocaleString('vi-VN')+' m';
const info={Q:'Sàn, tường hoặc trần  ·  Tầm đặt 7 m  ·  Đánh chặn trong 8 giây',
  C:'Bán kính 3 m  ·  Trói mục tiêu trong 2,25 giây',
  E:`Tầm đặt 12 m  ·  Cổng rộng tối đa ${spec.E.span} m  ·  Lộ diện 1,5 giây`,
  X:spec.X.hp+' HP  ·  Bán kính '+rangeX+'  ·  Khóa súng chính 8 giây  ·  Lộ diện 2 giây'};
const lengths={Q:10.65,C:4.15,E:5.45,X:8.7};
scene.background=new T.Color(0x121428);
scene.add(new T.HemisphereLight(0xe6ecff,0xaaa6dc,1.74));
function keyLight(pos,color,intensity){
  const light=new T.DirectionalLight(color,intensity);light.position.set(...pos);scene.add(light);
}
keyLight([4,6,4],0xffeadb,2.44);keyLight([-3,2,-4],0xb779ff,4.5);keyLight([-4,1,3],0xa1caff,1.48);
const uniforms={size:{value:1},shadow:{value:0},lit:{value:0},flux:{value:0}};
const stage=new T.Mesh(new T.PlaneGeometry(180,180),new T.ShaderMaterial({
  uniforms,vertexShader:`varying vec2 pt;
  void main(){pt=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 pt;
  uniform float size,shadow,lit,flux;
  float grid(vec2 p){
    vec2 cell=abs(fract(p-.5)-.5)/max(fwidth(p),vec2(.001));
    return 1.-min(min(cell.x,cell.y),1.);
  }
  void main(){
    vec2 v=pt/size;
    float r=length(v),d=length(pt),s=sin(v.x*.77+v.y);
    vec3 c=mix(vec3(.065,.07,.14),vec3(.226,.244,.346),exp(-r*.79));
    c+=vec3(.11,.047,.16)*exp(-length(v-vec2(-.7,1.3))*.91);
    c+=vec3(.037,.048,.069)*(grid(v*2.)+.46*grid(v*8.))*exp(-r*.67);
    c+=vec3(.12,.13,.18)*(1.-smoothstep(.0,.004,abs(r-.88)))*step(.15,fract(atan(v.y,v.x)*1.91+.08));
    c+=vec3(.18,.19,.27)*(1.-smoothstep(.0,.021,abs(r-.831)))*step(.92,fract(atan(v.y,v.x)*15.28));
    c+=vec3(.27,.05,.45)*lit*exp(-d*6.);
    c+=vec3(.29,.08,.41)*exp(-abs(d-flux)*3.)*step(.1,flux);
    c*=1.-shadow*exp(-8.*r*r);
    gl_FragColor=vec4(c,1.);
  }`
}));
stage.rotation.x=-Math.PI/2;scene.add(stage);

function addBlock(parent,w,h,d,x,y,z,colour,glow=false){
  const box=new T.Mesh(new T.BoxGeometry(w,h,d),glow?new T.MeshBasicMaterial({color:colour}):
    new T.MeshStandardMaterial({color:colour,roughness:.5,metalness:.34}));
  box.position.set(x,y,z);parent.add(box);return box;
}
const walls=new T.Group();scene.add(walls);
for(const sign of [-1,1]){
  addBlock(walls,.18,1.63,1.28,sign*1.69,.815,0,0x31384e);
  addBlock(walls,.02,1.51,.025,sign*1.595,.815,.616,0xa794eb,true);
  for(const z of [-.41,.41])addBlock(walls,.025,1.39,.05,sign*1.61,.79,z,0x1c1d2c);
}
const props=[];
const markers=Array.from({length:4},()=>{
  const g=new T.Group();scene.add(g);props.push(g);
  const paint=new T.MeshStandardMaterial({color:0x36394e,metalness:.36,roughness:.4,emissive:0x331219});
  const plate=new T.Mesh(new T.CylinderGeometry(.27,.17,.76,6),paint);
  plate.position.y=1;g.add(plate);
  const head=new T.Mesh(new T.IcosahedronGeometry(.175,1),paint);head.position.y=1.61;g.add(head);
  const stripe=addBlock(g,.33,.06,.18,0,1.61,.088,0xff854b,true);
  const badge=addBlock(g,.14,.14,.18,0,1.11,.16,0xff854b,true);badge.rotation.z=.785;
  addBlock(g,.082,.65,.082,0,.33,0,0x61657a);
  addBlock(g,.56,.06,.56,0,.03,0,0x36384b);
  return (x,z,hit)=>{
    g.visible=true;g.position.set(x,0,z);
    paint.emissive.setHex(hit?0x6d23be:0x32171d);
    stripe.material.color.setHex(hit?0xe7d7ff:0xff854b);badge.material.color.copy(stripe.material.color);
  };
});

const hits=[new V(.54,.29,.31),new V(-.64,.35,.19),new V(.24,.52,.73)]
  .map((to,i)=>({to,at:[2.55,4.69,6.85][i]}));
const shots=hits.map(h=>{
  const obj=new T.Mesh(new T.IcosahedronGeometry(.041,1),new T.MeshStandardMaterial({color:0xff8842,emissive:0xb33813}));
  scene.add(obj);return obj;
});
const targets=[new V(),new V()];
let key,view,model,studio=false,paused=false,time=0,yaw=0,tilt=0,zoom=1;
function status(s){$('#state').textContent=s;}
function draw(t){
  time=t;
  const root=view.root;
  props.forEach(g=>g.visible=false);shots.forEach(s=>s.visible=false);
  walls.visible=false;root.visible=!studio;model.root.visible=studio;
  uniforms.shadow.value=.76;uniforms.lit.value=.29;uniforms.flux.value=0;
  let dist,focus=0,angle=.49,orbit=.45,plane=.29,pan=0;
  const wide=Math.max(1,1.45/cam.aspect);
  if(studio){
    dist=({Q:.74,C:.395,E:.5,X:.83})[key];
    angle=({Q:.39,C:.38,E:.95,X:1.05})[key];
    focus=({Q:.107,C:.069,E:.034,X:.035})[key];
    plane=dist*.39;orbit=t*.37+.5;
    status('Kéo để xoay  ·  Cuộn để thu phóng');
  }else if(key==='Q'){
    const age=t-.48,start=1.87,active=age-start;
    const state=view.update({age,activateAt:start,hits});
    const pull=smooth(t,2.07,2.91)*(1-smooth(t,7.9,9.8));
    root.position.y=.24*(1-smooth(t,.08,.48));
    dist=.76+1.85*pull;plane=.27+pull*.9;
    focus=.113+root.position.y*.88+pull*.11;
    orbit=.46-.14*t+.35*pull;angle=.37+.18*pull;
    hits.forEach(({to,at},i)=>{
      shots[i].visible=age>=at-.53&&age<at;
      shots[i].position.copy(to).multiplyScalar(1+Math.max(0,at-age)*2.4);
    });
    status(age<0?'Đặt thiết bị':state.ended?'Đã tự hủy':state.ready?'Sẵn sàng  ·  Bấm Q lần nữa':state.on?
      'Đã chặn '+state.shots+'/3   ·   '+(spec.Q.duration-active).toFixed(1)+' s':'Đang chuẩn bị');
  }else if(key==='C'){
    const age=t-1.47,p=smooth(t,.66,1.72);
    dist=.404+12.5*p;plane=.15+p*4;
    orbit=.54+.8*t*(1-p)+.19*p*t;angle=.31+p*.59;
    root.position.y=Math.max(0,.08+1.28*Math.sin(Math.PI*smooth(t,.62,1.47)))*(1-smooth(t,1.37,1.47));
    root.rotation.z=-Math.PI*2*smooth(t,.61,1.47);
    focus=.072+root.position.y*(1-.48*p)+p*.11;
    targets[0].set(-1.34-.31*Math.sin(t*2),.47,-.63);
    targets[1].set(1.88,.49,.3+.6*Math.sin(t*2));
    const state=view.update({age,targets});
    if(p>.24)targets.forEach((v,i)=>markers[i](v.x,v.z,state.active));
    status(age<0?'Ném bom':state.active?'Đang trói   ·   '+(spec.C.duration-age).toFixed(2)+' s':'Đã giải phóng');
  }else if(key==='E'){
    const age=t-1.4,triggerAt=1.5,span=3.2;
    const p=smooth(t,.71,1.65);
    walls.visible=true;root.position.y=.79;
    root.rotation.x=Math.PI/2;
    const state=view.update({age,span,triggerAt});
    angle=.24+.09*p;orbit=lerp(1.2,.25*Math.cos(t),p);
    focus=.79;pan=-1.56*(1-p);plane=2.82;dist=.53+p*5.42;
    if(t>1.78)markers[0](.25,-1.7+1.7*smooth(t,1.78,2.9)+.75*smooth(t,2.9,5.1),state.revealed);
    status(age<0?'Đầu phát thứ nhất':!state.linked?'Đang kết nối':age<triggerAt?'Đã nối  ·  Góc nhìn đồng minh':
      state.revealed?'Lộ diện':age<triggerAt+spec.E.delay?'Làm chậm  ·  0,65 s':'Kết thúc');
  }else{
    const age=t-.62,q=age-spec.X.fuse,p=smooth(age,.36,1.98);
    root.position.y=.21*(1-smooth(t,.02,.62));
    const state=view.update({age});
    plane=lerp(.34,1.2*spec.X.radius,p);dist=lerp(.89,(3.38+.92*smooth(q,-.26,1.08))*spec.X.radius,p);angle=1.05-.36*p;
    orbit=.46*Math.cos(t*.86);focus=.045+root.position.y+2*p*smooth(q,-.26,1.08);
    uniforms.flux.value=state.radius;uniforms.lit.value=state.charging?.44:0;
    if(p>.01)[[-3,1],[1.3,-5.4],[6.5,.5],[-10,-6]].forEach(([x,z],i)=>
      markers[i](x,z,state.radius>=Math.hypot(x,z)));
    status(age<0?'Bám bề mặt':state.charging?'Cảnh báo   ·   '+state.remaining.toFixed(2)+' s':
      state.scanning?'Đang quét   ·   '+state.radius.toFixed(1).replace('.',',')+' m':'Đã quét '+rangeX);
  }
  uniforms.size.value=plane;
  const a=orbit+yaw,b=T.MathUtils.clamp(angle+tilt,.08,1.55),r=dist*wide*zoom;
  cam.position.set(pan+r*Math.sin(a)*Math.cos(b),focus+r*Math.sin(b),r*Math.cos(a)*Math.cos(b));
  cam.lookAt(pan,focus,0);renderer.render(scene,cam);
  slider.value=t;$('output').textContent=t.toFixed(1)+' / '+lengths[key].toFixed(1)+' s';
}
const cues={Q:['Xem đánh chặn',2.65],C:['Xem vùng trói',1.35],E:['Xem kích hoạt',2.6],X:['Xem sóng quét',5.94]};
$('#cue').onclick=()=>{
  if(studio){pause(!paused);return;}
  pause(false);draw(cues[key][1]);
};
function pause(value){
  $('#cue').textContent=studio?(value?'Tự xoay':'Dừng xoay'):cues[key][0];
  paused=value;$('#play').textContent=value?'▷':'Ⅱ';
}
function choose(k,mode=studio){
  view?.dispose();model?.root.removeFromParent();model?.dispose();
  key=k;studio=mode;view=wardenView(k);model=wardenDevice(k,1);view.root.scale.setScalar(1/metre);
  model.update({age:k==='C'?-1:1});
  scene.add(view.root,model.root);
  document.body.classList.toggle('model',studio);
  $('#model').classList.toggle('selected',studio);$('#demo').classList.toggle('selected',!studio);
  for(const btn of document.querySelectorAll('nav button'))btn.classList.toggle('selected',btn.dataset.key===key);
  $('#glyph').innerHTML=skillIcon('Warden',key);$('h2').textContent=names[key];$('#detail').textContent=info[key];
  yaw=tilt=0;zoom=1;slider.max=lengths[key];pause(false);draw(0);
}
function resize(){
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight,false);
  cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();
  cam.setViewOffset(innerWidth,innerHeight,0,innerHeight*.089,innerWidth,innerHeight);
  if(key)draw(time);
}
for(const k of 'QCEX'){
  const btn=document.createElement('button');btn.dataset.key=k;btn.title=names[k];
  btn.innerHTML=skillIcon('Warden',k)+'<span>'+names[k]+'</span><kbd>'+k+'</kbd>';
  btn.onclick=()=>choose(k);$('nav').append(btn);
}
$('#play').onclick=()=>pause(!paused);
$('#reset').onclick=()=>choose(key);
$('#demo').onclick=()=>choose(key,false);$('#model').onclick=()=>choose(key,true);
slider.oninput=()=>{pause(true);draw(+slider.value);};
canvas.onpointerdown=e=>{if(studio)pause(true);canvas.setPointerCapture(e.pointerId);};
canvas.onpointermove=e=>{
  if(!canvas.hasPointerCapture(e.pointerId))return;
  yaw-=e.movementX*.009;tilt+=e.movementY*.008;draw(time);
};
canvas.onwheel=e=>{zoom=T.MathUtils.clamp(zoom*Math.exp(e.deltaY*.001),.32,2.8);draw(time);};
addEventListener('keydown',e=>{
  const k=e.key.toUpperCase();
  if(Object.hasOwn(names,k))choose(k);
  if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();pause(!paused);}
});
addEventListener('resize',resize);resize();choose('Q');
let last=performance.now();
function frame(now){
  if(!paused){
    const next=time+Math.min(.1,Math.max(0,(now-last)/1000));
    draw(studio?next:next%lengths[key]);
  }
  last=now;requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
