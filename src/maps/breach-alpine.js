import * as T from '../../vendor/three.module.min.js';
import {generator} from './breach-geometry.js';
import {overhead,yard} from './breach-layout.js';

export function alpine(root,mats){
  const random=generator(7091),tau=Math.PI*2;
  let p=[],c=[],u=[];
  const col=new T.Color(),a=new T.Vector3(),b=new T.Vector3();
  function face(P,Q,R,color,f=1){
    col.set(color).multiplyScalar(f);
    const ny=Math.abs(a.y),nx=Math.abs(a.x),nz=Math.abs(a.z);
    for(const v of [P,Q,R]){
      p.push(...v);c.push(col.r,col.g,col.b);
      u.push((nx>nz&&nx>ny?v[2]:v[0])*.128,(ny>Math.max(nx,nz)?v[2]:v[1])*.128);
    }
  }
  function end(id){
    const g=new T.BufferGeometry();
    for(const [k,ar,n] of [['position',p,3],['color',c,3],['uv',u,2]])g.setAttribute(k,new T.Float32BufferAttribute(ar,n));
    g.computeVertexNormals();
    const mesh=new T.Mesh(g,mats[id]);mesh.name='Pass / '+id;root.add(mesh);
    p=[];u=[];c=[];
  }
  function crag(P,Q,R){
    a.set(...Q).sub(b.set(...P));b.set(...R).sub(new T.Vector3(...P));a.cross(b).normalize();
    const h=a.y,white=h>.44+random()*.16;
    face(P,Q,R,white?0xf7fbff:0x7a899e,.89+.2*random());
  }
  // Closed rings in plan. Weld the normal across the texture seam so that
  // the north ridgeline does not change colour as the camera turns.
  function ridge(layer){
    const pos=[],coords=[],faces=[],shading=[],n=320,rows=layer?28:41;
    const idx=(i,j)=>j*(n+1)+i;
    for(let j=0;j<=rows;j++){
      const u=j/rows;
      for(let i=0;i<=n;i++){
        const a=(i%n)*tau/n,zeta=a+u*.043*Math.cos(a*14)+.006*Math.sin(u*19+11*a);
        const channel=.75+.25*Math.cos(a*4+1.7);
        const wave=(k,f)=>Math.abs(Math.sin(k*zeta+f*Math.cos(u*8+k)+layer));
        const mountain=36+13*Math.sin(6*a+.8*layer)+8*Math.sin(11*a)+15*layer+
          9*wave(17,1.2)+7*wave(37,.56)+4*wave(71,.5)+1.8*wave(131,.92);
        const peak=.67+Math.cos(12*a)*.058+.054*Math.sin(33*a);
        const decay=Math.max(0,Math.min(u/peak,(1-u)/(1-peak)));
        const rise=Math.pow(decay,.86)*(1+.1*Math.cos(u*22+Math.sin(12*a)));
        const inner=47+60*layer+5*Math.cos(5*a)+2*wave(18,.7);
        const R=inner+u*89+1.2*wave(64,.54);
        const height=-8+rise*mountain*channel+wave(51,.4+u)*1.4;
        const x=Math.sin(a)*R,z=Math.cos(a)*(R+65);
        // Keep the ridgeline beneath the rail bed where the bore crosses the first skirt.
        pos.push(x,z< -100&&z> -132&&Math.abs(x)<8?Math.min(-5.4,height):height,z);
        coords.push((a/tau)*51,3.65*u+.046*height);
        if(i&&j){
          const v=idx(i,j);
          faces.push(v-n-2,v-1,v,v-n-2,v,v-n-1);
        }
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(coords,2));
    g.setIndex(faces);g.computeVertexNormals();
    const normals=g.attributes.normal;
    for(let i=0;i<normals.count;i++){
      if(i%(n+1)===n)normals.setXYZ(i,normals.getX(i-n),normals.getY(i-n),normals.getZ(i-n));
      const h=pos[3*i+1],k=T.MathUtils.smoothstep(normals.getY(i)+Math.min(h*.005,.22)+.05*Math.sin(h*6),.51,.87);
      col.set(0x627083).lerp(new T.Color(0xf3faff),k).multiplyScalar(.53+.36*k+.5*rngHeight(h));
      shading.push(col.r,col.g,col.b);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(shading,3));
    const mesh=new T.Mesh(g,mats.rock);mesh.name='Alpine strata '+layer;root.add(mesh);
  }
  function rngHeight(h){return T.MathUtils.smoothstep(h,1,35)}
  ridge(0);ridge(1);
  const stone=new T.IcosahedronGeometry(1,2).attributes.position;
  function boulder(x,y,z,w,h,d){
    function pt(i){
      const a=stone.getX(i),b=stone.getY(i),c=stone.getZ(i),f=1+.114*Math.sin(x+7*a+2*c+b*5);
      return [x+(a+.22*b)*w*f,y+b*h*f,z+c*d*f];
    }
    for(let i=0;i<stone.count;i+=3)crag(pt(i),pt(i+1),pt(i+2));
  }
  for(const s of [-1,1]){
    for(let z=-90;z<89;z+=4.3){
      const y=z<-24?yard:0,x=z>46?25:41;
      const h=(6+Math.sin(z*.26)*3.5+random()*3.1);
      boulder(s*(x+random()*4),y-1,z,5+random()*3,h,6.8);
      boulder(s*(x+9),y-1,z,8,h*1.2,6);
    }
    for(let i=0;i<14;i++)boulder(s*(i<5?13+i*2.7:1+i*2.7),yard,(i<5?-96:-84)-random()*6,5,9+5*Math.cos(i*.45)+random()*4,5);
    // Span the extension with rock above the crown, leaving its interior clear.
    for(let i=0;i<4;i++)boulder(s*3.45,10.8,-96-i*8.4,9.2,7.25,7.6);
    for(let i=0;i<10;i++)boulder(s*(1+i*2),-.4,90+random()*4,4,1+random()*5,6);
  }
  end('rock');
  const branchPos=[],uv=[],branchColor=[],indices=[];
  function branch(ox,oy,oz,angle,w,droop,lum,bank){
    const a=Math.sin(angle),b=Math.cos(angle),base=branchPos.length/3;
    for(const [t,side] of [[0,-1],[.53,-1],[1,-1],[0,1],[.53,1],[1,1]]){
      const sx=side*w*.36*Math.cos(bank),sy=side*w*.36*Math.sin(bank);
      branchPos.push(ox+t*w*a+b*sx,oy-droop*t*w-.12*w*Math.sin(t*Math.PI)+sy,oz+t*w*b-a*sx);
      uv.push(t*.992+.004,side<0?.008:.992);
      const shade=lum*(.53+t*.67);
      branchColor.push(shade,shade,shade);
    }
    for(const k of [0,1,3,1,4,3,1,2,4,2,5,4])indices.push(base+k);
  }
  function pine(x,y,z,height){
    const w=height*(.159+.079*random()),top=[x,y+height,z],seed=random()*8;
    for(let j=0;j<13;j++){
      const ht=.105+j*.069;
      const k=Math.pow(1-ht,.78)*w+height*.011;
      const count=ht>.7?5:7;
      for(let i=0;i<count;i++){
        const r=i*tau/count+j*2.584+random()*.27+seed;
        const v=height*(ht+random()*.035);
        const drop=.21+random()*.44;
        const len=k*(.94+.53*random()),lum=.57+.37*random();
        branch(x,y+v,z,r,len,drop,lum,(random()-.5)*.87);
        if(i%2===0)branch(x,y+v,z,r-.04,len*.93,drop+.07,lum*.74,1.32);
      }
    }
    for(let i=0;i<6;i++){
      const f=t=>[x+.018*height*Math.sin(t),y-1,z+.018*height*Math.cos(t)];
      face(f(i*tau/6),f((i+1)*tau/6),top,0x4b4745);
    }
  }
  for(const s of [-1,1]){
    for(let j=0;j<66;j++){
      const z=random()*165-83,y=z<-24?yard:0,x=z>46?20:z>0?33.5:37;
      pine(s*(x+random()*5),y-.6,z,5+random()*11);
    }
    for(let i=1;i<8;i++)pine(s*i*2.4,0,88+random()*2,6+random()*8);
  }
  end('rock');
  const g=new T.BufferGeometry();
  for(const [name,arr,len] of [['position',branchPos,3],['uv',uv,2],['color',branchColor,3]])g.setAttribute(name,new T.Float32BufferAttribute(arr,len));
  g.setIndex(indices);g.computeVertexNormals();
  const trees=new T.Mesh(g,mats.pines);trees.name='Spruce · snow line';root.add(trees);

}

export function weather(scene,skyTex){
  const env=skyTex.clone();env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true;
  scene.environment=env;
  const sky=new T.Mesh(new T.SphereGeometry(1,24,12),new T.ShaderMaterial({
    uniforms:{cloud:{value:skyTex}},side:T.BackSide,depthWrite:false,fog:false,
    vertexShader:`varying vec3 ray;void main(){ray=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*ray,1.)).xyww;}`,
    fragmentShader:`varying vec3 ray;uniform sampler2D cloud;
    void main(){
      vec3 v=normalize(ray),sun=normalize(vec3(-.54,.22,-1.));float h=max(v.y,0.);
      vec2 uv=vec2(.605+atan(v.x,-v.z)*.159155+.0788,.5+asin(clamp(v.y,-1.,1.))*.31831);
      vec3 sky=texture2D(cloud,uv).rgb;
      float halo=pow(max(0.,dot(v,sun)),9.);
      vec3 blue=vec3(.019,.051,.16),rose=vec3(1.,.32,.115);
      vec3 col=mix(vec3(.62,.34,.31),blue,smoothstep(.01,.6,h));
      col*=.49+1.54*sky.b;
      col+=sky*vec3(.37,.32,.38)+halo*rose*(.3+.5*sky.r)+vec3(.88,.48,.27)*pow(halo,20.);
      col*=mix(vec3(1.03,.93,.92),vec3(.44,.58,.78),smoothstep(.18,.55,h));
      col+=vec3(1.,.89,.63)*smoothstep(.99965,.99984,dot(v,sun));
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`}));
  sky.renderOrder=4;sky.frustumCulled=false;scene.add(sky);
  const random=generator(365),g=new T.BufferGeometry(),count=1750;
  const v=new Float32Array(count*3);
  const src=Float32Array.from(v,()=>random());
  g.setAttribute('position',new T.BufferAttribute(v,3));
  const data=new Uint8Array(4*16*16);
  for(let i=0;i<256;i++)data.set([255,255,255,255*Math.max(0,1-Math.hypot(i%16-7.5,Math.floor(i/16)-7.5)/7.5)**.55],i*4);
  const dot=new T.DataTexture(data,16,16);dot.needsUpdate=true;
  const snow=new T.Points(g,new T.PointsMaterial({map:dot,color:0xddefff,opacity:.79,depthWrite:false,transparent:true,size:.061}));
  snow.frustumCulled=false;scene.add(snow);
  const wrap=(n,r)=>n-r*Math.floor(n/r);
  return (t,cam,wide)=>{
    snow.visible=!wide;
    if(wide)return;
    for(let i=0;i<count*3;i+=3){
      const x=cam.x-17+wrap(src[i]*34+.76*t-cam.x,34),z=cam.z-17+wrap(src[i+2]*34-.23*t-cam.z,34);
      let y=(z<-30?yard:0)+wrap(18*src[i+1]-t*(1.3+.87*src[i]),18);
      const roof=overhead(x,z);
      if((z< -74&&Math.abs(x)<5.1)||(roof<Infinity&&y<roof+.45))y=-20;
      v[i]=x;v[i+1]=y;v[i+2]=z;
    }
    g.attributes.position.needsUpdate=true;
  };
}
