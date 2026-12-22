import * as T from './vendor/three.module.min.js';
import {metre} from './sand.js';
const mint=0x56ffde,orange=0xff8539,graphite=0x112335,metal=0x446074;
const tau=Math.PI*2;

function part(parent,geometry,color,x,y,z,light=false) {
  const material=light?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color,metalness:.45,roughness:.35});
  const mesh=new T.Mesh(geometry,material);
  mesh.position.set(x,y,z);parent.add(mesh);
  return mesh;
}
function cylinder(g,r,h,y,c,light=false) {
  return part(g,new T.CylinderGeometry(r,r,h,40),c,0,y,0,light);
}
function strip(g,r,y,width,c) {
  const ring=part(g,new T.TorusGeometry(r,width,8,48),c,0,y,0,true);
  ring.rotation.x=Math.PI/2;
  return ring;
}
function tile(g,w,h,d,c,x,y,z,light=false) {
  return part(g,new T.BoxGeometry(w,h,d),c,x,y,z,light);
}

export function makeSensor() {
  const root=new T.Group(),shell=new T.Group(),lens=new T.Group();
  root.add(shell);shell.add(lens);
  cylinder(shell,.151,.076,.045,graphite);
  cylinder(shell,.155,.03,.042,metal);
  cylinder(shell,.149,.019,.079,orange);
  cylinder(shell,.138,.027,.092,metal);
  cylinder(shell,.118,.015,.106,graphite);
  const light=strip(shell,.145,.096,.004,orange);
  strip(shell,.105,.116,.005,0x46597a);
  const ticks=[],clamps=[];
  for(let i=0;i<24;i++) {
    const a=i*tau/24;
    const tick=tile(shell,.013,.009,.009,graphite,.128*Math.cos(a),.108,.128*Math.sin(a),true);
    tick.rotation.y=-a;ticks.push(tick);
  }
  for(let i=0;i<3;i++) {
    const guide=new T.Group(),clamp=new T.Group();
    guide.rotation.y=i*tau/3;guide.add(clamp);shell.add(guide);
    tile(clamp,.11,.024,.052,metal,0,.031,0);
    tile(clamp,.034,.045,.061,graphite,.044,.024,0);
    tile(clamp,.01,.004,.041,orange,.04,.049,0,true);
    clamps.push(clamp);
  }
  cylinder(lens,.077,.062,.102,graphite);
  part(lens,new T.SphereGeometry(.071,32,16),0x176478,0,.112,0);
  strip(lens,.075,.133,.005,mint);
  const pupil=strip(lens,.041,.17,.004,mint);
  function animate(age,arm,active) {
    const compress=age>=0?.34*Math.exp(-age*17)*Math.sin(age*39):0;
    shell.scale.y=1-compress;
    const extend=T.MathUtils.smoothstep(age,.04,.31);
    for(const clamp of clamps) clamp.position.x=.067+.119*extend;
    lens.position.y=-.04+.061*T.MathUtils.smoothstep(arm,.29,1);
    light.material.color.setHex(active?mint:orange);
    pupil.material.color.setHex(active?mint:0xff9631);
    ticks.forEach((tick,i)=>tick.material.color.setHex(active?mint:i<arm*ticks.length?orange:0x46597a));
  }
  animate(-1,0,false);
  return {root,animate};
}

export function makeInterrupter() {
  const root=new T.Group();
  cylinder(root,.055,.122,0,metal);
  for(const sign of [-1,1]) {
    cylinder(root,.061,.018,sign*.056,graphite);
    cylinder(root,.056,.008,sign*.042,orange,true);
    cylinder(root,.048,.021,sign*.070,0x95a7a5);
    cylinder(root,.041,.023,sign*.070,graphite);
    strip(root,.032,sign*.081,.004,mint);
    for(let i=-1;i<=1;i++)tile(root,.006,.004,.032,mint,i*.012,sign*.083,0,true);
  }
  const bars=[];
  for(let i=0;i<12;i++) {
    const a=i*tau/12;
    const bar=tile(root,.01,.048,.011,i%3?graphite:mint,.054*Math.cos(a),0,.054*Math.sin(a),i%3===0);
    bar.rotation.y=-a;
    if(i%3===0)bars.push(bar);
  }
  return {root,animate(age){
    for(const bar of bars) bar.material.color.setHex(age>=0 && Math.sin(age*46)>0?orange:mint);
  }};
}

export const gripFor={footdisc:'trap',interrupter:'grenade',sensor:'camera',aftershock:'lock'};

function puck() {
  const g=new T.Group();
  cylinder(g,.103,.052,0,graphite);
  cylinder(g,.105,.021,0,orange);
  for(const sign of [-1,1]) {
    cylinder(g,.088,.012,sign*.028,metal);
    cylinder(g,.069,.014,sign*.03,graphite);
    strip(g,.076,sign*.036,.004,mint);
    for(let i=-1;i<=1;i++) tile(g,.012,.008,i?.041:.075,mint,i*.024,sign*.037,0,true);
  }
  return g;
}
export function heldCoda(kind) {
  const g=new T.Group();
  if(kind==='sensor') {
    const sensor=makeSensor();
    g.add(sensor.root);g.scale.set(.62,.53,.62);
  } else if(kind==='interrupter') {
    const body=makeInterrupter().root;
    body.scale.set(.76,1,.76);body.position.y=.029;g.add(body);
  } else if(kind==='footdisc') {
    const disc=puck();disc.position.y=.032;g.add(disc);
  } else {
    tile(g,.19,.063,.151,graphite,0,0,0);
    for(const sign of [-1,1]) {
      tile(g,.036,.089,.17,metal,.095*sign,0,0);
      tile(g,.01,.092,.13,orange,.095*sign,0,0,true);
    }
    const disc=puck();disc.scale.setScalar(.68);disc.position.y=.042;g.add(disc);
    const wave=strip(g,.05,.09,.002,mint);
    let time=0;
    g.userData.animate=dt=>{
      time+=dt;disc.rotation.y=time*2;
      wave.scale.setScalar(1+.23*Math.sin(time*9));
    };
  }
  g.userData.dispose=()=>dispose(g);
  return g;
}
function dispose(g) {
  g.traverse(m=>{m.geometry?.dispose();m.material?.dispose();});
}
const up=new T.Vector3(0,1,0);
export function codaView(o) {
  const g=new T.Group();
  g.userData.dispose=()=>dispose(g);
  if(o.kind==='sensor') {
    const sensor=makeSensor();g.add(sensor.root);
    g.quaternion.setFromUnitVectors(up,o.path.normal);
    g.userData.animate=()=>{
      g.position.copy(o);
      sensor.animate(o.state.age,o.disabled ? (Math.sin(o.disabled*29)>0 ? 1 : 0) : o.state.arm,o.active);
    };
  } else if(o.kind==='interrupter') {
    const body=makeInterrupter();g.add(body.root);
    g.userData.animate=()=>{
      g.position.copy(o);g.rotation.set(o.state.angle,o.yaw,o.state.angle*.4,'YXZ');
      body.animate(o.age-o.path.fuseAt+.5);
    };
  } else if(o.kind==='footdisc') {
    const disc=puck(),wheel=new T.Group();
    wheel.add(disc);g.add(wheel);
    disc.rotation.z=Math.PI/2;
    const track=new T.Line(new T.BufferGeometry().setFromPoints(o.route.map(p=>p.clone().addScaledVector(up,-.08))),
      new T.LineDashedMaterial({color:mint,dashSize:.26,gapSize:.15}));
    track.computeLineDistances();g.add(track);
    g.userData.animate=(_,pov)=>{
      wheel.position.copy(o);
      wheel.rotation.set(-o.travel/.104,o.yaw,0,'YXZ');
      track.visible=pov?.team===o.owner.team;
      const start=Math.floor(o.travel/o.limit*(o.route.length-1));
      track.geometry.setDrawRange(start,o.route.length-start);
    };
  } else {
    const rings=o.marks.map(at=>{
      const mark=new T.Group();g.add(mark);mark.position.copy(at);
      strip(mark,o.radius,.034,.033,orange);
      const beat=strip(mark,o.radius,.065,.025,mint);
      for(let i=0;i<16;i++) {
        const a=i*tau/16;
        tile(mark,.037,.02,.24,orange,Math.sin(a)*(o.radius-.18),.045,Math.cos(a)*(o.radius-.18),true).rotation.y=a;
      }
      return beat;
    });
    const sweep=part(g,new T.RingGeometry(.985,1,72,1,-35*Math.PI/180,70*Math.PI/180),mint,0,0,0,true);
    sweep.position.copy(o.origin);sweep.position.y+=.045;
    sweep.rotation.set(-Math.PI/2,o.yaw,Math.PI/2,'YXZ');
    g.userData.animate=()=>{
      sweep.visible=o.age<.42;
      sweep.scale.setScalar(o.age/.42*18*metre);
      for(const ring of rings) ring.scale.setScalar(1-o.age%.75/.75);
    };
  }
  return g;
}
