import * as T from 'three';
import {paint} from './scenario-scenery.js';
import {mount,sides,trim} from './station-materials.js';
import {escortRadius} from './station-layout.js';

const graphite=0x202c35,shell=0xe4e5df,black=0x0a131d,silver=0x9ba9b0,
  amber=0xf9a530,teal=0x017875,mint=0x60ffe1;
const axial=[Math.PI/2,0,0];

// Open ducts have separate inlet lips, a graphite liner and a load-bearing
// spider beneath the propeller. The rotor axis is local Y.
function duct(kit,m,x,z,side){
  const {alloy,paint,gasket,carbon,basic}=m;
  const {add,bar,cylinder}=kit;
  const ring=(surface,color,path)=>add(new T.LatheGeometry(path.map(([r,y])=>new T.Vector2(r,y)),36),surface,color,x,.04,z);
  ring(paint,shell,[[.263,-.048],[.281,-.041],[.292,-.022],[.294,.017],[.291,.038],[.277,.052],[.262,.05],[.252,.038]]);
  ring(carbon,graphite,[[.252,.038],[.247,.024],[.247,-.039],[.25,-.059],[.269,-.057],[.281,-.041]]);
  ring(alloy,silver,[[.29,-.023],[.295,-.014],[.295,-.007]]);
  for(let i=0;i<3;i++){
    const a=i*2*Math.PI/3+.37;
    bar(carbon,black,[x,.014,z],[x+.265*Math.cos(a),.003,z+.265*Math.sin(a)],.013);
  }
  cylinder(gasket,black,x,.025,z,.066,.068,null,20);
  cylinder(alloy,silver,x,.01,z,.057,.032,null,20,.066);
  cylinder(basic,0x56e1cd,x,-.009,z,.028,.007);
  kit.box(basic,side<0?0xff503d:mint,x+side*.293,.059,z,.009,.024,.093,.004);
}

function propeller(parent,m){
  const blade=mount(parent,'Rotor');
  const kit=trim(blade,m);
  for(let j=0;j<3;j++){
    const a=j*Math.PI*2/3;
    const g=new T.BufferGeometry();
    const v=[];
    for(const [x,width,z,twist] of [[.03,.015,0,.011],[.1,.033,-.012,.013],[.188,.025,.001,.008],[.234,.014,.027,.004]]){
      v.push(x,-twist,z-width,x,twist,z+width);
    }
    const faces=[0,1,2,2,1,3,2,3,4,4,3,5,4,5,6,6,5,7];
    // Double-sided material would change all carbon parts. Give the blade
    // a real lower surface and pitch, so it reads from beneath the vehicle.
    const under=v.map((n,i)=>i%3===1?n-.003:n);
    g.setAttribute('position',new T.Float32BufferAttribute(v.concat(under),3));
    g.setIndex([...faces,...faces.slice().reverse().map(i=>i+8)]);
    g.computeVertexNormals();
    kit.add(g.rotateY(a),m.carbon,graphite);
    kit.box(m.paint,amber,.214*Math.cos(a)+.015*Math.sin(a),0,.015*Math.cos(a)-.214*Math.sin(a),.014,.008,.035,0,[0,a,0]);
  }
  kit.cylinder(m.alloy,silver,0,.014,0,.052,.041,null,20,.034);
  kit.cylinder(m.gasket,black,0,.036,0,.021,.012,null,8);
  kit.finish();
  return blade;
}

function decal(){
  const map=paint(512,160,(c,w,h)=>{
    c.fillStyle='#13212a';c.fillRect(0,0,w,h);
    c.fillStyle='#ffb735';c.beginPath();c.moveTo(82,12);c.lineTo(25,91);c.lineTo(61,91);
    c.lineTo(42,148);c.lineTo(117,61);c.lineTo(76,61);c.fill();
    c.fillStyle='#f4f5ea';c.font='900 80px sans-serif';c.fillText('PWR  02',136,92,355);
    c.fillStyle='#96acbb';c.font='700 26px sans-serif';c.fillText('TRACTION   /   48 V',140,135);
    for(let i=0;i<16;i++)c.fillRect(407+5*i,114,i%3?2:4,22);
  });
  return new T.MeshBasicMaterial({name:'Battery ID',map});
}

export function buildCourier(scene,m){
  const root=mount(scene,'STATION • PWR 02'),body=mount(root,'Airframe');
  const kit=trim(body,m),{alloy,carbon,paint:enamel,gasket,basic,glass}=m;
  const {box,bar,panel,cylinder}=kit;
  // Narrow waist and two moulded covers over a structural mid-plate.
  box(carbon,graphite,0,0,0,.654,.214,.895,.089,null,2);
  box(gasket,black,0,.083,-.016,.67,.074,.91,.036);
  box(enamel,shell,0,.131,-.026,.686,.141,.926,.069,null,3);
  box(enamel,teal,0,.19,.018,.349,.048,.698,.022,null,2);
  box(carbon,graphite,0,.219,.044,.258,.018,.391,.008);
  for(let j=0;j<8;j++)box(gasket,black,0,.229,-.106+j*.044,.202,.009,.019,.004);
  box(enamel,shell,0,-.1,-.042,.635,.081,.845,.039,null,2);
  // Forward stabilized camera, glass dome, rangefinder and tiny running lamps.
  box(gasket,black,0,-.057,-.457,.362,.18,.112,.048,null,2);
  cylinder(alloy,silver,0,-.059,-.517,.087,.054,axial,26);
  cylinder(gasket,black,0,-.059,-.546,.072,.019,axial,26);
  cylinder(alloy,0x437683,0,-.059,-.557,.06,.01,axial,26);
  cylinder(gasket,black,0,-.059,-.562,.055,.009,axial,26);
  // Convex coating over the aperture catches the overhead light banks.
  kit.add(new T.SphereGeometry(.051,24,12).scale(1,1,.283),glass,0x0b344c,0,-.059,-.565);
  cylinder(glass,0x010e1d,0,-.059,-.576,.026,.007,axial,22);
  cylinder(basic,0x90def5,-.015,-.041,-.58,.006,.002,axial,12);
  for(const k of sides)cylinder(alloy,0x476272,k*.128,-.05,-.514,.012,.006,axial,8);
  for(const k of sides){
    box(basic,0xddffff,k*.229,.131,-.488,.102,.028,.013,.006);
    box(alloy,silver,k*.322,-.02,0,.021,.076,.282,.008);
    for(let i=0;i<7;i++)box(gasket,black,k*.334,-.013,-.102+i*.034,.006,.061,.016,0,[-.32,0,0]);
    // Angled landing legs hold the battery just off its charging pad.
    for(const j of sides){
      bar(alloy,0x74858e,[k*.235,-.085,j*.256],[k*.331,-.427,j*.248],.021);
      bar(gasket,black,[k*.331,-.427,j*.205],[k*.331,-.427,j*.333],.027);
      bar(carbon,graphite,[k*.205,.016,j*.205],[k*.553,.035,j*.465],.061,12);
      bar(enamel,teal,[k*.289,.055,j*.266],[k*.39,.064,j*.34],.043);
      cylinder(alloy,silver,k*.25,.198,j*.317,.019,.008,null,8);
    }
    bar(carbon,black,[k*.331,-.427,-.335],[k*.331,-.427,.332],.021);
    bar(alloy,silver,[k*.331,-.427,-.335],[k*.331,-.394,-.387],.019);
  }
  // The orange cell is a removable cassette with raised corner guards.
  box(gasket,black,0,-.158,.032,.57,.085,.665,.03);
  box(enamel,amber,0,-.279,.038,.51,.229,.643,.042,null,2);
  const label=decal();
  panel(label,0xffffff,0,-.276,.361,.379,.119,.012);
  panel(label,0xffffff,0,-.276,-.285,.31,.097,.009,Math.PI);
  for(const k of sides){
    box(carbon,graphite,0,-.28,.038+.198*k,.53,.254,.067,.018);
    box(alloy,silver,k*.265,-.276,.043,.015,.12,.162,.007);
    panel(label,0xffffff,k*.274,-.275,.042,.148,.048,.005,k*Math.PI/2);
    box(alloy,silver,k*.197,-.275,.36,.024,.062,.015,.006);
  }
  box(gasket,black,0,-.395,.032,.388,.017,.194,.008);
  box(gasket,black,0,.003,.446,.425,.106,.02,.009);
  for(let i=-2;i<=2;i++){
    box(basic,mint,i*.065,0,.46,.046,.05,.01,.004);
    box(basic,mint,i*.062,-.406,.035,.039,.006,.076);
  }
  const motors=[];
  for(const k of sides)for(const j of sides){
    const x=k*.566,z=j*.477;
    duct(kit,m,x,z,k);
    const fan=motors.length?motors[0].fan.clone():propeller(body,m);
    if(!fan.parent)body.add(fan);
    fan.position.set(x,.069,z);
    motors.push({fan,dir:k*j});
  }
  kit.finish();
  let phase=0,last,landing,tilt=0;
  function update(time,state){
    const dt=last==null?0:Math.min(.1,Math.max(0,time-last));last=time;
    if(!state.done)landing=null;
    else if(landing==null)landing=time;
    const u=landing==null?0:Math.min(1,(time-landing)/1.48);
    const landed=u*u*(3-2*u);
    const idle=state.escorting?1:.64;
    phase=(phase+dt*idle*47*(1-landed))%(Math.PI*2);
    tilt+=((state.running?-.077:0)-tilt)*(1-Math.exp(-dt*5));
    body.position.y=T.MathUtils.lerp(2.68+.034*Math.sin(time*2.7),.614,landed);
    body.rotation.set(tilt,.029*Math.sin(time*1.7)*(1-landed),.017*Math.sin(time*2.15)*(1-landed));
    for(const {fan,dir} of motors)fan.rotation.y=dir*phase;
  }
  return {root,body,update};
}

export function courier(scene,mats){
  const {root,update}=buildCourier(scene,mats);
  function ring(r,width,color){
    const o=new T.Mesh(new T.RingGeometry(r-width,r,96),new T.MeshBasicMaterial({color,transparent:true,opacity:.92,depthWrite:false}));
    o.rotation.x=-Math.PI/2;o.position.y=.045;root.add(o);return o;
  }
  const zone=ring(escortRadius,.092,mint),danger=ring(2,.09,0xff4932),pool=ring(escortRadius,escortRadius,mint);
  pool.material.opacity=.082;
  return (t,m)=>{
    root.visible=m.wave===2;
    if(!root.visible)return;
    root.position.z=m.drone.z;update(t,m);
    pool.visible=zone.visible=!m.done;
    danger.visible=m.escorting&&m.blocked;
    zone.material.color.set(m.running?mint:amber);
    pool.material.color.copy(zone.material.color);
    danger.material.opacity=.68+Math.sin(t*11)*.3;
  };
}
