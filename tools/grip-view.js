import {adjustGripPads,decodeGripPads} from '../src/agents/grip-volume.js';
import * as T from '../vendor/three.module.min.js';

const $=id=>document.getElementById(id);
const digits={thumb:'Ngón cái',index:'Ngón trỏ',middle:'Ngón giữa',ring:'Ngón áp út',little:'Ngón út'};
const zoneName=k=>({forearm:'Cẳng tay',cuff:'Sát cổ tay',wrist:'Lòng bàn tay'})[k]||
  digits[k.slice(0,-2)]+' · đốt '+Number(k.slice(-1));
const hand=s=>s==='R'?'Phải':'Trái';
const fmt=(v,n=1)=>v.toFixed(n).replace('.',',');
const change=([a,b])=>100*(b/a-1);
const delta=z=> (change(z)>.05?'+':'')+fmt(change(z))+'%';
const bytes=b64=>Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
const unpack=key=>new Response(new Blob([bytes(packed[key])]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
const setOptions=(id,entries)=>$(id).replaceChildren(...entries.map(([v,name])=>new Option(name,v)));
const enabled=id=>$(id).getAttribute('aria-pressed')==='true';
const toggle=(id,state)=>$(id).setAttribute('aria-pressed',String(state));
const sortZones=frame=>Object.entries(frame.sections).sort((a,b)=>change(a[1])-change(b[1]));
const combo=r=>r.skin==='stock'?r.weapon:r.skin;
const hits=r=>r.frames.some(f=>f.collisions.length);
const label=t=>t?'Khi bắn':'Cầm súng';
let rows,row,frame,zone,renderer,request=0;
const camera=new T.PerspectiveCamera(38,1,1,4000),scene=new T.Scene(),pivot=new T.Group();
scene.add(pivot,new T.HemisphereLight(0xffffff,0x929db2,1.75));
const light=new T.DirectionalLight(0xfff6eb,2.3);
light.position.set(2,4,3);
scene.add(light);
const rim=new T.DirectionalLight(0x86dcff,2);
rim.position.set(-3,1,-4);
scene.add(rim);
const body=new T.MeshStandardMaterial({vertexColors:true,roughness:.8,side:T.DoubleSide});
const steel=new T.MeshStandardMaterial({color:0x405166,metalness:.28,roughness:.55,side:T.DoubleSide});
const mark=new T.MeshBasicMaterial({color:0xff763e,depthTest:false,depthWrite:false});
const normal=new T.Color(0xc0cdd7),accent=new T.Color(0x27e5b8);
const offset=new T.Vector3(),turn=new T.Quaternion();
function draw() {
  if(!renderer) return;
  pivot.quaternion.copy(turn);
  pivot.position.copy(offset);
  renderer.render(scene,camera);
}
function setup() {
  const canvas=$('canvas');
  renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
  new ResizeObserver(()=>{
    camera.aspect=canvas.clientWidth/canvas.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);
    draw();
  }).observe(canvas);
  let last;
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);last=e;};
  canvas.onlostpointercapture=()=>{last=null;};
  canvas.onpointermove=e=>{
    if(!last) return;
    const x=e.clientX-last.clientX,y=e.clientY-last.clientY;
    if(e.shiftKey) offset.add(new T.Vector3(x,-y,0).multiplyScalar(camera.position.z*.0015));
    else turn.premultiply(new T.Quaternion().setFromEuler(new T.Euler(y*.009,x*.009,0,'YXZ')));
    last=e;
    draw();
  };
  canvas.onwheel=e=>{
    e.preventDefault();
    camera.position.z=T.MathUtils.clamp(camera.position.z*Math.exp(.001*e.deltaY),32,1750);
    draw();
  };
}
function geometry(points,index) {
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(points,3));
  geo.setIndex(new T.BufferAttribute(new Uint32Array(bytes(index).buffer),1));
  geo.computeVertexNormals();
  return geo;
}
const cache=new Map();
function readAsset(id) {
  if(!cache.has(id)) {
    if(cache.size>=5) cache.delete(cache.keys().next().value);
    cache.set(id,unpack(id));
  }
  return cache.get(id);
}
async function showModel(reset=false) {
  if(!renderer) return;
  const seq=++request;
  const rest=enabled('rest'),gun=!rest&&enabled('showGun');
  $('showGun').disabled=rest;
  const [mesh,weapon]=await Promise.all([readAsset(row.hero+row.side),gun&&readAsset(combo(row)+$('phase').value)]);
  if(seq!==request) return;
  for(const child of [...pivot.children]) {child.geometry.dispose();pivot.remove(child);}
  const vertices=new Float32Array(bytes(mesh.rest).buffer);
  const weights=new Float32Array(bytes(mesh.weights).buffer),joints=bytes(mesh.joints),labels=bytes(mesh.labels);
  if(!rest && mesh.fits && frame.fit) {
    const fit=new Int8Array(bytes(mesh.fits[row.pistol?0:1]).buffer);
    for(let i=0;i<labels.length;i++) {
      const j=4*i;
      for(let k=0;k<3;k++) vertices[3*i+k]+=frame.fit*fit[j+k]*.025;
      if(!fit[j+3]) continue;
      let norm=0;
      for(let k=j;k<j+4;k++) norm+=weights[k]*weights[k];
      for(let k=j;k<j+4;k++) weights[k]*=1+frame.fit*fit[j+3]/127*(weights[k]/norm-1);
    }
    const pads=decodeGripPads(mesh.pads?.[row.weapon],labels.length);
    adjustGripPads(pads,vertices,frame.fit*.025);
  }
  const inv=frame.toRest.map(m=>{
    const mat=new T.Matrix4().fromArray(m).invert();
    mat.elements[12]*=1000;mat.elements[13]*=1000;mat.elements[14]*=1000;
    return mat;
  });
  // Keep the wrist in the same coordinate system when showing bind geometry.
  const wrist=inv[mesh.bones.indexOf('wrist')];
  const v=new T.Vector3(),p=new T.Vector3(),tmp=new T.Vector3(),center=new T.Vector3();
  const colors=new Float32Array(vertices.length);
  let n=0;
  for(let i=0;i<labels.length;i++) {
    v.fromArray(vertices,i*3);
    if(rest) p.copy(v).applyMatrix4(wrist);
    else {
      p.setScalar(0);
      for(let j=4*i;j<4*i+4;j++) if(weights[j]) p.addScaledVector(tmp.copy(v).applyMatrix4(inv[joints[j]]),weights[j]);
    }
    p.toArray(vertices,3*i);
    const bone=mesh.bones[labels[i]];
    const focus=zone==='wrist'?(bone==='wrist'||bone.endsWith('meta')):bone===(zone==='cuff'?'forearm':zone);
    (focus?accent:normal).toArray(colors,i*3);
    if(enabled('closeup')?focus:bone==='wrist') {center.add(p);n++;}
  }
  center.divideScalar(n||1);
  const geo=geometry(vertices,mesh.index);
  geo.setAttribute('color',new T.BufferAttribute(colors,3));
  pivot.add(new T.Mesh(geo,body));
  if(weapon) pivot.add(new T.Mesh(geometry(new Float32Array(bytes(weapon.xyz).buffer),weapon.index),steel));
  const hits=frame.hits||[];
  if(weapon && hits.length) {
    const focus=new T.Vector3();
    for(const xyz of hits) {
      const dot=new T.Mesh(new T.SphereGeometry(.48,10,8),mark);
      dot.renderOrder=1;
      dot.position.fromArray(xyz);
      focus.add(dot.position);
      pivot.add(dot);
    }
    if(enabled('closeup')&&zone.startsWith('little')) center.copy(focus).divideScalar(hits.length);
  }
  for(const mesh of pivot.children) mesh.position.sub(center);
  if(reset) {
    offset.setScalar(0);
    const thumb=zone.startsWith('thumb'),sign=row.side==='R'?1:-1;
    const finger=/index|little|middle|ring/.test(zone);
    turn.setFromEuler(new T.Euler(finger?-.40:.28,sign*(thumb?1.15:finger?-2.07:-1.12),0,'XYZ'));
    camera.position.z=enabled('closeup')?(/forearm|cuff/.test(zone)?520:zone==='wrist'?315:260):635;
  }
  draw();
}
function compare(reset) {
  zone=$('zone').value;
  const data=frame.sections[zone], [a,b,old,now,partial]=data;
  const scale=49/Math.max(...old.concat(now).flat().map(Math.abs));
  const shape=(coords,attrs)=>'<polygon points="'+coords.map(p=>p.map(v=>v*scale).join(',')).join(' ')+'" '+attrs+'/>';
  $('chart').innerHTML='<circle r="58" fill="#0c151e"/><path d="M-58 0H58M0 -58V58" stroke="#304356" stroke-width=".6"/>'+
    shape(now,'stroke="#65e7cc" stroke-width="1.7" fill="#65e7cc" fill-opacity=".19"')+
    shape(old,'stroke="#d0deea" stroke-dasharray="3 2" stroke-width="1.1" fill="none"');
  $('value').textContent=delta(data);
  $('mm').textContent=fmt(a)+' → '+fmt(b)+' mm';
  $('scale').textContent=partial?'Vùng nối *':'Mặt cắt kín';
  $('chartLabel').textContent=partial?'Số đo tham khảo ở vùng nối.':'Đường kính tương đương của mặt cắt.';
  const gap=Object.keys(digits).map(d=>frame.gap[d]);
  const stats=[['Góc khớp lớn nhất',fmt(frame.angle)+'°'],['Khe hở lớn nhất',gap.every(Number.isFinite)?fmt(Math.max(...gap),2)+' mm':'Thiếu mẫu'],
    ['Góc nhìn',fmt(frame.axisAngle)+'°']];
  $('stats').innerHTML=stats.map(([key,v])=>'<div><small>'+key+'</small>'+v+'</div>').join('');
  $('warning').hidden=!frame.collisions.length;
  $('warning').textContent=frame.collisions.map(c=>c==='little on uspRim'?'Ngón út giao với viền băng đạn. Điểm cam đánh dấu chỗ giao khi hiện súng.':c).join(' · ');
  $('caption').textContent=row.hero+'  /  '+hand(row.side)+'  /  '+(enabled('rest')?'Dáng nghỉ':zoneName(zone));
  showModel(reset).catch(e=>{$('notice').textContent='Không tải được lưới. '+e.message;});
}
function update(prefer) {
  row=rows.find(r=>r.hero===$('agent').value&&combo(r)===$('weapon').value&&r.side===$('side').value);
  frame=row.frames[+$('phase').value];
  const list=sortZones(frame);
  setOptions('zone',list.map(([k,v])=>[k,zoneName(k)+(v[4]?' *':'')+'   '+delta(v)]));
  $('zone').value=prefer&&frame.sections[prefer]?prefer:list.find(e=>!e[1][4])?.[0]||list[0][0];
  for(const tr of $('list').children) tr.classList.toggle('active',tr.dataset.hero===row.hero);
  compare(true);
}
function table() {
  const mode=$('filter').value,top=new Map();
  for(const r of rows) for(const [t,f] of r.frames.entries()) {
    if(mode==='collision'&&!f.collisions.length) continue;
    const item=sortZones(f).find(([k,v])=>mode==='collision'?k.startsWith(f.collisions[0].split(' ')[0]):mode!=='full'||!v[4]);
    if(!item) continue;
    const [k,v]=item,key=mode==='collision'?r.hero+r.side+combo(r):r.hero;
    if(!top.has(key)||change(v)<change(top.get(key).v)) top.set(key,{r,k,v,t});
  }
  const choices=[...top.values()].sort((a,b)=>change(a.v)-change(b.v));
  $('list').replaceChildren(...choices.map(({r,k,v,t})=>{
    const tr=document.createElement('tr');
    tr.dataset.hero=r.hero;
    tr.classList.toggle('active',row?.hero===r.hero);
    for(const val of [r.hero,r.name,hand(r.side),zoneName(k)+(v[4]?' *':''),label(t),delta(v)]) {
      const td=tr.insertCell();
      if(val===r.hero) td.appendChild(document.createElement('button')).textContent=val;
      else td.textContent=val;
    }
    tr.onclick=()=>{
      $('agent').value=r.hero;$('weapon').value=combo(r);$('phase').value=t;$('side').value=r.side;
      toggle('rest',false);toggle('showGun',mode==='collision');toggle('closeup',true);
      update(k);
      document.querySelector('nav').scrollIntoView({block:'start'});
    };
    return tr;
  }));
  if(!choices.length) $('list').insertRow().insertCell().textContent='Không ghi nhận trường hợp nào.';
  return choices[0];
}
async function init() {
  rows=await unpack('rows');
  const heroes=[...new Set(rows.map(r=>r.hero))].sort();
  setOptions('agent',heroes.map(h=>[h,h]));
  const variants=[...new Map(rows.map(r=>[combo(r),r.name]))];
  setOptions('weapon',variants);
  $('summary').textContent=heroes.length+' đặc vụ  ·  '+variants.length+' mẫu súng  ·  '+rows.length*2+' mẫu tư thế  ·  '+rows.filter(hits).length+' trường hợp giao lưới';
  for(const id of ['agent','weapon','side','phase']) $(id).onchange=()=>{toggle('rest',false);update(id==='phase'?zone:null);};
  $('zone').onchange=()=>compare(true);
  $('filter').onchange=table;
  for(const id of ['rest','closeup','showGun']) $(id).onclick=()=>{toggle(id,!enabled(id));compare(id==='closeup');};
  $('reset').onclick=()=>showModel(true);
  try {setup();} catch { $('notice').textContent='Bật WebGL để xem lưới 3D. Bảng số đo vẫn dùng được.'; }
  const first=table();
  if(first) {
    $('agent').value=first.r.hero;$('weapon').value=combo(first.r);$('phase').value=first.t;$('side').value=first.r.side;
  }
  update(first?.k);
}
init().catch(e=>{$('summary').textContent='Lỗi mở báo cáo. '+e.message;console.error(e);});
