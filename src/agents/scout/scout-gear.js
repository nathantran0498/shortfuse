import * as T from '../../../vendor/three.module.min.js';
const box=new T.BoxGeometry(),tube=new T.CylinderGeometry(1,1,1,32);
const shell=0x182b3d,edge=0x536d7c,black=0x091421,ice=0x63efff,amber=0xffb336;
const surfaces=new Map();
function part(parent,color,x,y,z,w,h,d,lit=false,round=false) {
  const key=color+':'+lit;
  if(!surfaces.has(key)) surfaces.set(key,lit?new T.MeshBasicMaterial({color}):
    new T.MeshStandardMaterial({color,metalness:.26,roughness:.44}));
  const mesh=new T.Mesh(round?tube:box,surfaces.get(key));
  mesh.position.set(x,y,z);mesh.scale.set(w,h,d);
  if(round) mesh.rotation.x=Math.PI/2;
  parent.add(mesh);
  return mesh;
}

// The origin is the firing finger. Both views use the same trigger, fore-end
// and muzzle geometry, fitted to the two rigs' different hand spacing.
export function laserGun() {
  const g=new T.Group(),bars=[];
  g.name='Gadget_X';
  part(g,shell,0,.062,-.114,.098,.074,.39);
  part(g,black,0,.06,.129,.065,.076,.105);
  part(g,edge,0,.06,.186,.072,.1,.024);
  part(g,black,0,-.031,.043,.038,.131,.052).rotation.x=-.21;
  part(g,edge,0,-.091,.055,.046,.016,.061);
  part(g,edge,0,-.023,-.008,.014,.008,.064);
  part(g,edge,0,0,-.035,.014,.054,.008);
  part(g,amber,0,.004,0,.009,.033,.008).name='Trigger';
  part(g,black,0,.013,-.186,.047,.042,.145).name='Foregrip';
  for(let j=0;j<6;j++) part(g,edge,0,.01,-.126-j*.023,.051,.038,.008);
  for(const side of [-1,1]) {
    part(g,edge,side*.051,.067,-.125,.014,.057,.349);
    part(g,black,side*.06,.069,-.127,.006,.032,.3);
    part(g,ice,side*.061,.087,-.124,.006,.004,.331,true);
    for(let i=0;i<9;i++) bars.push(part(g,ice,side*.065,.067,-.032*i,.007,.019,.022,true));
    part(g,amber,side*.061,.069,.034,.008,.036,.01,true);
  }
  for(let i=0;i<7;i++) part(g,black,0,.105,-.107-i*.026,.071,.014,.012);
  part(g,shell,0,.121,-.026,.052,.044,.103);
  part(g,black,0,.121,.027,.043,.035,.009);
  part(g,ice,0,.122,.033,.027,.003,.003,true);
  part(g,ice,0,.122,.033,.003,.024,.003,true);
  const disc=(c,z,r,len,lit=false)=>part(g,c,0,.065,z,r,len,r,lit,true);
  disc(black,-.342,.061,.1);
  for(let i=0;i<3;i++) disc(edge,-.31-i*.038,.068,.02);
  const ring=disc(ice,-.364,.065,.015,true);
  disc(black,-.394,.054,.015);
  const lens=disc(ice,-.403,.044,.007,true);
  g.userData.charge=({energy,burst})=>{
    bars.forEach((m,i)=>m.scale.y=.002+.017*T.MathUtils.smoothstep(energy,i%9/10,i%9/10+.15));
    ring.scale.y=.002+.016*energy;
    lens.scale.x=lens.scale.z=.026+.018*energy+.026*burst;
  };
  return g;
}

export function droneTablet() {
  const g=new T.Group();g.name='DroneTablet';
  part(g,black,0,0,0,.219,.151,.023);
  part(g,edge,0,0,-.014,.195,.122,.008);
  part(g,shell,0,0,-.02,.175,.098,.007);
  for(const s of [-1,1]) {
    part(g,shell,.106*s,0,0,.027,.158,.035);
    part(g,ice,.087*s,.036,-.025,.006,.029,.005,true);
    part(g,edge,s*.085,.072,0,.033,.017,.03);
    part(g,ice,.011*s,0,-.025,.031,.008,.004,true).rotation.z=s*.79;
    part(g,ice,s*.105,0,.02,.005,.07,.003,true);
  }
  part(g,black,0,0,.014,.184,.13,.005);
  for(let i=-3;i<=3;i++) {
    part(g,0x265464,i*.024,0,.018,.001,.105,.001,true);
    part(g,0x265464,0,i*.017,.018,.16,.001,.001,true);
  }
  for(let i=0;i<5;i++) part(g,ice,-.077+i*.009,.055,.02,.006,.006,.002,true);
  part(g,amber,.035,.019,.02,.009,.009,.002,true).rotation.z=.785;
  const scan=part(g,ice,0,0,.02,.155,.002,.001,true);
  g.userData.track=t=>scan.position.y=.05*Math.sin(t*3);
  return g;
}

// Sample only the arm tracks. The pistol, props and weapon state belong to
// the cast controller. Move the gun and both forearms as a single grip.
export function laserHands(rig,animations) {
  const tracks=animations.find(a=>a.name==='AKHold').tracks.flatMap(track=>{
    const [name,prop]=track.name.split('.');
    if(!/^(forearm|wrist|index|middle|ring|little|thumb)/.test(name)) return [];
    return [{value:rig.getObjectByName(name)[prop],data:track.createInterpolant().evaluate(0)}];
  });
  const arms=['forearmL','forearmR'].map(name=>rig.getObjectByName(name));
  const origin=new T.Vector3(.145,-.198,-.473);
  let previous,meters;
  return (holder,state)=>{
    if(previous!==holder.children[0]) {
      previous=holder.children[0];
      meters=Array.from({length:7},(_,i)=>part(previous,ice,-.026+i*.0087,.081,.2,.005,.008,.002,true));
    }
    meters.forEach((bar,i)=>bar.visible=state.energy>i/7);
    for(const {value,data} of tracks) value.fromArray(data);
    const dip=Math.max(1-state.raise,state.drop);
    holder.position.copy(origin);
    holder.position.y-=.35*dip+.012*state.energy;
    holder.position.z+=.034*state.burst+.09*dip;
    holder.rotation.set(-.54*dip+.046*state.burst,-.075,-.09*dip);
    holder.scale.set(1,1,1.27);
    for(const arm of arms) {
      arm.position.sub(origin).applyQuaternion(holder.quaternion).add(holder.position);
      arm.quaternion.premultiply(holder.quaternion);
    }
    holder.children[0].userData.charge(state);
  };
}
