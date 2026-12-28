import * as T from '../../../vendor/three.module.min.js';
import {palm,reachArm} from '../hand-poses.js';

const v=(...a)=>new T.Vector3(...a),q=()=>new T.Quaternion();
const box=new T.BoxGeometry(),lens=new T.CylinderGeometry(1,1,1,16);
const frame=new T.MeshStandardMaterial({color:0xa88962,metalness:.64,roughness:.31});
const shell=new T.MeshStandardMaterial({color:0x142131,roughness:.38});
const glass=new T.MeshBasicMaterial({color:0x0c3548});
const signal=new T.MeshBasicMaterial({color:0x6be8ec});

function handset() {
  const phone=new T.Group();
  phone.name='MiroPhone';
  function part(mat,x,y,z,w,h,d,round=false) {
    const m=new T.Mesh(round?lens:box,mat);
    m.position.set(x,y,z);m.scale.set(w,h,d);
    if(round) m.rotation.x=Math.PI/2;
    phone.add(m);
    return m;
  }
  part(frame,0,0,0,.078,.154,.009);
  part(shell,0,0,0,.075,.151,.012);
  part(glass,0,0,.006,.069,.141,.001);
  part(shell,-.017,.051,-.008,.032,.045,.007);
  for(const y of [.042,.061]) {
    part(frame,-.018,y,-.012,.008,.002,.008,true);
    part(glass,-.018,y,-.014,.006,.002,.006,true);
  }
  part(frame,0,.006,-.006,.013,.013,.002).rotation.z=Math.PI/4;
  part(shell,0,.006,-.007,.008,.008,.002).rotation.z=Math.PI/4;
  for(const s of [-1,1]) for(const t of [-1,1]) {
    part(signal,s*.019,t*.027,.007,.009,.0015,.001);
    part(signal,s*.023,t*.022,.007,.0015,.011,.001);
  }
  const scan=part(signal,0,0,.007,.043,.001,.001);
  phone.userData.scan=t=>scan.position.y=.021*Math.sin(3*t);
  return phone;
}

export function miroCamera(rig,root) {
  const bone=name=>root.getObjectByName(name);
  const head=bone('Head'),phone=handset();
  const arms=['L','R'].map(side=>{
    const get=name=>bone(side+'_'+name);
    const hand=get('Hand');
    const axis=get('Index1').position.clone().sub(get('Pinky1').position);
    const frame=palm(v(0,1,0),axis);
    return {chain:[get('Upperarm'),get('Forearm'),hand],frame,
      fingers:['Index','Mid','Ring','Pinky','Thumb'].map(name=>[1,2,3].map(i=>get(name+i)))};
  });
  // Anchor the phone in the right palm, independent of the animated spine.
  const grip=new T.Group();
  arms[1].chain[2].add(grip);
  grip.quaternion.copy(arms[1].frame);
  grip.scale.setScalar(1/arms[1].chain[2].getWorldScale(v()).y);
  grip.add(phone);
  phone.position.set(-.046,.078,.021);
  phone.rotation.x=1.23;
  phone.visible=false;

  let time=0;
  return (active,dt)=>{
    time=active?time+dt:0;
    phone.visible=time>.045;
    if(!active) return;
    const lift=T.MathUtils.smoothstep(time,0,.34);
    const tap=Math.sin(time*4);
    phone.userData.scan(time);
    phone.scale.setScalar(T.MathUtils.smoothstep(time,.045,.19));
    const basis=rig.getWorldQuaternion(q());
    const local=(x,y,z)=>v(x,y,z).applyQuaternion(basis);
    // Look down toward the display. Offsets follow crouch, pitch and flinches.
    const tilt=q().setFromEuler(new T.Euler(-.42*lift,-.13*lift,-.055*lift,'YXZ'));
    const parent=head.parent.getWorldQuaternion(q()).invert().multiply(basis);
    head.quaternion.premultiply(parent.clone().multiply(tilt).multiply(parent.invert()));
    const origin=head.getWorldPosition(v());
    for(const [i,{chain,frame,fingers}] of arms.entries()) {
      const left=i===0;
      const pose=left?palm(v(.24,.85,.48),v(0,-.45,.85)):
        palm(v(-.11,-.045,-1),v(.03,1,-.045));
      const wrist=origin.clone().add(left?local(-.164,-.083,-.122):local(.11,-.123+.005*tap,-.253));
      const rotation=basis.clone().multiply(pose).multiply(frame.clone().invert());
      reachArm(...chain,wrist,local(left?-.91:.68,-.95,left?-.95:.32),rotation,lift);
      const hand=chain[2].getWorldQuaternion(q()).multiply(frame);
      for(const [digit,joints] of fingers.entries()) {
        for(const [j,b] of joints.entries()) {
          let dir;
          if(left) {
            // Index and middle fingers touch the earpiece. Fold the others.
            const curl=[.87,1.99,2.85][j];
            const direction=digit<2?v(.28+.15*j,1,digit===0?.055:-.04):digit===4?
              v(.18,.93,.34):v(Math.sin(curl),Math.cos(curl),0);
            dir=direction.applyQuaternion(hand);
          } else {
            // Wrap the fingers behind the case and rest the thumb on the glass.
            const target=digit===4?v([.043,.013,-.012][j]+.003*tap,[.011,.031,.042][j],[.025,.015,.014][j]):
              v([.019,-.011,-.037][j],.027-.021*digit,-.016);
            dir=phone.localToWorld(target).sub(b.getWorldPosition(v()));
          }
          dir.normalize().applyQuaternion(b.parent.getWorldQuaternion(q()).invert());
          const delta=q().setFromUnitVectors(v(0,1,0).applyQuaternion(b.quaternion),dir);
          b.quaternion.premultiply(q().slerp(delta,lift));
        }
      }
    }
  };
}
