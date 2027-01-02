import {acidFootprint} from './acid-footprint.js';
import * as T from 'three';
import {attacks} from './scenario-stages.js';
import {acidAt,travelTime,lifetime,inAcid} from './infected-acid.js';
import {noise,surfaces} from './infected-surface.js';
import {concealed} from './scenario-hunters.js';

const {smoothstep,clamp}=T.MathUtils;
const up=new T.Vector3(0,1,0),tau=Math.PI*2;
const lime=0xbbff31,amber=0xffaa4b;
const random=i=>Math.abs(Math.sin(i*12.9898+7.21)*43758.5453)%1;
const material=()=>new T.MeshBasicMaterial({toneMapped:false});
function instances(parent,name,geometry,mat,size){
  const mesh=new T.InstancedMesh(geometry,mat,size);
  mesh.name=name;mesh.frustumCulled=false;mesh.count=0;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.setColorAt(0,new T.Color());mesh.instanceColor.setUsage(T.DynamicDrawUsage);
  parent.add(mesh);return mesh;
}
function smoke(){
  // Turbulent, backlit vapour. Per-instance seed, age and alpha are packed
  // in the unused columns of a camera-facing billboard transform.
  return new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 pos;
      varying vec3 tint,state;
      void main(){
        vec4 p=modelViewMatrix*instanceMatrix[3];
        p.xy+=position.xy*instanceMatrix[0].x;
        gl_Position=projectionMatrix*p;
        tint=instanceColor;pos=2.*uv-1.;state=instanceMatrix[1].xyz;
      }`,
    fragmentShader:`
      varying vec2 pos;
      varying vec3 tint,state;
      ${noise}
      void main(){
        vec2 p=pos*2.9+state.x*43.;
        p.y-=state.y*1.3;
        float n=.55*grain(p)+.28*grain(p*2.1+state.y)+.17*grain(p*5.);
        float r=length(pos);
        float glow=1.-smoothstep(.0,.92,r);
        float cloud=(1.-smoothstep(.29,.98,r+.53*(n-.51)))*smoothstep(.19,.71,n);
        vec3 col=tint*(.17+n*.77+glow*glow*(1.-state.y)*2.);
        gl_FragColor=vec4(col,state.z*(cloud+.26*glow));
        #include <colorspace_fragment>
      }`
  });
}

export function infectedEffects(parent,game){
  const floor=surfaces(parent,game);
  const gas=instances(parent,'Spore mist',new T.PlaneGeometry(),smoke(),128);
  const liquid=instances(parent,'Venom droplets',new T.IcosahedronGeometry(1,1),
    new T.MeshPhongMaterial({specular:0xc8ff76,shininess:62,emissive:0x0a1900}),384);
  const grit=instances(parent,'Impact fragments',new T.OctahedronGeometry(),material(),320);
  const stream=instances(parent,'Strike trails',new T.CylinderGeometry(.16,1,1,5),new T.MeshBasicMaterial({
    transparent:true,opacity:.65,depthWrite:false,blending:T.AdditiveBlending}),144);
  const waves=instances(parent,'Resonance',new T.RingGeometry(.956,1,64),
    new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}),48);
  const batches=[liquid,grit,gas,stream,waves];
  const stamp=new T.Object3D(),col=new T.Color(),matrix=new T.Matrix4();
  const a=new T.Vector3(),b=new T.Vector3(),v=new T.Vector3(),dir=new T.Vector3();
  const clouds=[],wavesAt=[],trails=new Map();
  const particles=Array.from({length:320},()=>({p:new T.Vector3(),vel:new T.Vector3(),life:0}));
  let index=0;
  function put(mesh,color,power=1){
    if(mesh.count===mesh.instanceMatrix.count)return;
    stamp.updateMatrix();
    mesh.setMatrixAt(mesh.count,stamp.matrix);mesh.setColorAt(mesh.count++,col.setHex(color).multiplyScalar(power));
  }
  function puff(x,y,z,size,tint,seed,t,opacity){
    if(opacity<.003||gas.count===gas.instanceMatrix.count)return;
    matrix.set(size,seed,0,x,0,t,0,y,0,opacity,1,z,0,0,0,1);
    gas.setMatrixAt(gas.count,matrix);gas.setColorAt(gas.count++,col.setHex(tint));
  }
  function mist(at,color,size,count,life,spread){
    for(let j=0;j<count;j++){
      if(clouds.length>=96)clouds.shift();
      const angle=j*2.39996,seed=random(index+j*7);
      clouds.push({x:at.x,y:at.y,z:at.z,color,size:size*(.55+.7*seed),seed,at:game.time,
        dx:spread*Math.sin(angle)*seed,dz:spread*Math.cos(angle)*seed,life:life*(.64+seed*.45)});
    }
  }
  function spray(at,count,acid,power,normal=up,fan=null){
    for(let i=0;i<count;i++){
      const o=particles[index++%particles.length],seed=random(index*9);
      const angle=fan?fan.yaw+(random(index)-.5)*2*fan.half:i*2.39996;
      const speed=power*(.21+.79*random(index+3));
      o.vel.set(Math.sin(angle)*speed,power*(.11+.7*seed),Math.cos(angle)*speed);
      if(normal!==up){
        if(o.vel.dot(normal)<0)o.vel.reflect(normal);
        o.vel.addScaledVector(normal,.9);
      }
      o.p.copy(at).addScaledVector(normal,.021);
      o.acid=acid;o.bounced=false;o.size=(.018+seed**3*.052)*(acid?1:.76);
      o.life=o.duration=.36+random(index+11)*.57;
      o.color=acid?i%3?0x81d70e:0xe3ff7e:i%4?amber:0x726052;
    }
  }
  function scatter(dt){
    for(const o of particles){
      if(o.life<=0||(o.life-=dt)<=0)continue;
      const {p,vel}=o;
      vel.y-=dt*11.6;
      const step=vel.length()*dt;
      const hit=step&&game.skills.wallHit(p,dir.copy(vel).normalize(),step);
      const y=game.arena.ground(p.x,p.z)+o.size;
      if(hit){
        if(o.acid||o.bounced){o.life=0;continue;}
        if(hit.horizontal||hit.ceiling)dir.copy(up);
        else if(hit.normal)dir.copy(hit.normal);
        else dir.set(Math.sin(hit.yaw),0,Math.cos(hit.yaw));
        vel.reflect(dir).multiplyScalar(.27);o.bounced=true;
      }else p.addScaledVector(vel,dt);
      if(p.y<y){
        if(o.acid||o.bounced){o.life=0;continue;}
        p.y=y;vel.y*=-.26;vel.multiplyScalar(.62);o.bounced=true;
      }
      stamp.position.copy(p);stamp.quaternion.setFromUnitVectors(up,dir.copy(vel).normalize());
      const w=o.size*smoothstep(o.life,0,.23);
      stamp.scale.set(w,w*(1+vel.length()*(o.acid?.18:.42)),w);
      put(o.acid?liquid:grit,o.color);
    }
  }
  function receive(kind,p,from){
    if(kind==='start'||kind==='travel'||kind==='end'||kind==='waveComplete'){
      trails.clear();clouds.length=wavesAt.length=0;
      for(const q of particles)q.life=0;
      for(const batch of batches)batch.count=0;
      floor.finish();return;
    }
    if(kind==='remove'){trails.delete(p);return;}
    if(kind==='landingPulse'){
      const y=game.arena.ground(p.x,p.z);
      wavesAt.push({...p,y,color:0x6debd9,landing:true,at:game.time});
      return;
    }
    if(kind==='acidImpact'||kind==='acidBlocked'){
      const blocked=kind==='acidBlocked';
      spray(p.point,blocked?16:38,true,blocked?2.3:4.7,p.contact?.normal);
      mist(p.point,blocked?0x73e0ff:lime,1.05,5,.56,.83);
      return;
    }
    if(kind==='hurt'&&from?.contact)spray(v.set(p.x,.1+(p.ground||0),p.z),6,true,2.4);
    if(!['slam','rupture','landed','quake','crash','slice'].includes(kind))return;
    const spec=attacks[p.action?.name],acid=kind==='rupture',chop=!!spec?.halfAngle;
    const color=spec?.color??amber,r=spec?.radius??spec?.reach??1.5;
    const x=p.x,z=p.z,y=game.arena.ground(x,z);
    const front=chop?1.35:kind==='slam'?.84:0;
    v.set(x+Math.sin(p.yaw)*front,y+(acid?1.18:.13),z+Math.cos(p.yaw)*front);
    if(!game.arena.open(p,v))v.set(x,y+.13,z);
    spray(v,acid?76:kind==='slice'?14:49,acid,acid?6.7:6,up,chop?{yaw:p.yaw,half:spec.halfAngle}:null);
    mist(v,acid?0xa2eb21:kind==='slice'?0xab73ff:0xd99a54,acid?2.13:1.53,acid?14:7,.89,Math.min(2.65,r*.61));
    if(kind!=='slice')wavesAt.push({x,y,z,yaw:p.yaw,r,color,half:spec?.halfAngle,at:game.time});
  }

  function venom(pool){
    const {age,point,contact,r}=pool;
    if(!point)return;
    const wet=age>=travelTime,remaining=lifetime-age;
    const spread=smoothstep(age,travelTime-.15,travelTime+.14);
    floor.draw(pool,pool,r,wet?1:0,lime,age,wet?spread:age/travelTime,wet?.61+.39*smoothstep(remaining,0,.35):.79,
      Math.PI,null,acidFootprint(game.arena,pool));
    if(!contact){
      // The leading bead and its tapered wake use exactly the simulation arc.
      for(let i=0;i<=10;i++){
        const t=age-i*.011;
        if(t<0)break;
        acidAt(pool,t,stamp.position);
        acidAt(pool,t+.006,a).sub(stamp.position);
        const w=i?.119*(1-i*.081):.157;
        stamp.position.x+=.024*Math.sin(4.5*i+age*31);
        stamp.quaternion.setFromUnitVectors(up,a.normalize());
        stamp.scale.set(w,1.62*w,w);put(liquid,i%3?0x7bc70a:0xc7ff26);
      }
      puff(point.x,point.y,point.z,.83,lime,.73,age,.61);
      return;
    }
    const since=age-contact.at;
    if(!contact.body&&!contact.detached&&contact.normal.y<.5){
      floor.draw(contact,point,.56,2,lime,since,smoothstep(since,0,.16),.82*smoothstep(remaining,0,.66),Math.PI,contact.normal);
    }
    if(point.y>pool.y+.19&&since<.49){
      for(let j=0;j<8;j++){
        const t=clamp((since-j*.021)*3.32,0,1);
        if(t<=0||t>=1)continue;
        stamp.position.lerpVectors(point,b.set(pool.x,pool.y,pool.z),t*t);
        stamp.scale.set(.044,.135,.044);stamp.quaternion.identity();put(liquid,lime);
      }
    }
    if(!wet)return;
    for(let i=0;i<23;i++){
      const seed=random(i+43),u=(age*1.48+random(i))%1,angle=i*2.4;
      const range=(.24+.58*seed)*r*spread;
      stamp.position.set(pool.x+Math.cos(angle)*range,pool.y+.018,pool.z+Math.sin(angle)*range);
      if(!inAcid(game.arena,pool,stamp.position))continue;
      const w=(.046+seed*.091)*Math.sin(Math.PI*u)*smoothstep(remaining,0,.25);
      stamp.scale.set(w,w*(.5+u*.6),w);stamp.quaternion.identity();put(liquid,i%3?0x85be13:lime);
      if(i%3===0)puff(stamp.position.x,pool.y+.08+u*.68,stamp.position.z,.78+u*.78,0xc7ee42,seed,u,.62*Math.sin(Math.PI*u));
    }
  }

  function streak(z,actor,action){
    const cleave=action.name==='Cleave',slash=action.name==='Ambush';
    const t=action.age-action.impact;
    if(t<-.24||t>.19||concealed(z))return;
    const side=action.name==='AttackR'?'R_':'L_';
    const hand=actor.nodes[side+'Hand'],elbow=actor.nodes[side+'Forearm'];
    a.setFromMatrixPosition(hand.matrixWorld);
    b.setFromMatrixPosition(elbow.matrixWorld);
    a.lerp(b,cleave?-1.18:-.22);
    let trail=trails.get(z);
    if(!trail||trail.action!==action){
      trail={action,path:[]};trails.set(z,trail);
    }
    const path=trail.path;
    if(!path.length||a.distanceToSquared(path.at(-1).p)>.00016)path.push({p:a.clone(),at:game.time});
    while(path.length>18||path.length&&path[0].at<game.time-.145)path.shift();
    for(let i=1;i<path.length;i++){
      const from=path[i-1].p,to=path[i].p;
      const u=1-(game.time-path[i-1].at)/.145;
      const length=dir.subVectors(to,from).length();
      if(length>1.7||length<.0001||game.skills.wallHit(from,dir.normalize(),length))continue;
      stamp.position.lerpVectors(from,to,.5);stamp.quaternion.setFromUnitVectors(up,dir);
      const width=u*(cleave?.148:.072)*(1-smoothstep(t,.055,.19));
      stamp.scale.set(width,length*1.18,width*.54);put(stream,slash?0xf074ff:cleave?0xffaa57:0xff7452,u);
    }
  }
  function attack(z,actor){
    const action=z.action;
    if(!z.hp||!action){trails.delete(z);return;}
    const {age,name,impact}=action,spec=attacks[name],f=age/impact;
    if(f<1){
      if(name==='Leap')floor.draw(action,action,spec.reach,0,spec.color,age,f,1);
      else if(spec?.radius)floor.draw(action,z,spec.radius,0,spec.color,age,f,spec.radius>8?.6:1,spec.halfAngle);
    }
    if(name==='Shriek'||name==='Roar'){
      a.setFromMatrixPosition(actor.nodes.Head.matrixWorld);
      dir.set(Math.sin(z.yaw),0,Math.cos(z.yaw));
      stamp.quaternion.setFromUnitVectors(b.set(0,0,1),dir);
      const wall=game.skills.wallHit(a,dir,3.2);
      const range=wall?a.distanceTo(wall.pos):3.2;
      for(let i=0;i<5;i++){
        const u=(age-impact+.57-i*.16)/.86;
        if(u<=0||u>=1||u*2.85+.2>=range)continue;
        stamp.position.copy(a).addScaledVector(dir,u*2.85+.2);
        stamp.scale.setScalar(.1+u*1.58);put(waves,spec.color,(1-u)*1.31);
        puff(stamp.position.x,stamp.position.y,stamp.position.z,u*2.57,spec.color,.47,u,.51*(1-u));
      }
    }
    if(name==='AcidSpit'||name==='Rupture'){
      const spit=name==='AcidSpit';
      a.setFromMatrixPosition(actor.nodes[spit?'Head':'Spine01'].matrixWorld);
      a.x+=Math.sin(z.yaw)*(spit?.14:.32);a.z+=Math.cos(z.yaw)*(spit?.14:.32);
      const heat=smoothstep(f,.13,1)*(1-smoothstep(f,1,1.21));
      puff(a.x,a.y,a.z,spit?.97:2.79,lime,.6,age,heat*.76);
      if(spit&&f<1){
        stamp.position.copy(a);stamp.scale.setScalar(.125*heat);stamp.quaternion.identity();put(liquid,lime);
      }
    }
    if(name==='AttackL'||name==='AttackR'||name==='Cleave'||name==='Ambush'||name==='Pounce')streak(z,actor,action);
  }
  function update(dt,live){
    for(const mesh of batches)mesh.count=0;
    for(const [z,actor] of live)attack(z,actor);
    for(const pool of game.pools)venom(pool);
    for(let i=wavesAt.length-1;i>=0;i--){
      const w=wavesAt[i],u=(game.time-w.at)/.69;
      if(u>=1){wavesAt.splice(i,1);continue;}
      const progress=1-(1-u)**4;
      floor.draw(w,w,w.r,3,w.color,u,progress,1-smoothstep(u,.34,1),w.half);
      // Lift short streaks off the front so the caster sees the pulse at eye level.
      if(w.landing&&u<.7){
        stamp.quaternion.identity();
        for(let j=0;j<28;j++){
          const angle=tau*j/28,r=w.r*progress;
          const x=w.x+Math.sin(angle)*r,z=w.z+Math.cos(angle)*r;
          const h=(.38+.48*random(j))*Math.sin(Math.PI*u/.7);
          stamp.position.set(x,w.y+h,z);
          if(!game.arena.open(w,stamp.position)||game.skills.separated(w,stamp.position))continue;
          stamp.scale.set(.046,h*.85,.046);
          put(stream,w.color,2*(1-u/.7));
        }
      }
    }
    floor.finish();
    for(let i=clouds.length-1;i>=0;i--){
      const q=clouds[i],t=(game.time-q.at)/q.life;
      if(t>=1){clouds.splice(i,1);continue;}
      const slide=1-(1-t)**4;
      b.set(q.x+q.dx*slide,q.y+t*.94,q.z+q.dz*slide);
      if(game.arena.open(q,b,0,q.y,b.y))puff(b.x,b.y,b.z,q.size*(.44+1.1*slide),q.color,q.seed,t,.82*(1-t)**1.4);
    }
    scatter(dt);
    for(const mesh of batches){
      mesh.visible=mesh.count>0;
      if(mesh.visible)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
    }
  }
  return {receive,update};
}
