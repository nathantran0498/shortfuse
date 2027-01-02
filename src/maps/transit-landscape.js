import * as T from '../../vendor/three.module.min.js';
import {generator,paint} from './breach-geometry.js';
import {group,kit,iron,ink,ash,red,cream,amber,ice,black,chrome,H,sides} from './transit-kit.js';

function panorama(scene,sky){
  const env=sky.clone();env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true;scene.environment=env;
  const skybox=new T.Mesh(new T.SphereGeometry(1,30,18),new T.ShaderMaterial({
    uniforms:{cloud:{value:sky}},side:T.BackSide,depthWrite:false,fog:false,
    vertexShader:`varying vec3 ray;void main(){ray=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*ray,1.)).xyww;}`,
    fragmentShader:`varying vec3 ray;uniform sampler2D cloud;
    void main(){
      vec3 v=normalize(ray),sun=normalize(vec3(-.59,.33,1.));float h=max(0.,v.y);
      vec2 uv=vec2(.684+atan(v.x,-v.z)*.159155,.50+asin(v.y)*.31831);
      vec3 cl=textureLod(cloud,uv,0.).rgb;
      float halo=pow(max(0.,dot(v,sun)),7.);
      vec3 c=mix(vec3(.48,.4,.42),vec3(.012,.039,.12),smoothstep(.0,.59,h));
      c*=.51+cl.b*1.35;
      c+=cl*vec3(.34,.3,.36)+vec3(1.,.36,.105)*halo*(.28+.6*cl.r)+vec3(1.,.49,.21)*pow(halo,15.);
      c+=vec3(1.,.88,.65)*smoothstep(.99943,.99964,dot(v,sun));
      c=mix(c,vec3(.25,.36,.54),smoothstep(.02,.3,-v.y));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`}));
  skybox.frustumCulled=false;skybox.renderOrder=3;scene.add(skybox);
}
const frac=x=>x-Math.floor(x),smo=t=>t*t*(3-2*t),mix=T.MathUtils.lerp;
function noise(x,z){
  const i=Math.floor(x),j=Math.floor(z),u=smo(x-i),v=smo(z-j),f=(a,b)=>frac(Math.sin(a*52.14+b*17.734)*43843.13);
  return mix(mix(f(i,j),f(i+1,j),u),mix(f(i,j+1),f(i+1,j+1),u),v);
}
function mountains(root,mats){
  const rng=generator(1363);
  const rock=mats.rock.clone();
  rock.onBeforeCompile=sh=>{
    sh.uniforms.snowTile={value:mats.snow.map};
    sh.fragmentShader='uniform sampler2D snowTile;\n'+sh.fragmentShader.replace('#include <map_fragment>',`
    vec3 stone=texture2D(map,vMapUv).rgb;
    vec3 snow=texture2D(snowTile,vMapUv*.8).rgb;
    float cover=smoothstep(.34,.76,vColor.b+stone.r*.28);
    diffuseColor.rgb*=mix(stone*1.13,snow*1.14,cover);`);
  };
  for(const sign of sides)for(let layer=0;layer<2;layer++){
    const N=layer?224:272,W=layer?28:36,ps=[],uv=[],idx=[],cs=[];
    for(let i=0;i<=N;i++){
      const z=(i/N-.5)*760+40;
      const near=sign===1?38:68;
      for(let j=0;j<=W;j++){
        const t=j/W;
        const x=near+layer*114+t*(layer?205:172)+15*Math.cos(z*.024+sign)+1.6*noise(z/7,j);
        const a=x+sign*147,b=z+48*layer;
        const fold=(k,m)=>1-Math.abs(noise(a/k,b/m)*2-1);
        const mass=layer?98:45;
        const crest=.56+.16*Math.cos(z*.043+sign)+.071*Math.sin(z*.13);
        const u=Math.min(1,t/crest,(1-t)/(1-crest));
        const relief=53*fold(77,60)+23*fold(24,28)+11*fold(12,11)+4*fold(5,4);
        const y=-69+(mass+relief+30*noise(a/83,b/48))*Math.pow(u,.76)+rng()*1.35;
        ps.push(sign*x,y,z);uv.push(z*.055,(x*.65+y)*.059);
        if(j&&i){
          const k=ps.length/3-1,a=k-W-2,b=k-W-1;
          idx.push(...(sign>0?[a,k-1,k,a,k,b]:[a,k,k-1,a,b,k]));
        }
      }
    }
    const g=new T.BufferGeometry();g.setIndex(idx);
    g.setAttribute('position',new T.Float32BufferAttribute(ps,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.computeVertexNormals();
    for(let i=0;i<ps.length/3;i++){
      const h=ps[i*3+1],ny=g.attributes.normal.getY(i);
      const coverage=T.MathUtils.smoothstep(ny+Math.min(.32,h*.005)+.18*rng(),.44,.94);
      const value=(.3+.75*coverage)*(.55+.51*T.MathUtils.smoothstep(h,-52,50));
      cs.push(.87*value,.96*value,value);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(cs,3));
    const m=new T.Mesh(g,rock);m.name='Snowline '+sign+' / '+layer;root.add(m);
  }
  // Snow-covered saddles close both ends of the gorge behind the far bridge fog.
  for(const s of sides){
    const pos=[],fc=[],colors=[],uv=[];
    for(let i=0;i<=90;i++)for(let j=0;j<=18;j++){
      const k=pos.length/3,x=(i-45)*6,z=s*(185+j*8)+38;
      const h=-61+(58+61*noise(x*.036,z*.04)+21*noise(x*.093,z*.1))*Math.sin(Math.PI*j/18);
      pos.push(x,h,z);uv.push(x*.045,(z+h)*.052);
      const v=.32+.77*T.MathUtils.smoothstep(h,-22,44);
      colors.push(v*.83,v*.93,v);
      if(i&&j)fc.push(...(s<0?[k-20,k-1,k,k-20,k,k-19]:[k-20,k,k-1,k-20,k-19,k]));
    }
    const g=new T.BufferGeometry();g.setIndex(fc);
    for(const [key,a,n] of [['position',pos,3],['uv',uv,2],['color',colors,3]])g.setAttribute(key,new T.Float32BufferAttribute(a,n));
    g.computeVertexNormals();root.add(new T.Mesh(g,rock));
  }
  const basin=kit(root,mats);basin.b(0,-56,44,500,2,700,0x7192ac,'snow');
  // Small points of scale below the high span.
  for(let j=0;j<52;j++){
    const x=-16-rng()*46,z=rng()*218-59,w=5+rng()*4,h=3+rng()*4;
    basin.b(x,-55+h/2,z,w,h,5,iron,'cement');basin.b(x,-55+h,z,w+.56,.46,5.56,cream,'snow');
    for(let k=0;k<3;k++)if(rng()>.36)basin.b(x+w/2,-56.51+h,z+1.3*(k-1),.2,.74,.91,amber,'lit');
  }
  basin.finish();
}
function forest(mats){
  const bank=new T.Group();bank.name='Spruce ledge';
  const mat=new T.MeshLambertMaterial({map:paint(256,512,c=>{
    const rng=generator(487);c.fillStyle='#28333e';c.fillRect(124,15,8,499);
    for(let j=65;j>=0;j--){
      const y=j*7+9,w=5+Math.pow(j/65,.86)*116;
      for(const side of sides)for(let i=0;i<3;i++){
        const reach=(.28+.72*rng())*w,drop=rng()*31+20;
        for(let k=0;k<42;k++){
          const t=k/42,x=128+t*side*reach,a=y+drop*(t+.2*Math.sin(t*Math.PI))+rng()*6;
          c.fillStyle=k%2?'#233743':'#2f4651';c.fillRect(x,a-4,5,7+rng()*17);
          c.fillStyle=k%3?'#a3b7c8':'#d7ebf2';c.fillRect(x,a-6,4,3+rng()*6);
        }
      }
    }
  }),side:T.DoubleSide,alphaTest:.34,vertexColors:true});
  const rng=generator(909),ps=[],uv=[],ids=[],cs=[];
  // Continuous rock skirts. Build the adjoining slices with the same boundary samples.
  function shelf(side,t,z){
    const a=Math.PI*z/40,fold=Math.sin(a*2+.41*side)+.42*Math.sin(5*a)+.31*Math.cos(9*a+t*11);
    const crest=Math.sin(Math.PI*Math.min(1,t*1.21))**.71;
    return [side*(19+t*49+fold*2.43+Math.sin(t*19+a*7)*.8),
      -59+(side===1?53:37)*crest+(5*fold+2*Math.sin(a*6-t*9))*crest+1.2*Math.sin(t*14+a*21),z];
  }
  for(const s of sides){
    const verts=[],uvs=[],colors=[],faces=[];
    for(let i=0;i<=64;i++)for(let j=0;j<=22;j++){
      const q=shelf(s,j/22,i*1.25-40),k=verts.length/3;
      verts.push(...q);uvs.push(q[2]*.1,(q[1]+q[0]*.6)*.09);
      if(i&&j)faces.push(...(s>0?[k-24,k-1,k,k-24,k,k-23]:[k-24,k,k-1,k-24,k-23,k]));
    }
    const g=new T.BufferGeometry();g.setIndex(faces);
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));g.computeVertexNormals();
    for(let i=0;i<verts.length/3;i++){
      const f=.23+T.MathUtils.smoothstep(g.attributes.normal.getY(i),.33,.9)*1.23;
      colors.push(f*.76,f*.88,f);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    bank.add(new T.Mesh(g,mats.rock));
  }
  for(const side of sides)for(let i=0;i<105;i++){
    const [x,y,z]=shelf(side,.18+rng()*.47,rng()*80-40);
    const h=4+10*rng(),a=.42+rng()*.43;
    for(const angle of [.19,.19+H]){
      const j=ps.length/3;
      for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
        const span=(u-.5)*h*.52;ps.push(x+Math.cos(angle)*span,y-3+v*(h+3),z+Math.sin(angle)*span);
        uv.push(u,v);cs.push(a*.82,a*.92,a);
      }
      ids.push(j,j+1,j+2,j,j+2,j+3);
    }
  }
  const g=new T.BufferGeometry();
  for(const [name,arr,n] of [['position',ps,3],['uv',uv,2],['color',cs,3]])g.setAttribute(name,new T.Float32BufferAttribute(arr,n));
  g.setIndex(ids);g.computeVertexNormals();bank.add(new T.Mesh(g,mat));return bank;
}
export function track(w,x,start,length){
  const {b}=w;
  for(const s of sides){
    b(x+s*1.55,-1.716,start+length/2,.212,.071,length,ink);
    b(x+s*1.55,-1.65,start+length/2,.093,.149,length,iron);
    b(x+s*1.55,-1.586,start+length/2,.146,.062,length,chrome);
  }
  for(let i=.5;i<length;i+=1)b(x,-1.858,start+i,4.67,.223,.36,0x68574d,'cement');
}
function span(mats){
  const root=new T.Group();root.name='Viaduct / 40 m';const w=kit(root,mats),{b,r}=w;
  track(w,0,-20,40);
  b(0,-2.43,0,8.88,1,40,ash,'cement');b(0,-1.99,0,5.48,.09,40,iron,'grip');
  for(const s of sides){
    b(3.58*s,-1.94,0,1.55,.16,40,0xd9e4ed,'snow');
    b(4.48*s,-2.28,0,.38,1.01,40,0xad4931,'enamel');
    for(let i=-19;i<20;i+=2)b(4.69*s,-2.285,i,.083,1.014,.14,iron);
    b(4.48*s,-1.75,0,.51,.11,40,chrome,'snow');
    b(4.12*s,-2.97,0,.84,.31,40,ink);
    b(s*3.41,-7.04,0,.52,.58,40,iron);
    for(let j=0;j<8;j++){
      b(3.39*s,-5.07,j*5-17.5,.37,.37,6.22,0x893324,'steel',0,0,j%2?.65:-.65);
      b(4.17*s,-1.32,j*5-17.5,.105,1.29,.11,ink);
      b(4.17*s,-.67,j*5-17.5,.155,.072,.22,amber,'lit');
    }
    b(4.17*s,-.81,0,.065,.07,40,ash);
    b(4.17*s,-1.42,0,.042,.042,40,ash);
    b(2.37*s,-32,0,2.33,51,3.78,ash,'cement',0,-s*.042);
    b(3.99*s,1.59,0,.181,7.15,.201,iron);
    b(3.99*s,4.57,0,.26,.15,.23,red);
    b(3.99*s,5.17,0,.25,.14,.32,0xff3616,'lit');
    b(3.99*s,3.51,0,.22,1.32,.224,cream);
    r([s*3.2,-3.38,0],[s*3.2,-6.99,0],.19,ash);
  }
  b(0,-6.85,0,8,1.43,5.4,ash,'cement');b(0,-18,0,6.55,1.96,2.49,ash,'cement');
  w.finish();return root;
}
export function bore(mats){
  const root=new T.Group();root.name='North bore / 40 m';
  const w=kit(root,mats),{b,r}=w;
  track(w,0,-20,40);track(w,10,-20,40);b(5,-2.24,0,24,.58,40,0x26384b,'cement');
  for(const s of sides){
    const x=5+s*11.4;
    b(x,.64,0,.6,5.58,40,iron,'cement');
    for(let j=0;j<6;j++)b(x-s*.46,j*.25-.68,0,.24,.14,40,j===2?red:ash);
    for(let i=0;i<10;i++){
      const z=-18+i*4;
      b(x-s*.5,2.24,z,.51,1.71,.79,ink);
      b(x-s*.77,2.24,z,.04,1.39,.5,i%3?cream:ice,'lit');
      w.d(x-s*.83,2.24,z,3,5,i%3?0xf88635:0x88faff,'pool',-s*H);
      w.p(x-s*1.34,-1.92,z,6,4,0x804428,'pool');
    }
  }
  for(let j=0;j<16;j++){
    const a=(j+.5)*Math.PI/16;
    b(5+11.35*Math.cos(a),3.35+11.35*Math.sin(a),0,2.34,.5,40,iron,'cement',0,a-H);
    for(const z of [-15,-5,5,15])b(5+10.92*Math.cos(a),3.35+10.92*Math.sin(a),z,2.27,.41,.37,ash,'steel',0,a-H);
  }
  // Portal with a low maintenance crossbar, headroom 1.31 m above the roof.
  b(0,5.19,0,11,.64,.6,ink);
  for(const x of [-4.83,4.83])b(x,1.59,0,.44,7.44,.48,iron);
  w.label(0,5.19,.315,6.62,.58,'hazard','#ffae32','#211f26');
  for(const x of [-2,2])b(x,5.21,.39,.39,.31,.12,amber,'lit');
  w.finish();return root;
}
export function landscape(root,mats,scene,sky){
  panorama(scene,sky);
  const outside=group(root,'Alpine pass'),rail=group(outside,'High bridge'),spruce=group(outside,'Pines'),tunnel=group(root,'Tunnel');
  mountains(outside,mats);
  const repeat=(object,parent,start,count,len)=>{
    const pieces=[];
    for(let i=0;i<count;i++){
      const part=i?object.clone(true):object;parent.add(part);part.position.z=start+i*len;pieces.push(part);
    }
    return offset=>{parent.position.z=offset%len};
  };
  const viaduct=repeat(span(mats),rail,-200,13,40),wood=repeat(forest(mats),spruce,-200,7,80);
  const line=group(tunnel,'Segments'),tube=repeat(bore(mats),line,-120,9,40);
  for(const z of [-125,218]){
    const end=new T.Mesh(new T.PlaneGeometry(32,26),new T.MeshBasicMaterial({color:black,side:T.DoubleSide}));
    end.position.set(5,6,z);tunnel.add(end);
  }
  const points=new T.BufferGeometry(),random=generator(939),seed=Float32Array.from({length:4500},()=>random());
  const positions=new T.BufferAttribute(new Float32Array(seed.length),3);points.setAttribute('position',positions);
  const flakes=new T.Points(points,new T.PointsMaterial({color:0xdceeff,opacity:.78,transparent:true,size:.052,depthWrite:false}));
  flakes.frustumCulled=false;outside.add(flakes);
  return {outside,tunnel,update(t,pos,dist){
    if(tunnel.visible)tube(dist);
    if(!outside.visible)return;
    viaduct(dist);wood(dist);
    for(let i=0;i<seed.length;i+=3){
      const x=pos.x+(frac(seed[i]+.016*t)-.5)*48;
      const z=pos.z+(frac(seed[i+2]+dist/48)-.5)*48;
      let y=-4+frac(seed[i+1]-.083*t)*21;
      if(Math.abs(x)<2.68&&Math.abs(z-54)>8.7&&y<3.61)y=-65;
      positions.setXYZ(i/3,x,y,z);
    }
    positions.needsUpdate=true;
  }};
}
