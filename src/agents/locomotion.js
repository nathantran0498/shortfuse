import {Vector3,Quaternion,MathUtils} from '../../vendor/three.module.min.js';
const {lerp,clamp,smoothstep,damp}=MathUtils;
const tau=Math.PI*2,ahead={x:0,z:-1};
const V=(...args)=>new Vector3(...args);

// Mesh landmarks in millimetres, measured across the upper thigh, knee
// and boot. Each row gives the hip half width and depth, followed
// by knee/ankle half widths, left then right knee/ankle depths, then
// neck and skull base depths. Both arms retain their weapon grip frame.
const joints={
  Warden:  [111,  4,167,209, 19, 68, 19, 68, 53, 26],
  Bruma:   [108, -5,129,157,-12, 33,-12, 33,-39, -34],
  Vitra:   [116, -4,133,167,-12, 26,-12, 26,-48, -38],
  Coda:    [100, -3,127,156,-57,138,-57,138,-61,-82],
  Scout:   [113,  0,151,200,-126,-112,-34,141,-75,-106],
  Miro:    [104,  0,190,190,-105,-114,-22,140,-69, -87],
  Bastion: [112,  0,143,192,-116,-188,-32, 62,-81,-105],
  Suture:  [108,  4,162,188,-127,-109,-40,145,-76, -88],
  Dune:    [109, -5,150,191,-114,-104,-32,153,-76, -93],
  Myth:    [110, -3,163,190,-117,-114,-42,139,-86,-118],
  Speare:  [ 99,  1,143,174, -17, 146,-17,146,-80,-103],
  Amore:   [ 86, -7,106,135, -34, 115,-34,115,-72, -87]
};
// Heights in the neutral mesh, from the boot sole. Separate the lumbar
// bend, pelvic centre, femoral heads and knees. The belt is above the
// femur socket, especially on the high-waisted outfits.
const heights={
  Warden:[1140,1075,1048,601],
  Bruma:  [1100,1030,970,558],
  Vitra:  [1100,1021,970,566],
  Scout:  [1082, 987,950,507],
  Miro:   [1112,1016,973,519],
  Bastion:[1085, 992,952,510],
  Suture: [1100,1004,962,513],
  Dune:   [1098, 995,953,511],
  Myth:   [1090,1001,958,512],
  Speare: [1105,1010,971,518],
  Amore:  [1110,1025,983,525],
  Coda:   [1100,1012,975,522]
};

export function fitSkeleton(scene,skeleton,hero) {
  scene.userData.agent=hero;
  const [hx,hz,kx,ax,kl,al,kr,ar,neck,head]=joints[hero].map(mm=>mm*.001);
  // cloneRig shares the bind data with the asset. Copy each adjusted
  // matrix before modifying it, also when switching outfits in the viewer.
  skeleton.boneInverses=skeleton.boneInverses.slice();
  function pivot(name,x,y,z,parent) {
    const bone=scene.getObjectByName(name);
    const n=skeleton.bones.indexOf(bone);
    const bind=skeleton.boneInverses[n].clone();
    bind.setPosition(-x,-y,-z);
    skeleton.boneInverses[n]=bind;
    bone.position.set(x,y,z).sub(parent);
    return V(x,y,z);
  }
  const [waist,pelvis,hy,ky]=heights[hero].map(mm=>mm*.001);
  const root=pivot('Hips',0,pelvis,0,V());
  const lumbar=pivot('Spine',0,waist,-.012,root);
  pivot('Spine2',0,1.212,-.033,lumbar);
  // Preserve head height, weapon alignment and world-space foot targets.
  scene.userData.pelvisOffset=pelvis-.907;
  const n=pivot('Neck',0,1.52,neck,V(0,1.36,-.048));
  pivot('Head',0,1.592,head,n);
  for(const [side,sign,kz,az] of [['L',-1,kl,al],['R',1,kr,ar]]) {
    const thigh=pivot('Thigh'+side,sign*hx,hy,hz,root);
    const knee=pivot('Shin'+side,sign*kx,ky,kz,thigh);
    const ankle=pivot('Foot'+side,sign*ax,.108,az,knee);
    const toe=hero==='Amore'?.122:.139;
    pivot('Toe'+side,sign*(ax+.01),.054,az-toe,ankle);
  }
}

// The first part of each stride is planted. The ankle then trails the hip,
// folds upward, swings past the opposite knee and decelerates before contact.
// Each knot carries the value and its derivative in cycle space.
function curve(t,keys) {
  let i=1;
  while(i<keys.length-1 && keys[i][0]<t) i++;
  const [a,x,dx]=keys[i-1],[b,y,dy]=keys[i],u=(t-a)/(b-a);
  return lerp(x,y,u*u*(3-2*u))+(b-a)*u*(1-u)*((1-u)*dx-u*dy);
}
const runTravel=[[0,.312,-3.32],[.224,-.432,-3.32],[.375,-.626,0],[.62,-.145,2.7],[.81,.268,1.65],[.918,.401,0],[1,.312,-3.32]];
const runLift=[[0,0,0],[.158,0,0],[.25,.081,1.52],[.43,.364,0],[.69,.203,-.7],[.9,.077,-.48],[1,0,0]];
const roll=[[0,0,0],[.158,0,0],[.27,-.55,-5],[.446,-1.04,0],[.72,-.12,1.6],[.91,.12,0],[1,0,0]];
const walkTravel=[[0,.25,-1],[.52,-.27,-1],[.61,-.326,0],[.91,.306,0],[1,.25,-1]];
const stepLift=[[0,0,0],[.46,0,0],[.69,1,0],[.88,.58,-3],[1,0,0]];

// Distance from ankle to the end of each boot and its effective contact
// depth as the heel rises. Heels, trainers and long boots roll differently.
const kneeDrop={Warden:.165,Bruma:.105,Vitra:.114,Coda:.096,Amore:.077,Miro:.080,Scout:.058,Bastion:.083,Myth:.072,Dune:.048,Speare:.111,Suture:.071};
// Lead foot, trailing toe and lateral spacing for each kneeling silhouette.
const support={
  Warden:[-.32,.49,.056],
  Bruma:[-.305,.476,.042],
  Vitra:[-.304,.477,.042],
  Scout:[-.311,.480,.046],Bastion:[-.328,.492,.063],Myth:[-.312,.475,.044],
  Miro:[-.298,.466,.034],Suture:[-.309,.482,.039],Dune:[-.322,.484,.064],
  Speare:[-.321,.499,.043],Amore:[-.302,.469,.029],Coda:[-.319,.485,.047]
};
const soles={
  Warden:[.215,.105],
  Bruma:[.187,.091],
  Vitra:[.194,.095],
  Coda:[.181,.102],
  Amore:[.12,.106],Miro:[.174,.089],Scout:[.208,.094],Bastion:[.24,.095],
  Myth:[.229,.076],Dune:[.21,.067],Speare:[.212,.105],Suture:[.238,.068]
};

function legSolver(scene,side) {
  const bone=name=>scene.getObjectByName(name+side);
  const hip=bone('Thigh'),shin=bone('Shin'),foot=bone('Foot');
  const sign=side==='L'?-1:1;
  const axis=V(),pole=V(),a=V(),b=V(),goal=V(),upper=V(),lower=V();
  const upperQ=new Quaternion(),lowerQ=new Quaternion();
  return (pelvis,phase,move,run,duck,x,z,walkLength,kneel,rear)=>{
    const t=(phase+(sign<0?0:.5))%1;
    // Keep the feet in separate lanes on a strafe, even during a reversal.
    const lateral=Math.abs(x)*move;
    const [front,back,width]=support[scene.userData.agent]||support.Scout;
    const narrow=scene.userData.agent==='Amore';
    const stance=sign*((narrow?.106:.12)+width*duck+.105*lateral);

    const forward=lerp(-sign*.086,lerp(curve(t,walkTravel)*walkLength+.081*duck,curve(t,runTravel),run),move);
    const lift=lerp(curve(t,stepLift)*(.104-.034*duck),curve(t,runLift),run);
    const heel=smoothstep(t,.26,.54)*(1-smoothstep(t,.54,.77));
    const rollAngle=move*lerp(-.2*Math.sin(tau*(t-.455))*curve(t,stepLift)-.64*duck*heel,curve(t,roll),run)*Math.max(0,-z);
    const [toe,depth]=soles[scene.userData.agent]||soles.Scout;
    const pitch=lerp(rollAngle,rear?-1.25:0,kneel);
    const clearance=Math.max(0,(pitch<0?toe:.073)*Math.sin(Math.abs(pitch))
      +(pitch<0?lerp(.108,depth,smoothstep(-pitch,0,.85)):.108)*Math.cos(pitch)-.108);
    const sideTravel=x*forward*(1-.46*lateral);
    const offset=-sign*(.025*duck+.08*lateral)+z*forward;
    // In a stationary crouch the lead foot takes the weight. Fold the
    // other shin under the thigh and roll the boot onto its toe.
    const plant=rear?back:front;
    goal.set(sign*Math.max(.082,sign*(stance+sideTravel)),.108+Math.max(clearance,move*lift),
      lerp(offset,plant,kneel));
    axis.copy(goal).sub(pelvis).sub(hip.position);
    const l1=shin.position.length(),l2=foot.position.length();
    // Ease into full extension so the knee never locks abruptly.
    const reach=axis.length(),limit=l1+l2-.008;
    const excess=Math.max(0,reach-limit+.048);
    const d=clamp(reach-excess+.048*(1-Math.exp(-excess/.048)),Math.abs(l1-l2)+.001,limit);
    axis.normalize();
    pole.set(sign*(.12+(narrow?-.045:.063)*duck)+x*.28*move,0,-1);
    pole.addScaledVector(axis,-pole.dot(axis)).normalize();
    const along=(d*d+l1*l1-l2*l2)/(2*d);
    upper.copy(axis).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,l1*l1-along*along)));
    lower.copy(axis).multiplyScalar(d).sub(upper);
    upperQ.setFromUnitVectors(a.copy(shin.position).normalize(),upper.normalize());
    lowerQ.setFromUnitVectors(b.copy(foot.position).normalize(),lower.normalize());
    hip.quaternion.copy(upperQ);
    shin.quaternion.copy(upperQ).invert().multiply(lowerQ);
    foot.rotation.set(pitch,-sign*(.045+.12*duck),0,'YXZ');
    foot.quaternion.premultiply(lowerQ.invert());
  };
}

export function strideLength(speed,low) {
  return lerp(1.42,1.03,low)*clamp(speed/(low>.5?1.95:2.5),.46,1);
}

export function strideCycle(speed,low) {
  return lerp(strideLength(speed,low),3.32,smoothstep(speed,2.65,5.4)*(1-low));
}

// Keep first-person weapon motion in phase with support foot changes.
// Use smooth sinusoids instead of a sharp reversal at the bottom of the arc.
export function swayWeapon(hands,step,bob) {
  hands.position.set(Math.sin(step)*bob*.012,(.5+.5*Math.cos(2*step))*bob*.009,0);
}
export function swayStrength(bob,speed,low,dt) {
  const amplitude=smoothstep(speed,0,5.4)*(1-.42*low);
  return damp(bob,amplitude,14,dt);
}

export function createLocomotion(scene) {
  const bone=name=>scene.getObjectByName(name);
  const hips=bone('Hips'),spine=bone('Spine'),chest=bone('Spine2'),neck=bone('Neck'),head=bone('Head');
  const left=legSolver(scene,'L'),right=legSolver(scene,'R');
  let rearLeft=false;
  let phase=0,move=0,run=0,time=0,x=0,z=-1,walkLength=1.18;
  return function update(dt,speed,duck=0,travel) {
    const moving=speed>.01;
    if(!dt) {phase=move=run=time=x=0;rearLeft=false;z=-1;walkLength=1.18;}
    time+=dt;
    const low=clamp(duck,0,1);
    const sprint=smoothstep(speed,2.65,5.4)*(1-low);
    run=damp(run,sprint,18,dt);
    move=damp(move,moving?1:0,moving?24:18,dt);
    if(moving) {
      const stride=strideLength(speed,low);
      walkLength=damp(walkLength,stride,16,dt);
      const dir=travel || ahead;
      const length=Math.hypot(dir.x,dir.z)||1;
      x=damp(x,dir.x/length,24,dt);
      z=damp(z,dir.z/length,24,dt);
      phase=(phase+dt*speed/strideCycle(speed,low))%1;
    }
    const cycle=tau*phase,weight=Math.sin(cycle),sway=Math.cos(cycle);
    const breath=Math.sin(time*2.9);
    const contact=Math.cos(2*(cycle-.72));
    const kneel=smoothstep(low,.18,1)*(1-smoothstep(move,.035,.96));
    const drop=kneeDrop[scene.userData.agent]??.055;
    const height=lerp(.889,.499,low)-drop*kneel+.0025*breath;
    const bob=lerp(-.021-.014*Math.cos(2*cycle),-.081-.027*contact,run);
    hips.position.set(-move*(.021*weight+.009*sway),height+(scene.userData.pelvisOffset||0)+move*bob,.012+.115*low+.014*move*run);
    const balance=scene.userData.agent==='Amore'?.104:scene.userData.agent==='Speare'?.07:.032;
    const lean=balance-.226*low+move*z*(.031+.079*run);
    const turn=move*.063*sway;
    spine.rotation.set(lean,turn,.028*move*weight-.068*x*move);
    chest.rotation.set(-.42*lean+.005*breath,-.78*turn,-.017*move*weight);
    neck.rotation.x=-.56*lean;
    head.rotation.set(.004*breath,-.22*turn,-.009*weight*move);
    // Settle on the trailing leg. Keep the choice through the transition
    // so tapping Ctrl or turning the camera cannot exchange the feet.
    if(move>.96 && moving && Math.abs(z)>.25) {
      rearLeft=(curve(phase,walkTravel)-curve((phase+.5)%1,walkTravel))*z>0;
    }
    left(hips.position,phase,move,run,low,x,z,walkLength,kneel,rearLeft);
    right(hips.position,phase,move,run,low,x,z,walkLength,kneel,!rearLeft);
    return cycle;
  };
}

// Direction in the aiming frame. Strafing and backpedalling keep the muzzle
// facing the crosshair instead of rotating the whole model into the stride.
export function localTravel(dx,dz,yaw) {
  const c=Math.cos(yaw),s=Math.sin(yaw);
  return {x:dx*c-dz*s,z:dx*s+dz*c};
}
