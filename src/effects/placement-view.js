import * as T from '../../vendor/three.module.min.js';
import {wardenKeys} from '../agents/warden/warden.js';
import {wardenDevice} from '../agents/warden/warden-devices.js';
import {metre} from './sand.js';
import {makeSensor} from '../agents/coda/coda-devices.js';

const placements=new Set(['interceptor','gate','disarm','rift','wall','trap','alarm','camera','atomizer','perfume','wild','laser','surge','optic',
  'lock','drone','sensor','footdisc','aftershock','echo','tether','sandwall','sandstorm','cyclone']);
export const hasPlacement=kind=>placements.has(kind);
const up=new T.Vector3(0,1,0);
const tau=2*Math.PI;

// Ground traces use actual world coordinates. Keep the interior clear for aiming.
function groundGuide(root,ink,ground) {
  const geometry=new T.BufferGeometry();
  const vertices=new T.BufferAttribute(new Float32Array(1024*6*3),3);
  vertices.setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position',vertices);
  const guide=new T.Mesh(geometry,ink);
  guide.name='PlacementFootprint';guide.frustumCulled=false;
  // A dim second pass keeps the boundary legible behind cover without
  // sampling any opponents or revealing their positions.
  const hiddenInk=ink.clone();
  hiddenInk.depthFunc=T.GreaterDepth;
  hiddenInk.opacity=.38;
  const behind=new T.Mesh(geometry,hiddenInk);
  behind.frustumCulled=false;
  root.add(guide,behind);
  return ({kind,at,edges,radius,range,halfAngle,width,travel},time,resultFan)=>{
    let count=0;
    const {x,z,yaw=0}=at;
    function segment(ax,az,bx,bz,w=.025,rim=false) {
      const len=Math.hypot(bx-ax,bz-az);
      if(len<.0001) return;
      const dx=(bz-az)*w/len,dz=(ax-bx)*w/len;
      const y1=ground(ax,az)+.048,y2=ground(bx,bz)+.048;
      if(Math.abs(y1-y2)>.36) return;
      // A floor-only ribbon can project to less than a pixel at the far edge.
      if(rim) {
        vertices.setXYZ(count++,ax,y1,az);
        vertices.setXYZ(count++,ax,y1+.06,az);
        vertices.setXYZ(count++,bx,y2+.06,bz);
        vertices.setXYZ(count++,bx,y2+.06,bz);
        vertices.setXYZ(count++,bx,y2,bz);
        vertices.setXYZ(count++,ax,y1,az);
        return;
      }
      vertices.setXYZ(count++,ax-dx,y1,az-dz);
      vertices.setXYZ(count++,ax+dx,y1,az+dz);
      vertices.setXYZ(count++,bx+dx,y2,bz+dz);
      vertices.setXYZ(count++,bx+dx,y2,bz+dz);
      vertices.setXYZ(count++,bx-dx,y2,bz-dz);
      vertices.setXYZ(count++,ax-dx,y1,az-dz);
    }
    function arc(a,b,r1,r2,w,rim=false){
      segment(x+r1*Math.cos(a),z+r1*Math.sin(a),x+r2*Math.cos(b),z+r2*Math.sin(b),w,rim);
    }
    // Upright ticks show the rim at eye level even when the floor is foreshortened.
    function tick(px,pz,dx,dz,height) {
      const y=ground(px,pz)+.045;
      vertices.setXYZ(count++,px-dx,y,pz-dz);
      vertices.setXYZ(count++,px+dx,y,pz+dz);
      vertices.setXYZ(count++,px,y+height,pz);
    }
    if(edges || radius) {
      const n=edges?.length||128;
      for(let i=0;i<n;i++) {
        const a=tau*i/n,b=tau*(i+1)/n;
        const r1=edges?edges[i]:radius,r2=edges?edges[(i+1)%n]:radius;
        arc(a,b,r1,r2,.052,!!kind);
        if(kind==='cyclone') arc(a,b,7*metre,7*metre,.045,true);
        if(i%(n/32)===0 && r1>.45) {
          arc(a,a,r1-.32,r1,.032);
          if(kind) tick(x+r1*Math.cos(a),z+r1*Math.sin(a),.046*Math.sin(a),-.046*Math.cos(a),i%(n/8)? .45:1);
        }
      }
      // The perimeter of a self-cast field can be hidden by nearby cover.
      const wave=1.2+(time*.65%1)*3.6;
      if(edges || radius>8) for(let i=0;i<64;i++) {
        if(edges && edges[i*n/64]<wave) continue;
        arc(i*tau/64,(i+.58)*tau/64,wave,wave,.025);
      }
    } else if(range) {
      const start=-Math.PI/2-yaw-halfAngle,step=2*halfAngle/64;
      for(let i=0;i<64;i++) {
        const a=start+i*step;
        arc(a,a+step,range,range,.046);
        if(i%3===0) arc(a,a+step,.9,.9);
      }
      if(resultFan) {
        const scan=range*((time*.74)%1);
        for(let i=0;i<64;i++) arc(start+i*step,start+(i+1)*step,scan,scan,.023);
        for(let r=1.6;r<range;r+=1.2) arc(start+halfAngle,start+halfAngle,r,r+.32,.018);
      }
      for(const a of [start,start+2*halfAngle]) {
        for(let r=.45;r<range;r+=.54) arc(a,a,r,Math.min(range,r+.33));
      }
    } else if(width && kind!=='laser') {
      const c=Math.cos(yaw),s=Math.sin(yaw);
      const line=(a,d,b,e)=>segment(x+a*c-d*s,z-a*s-d*c,x+b*c-e*s,z-b*s-e*c,.042,kind==='surge' && d===travel && e===travel);
      for(const d of [0,travel]) for(let i=0;i<32;i++) line(width*(i/32-.5),d,width*((i+1)/32-.5),d);
      if(kind==='surge') for(let i=-4;i<=4;i++) {
        const a=i*width/8;
        tick(x+a*c-travel*s,z-a*s-travel*c,c*.065,-s*.065,i%4?.6:1.6);
      }
      for(const a of [-width/2,0,width/2]) for(let d=0;d<travel;d+=.5) line(a,d,a,Math.min(travel,d+.28));
    }
    guide.visible=count>0;
    behind.visible=guide.visible && !!kind;
    hiddenInk.color.copy(ink.color);
    geometry.setDrawRange(0,count);
    if(count) vertices.needsUpdate=true;
  };
}

// Local only. Preview geometry never participates in raycasts, spotting, audio
// or the ability inventory. Reuse each model while aiming.
export function placementView(world,makeGadget,color=0x13ffca,ground=()=>0) {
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
  const drawGuide=groundGuide(root,ink,ground);
  const underlay=new T.MeshBasicMaterial({color:0x061f2c,transparent:true,opacity:.64,depthWrite:false,side:T.DoubleSide});
  const wire=new T.LineBasicMaterial({transparent:true,depthWrite:false});
  const dots=new T.LineDashedMaterial({dashSize:.115,gapSize:.08,transparent:true,depthWrite:false});
  const trailGeo=new T.BufferGeometry();
  const points=new T.BufferAttribute(new Float32Array(121*3),3);
  const distances=new T.BufferAttribute(new Float32Array(121),1);
  trailGeo.setAttribute('position',points);trailGeo.setAttribute('lineDistance',distances);
  const trail=new T.Line(trailGeo,dots);
  trail.frustumCulled=false;root.add(trail);
  function part(parent,geo,material,x,y,z) {
    const mesh=new T.Mesh(geo,material);
    mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  }
  function create(kind) {
    const model=new T.Group();
    model.name='Preview-'+kind;
    root.add(model);models.set(kind,model);
    if(kind==='laser') {
      // Sight down the actual square beam. The far frame remains visible
      // through cover because the shot itself penetrates walls.
      const shape=new T.BoxGeometry(1,1,1).translate(0,0,-.5);
      const rails=new T.LineSegments(new T.EdgesGeometry(shape),
        new T.LineBasicMaterial({transparent:true,opacity:.44,depthTest:false,depthWrite:false}));
      shape.dispose();
      rails.material.color=ink.color;
      rails.renderOrder=40;
      model.add(rails);
      const cap=ink.clone();
      cap.color=ink.color;
      cap.depthTest=false;
      for(const side of [-.5,.5]) {
        part(model,new T.PlaneGeometry(1,.043),cap,0,side,-1).renderOrder=41;
        part(model,new T.PlaneGeometry(.043,1),cap,side,0,-1).renderOrder=41;
      }
    } else if(kind==='rift') {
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
      if(!['tether','cyclone','sandstorm','sandwall','aftershock','optic','surge'].includes(kind)) {
        const body=wardenKeys[kind]?wardenDevice(wardenKeys[kind]).root:kind==='sensor'?makeSensor().root:makeGadget(kind);
        if(kind==='echo') body.position.y=.055;
        if(kind==='footdisc') {
          body.children[0].position.y=0;
          body.children[0].rotation.z=Math.PI/2;
        }
        body.traverse(m=>{
          if(m.name==='Fragrance') m.visible=false;
          else if(m.isMesh) m.material=hologram;
        });
        model.add(body);
      }
      const pad=new T.Group();
      model.add(pad);
      if((kind==='camera'||kind==='atomizer')) pad.position.set(0,.13,.11);
      else {pad.rotation.x=-Math.PI/2;pad.position.y=kind==='footdisc'?-.078:.008;}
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
    if(kind==='gate') {
      if(!model.userData.span) model.userData.span=part(model,new T.BoxGeometry(.035,1,.035),ink,0,0,0);
      const beam=model.userData.span;
      beam.visible=!!at.end;
      if(at.end) beam.position.y=(beam.scale.y=at.end.distanceTo(at))/2;
    }
    if(kind==='rift') model.scale.set(at.w,at.h,at.d);
    if(kind==='laser') {
      model.scale.set(result.width,result.width,result.length);
      model.rotation.set(result.pitch,at.yaw,0,'YXZ');
    } else if(result.normal||at.normal) model.quaternion.setFromUnitVectors(up,result.normal||at.normal);
    else model.rotation.set(at.tilt||0,at.yaw||0,0,'YXZ');
    uniforms.time.value+=dt;
    const tint=uniforms.tint.value.setHex(valid?color:0xff354c);
    ink.color.copy(tint);wire.color.copy(tint);dots.color.copy(tint);
    drawGuide(result,uniforms.time.value,kind==='aftershock');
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
