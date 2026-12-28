import * as T from '../../../vendor/three.module.min.js';

// The main sleeve sits inside the same grip envelope as the other thrown canisters.
// Each recess is a rolled cylindrical cutout, with its own bevel and dark inner cup.
function jacket(radius,y0,y1){
  const pos=[],colors=[],idx=[];
  const N=8,n=32,angle=Math.PI/N,mid=(y0+y1)*.5;
  const vertex=(a,y,r,t)=>{
    pos.push(r*Math.sin(a),y,r*Math.cos(a));
    colors.push(t,t,t);
  };
  for(let col=0;col<N;col++){
    const start=pos.length/3;
    for(let j=0;j<n;j++){
      const t=j*2*Math.PI/n,c=Math.cos(t),s=Math.sin(t),k=1/Math.max(Math.abs(c),Math.abs(s));
      const a=col*angle*2;
      vertex(a+c*k*angle,mid+s*k*(y1-mid),radius,1);
      for(const [w,r,tint] of [[.0084,0,1],[.0078,.00025,1],[.007,.0009,.45],[.006,.0037,.09],[.004,.0054,.32],[.00001,.006,.18]]){
        vertex(a+c*w/radius,mid+s*w,radius-r,tint);
      }
    }
    for(let j=0;j<n;j++)for(let i=0;i<6;i++){
      const a=start+j*7+i,b=start+(j+1)%n*7+i;
      idx.push(a,b,a+1,a+1,b,b+1);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(idx);g.computeVertexNormals();
  return g;
}

let prototype;
export function demolitionModel(){
  if(prototype)return prototype.clone();
  const root=new T.Group();root.name='Shortfuse · Bộc phá';
  const metal=(color,roughness=.32,metalness=.46,vertexColors=false)=>
    new T.MeshStandardMaterial({color,roughness,metalness,vertexColors});
  const steel=metal(0xb8cad8,.26),silver=metal(0xe1ebec,.23),gun=metal(0x445261),
    dark=metal(0x192330),red=metal(0xe6361d,.34,.22),
    sleeve=metal(0x677787,.36,.43,true),white=metal(0xe1e8de,.3,.28,true);
  const mesh=(geo,m,x,y,z)=>{
    const o=new T.Mesh(geo,m);o.position.set(x,y,z);root.add(o);return o;
  };
  const band=(m,r,y,h,rTop=r,n=48)=>mesh(new T.CylinderGeometry(rTop,r,h,n),m,0,y+h/2,0);
  const box=(m,x,y,z,w,h,d,rz=0)=>{
    const o=mesh(new T.BoxGeometry(w,h,d),m,x,y,z);o.rotation.z=rz;return o;
  };
  for(const [l,h,m] of [[.014,.04,sleeve],[.04,.065,white],[.0665,.092,sleeve]])
    mesh(jacket(.0308,l,h),m,0,0,0);
  band(dark,.025,.012,.082);
  band(red,.031,.065,.0015);
  for(const y of [.014,.0395,.091])band(dark,.03095,y,.00085);
  for(const start of [0,.092]){
    band(gun,.030,start,.002,.035,12);
    band(silver,.035,start+.002,.0014,.036,12);
    band(steel,.036,start+.0034,.0084,.036,12);
    band(silver,.036,start+.0118,.001,.035,12);
    band(gun,.035,start+.0128,.0025,.030,12);
    for(let i=0;i<12;i+=3){
      const a=i*Math.PI/6;
      for(const dx of [-.00135,.00135])box(gun,.0349*Math.sin(a)+dx*Math.cos(a),start+.0075,.0349*Math.cos(a)-dx*Math.sin(a),.0011,.0056,.00055).rotation.y=a;
    }
  }
  band(dark,.026,.107,.002);
  band(steel,.023,.109,.005,.019);
  band(gun,.019,.114,.002);
  band(red,.017,.116,.009,.014);
  box(red,-.002,.127,0,.028,.014,.021);
  box(red,-.009,.133,0,.016,.005,.02,.12);
  for(const side of [-1,1]){
    box(gun,-.002,.127,.01056*side,.00045,.014,.00036,.24);
    for(const [x,y] of [[-.011,.13],[.005,.123]]){
      const stud=mesh(new T.CylinderGeometry(.0023,.0023,.001,16),dark,x,y,.0107*side);
      stud.rotation.x=Math.PI/2;
      mesh(new T.SphereGeometry(.00125,10,8),silver,x,y,.011*side);
    }
  }
  const lever=new T.Group();lever.name='Cần gạt';root.add(lever);
  function strip(x,y,X,Y,w){
    const part=box(steel,(x+X)/2,(y+Y)/2,0,Math.hypot(X-x,Y-y)+.0007,.0022,w,Math.atan2(Y-y,X-x));
    lever.add(part);
  }
  strip(-.02,.137,.012,.137,.018);strip(.012,.137,.042,.108,.017);
  strip(.042,.108,.044,.026,.016);strip(.044,.026,.038,.024,.016);
  const pivot=mesh(new T.CylinderGeometry(.0024,.0024,.024,16),gun,-.017,.135,0);
  pivot.rotation.x=Math.PI/2;
  const ring=mesh(new T.TorusGeometry(.0174,.00165,10,48),silver,.005,.116,.0328);
  ring.name='Vòng chốt';ring.rotation.set(-.56,-.08,.1);
  mesh(new T.CylinderGeometry(.0019,.0019,.017,12),gun,.005,.13,.016).rotation.x=Math.PI/2;
  mesh(new T.TorusGeometry(.003,.0012,8,20),steel,.005,.13,.023).rotation.y=Math.PI/2;
  root.rotation.y=-.64;
  prototype=root;
  return root.clone();
}
