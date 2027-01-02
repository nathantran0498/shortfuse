import * as T from 'three';

const {smoothstep,clamp}=T.MathUtils;
const tau=2*Math.PI;
export const berth={x:25,z:-30.295};
// Deep water dispersion, omega² = g k. Share phase and wavelength with
// the vertex shader so contact and visible crests agree at any frame rate.
const swell=[[10.7,.081,.73],[6.37,.048,1.88],[3.36,.034,-.43],[2.27,.018,2.39],[1.44,.009,.92]]
  .map(([length,amplitude,dir])=>{
    const k=tau/length;
    return new T.Vector4(k*Math.cos(dir),k*Math.sin(dir),Math.sqrt(9.81*k),amplitude);
  });

export function waterLevel(x,z,t){
  const bounce=.47*(1-smoothstep(Math.abs(z+28),0,8))*(1-smoothstep(Math.abs(x),32,36));
  let h=0;
  for(let i=0;i<swell.length;i++){
    const w=swell[i],phase=x*w.x-w.z*t+i*2.133;
    h+=w.w*(Math.sin(phase+z*w.y)+bounce*Math.sin(phase-(56+z)*w.y));
  }
  return h;
}

// The hull averages pressure across the footprint. Short ripples move
// against the waterline without pitching the entire boat over each one.
export function flotation(x,z,t,yaw){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const at=(u,v)=>waterLevel(x+c*u+s*v,z-s*u+c*v,t);
  const fore=at(3.23,0),aft=at(-3.23,0),port=at(0,-1.52),starboard=at(0,1.52);
  return {heave:(fore+aft+port+starboard+2*at(0,0))/6,
    pitch:Math.atan((fore-aft)/6.46),roll:Math.atan((port-starboard)/3.04)};
}

// Tileable wind ripples. RG stores the slope of the short waves. B and A
// store two octaves of turbulence to break the wake into lace-like foam.
function chop(){
  const size=256,n=size*size,field=new Float32Array(n),data=new Uint8Array(n*4);
  let seed=719;
  const blend=(x,y,t)=>x+(y-x)*t*t*(3-2*t);
  for(const cells of [4,8,16,32,64,128]){
    const noise=Float32Array.from({length:cells*cells},()=>((seed=Math.imul(seed,16807)>>>0)/4294967296));
    const get=(x,y)=>noise[(y%cells)*cells+x%cells];
    for(let j=0;j<size;j++)for(let i=0;i<size;i++){
      const u=i*cells/size,v=j*cells/size,x=Math.floor(u),y=Math.floor(v);
      const a=blend(get(x,y),get(x+1,y),u-x),b=blend(get(x,y+1),get(x+1,y+1),u-x);
      const k=j*size+i,value=blend(a,b,v-y);
      field[k]+=(value-.5)/Math.pow(cells,.73);
      if(cells===16)data[k*4+2]=255*value;
      if(cells===64)data[k*4+3]=255*value;
    }
  }
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const read=(x,y)=>field[((size+y)%size)*size+(size+x)%size];
    const k=4*(j*size+i);
    data[k]=clamp(128+(read(i-1,j)-read(i+1,j))*2960,0,255);
    data[k+1]=clamp(128+(read(i,j-1)-read(i,j+1))*2960,0,255);
  }
  const tex=new T.DataTexture(data,size,size);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;
  tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
  return tex;
}

const surface=`
  uniform float time,drive;
  uniform vec4 hull;
  uniform vec4 swell[5];
  uniform vec4 impacts[6];
  varying vec2 p;
  varying vec3 world;
  varying vec4 projected;
  varying vec3 crest;
  vec2 localHull(vec2 q){
    vec2 a=q-hull.xy;
    return vec2(dot(a,hull.zw),dot(a,vec2(-hull.w,hull.z)));
  }
  float profile(float aft){
    return 1.91*smoothstep(-.91,4.21,aft)+.354*max(0.,aft-3.51);
  }
`;
const vertexShader=surface+`
  uniform mat4 reflection;
  void main(){
    p=position.xz;
    float bounce=.47*(1.-smoothstep(0.,8.,abs(p.y+28.)))*(1.-smoothstep(32.,36.,abs(p.x)));
    float h=0.;
    for(int i=0;i<5;i++){
      vec4 w=swell[i];
      float a=p.x*w.x-time*w.z+float(i)*2.133;
      h+=w.w*(sin(a+p.y*w.y)+bounce*sin(a-(56.+p.y)*w.y));
    }
    vec2 q=localHull(p);
    float aft=5.61-q.x;
    float d=abs(q.y)-profile(aft);
    float front=smoothstep(-1.,.25,aft)*(1.-smoothstep(5.,25.,aft));
    float displacement=exp(-2.13*abs(d))*front;
    h+=drive*(.185*displacement+.063*sin(d*5.8)*exp(-abs(d)*.76)*front);
    float splash=0.;
    for(int i=0;i<6;i++){
      vec4 hit=impacts[i];
      float age=time-hit.z;
      if(age>=0.&&age<2.6){
        float delta=distance(p,hit.xy)-age*2.35;
        float wave=hit.w*exp(-abs(delta)*2.7-age*1.3);
        h+=.173*wave*cos(delta*9.);
        splash+=wave;
      }
    }
    crest=vec3(h,displacement,splash);
    vec4 v=modelMatrix*vec4(p.x,h,p.y,1.);
    world=v.xyz;projected=reflection*v;
    gl_Position=projectionMatrix*viewMatrix*v;
  }
`;
const fragmentShader=surface+`
  uniform sampler2D ripples,mirror;
  uniform float mirrored,trail,runout;
  void main(){
    vec2 t=vec2(time*.083,time*.114);
    vec4 a=texture2D(ripples,p*vec2(.104,.23)+t*.43);
    vec4 b=texture2D(ripples,mat2(.71,.71,-.71,.71)*p*.184-t*.56);
    vec4 c=texture2D(ripples,p*vec2(.405,.448)-t);
    float froth=(a.b+b.b)*.23+(b.a+c.b)*.18+c.a*.18;
    vec3 eye=normalize(cameraPosition-world);
    vec3 n=normalize(cross(dFdx(world),dFdy(world)));
    n=normalize(n+vec3((a.r+b.r+c.r-1.5)*.134,0.,(a.g+b.g+c.g-1.5)*.162));
    float facing=clamp(dot(n,eye),.001,1.);
    float fresnel=.036+.954*pow(1.-facing,4.67);
    vec3 r=reflect(-eye,n);
    vec3 moon=normalize(vec3(.62,.535,-1.));
    float spec=pow(max(0.,dot(moon,r)),340.);
    float band=pow(max(0.,dot(moon,r)),26.);
    vec3 sky=mix(vec3(.05,.14,.211),vec3(.024,.058,.123),max(0.,r.y));
    vec2 uv=projected.xy/max(.01,projected.w)*.5+.5;
    uv+=vec2(n.x*.106,n.z*.096)+.026*(c.rg-.5);
    float valid=mirrored*smoothstep(0.,.057,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
    vec3 reflected=mix(sky,texture2D(mirror,clamp(uv,.001,.999)).rgb,valid);
    float shallow=1.-smoothstep(0.,9.,length(max(abs(p)-vec2(34.,28.),vec2(0.))));
    float light=clamp(.34+1.6*crest.x+.55*n.x+a.b*.25,0.,1.);
    vec3 col=mix(vec3(.002,.024,.061),vec3(.004,.162,.186),light*(.49+.51*shallow));
    col+=vec3(.004,.028,.047)*(1.-facing);
    col=mix(col,reflected,.12+fresnel*.764);
    col+=vec3(.55,.81,.97)*(spec*1.34+band*.159);
    vec2 q=localHull(p);
    float aft=5.61-q.x;
    float side=abs(q.y+(a.b-.5)*.36+(b.a-.5)*.215);
    float distanceToCrest=side-profile(aft);
    float reach=smoothstep(-.64,1.,aft)*(1.-smoothstep(8.,27.,aft));
    float wave=exp(-abs(distanceToCrest)*2.48)*reach;
    float crestLine=pow(max(0.,cos(distanceToCrest*5.35)),6.)*exp(-.69*abs(distanceToCrest))*reach;
    float fade=1.-smoothstep(runout+9.1,runout+14.,aft);
    float stern=smoothstep(9.7,11.02,aft)*(1.-smoothstep(12.,27.,aft))*fade;
    float jets=exp(-abs(side-.77-max(0.,aft-11.)*.073)*1.43)*stern;
    float turbulence=exp(-.36*side)*stern;
    float broken=texture2D(ripples,p*.694+vec2(a.g,b.g)*.06+t*.27).b;
    float swirl=clamp(.41+.52*broken+.72*(c.a-.35),.1,1.21);
    float foam=drive*(wave*.82+crestLine*.47)*(.55+.45*swirl)*fade
      +trail*(jets*.69+turbulence*.28)*swirl;
    float quay=length(max(abs(p)-vec2(34.,28.),vec2(0.)));
    foam+=.59*(1.-smoothstep(.01,.37,quay))*(.54+crest.x*3.)+1.23*crest.z;
    float fleck=smoothstep(.32,.86,froth+.272*foam+.21*(broken-.5));
    col+=vec3(.022,.146,.155)*foam;
    col=mix(col,vec3(.69,.918,.96),min(.85,foam*fleck));
    col=mix(col,vec3(.027,.077,.139),smoothstep(31.,106.,length(world-cameraPosition)));
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
  }
`;

// A reflected view clipped at sea level. Limit the pass to the waterfront,
// and keep its texture modest even on a high-DPI display.
function reflections(mesh,u,cinematic){
  const target=new T.WebGLRenderTarget(512,288,{depthBuffer:true});
  const mirror=new T.PerspectiveCamera(),eye=new T.Vector3(),forward=new T.Vector3(),focus=new T.Vector3();
  const plane=new T.Plane(),clip=new T.Vector4(),q=new T.Vector4();
  const lastView=new T.Matrix4(),lastProjection=new T.Matrix4();
  let last=-Infinity;
  u.mirror.value=target.texture;
  mesh.material.addEventListener('dispose',()=>{target.dispose();u.ripples.value.dispose();});
  mesh.onBeforeRender=(renderer,scene,cam)=>{
    if(cam===mirror||!cam.isPerspectiveCamera||!u.enabled.value)return;
    const level=mesh.matrixWorld.elements[13];
    cam.getWorldPosition(eye);cam.getWorldDirection(forward);
    if(eye.y<=level||(!cinematic&&(eye.x<6||eye.z> -5||forward.z>.55))){
      u.mirrored.value=0;return;
    }
    // The water shader still runs every frame. Only reuse the reflection
    // longer when both the camera and the moored vessel are stationary.
    const idle=!cinematic&&!u.drive.value&&lastView.equals(cam.matrixWorld)&&lastProjection.equals(cam.projectionMatrix);
    if(u.mirrored.value&&u.time.value>=last&&u.time.value-last<(idle?1/10:1/30)-.001)return;
    last=u.time.value;
    lastView.copy(cam.matrixWorld);lastProjection.copy(cam.projectionMatrix);
    eye.y=2*level-eye.y;forward.y*=-1;
    mirror.position.copy(eye);mirror.up.set(0,1,0).transformDirection(cam.matrixWorld);mirror.up.y*=-1;
    mirror.lookAt(focus.copy(eye).add(forward));mirror.updateMatrixWorld(true);
    const proj=mirror.projectionMatrix.copy(cam.projectionMatrix),e=proj.elements;
    u.reflection.value.multiplyMatrices(proj,mirror.matrixWorldInverse);
    plane.normal.set(0,1,0);plane.constant=-level+.025;plane.applyMatrix4(mirror.matrixWorldInverse);
    clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
    q.set((Math.sign(clip.x)+e[8])/e[0],(Math.sign(clip.y)+e[9])/e[5],-1,(1+e[10])/e[14]);
    clip.multiplyScalar(2/clip.dot(q));
    e[2]=clip.x;e[6]=clip.y;e[10]=clip.z+1;e[14]=clip.w;
    mirror.projectionMatrixInverse.copy(proj).invert();
    const previous=renderer.getRenderTarget(),auto=scene.matrixWorldAutoUpdate;
    // A wharf reflection never reveals gameplay enemies behind obstacles.
    // Only scenery and the moving vessel need a second draw during combat.
    const hidden=[];
    scene.traverseVisible(o=>{
      if((!cinematic&&o.isSkinnedMesh)||o.isSprite||o.isInstancedMesh){o.visible=false;hidden.push(o);}
    });
    mesh.visible=false;
    try{
      // The outer render has already updated the scene for this frame.
      scene.matrixWorldAutoUpdate=false;
      renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,mirror);
      u.mirrored.value=1;
    }finally{
      scene.matrixWorldAutoUpdate=auto;
      for(const o of hidden)o.visible=true;
      mesh.visible=true;renderer.setRenderTarget(previous);
    }
  };
}

// A shot must clear the lip of the quay before it can strike open water.
// Find the first crest along the ray rather than intersecting a flat plane.
export function waterStrike(ray,reach,t){
  const {origin:o,direction:d}=ray;
  if(d.y>=0||d.z>=0)return;
  const exit=(-28-o.z)/d.z;
  if(exit<0||exit>=reach||o.y+exit*d.y<=.01)return;
  const start=Math.max(exit,(-.69-o.y)/d.y),end=Math.min(reach,(-1.31-o.y)/d.y);
  const above=k=>o.y+d.y*k+1-waterLevel(o.x+k*d.x,o.z+k*d.z,t);
  for(let a=start;a<end;a+=.109){
    let b=Math.min(end,a+.109);
    if(above(b)>0)continue;
    for(let i=0;i<10;i++){
      const mid=(a+b)/2;
      if(above(mid)>0)a=mid;else b=mid;
    }
    return ray.at(b,new T.Vector3());
  }
}

function shotMist(scene,impacts){
  const mesh=new T.InstancedMesh(new T.IcosahedronGeometry(.018,0),
    new T.MeshBasicMaterial({color:0x9cdde9,transparent:true,opacity:.85,depthWrite:false}),impacts.length*11);
  mesh.frustumCulled=false;mesh.count=0;scene.add(mesh);
  const dot=new T.Object3D();
  return t=>{
    let n=0;
    for(const h of impacts){
      const age=t-h.z;
      if(age<0||age>.62)continue;
      const y=waterLevel(h.x,h.y,h.z)-1;
      for(let j=0;j<11;j++){
        const dy=age*(2.96-.113*j-4.905*age);
        if(dy<0)continue;
        dot.position.set(h.x+.74*age*Math.cos(j*2.4),y+dy,h.y+.74*age*Math.sin(j*2.4));
        dot.scale.set(1,1.7+.24*j,1);dot.rotation.z=-.38*Math.cos(j*2.4);
        dot.updateMatrix();mesh.setMatrixAt(n++,dot.matrix);
      }
    }
    mesh.count=n;if(n)mesh.instanceMatrix.needsUpdate=true;
  };
}

export function harbourWater(scene,cinematic){
  const impacts=Array.from({length:6},()=>new T.Vector4(0,0,-40,0));
  const u={time:{value:0},enabled:{value:false},swell:{value:swell},impacts:{value:impacts},
    ripples:{value:chop()},drive:{value:0},runout:{value:0},trail:{value:0},hull:{value:new T.Vector4(500,500,1,0)},
    reflection:{value:new T.Matrix4()},mirror:{value:null},mirrored:{value:0}};
  // Concentrate vertices in the berth and the shipping channel.
  const geo=new T.PlaneGeometry(2,2,252,168).rotateX(-Math.PI/2),a=geo.attributes.position;
  for(let i=0;i<a.count;i++){
    const x=a.getX(i),z=a.getZ(i);
    a.setXYZ(i,29+39*x+112*x**5,0,-33+18*z+124*z**5);
  }
  const mesh=new T.Mesh(geo,new T.ShaderMaterial({uniforms:u,vertexShader,fragmentShader}));
  mesh.name='DOCK 07 • Harbour water';mesh.position.y=-1;scene.add(mesh);
  mesh.renderOrder=1;
  reflections(mesh,u,cinematic);
  const mist=cinematic?null:shotMist(scene,impacts);
  let index=0;
  function disturb(x,z,t,power=1){
    impacts[index].set(x,z,t,power);
    index=(index+1)%impacts.length;
  }
  function update(t,boat,x,z,yaw,speed,trim=0){
    mist?.(t);
    const dt=t-u.time.value;
    u.time.value=t;u.enabled.value=!!boat;
    const force=boat?smoothstep(speed,0,1.32)*.62+smoothstep(speed,1.32,6)*.38:0;
    u.drive.value=force;
    u.trail.value=Math.max(force,dt<0?0:u.trail.value*Math.exp(-dt*.83));
    if(!boat){u.hull.value.set(500,500,1,0);return;}
    u.runout.value=Math.hypot(x-(cinematic?berth.x:0),z-(cinematic?berth.z:berth.z-21));
    const data=flotation(x,z,t,yaw);
    u.hull.value.set(x,z,Math.cos(yaw),-Math.sin(yaw));
    boat.position.set(x-(cinematic?berth.x:0),data.heave-(cinematic?0:1),z-(cinematic?berth.z:0));
    boat.rotation.set(data.roll,yaw,data.pitch+trim,'YXZ');
    boat.updateMatrixWorld(true);
  }
  return {mesh,disturb,update};
}
