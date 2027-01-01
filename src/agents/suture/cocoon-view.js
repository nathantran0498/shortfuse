import * as T from '../../../vendor/three.module.min.js';

const v=(...a)=>new T.Vector3(...a),ease=T.MathUtils.smoothstep;
const shell=new T.SphereGeometry(1,40,32),gem=new T.OctahedronGeometry(1);
const hoop=new T.TorusGeometry(1,.015,5,64,4.98),ring=new T.RingGeometry(.975,1,96);
const beam=new T.CylinderGeometry(1,1,1,8,1,true).rotateX(Math.PI/2).translate(0,0,.5);
const shine=new T.MeshBasicMaterial({color:0xf1dcff});
const ice=new T.MeshBasicMaterial({color:0x8cefff});
const violet=new T.MeshBasicMaterial({color:0xc695ff});
const glass=new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{time:{value:0},alpha:{value:1}},
  vertexShader:`
    varying vec3 p,n,e;
    void main(){
      p=position;n=normalMatrix*normal;
      vec4 view=modelViewMatrix*vec4(position,1.);
      e=-view.xyz;gl_Position=projectionMatrix*view;
    }`,
  fragmentShader:`
    uniform float time,alpha;
    varying vec3 p,n,e;
    void main(){
      float f=pow(max(0.,1.-abs(dot(normalize(n),normalize(e)))),1.85);
      float h=p.y,th=atan(p.z,p.x+.00001);
      float twist=h*1.72+.12*sin(5.*h);
      float a=cos((th+twist)*10.+time);
      float b=cos((th-twist)*10.+time);
      float band=cos(th*6.+h*10.+.48*sin(h*8.+time)-time*.62);
      float light=pow(max(0.,cos(h*4.+time*3.)),18.);
      vec3 col=mix(vec3(.095,.025,.23),vec3(.33,.085,.74),.48+.43*band);
      col+=f*vec3(.39,.65,1.)+vec3(.32,.15,.42)*light;
      col+=smoothstep(.94,1.,a)*vec3(.67,.51,1.)+smoothstep(.955,1.,b)*vec3(.19,.78,1.);
      float opacity=.43+.42*f+.09*band+.08*light+.5*smoothstep(.905,1.,max(a,b));
      gl_FragColor=vec4(col,alpha*min(1.,opacity));
    }`
});
function add(root,geometry,material) {
  const m=new T.Mesh(geometry,material);
  root.add(m);
  return m;
}
// Share geometry and programs between the palm, bolt and prison. The weave
// is drawn in one pass instead of building separate tubes for each strand.
export function cocoonCore() {
  const group=new T.Group(),body=add(group,shell,glass);
  group.name='CocoonCore';
  body.scale.set(.69,1.22,.69);
  let time=0,alpha=1;
  body.onBeforeRender=()=>{
    glass.uniforms.time.value=time;
    glass.uniforms.alpha.value=alpha;
    glass.uniformsNeedUpdate=true;
  };
  for(const side of [-1,1]) {
    const cap=add(group,gem,shine);
    cap.position.y=side*1.22;cap.scale.set(.08,.16,.08);
  }
  const loops=[ice,violet,shine].map(m=>add(group,hoop,m));
  group.userData.sample=(t,charge=0,prison=false)=>{
    time=t;alpha=prison?.96:1;
    body.rotation.y=t*.38;
    loops.forEach((m,i)=>{
      m.rotation.set(prison?1.31+i*.17:.55+i*.9,prison?0:t*(1+i*.18),t*2+i*1.9);
      m.position.y=prison?.52*Math.sin(t*2+i*2.21):0;
      m.scale.setScalar(prison?.76-.12*Math.abs(m.position.y):1.09+.062*charge);
    });
  };
  return group;
}

export function cocoonView(o) {
  const root=new T.Group(),bolt=cocoonCore(),cell=cocoonCore(),trail=new T.Group();
  root.add(bolt,cell,trail);
  const pixels=new T.MeshBasicMaterial({color:0xb597ff,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  const rim=pixels.clone(),glow=pixels.clone();
  rim.color.setHex(0x89ebff);
  const wave=add(root,ring,rim),flare=add(root,shell,glow);
  wave.rotation.x=-Math.PI/2;
  for(const [radius,m] of [[.013,shine],[.037,pixels],[.083,glow]]) {
    add(trail,beam,m).scale.set(radius,radius,1);
  }
  const shards=new T.InstancedMesh(gem,pixels,40),spark=new T.Object3D();
  shards.frustumCulled=false;root.add(shards);
  const head=v(),origin=v(),tail=v(),axis=v(0,0,1),direction=v();
  let frozen=false;
  function draw(t,inside=false,breaking=false) {
    const age=o.impact?t-o.travel:-1;
    const end=o.impact??o.aim;
    bolt.visible=trail.visible=!breaking && age<.18;
    if(bolt.visible) {
      const fraction=o.impact?1:o.traveled/Math.max(.001,o.aimDistance);
      if(fraction>1) head.copy(o.start).addScaledVector(o.dir,o.traveled);
      else head.lerpVectors(origin,end,fraction);
      const fade=1-ease(age,0,.18);
      bolt.position.copy(head);
      bolt.scale.setScalar((.055+.051*ease(t,0,.125))*fade);
      bolt.userData.sample(t*3,1);
      tail.lerpVectors(origin,head,1-fade);
      trail.position.copy(tail);
      // All points are in simulation space, including a rotated studio set.
      direction.subVectors(fraction>1?head:end,tail);
      if(direction.lengthSq()) trail.quaternion.setFromUnitVectors(axis,direction.normalize());
      trail.scale.set(fade,fade,head.distanceTo(tail));
    }
    const burst=!!o.burst && !inside && !breaking && age>=0;
    wave.visible=burst && age<.92;
    flare.visible=burst && age<.34;
    pixels.opacity=.57;glow.opacity=.24;
    if(wave.visible) {
      wave.position.set(end.x,o.floor+.026,end.z);
      wave.scale.setScalar(o.radius*ease(age,0,.4));
      rim.opacity=.9*(1-ease(age,.33,.92));
      flare.position.copy(end);flare.scale.setScalar(.13+ease(age,0,.34)*.86);
      glow.opacity=.45*(1-ease(age,.02,.34));
    }
    cell.visible=!!o.target && !inside && !breaking;
    if(cell.visible) {
      cell.position.set(o.x,o.y+1.23,o.z);
      cell.scale.setScalar(.04+.96*ease(age,0,.33)+.1*Math.sin(Math.PI*ease(age,.24,.54)));
      cell.userData.sample(age,0,true);
    }
    shards.visible=breaking || burst && age<.55;
    if(!shards.visible) return;
    const u=breaking?t:age;
    pixels.opacity=1-ease(u,.16,.54);
    if(breaking) shards.position.set(o.x,o.y+1.23,o.z);
    else shards.position.copy(end);
    for(let i=0;i<shards.count;i++) {
      const a=i*2.4+u*.57,r=(breaking?.61:.06)+u*(1.2+i%7*.45);
      spark.position.set(Math.cos(a)*r,((i*17%41)/20-1)*(breaking?1.1:1.85*u)-u*u,Math.sin(a)*r);
      spark.rotation.set(a,u*6,i);
      spark.scale.set(.018,.064,.012);
      spark.updateMatrix();shards.setMatrixAt(i,spark.matrix);
    }
    shards.instanceMatrix.needsUpdate=true;
  }
  root.userData.animate=(dt,pov,camera,socket)=>{
    if(!frozen) {
      origin.copy(socket?.(o,camera,pov)??o.start);
      frozen=true;
    }
    draw(o.age,pov===o.target);
  };
  root.userData.duration=.55;
  root.userData.sample=t=>draw(t,false,true);
  root.userData.dispose=()=>{shards.dispose();pixels.dispose();rim.dispose();glow.dispose();};
  return root;
}
