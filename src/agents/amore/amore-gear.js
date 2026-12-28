import * as T from '../../../vendor/three.module.min.js';

const tau=2*Math.PI;
const enamel=(color,metalness=.32,roughness=.24)=>new T.MeshStandardMaterial({color,metalness,roughness});
const gold=enamel(0xffc879,.72),rim=enamel(0xffe0ac,.48),ink=enamel(0x251523),wine=enamel(0x730c31);
const bright=new T.MeshBasicMaterial({color:0xff94bf});
const pink=enamel(0xee185e,.18,.16);
pink.emissive.setHex(0x650421);
const glass=new T.MeshStandardMaterial({color:0xffedf4,transparent:true,opacity:.24,depthWrite:false,roughness:.08,metalness:.1});
const green=new T.MeshBasicMaterial({color:0x36ff94}),red=new T.MeshBasicMaterial({color:0xff1936});
const tube=new T.CylinderGeometry(1,1,1,32),ball=new T.SphereGeometry(1,32,20);
const jewel=new T.OctahedronGeometry(1);
const turn=points=>new T.LatheGeometry(points.map(([x,y])=>new T.Vector2(x,y)),32);
const flask=turn([[0,-.032],[.015,-.032],[.024,-.026],[.031,-.011],[.032,.002],[.029,.014],[.022,.023],[.012,.029],[.011,.036]]);
const liquid=turn([[0,-.029],[.014,-.029],[.022,-.023],[.028,-.011],[.029,.003],[.027,.01],[0,.009]]);
const crown=turn([[.049,.203],[.05,.228],[.062,.257],[.09,.287],[.084,.298],[.067,.289],[.044,.25],[.039,.224]]);
const body=turn([[.075,.035],[.104,.057],[.116,.117],[.11,.186],[.084,.231],[.05,.248]]);
const facet=new T.TorusGeometry(1,.032,6,48);
function piece(g,geo,mat,x,y,z,w=1,h=w,d=w) {
  const m=new T.Mesh(geo,mat);
  m.position.set(x,y,z);m.scale.set(w,h,d);g.add(m);return m;
}
const disc=(g,m,y,r,h)=>piece(g,tube,m,0,y,0,r,h,r);
const hoop=(g,m,y,r)=>{const ring=piece(g,facet,m,0,y,0,r);ring.rotation.x=Math.PI/2;return ring;};

// A cupped petal with a rolled lip, a dark throat and a fine edge of blush.
const petal=new T.PlaneGeometry(1,1,12,10);
const {position,uv}=petal.attributes,colors=[];
for(let i=0;i<position.count;i++){
  const u=uv.getX(i)*2-1,t=uv.getY(i);
  const width=.12+.46*Math.sin(2.28*t);
  position.setXYZ(i,width*u,.15+.57*t-.23*t*u*u+.075*Math.sin(t*5+u),
    .12+.84*t-.22*t*u*u+.085*u*t);
  const c=new T.Color(0x43061c).lerp(new T.Color(0xd51345),t*t)
    .lerp(new T.Color(0xff88a0),Math.pow(t,14)*.79);
  colors.push(c.r,c.g,c.b);
}
petal.setAttribute('color',new T.Float32BufferAttribute(colors,3));
petal.computeVertexNormals();
const silk=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.38,metalness:.13});
function rose(g,y,size,layers) {
  const flower=new T.Group();g.add(flower);flower.position.y=y;flower.scale.setScalar(size);
  for(let j=0;j<layers;j++){
    const n=8-j;
    for(let i=0;i<n;i++){
      const p=piece(flower,petal,silk,0,.12*j,0,1-.21*j,.82,1-.22*j);
      p.rotation.set(-.18*j,i*tau/n+j*1.21,.2,'YXZ');
    }
  }
  return flower;
}

const drops=new T.MeshBasicMaterial({color:0xffcbdf,transparent:true,opacity:.78,depthWrite:false});
export function calmFlask(){
  const vial=new T.Group();vial.name='CalmAtomizer';
  piece(vial,flask,glass,0,0,0).name='Crystal';
  piece(vial,liquid,pink,0,0,0).name='RoseWater';
  disc(vial,rim,-.031,.017,.003);
  hoop(vial,gold,-.024,.026);
  hoop(vial,rim,.022,.023);
  disc(vial,gold,.031,.013,.009);
  disc(vial,ink,.037,.011,.004);
  piece(vial,jewel,gold,0,-.003,.032,.009,.013,.003);
  piece(vial,jewel,wine,0,-.003,.035,.006,.009,.002);
  const pump=disc(vial,rim,.05,.009,.014);
  pump.name='Plunger';
  const cap=new T.Group();vial.add(cap);
  rose(cap,-.009,.019,2);
  piece(cap,tube,ink,0,.003,.014,.0035,.012,.0035).rotation.x=Math.PI/2;
  const mist=new T.InstancedMesh(new T.SphereGeometry(1,5,4),drops,58);
  mist.frustumCulled=false;vial.add(mist);
  const matrix=new T.Matrix4();
  vial.userData.spray=t=>{
    const press=T.MathUtils.smoothstep(t,.26,.34)*(1-T.MathUtils.smoothstep(t,.43,.51));
    cap.position.y=pump.position.y=.05-.006*press;
    let n=0;
    for(let i=0;i<58;i++){
      const u=(t-.31-i*.0024)/.195;
      if(u<=0||u>=1) continue;
      const r=.055*u*(.32+(i%7)*.113),s=.0017*Math.sin(Math.PI*u);
      matrix.makeScale(s,s,s*1.7).setPosition(r*Math.cos(i*2.4),.047+r*Math.sin(i*2.4),.02+.148*u);
      mist.setMatrixAt(n++,matrix);
    }
    mist.count=n;mist.instanceMatrix.needsUpdate=true;
    return press;
  };
  return vial;
}

function atomizer(g){
  g.name='RoseAtomizer';
  const head=new T.Group();head.position.y=.164;head.rotation.x=-Math.PI/2;g.add(head);
  disc(head,ink,-.123,.14,.079);
  disc(head,gold,-.084,.144,.012);
  disc(head,wine,-.058,.139,.042);
  hoop(head,rim,-.036,.14);
  rose(head,-.057,.17,3);
  disc(head,ink,.06,.044,.115);
  disc(head,gold,.115,.042,.016);
  const led=disc(head,red,.127,.037,.012);led.name='ArmLight';
  disc(head,ink,.137,.025,.02);
  disc(head,rim,.15,.021,.009);
  disc(head,ink,.155,.014,.004);
  const lens=piece(head,ball,red,0,.158,0,.009,.003,.009);
  g.userData.status=o=>{
    const armed=!o.disabled && o.age+1e-8>=1;
    led.material=lens.material=armed?green:red;
    const locked=armed && o.locks && [...o.locks.values()].some(l=>l.aim);
    led.scale.x=led.scale.z=locked?.038+.003*Math.sin(o.age*20):.037;
  };
}

// Tapered translucent ribbons share one clock and rise from the nozzle.
const ribbon=new T.PlaneGeometry(1,1,1,36);
function fragrance(g){
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{time:{value:0}},
    vertexShader:`
      uniform float time;
      varying vec2 coord;
      void main(){
        coord=uv;
        float t=uv.y,a=7.8*t-2.8*time;
        vec3 p=vec3(.074*t*sin(a)+position.x*.027,.37*t,.038*t*cos(a));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 coord;
      uniform float time;
      void main(){
        float x=abs(coord.x*2.-1.),t=coord.y;
        float alpha=pow(1.-x,2.)*(1.-smoothstep(.27,1.,t))*(.72+.24*sin(13.*t-time*4.));
        gl_FragColor=vec4(1.,.16+.34*alpha,.55+.42*alpha,alpha);
        #include <colorspace_fragment>
      }`
  });
  for(let i=0;i<3;i++){
    const w=piece(g,ribbon,material,0,.358,0,1-i*.17,1-i*.15,1);
    w.name='Fragrance';w.rotation.y=i*2.35;w.frustumCulled=false;
  }
  g.userData.animate=dt=>{material.uniforms.time.value+=dt;};
  g.userData.dispose=()=>material.dispose();
}

export function roseDevice(kind,held=false){
  const g=new T.Group();
  if(kind==='atomizer'){
    atomizer(g);
    g.scale.setScalar(.86);
    if(held) g.rotation.y=Math.PI;
    return g;
  }
  const ult=kind==='wild';
  g.name=ult?'WildOrchid':'RoseDiffuser';
  if(ult) g.scale.setScalar(1.25);
  disc(g,ink,.031,.143,.062);
  disc(g,gold,.061,.144,.009);
  hoop(g,rim,.014,.143);
  disc(g,wine,.077,.12,.024);
  piece(g,body,glass,0,0,0);
  piece(g,ball,pink,0,.139,0,.105,.1,.105);
  hoop(g,gold,.086,.113);hoop(g,gold,.192,.111);
  for(let i=0;i<8;i++){
    const a=i*tau/8;
    const fin=piece(g,jewel,i%2?gold:rim,.115*Math.sin(a),.135,.115*Math.cos(a),.021,.082,.009);
    fin.rotation.set(0,a,ult?.48:0,'YXZ');
  }
  if(!ult){
    rose(g,.153,.126,2);
    disc(g,gold,.24,.041,.078);
    disc(g,ink,.28,.036,.008);
    hoop(g,bright,.28,.032);
    piece(g,jewel,bright,0,.288,0,.018,.032,.018);
  } else {
    piece(g,crown,gold,0,0,0);
    for(const side of [-1,1]){
      const arch=piece(g,facet,rim,side*.067,.201,0,.082,.16,.105);
      arch.rotation.z=-side*.38;
      piece(g,jewel,wine,side*.127,.343,0,.023,.042,.023);
      piece(g,jewel,bright,side*.127,.343,.017,.009,.022,.008);
    }
    hoop(g,bright,.285,.087);
    disc(g,ink,.29,.068,.014);
    disc(g,gold,.32,.034,.065);
    disc(g,rim,.35,.043,.011);
    disc(g,bright,.357,.034,.008);
    fragrance(g);
  }
  return g;
}
