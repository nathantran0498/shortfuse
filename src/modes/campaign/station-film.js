import * as T from 'three';
import {performer,extra,contactShadow,releaseSet} from './campaign-film.js';
import {coach,filmDuration,marks} from './station-boarding.js';
import {scenery} from './scenario-scenery.js';
import {finishes,sides} from './station-materials.js';
import {buildCar} from './station-train.js';

const {smoothstep}=T.MathUtils;
export const departureCues=[
  [.04,'beep'],[.26,'stationDoors'],[1.06,'stationLatch'],[2.4,'zRoar'],
  [3.55,'stationRelay'],[4.51,'zShriek'],[5.06,'stationLatch'],[5.38,'stationHorn'],
  [5.77,'stationRoll'],[6.25,'zRoar'],[6.51,'stationRoll'],[7.08,'stationRoll'],
  [7.54,'stationRoll'],[7.87,'zShriek'],[8.01,'stationRoll'],[8.42,'stationRoll'],
  [8.82,'stationRoll'],[9.16,'stationRoll'],[9.55,'stationRoll'],[9.89,'stationRoll'],[10.26,'stationRoll']
];

// The camera sees beyond the playable platform. The set follows the same
// centreline as the live car, with a long runout and a tunnel at the far end.
function track(scene){
  const stage=new T.Group();scene.add(stage);
  const {box,sign,finish}=scenery(stage);
  const steel=0x334956,dark=0x0e1c29,cream=0x96aab2,blue=0x027276;
  const glow=(x,y,z,w,h,d,c)=>box(x,y,z,w,h,d,c,0,0,true);
  box(0,-.307,8,18,.18,66,dark);
  box(0,6.36,8,18,.25,66,dark);
  box(-4.94,.176,6,6.04,.282,58,0x455866);
  box(-2.045,.328,6,.228,.024,58,0xffbf4a);
  for(let i=-18;i<33;i++){
    box(-4.94,.319,i,6.035,.005,.013,dark);
    for(const s of sides)box(-2.38,.323,i+s*.25,.238,.012,.08,cream);
  }
  for(let j=-30;j<65;j++)box(0,-.128,j*.62,3.14,.084,.191,steel);
  for(const s of sides){
    box(.859*s,-.047,8,.136,.095,66,cream);
    const x=s<0?-8:3.61;
    box(x,3,8,.14,6.43,66,steel);
    box(x-.08*s,2.74,6,.055,.986,58,blue);
    glow(x-.123*s,2.169,6,.044,.041,58,s<0?0xff9637:0x60eeda);
    for(let j=-4;j<=6;j++){
      const z=j*5.6;
      box(x-.18*s,2.94,z,.279,6.05,.43,dark);
      glow(x-.328*s,3.318,z,.022,1.64,.118,0xb1f8fc);
      box(s*2.42,5.807,z,.637,.22,5.6,steel);
      glow(s*2.42,5.667,z,.32,.059,4.973,0xbffff3);
      if(j<5)sign(x-.133*s,2.767,z+2.8,-s*Math.PI/2,3.3,.704,'STATION','#054f56','#e7ffff');
    }
  }
  for(let i=-4;i<6;i++){
    const z=i*5.6+.6;
    box(-6.81,3,z,.657,6.28,.702,0x637988);
    box(-6.81,2.482,z,.681,.968,.726,blue);
    glow(-6.81,1.936,z,.69,.08,.757,0xffac41);
    box(-1.88,5.993,z,11.72,.49,.23,steel);
    sign(-4.86,4.57,z,Math.PI,3.43,.62,'02   /   NORTH','#091b25','#ffb94a');
    for(const s of sides)box(-4.86+s*1.27,5.37,z,.047,1.079,.047,cream);
  }
  box(-5,3,25,5.4,6.48,.7,dark);
  box(0,5.399,25,8.2,1.869,.7,dark);
  for(const s of sides){
    box(s*2.779,2.2,32,.704,4.599,14,dark);
    glow(s*2.474,2.18,24.59,.073,4.38,.085,0x6affdf);
    for(let i=0;i<9;i++)glow(s*2.403,1.51,25+i*1.7,.058,.143,.222,0xff7235);
  }
  finish();
  return stage;
}

function passenger(scene,p,mark,assets,library){
  const actor=performer(scene,p,assets,library,mark!==marks[2]);
  const {root,motion,chest,model}=actor;
  root.position.set(mark.x,coach.floor,mark.z);
  const index=marks.indexOf(mark);
  let reload=false;
  function pose(t,dt){
    const brace=smoothstep(t,5.32,5.8)-smoothstep(t,5.88,6.52);
    const look=Math.sin(t*1.7+index*1.8);
    const check=index===2&&t>2.47;
    if(check&&!reload){motion.play('Reload');reload=true;}
    root.rotation.y=Math.PI+mark.yaw+.087*look+.12*brace;
    const duck=mark.duck+Math.min(1-mark.duck,.084)*brace;
    model.update(dt,0,duck);
    chest.rotation.x=mark.pitch+.028*Math.sin(t*3.1+index)+.13*brace+
      (index===0?.17*smoothstep(t,1.4,3.2):index===2?.31*smoothstep(t,2.18,2.63):0);
    root.userData.deform.pose(dt,motion,duck);
  }
  // Allow the draw and crouch to settle before cutting to the interior.
  for(let i=0;i<12;i++)pose(0,.085);
  return {root,pose,dispose:actor.dispose};
}

function pursuer(stage,asset,i,legacy,shadow){
  const zombie=extra(stage,asset,i,legacy,shadow);
  const {body,shade,mixer,sprint,reach,speed,run,stride}=zombie;
  const lane=-2.38-(i%3)*.99;
  const contact=4.66+i*.147,at=.22-Math.floor(i/3)*1.23;
  function update(t,inView){
    const chase=Math.max(0,t-5.66-i*.081);
    const runout=chase-.37*(1-Math.exp(-chase/.37));
    const ramp=smoothstep(t,contact-.37,contact+.19);
    const z=at+speed*(Math.min(0,t-contact)+runout);
    const x=lane-.73*(1-ramp)+.092*Math.sin(3.2*t+i);
    const grab=ramp*(1-smoothstep(chase,0,.69));
    body.position.set(x,.319,z);body.rotation.y=.12+.99*grab;
    shade.position.set(x,.331,z);
    body.visible=shade.visible=inView(body.position);
    if(!body.visible)return;
    const swing=grab*.96+(1-grab)*.33*smoothstep(chase,.38,1.42);
    sprint.setEffectiveWeight(1-swing);reach.setEffectiveWeight(swing);
    sprint.time=(run.duration*((z+60)/stride)+i*.17)%run.duration;
    reach.time=(t-contact+reach.getClip().duration*10+.37)%reach.getClip().duration;
    mixer.update(0);
  }
  return {update,dispose:zombie.dispose};
}

export function departure(assets,library,roster,legacy=false){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(52,1,.026,115);
  scene.background=new T.Color(0x091b28);scene.fog=new T.FogExp2(0x0a2131,.037);
  const stage=track(scene);
  const {open}=buildCar(scene,finishes());
  const sun=new T.DirectionalLight(0xffdba4,2.05);sun.position.set(-5,6,4);
  const rim=new T.DirectionalLight(0x82e2ff,1.89);rim.position.set(2,4,-4);
  const lamp=new T.PointLight(0xffe3bd,7,5,2);lamp.position.set(-.14,2.74,0);
  const streak=new T.PointLight(0x37f4ff,12,5,2);
  scene.add(sun,rim,lamp,streak,new T.HemisphereLight(0xa0cbea,0x667b8a,1.02));
  const shadow=contactShadow();
  const team=roster.map(({p,mark})=>{
    const shade=shadow.clone();shade.position.set(mark.x,.684,mark.z);scene.add(shade);
    return passenger(scene,p,mark,assets,library);
  });
  // These are visual extras only. They never join the combat roster.
  const pack=Array.from({length:12},(_,i)=>pursuer(stage,assets[i%4===2?'walker':'runner'],i,legacy,shadow));
  // Animated limbs extend beyond a skinned mesh's rest bounds. Use a
  // generous character volume so off-camera crowds skip GPU skinning.
  const frustum=new T.Frustum(),clip=new T.Matrix4(),bounds=new T.Sphere(new T.Vector3(),1.65);
  function inView(pos){
    bounds.center.copy(pos);bounds.center.y+=.93;bounds.center.z+=stage.position.z;
    return frustum.intersectsSphere(bounds);
  }
  function render(renderer,t,dt,aspect){
    const shift=.87*Math.max(0,t-5.32)**2;
    stage.position.z=-shift;
    open(1-smoothstep(t,.26,1.03));
    streak.position.set(-2.55,2.68,4.3-(shift%8.6));
    const set=(pos,at,fov)=>{
      camera.position.set(...pos);camera.lookAt(...at);
      camera.aspect=aspect;camera.fov=Math.min(100,fov*Math.max(1,1.38/aspect));camera.updateProjectionMatrix();
    };
    if(t<1.47){
      const f=t/1.47;
      set([-4.74+f*.85,1.587+f*.16,1.24-f*1.56],[-1.5,1.79,0],56);
    }else if(t<5.15){
      // Two complementary angles on this run's actual survivors. A lone
      // survivor gets a continuous push-in instead of a cut to empty seats.
      const front=t<3.32||team.length===1,k=front?1:-1;
      const f=team.length===1?(t-1.47)/3.68:front?(t-1.47)/1.85:(t-3.32)/1.83;
      const pair=team.length>=(front?4:3);
      set([k*(-.51+.89*f),2.18-.23*f,-k*(.64-.57*f)],
        [pair?0:k*.45,front?2.016:1.922,k*2.18],pair?54:43);
    }else if(t<6.64){
      const f=(t-5.15)/1.49;
      set([-.32-.43*f,1.87,-.096],[-3.21,1.972,.31-.8*f],59);
    }else if(t<8.72){
      const f=(t-6.64)/2.08;
      set([-6.21,.979+.57*f,4.85-1.89*f],[-2.27,1.635,-1.03-2.41*f],64);
    }else{
      const f=(t-8.72)/(filmDuration-8.72);
      set([-5.537+1.62*f,1.483+1.55*f,1.28+3.7*f-shift],[-.91,1.765,-5.81],57-15*f);
    }
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const member of team){
      // Keep the reload playing across the cut, even while facing the other pair.
      member.pose(t,dt);
      bounds.center.copy(member.root.position);bounds.center.y+=.93;
      member.root.visible=frustum.intersectsSphere(bounds);
    }
    for(const extra of pack)extra.update(t,inView);
    renderer.clear();renderer.render(scene,camera);
  }
  return {render,cues:departureCues,dispose:()=>releaseSet(scene,[...team,...pack])};
}
