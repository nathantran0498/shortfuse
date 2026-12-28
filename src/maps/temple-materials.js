import * as T from '../../vendor/three.module.min.js';

// Periodic, hand-seeded layers of mineral grain and lichen, baked once per map.
export function stoneTexture(floor,random) {
  const n=768,canvas=document.createElement('canvas');
  canvas.width=canvas.height=n;
  const g=canvas.getContext('2d'),image=g.createImageData(n,n);
  const field=new Float32Array(n*n),moss=new Float32Array(n*n);
  function noise(dest,size,weight) {
    const grid=Float32Array.from({length:size*size},()=>random()-.5);
    for(let y=0;y<n;y++) {
      const cy=y*size/n,k=Math.floor(cy),a=k*size,b=((k+1)%size)*size,v=cy-k;
      for(let x=0;x<n;x++) {
        const cx=x*size/n,i=Math.floor(cx),j=(i+1)%size,u=cx-i;
        dest[y*n+x]+=weight*((grid[a+i]*(1-u)+grid[a+j]*u)*(1-v)+(grid[b+i]*(1-u)+grid[b+j]*u)*v);
      }
    }
  }
  for(let octave=0;octave<7;octave++) {
    noise(field,6<<octave,44*.79**octave);
    noise(moss,5<<octave,1.4*.69**octave);
  }
  for(let i=0;i<n*n;i++) {
    const v=field[i]+(random()-.5)*27;
    const amount=Math.min(1,Math.max(0,(moss[i]-(floor?.52:.25))*3));
    const col=floor?[148,141,137]:[153,147,131];
    for(let j=0;j<3;j++) image.data[4*i+j]=col[j]*(1-amount)+[84,104,53][j]*amount+v;
    image.data[4*i+3]=255;
  }
  g.putImageData(image,0,0);
  const rows=floor?5:7;
  for(let y=0;y<rows;y++) {
    const h=n/rows,w=n/(floor?5:3);
    for(let i=-1;i<=Math.ceil(n/w);i++) {
      const x=w*(i+(y%2)*.5),z=h*y;
      g.fillStyle=random()>.5?'#321e1922':'#ffe5c815';g.fillRect(x,z,w,h);
      g.lineJoin='round';
      g.strokeStyle='#171b1cc2';g.lineWidth=5;g.strokeRect(x,z,w,h);
      g.strokeStyle='#ffecd38c';g.lineWidth=2.7;g.strokeRect(x+4,z+4,w-7,h-7);
      g.strokeStyle='#211b1644';g.lineWidth=6;g.strokeRect(x+7,z+7,w-13,h-13);
      for(let m=0;m<(floor?3:2);m++) {
        g.beginPath();
        let u=x+w*random(),v=z;
        g.moveTo(u,v);
        const d=random()-.5;
        for(let k=0;k<7+random()*9;k++) {
          u+=d*10+(random()-.5)*13;v+=random()*11;g.lineTo(u,v);
          if(random()<.18){g.lineTo(u-12,v+6);g.lineTo(u,v);}
        }
        g.strokeStyle='#211d1ab0';g.lineWidth=.8+random()*2;g.stroke();
      }
    }
  }
  const map=new T.CanvasTexture(canvas);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;map.colorSpace=T.SRGBColorSpace;
  return map;
}

export function sky(world) {
  const sky=new T.Mesh(new T.SphereGeometry(1,42,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:`
      varying vec3 v;
      void main(){v=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;}`,
    fragmentShader:`
      varying vec3 v;
      float rand(vec2 p){vec3 p3=fract(p.xyx*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
      float noise(vec2 p){
        vec2 q=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(rand(q),rand(q+vec2(1,0)),f.x),mix(rand(q+vec2(0,1)),rand(q+1.),f.x),f.y);
      }
      float fbm(vec2 p){
        float sum=0.,w=.52;
        for(int i=0;i<5;i++){sum+=w*noise(p);p=p*2.08+11.2;w*=.49;}
        return sum;
      }
      void main(){
        vec3 dir=normalize(v),sun=normalize(vec3(-.55,.24,1.));
        float h=max(0.,dir.y),d=length(dir-sun);
        vec3 c=mix(vec3(1.,.67,.38),vec3(.96,.42,.44),smoothstep(.035,.29,h));
        c=mix(c,vec3(.18,.19,.39),smoothstep(.22,.78,h));
        c+=vec3(.77,.52,.17)*exp(-d*4.);
        vec2 uv=dir.xz/(h+.095)*vec2(1.55,2.55);
        float cl=fbm(uv+fbm(uv*1.7));
        vec3 cloud=mix(vec3(1.,.56,.44),vec3(.20,.13,.26),smoothstep(.36,.79,cl));
        float alpha=smoothstep(.39,.62,cl)*smoothstep(.015,.15,h);
        c=mix(c,cloud+vec3(.44,.35,.13)*exp(-d*3.),alpha*.87);
        c+=vec3(1.7,1.55,.95)*(1.-smoothstep(.044,.046,d))*(1.-alpha*.68);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }));
  sky.renderOrder=-1000;sky.frustumCulled=false;
  world.add(sky);
  world.fog=new T.FogExp2(0xd5abba,.016);
}

// The falling sheets and their shallow pools share one draw call. Vertical
// coordinates follow gravity, so the water also works on the side of B.
export function springWater() {
  const time={value:0};
  const material=new T.ShaderMaterial({
    vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false,
    uniforms:{time},
    vertexShader:`
      varying vec3 p, tint;
      void main(){
        p=position;
        tint=color;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float time;
      varying vec3 p, tint;
      void main(){
        float u=p.x+p.z;
        float v=p.y+time*2.7;
        float strand=sin(u*51.+sin(v*4.+u*8.))*.5+.5;
        float glint=pow(strand,6.)*smoothstep(.25,.97,sin(v*11.+u*72.));
        float foam=1.-smoothstep(.025,.32+.07*sin(time*9.+u*12.),p.y);
        if(p.y<.03){
          float wave=sin(p.x*11.+time*4.)+sin(p.z*9.-time*5.);
          foam=.13+.52*smoothstep(1.,1.96,wave);
          glint*=.2;
        }
        vec3 c=mix(tint,vec3(.81,1.,1.),foam*.72+glint*.27);
        gl_FragColor=vec4(c,.61+.19*strand+.17*foam);
        #include <colorspace_fragment>
      }`
  });
  material.onBeforeRender=()=>{time.value=performance.now()*.001;};
  return material;
}
