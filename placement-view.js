import * as T from './vendor/three.module.min.js';
import {metre} from './skills.js?v=codaRig1';

// Local only. Preview geometry never participates in raycasts, spotting, audio
// or the ability inventory. Reuse the same four meshes while aiming.
export function placementView(world,makeGadget,color=0x13ffca) {
  const root=new T.Group(),models=new Map();
  root.name='Placement';root.visible=false;world.add(root);
  const uniforms={tint:{value:new T.Color()},time:{value:0}};
  const hologram=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      varying vec3 vWorld,vNormal,vView;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        vWorld=(modelMatrix*vec4(position,1.)).xyz;
        vNormal=normalMatrix*normal;
        vView=-p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 vWorld,vNormal,vView;
      uniform vec3 tint;
      uniform float time;
      void main(){
        vec3 n=normalize(vNormal);
        float rim=pow(1.-clamp(dot(n,normalize(vView)),0.,1.),2.);
        float stripe=step(.81,fract(vWorld.y*17.-time*.74));
        float sweep=pow(.5+.5*cos(vWorld.y*7.-time*4.),14.);
        float glow=.43*rim+.28*sweep+.12*stripe;
        gl_FragColor=vec4(mix(tint,vec3(1.),glow),.26+glow+.13*max(0.,n.y));
        #include <colorspace_fragment>
      }`
  });
  const ink=new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide});
  const underlay=new T.MeshBasicMaterial({color:0x061f2c,transparent:true,opacity:.64,depthWrite:false,side:T.DoubleSide});
  const wire=new T.LineBasicMaterial({transparent:true,depthWrite:false});
  const dots=new T.LineDashedMaterial({dashSize:.115,gapSize:.08,transparent:true,depthWrite:false});
  const trailGeo=new T.BufferGeometry();
  const points=new T.BufferAttribute(new Float32Array(56*3),3);
  const distances=new T.BufferAttribute(new Float32Array(56),1);
  trailGeo.setAttribute('position',points);trailGeo.setAttribute('lineDistance',distances);
  const trail=new T.Line(trailGeo,dots);
  trail.frustumCulled=false;root.add(trail);
  function part(parent,geo,material,x,y,z) {
    const mesh=new T.Mesh(geo,material);
    mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  }
  function create(kind) {
    const model=new T.Group();
    root.add(model);models.set(kind,model);
    if(kind==='rift') {
      const shape=new T.BoxGeometry();
      const pane=part(model,shape,hologram,0,.5,0);
      pane.add(new T.LineSegments(new T.EdgesGeometry(shape),wire));
    } else if(kind==='wall') {
      const width=7*metre,height=2*metre;
      const panel=new T.BoxGeometry(metre-.02,height,.34);
      const edges=new T.EdgesGeometry(panel);
      for(let i=-3;i<=3;i++) {
        const pane=part(model,panel,hologram,i*metre,height/2,0);
        pane.add(new T.LineSegments(edges,wire));
      }
      for(const sign of [-1,1]) {
        part(model,new T.BoxGeometry(width,.025,.012),ink,0,height-.025,sign*.175);
        part(model,new T.BoxGeometry(width,.042,.012),ink,0,.032,sign*.175);
      }
    } else {
      const body=makeGadget(kind);
      body.traverse(m=>{if(m.isMesh) m.material=hologram;});
      model.add(body);
      const pad=new T.Group();
      model.add(pad);
      if((kind==='camera'||kind==='atomizer')) pad.position.set(0,.13,.11);
      else {pad.rotation.x=-Math.PI/2;pad.position.y=.008;}
      const r=(kind==='camera'||kind==='atomizer')?.44:.48;
      part(pad,new T.RingGeometry(r-.067,r+.038,64),underlay,0,0,0);
      part(pad,new T.RingGeometry(r-.034,r+.006,64),ink,0,0,.002);
      for(let i=0;i<4;i++){
        const a=i*Math.PI/2;
        part(pad,new T.RingGeometry(r+.035,r+.072,10,1,a-.3,.6),ink,0,0,0);
        part(pad,new T.PlaneGeometry(.195,.042),ink,r*Math.cos(a),r*Math.sin(a),0).rotation.z=a;
      }
    }
    return model;
  }
  return (kind,result,dt)=>{
    root.visible=!!result?.at;
    if(!root.visible) return;
    const {at,valid,path}=result;
    const model=models.get(kind)||create(kind);
    for(const child of models.values()) child.visible=child===model;
    model.position.set(at.x,at.y,at.z);
    if(kind==='rift') model.scale.set(at.w,at.h,at.d);
    model.rotation.y=at.yaw||0;
    uniforms.time.value+=dt;
    const tint=uniforms.tint.value.setHex(valid?color:0xff354c);
    ink.color.copy(tint);wire.color.copy(tint);dots.color.copy(tint);
    trail.visible=!!path;
    if(path) {
      let d=0;
      for(let i=0;i<path.length;i++) {
        if(i) d+=path[i].distanceTo(path[i-1]);
        points.setXYZ(i,path[i].x,path[i].y,path[i].z);
        distances.setX(i,d);
      }
      trailGeo.setDrawRange(0,path.length);
      points.needsUpdate=distances.needsUpdate=true;
    }
  };
}
