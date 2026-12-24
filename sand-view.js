import * as T from './vendor/three.module.min.js';
import {smokeShading} from './smoke.js?v=blast1';
import {sand,poolRings,poolStep} from './sand.js?v=pressure1';

// The last grains are cosmetic. Once the clock expires there is no opaque
// surface, minimap footprint, or residual collision behind the falling dust.
function settling(o,storm){
  const count=storm?6600:2400,points=new Float32Array(count*3);
  for(let i=0;i<count;i++) points.set([(i+.5)/count,(i*.618034)%1,(i*.75619)%1],3*i);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(points,3));
  if(!storm) geometry.setAttribute('foot',new T.BufferAttribute(new Float32Array(count*3),3));
  const material=new T.ShaderMaterial({
    uniforms:{age:{value:0},width:{value:storm?o.radius:o.w},height:{value:storm?o.radius:o.h},
      end:{value:0},cascade:{value:0}},
    transparent:true,depthWrite:false,
    vertexShader:`
      ${storm?'':'attribute vec3 foot;'}
      uniform float age,width,height,end,cascade;
      varying vec4 dust;
      void main(){
        float u=position.x,v=position.y,w=position.z;
        float phase=fract(v+(age-end)*(.65+.25*w));
        float t=max(0.,end-.115*w);
        float h=height*mix(v,1.-phase*phase,cascade);
        ${storm?`
          h=mix(height*(.97+.08*v)+.41*sin(31.416*u+age*3.),h,cascade);
        `:''}
        h=max(.012,h-8.8*t*t-1.7*t);
        ${storm?`
          float spread=(.09+.66*t+.18*phase)*sin(37.*u+68.*w+age*2.);
          float a=6.283185*u+.16*age;
          vec3 pos=vec3(cos(a)*(width+spread),h,sin(a)*(width+spread));
        `:`
          vec3 pos=foot+vec3(0.,h,0.);
        `}
        vec4 eye=modelViewMatrix*vec4(pos,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp((12.+w*12.)/max(.5,-eye.z),1.6,7.);
        float fading=1.-smoothstep(.42,.91,end);
        dust=vec4(mix(vec3(.69,.28,.04),vec3(1.,.89,.48),w),fading*(.38+.52*w));
      }`,
    fragmentShader:`varying vec4 dust;
      void main(){
        gl_FragColor=vec4(dust.rgb,dust.a*(1.-smoothstep(.17,.5,length(gl_PointCoord-.5))));
      }`
  });
  const grains=new T.Points(geometry,material);
  grains.frustumCulled=false;grains.name='FallingSand';grains.visible=false;
  return grains;
}

// Use the same floor as movement and sight tests. Crates and other solid
// props occlude the curtain normally, without lifting it over nearby lanes.
const columns=128;
function fitWall(geometry,o,ground) {
  const pos=geometry.attributes.position;
  const stride=columns+1;
  for(let i=0;i<=columns;i++){
    const dx=pos.getX(i);
    const y=ground(o.x-dx*o.dir.z,o.z+dx*o.dir.x)-o.y;
    pos.setY(i,y+o.h/2);
    pos.setY(i+stride,y-o.h/2);
  }
  // Cover a slope break between samples. At a sheer ledge (temple bridge)
  // extend only the uphill skirt, rather than leaving a triangular hole.
  for(let i=0;i<=columns;i++){
    const j=i+stride,y=pos.getY(j);
    const l=i?pos.getY(i-1)-o.h:y,r=i<columns?pos.getY(i+1)-o.h:y;
    const low=Math.min(l,r);
    if(y-low>.1) pos.setY(j,low);
    else if(l+r<2*y-1e-5) pos.setY(j,y-(2*y-l-r)/2);
  }
  pos.needsUpdate=true;
  geometry.computeBoundingSphere();
}

// Clear the raised stair trim on Bank, including its downhill edge.
export const poolLift=.042;

// Build once on landing. Keep the UVs in the horizontal plane so slopes
// preserve the cast radius and the animated outer ring stays circular.
export function poolGeometry(o,ground) {
  const sectors=192,stride=sectors+1;
  const geometry=new T.RingGeometry(0,o.radius,sectors,poolRings);
  const pos=geometry.attributes.position,indices=geometry.index.array;
  const valid=new Uint8Array(pos.count);
  for(let i=0;i<pos.count;i++){
    // Each ray reuses the preceding ring instead of resampling its full path.
    if(i>=stride && !valid[i-stride]) continue;
    const previous=i>=stride?pos.getZ(i-stride)+o.y-poolLift:undefined;
    const y=poolStep(o,o.x+pos.getX(i),o.z-pos.getY(i),ground,previous);
    if(y===null) continue;
    valid[i]=1;
    pos.setZ(i,y-o.y+poolLift);
  }
  let count=0;
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2];
    if(valid[a] && valid[b] && valid[c]){
      indices[count++]=a;indices[count++]=b;indices[count++]=c;
    }
  }
  geometry.setDrawRange(0,count);
  return geometry;
}

// All three surfaces are depth-tested. The storm is hollow, so a player
// inside it sees the far side of the curtain and the space in between.
export function sandSurface(o,team,ground) {
  const pool=o.kind==='quicksand',storm=o.kind==='sandstorm';
  const geometry=pool?poolGeometry(o,ground):
    storm?new T.CylinderGeometry(o.radius,o.radius,2*o.radius,128,1,true):
    new T.PlaneGeometry(o.w,o.h,columns);
  const material=new T.ShaderMaterial({
    uniforms:{crest:{value:1},age:{value:0},team:{value:new T.Color(team)},hostile:{value:0}},
    side:T.DoubleSide,transparent:pool,depthWrite:!pool,
    vertexShader:`
      varying vec2 coord;
      void main(){
        coord=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 coord;
      uniform float age,crest;
      uniform vec3 team;
      uniform float hostile;
      ${smokeShading}
      void main(){
        vec2 uv=coord;
        float alpha=1.;
        ${pool?`
          vec2 p=uv*2.-1.;
          float r=length(p);
          float phase=atan(p.y,p.x+.00001)*3.+age*2.+r*12.;
          float n=noise(vec3(p*6.,age*.8));
          float wave=.5+.5*sin(r*52.+sin(phase)*2.+age*4.+n*4.);
          float eddy=pow(.5+.5*sin(phase+n*3.),7.);
          float l=.09+.4*r+.16*wave+.18*n+.29*eddy;
          l+=.15*noise(vec3(p*24.,age*1.6));
          float band=smoothstep(.97,.985,r);
          alpha=.85+.1*band;
        `:`
          vec2 p=uv*vec2(${storm?'40.,12.':'5.,2.'});
          p.x+=age*1.75;
          ${storm?`
            float edge=crest+.009*sin(p.x*3.+age*4.)+.012*noise(vec3(p.x*1.5,age,0.));
            if(uv.y>edge) discard;
          `:''}
          float n=noise(vec3(p.x,p.y*3.-age,age*.6));
          float sweep=p.y*21.+sin(p.x*1.7+age)*1.8+6.*n+2.*sin(p.x*6.+n*5.+age);
          float l=.21+.34*n+.29*noise(vec3(p*2.+n,age))+.16*pow(.5+.5*sin(sweep),5.);
          l+=.09*sin(p.y*4.+n*3.);
          float band=${storm?'1.-smoothstep(.001,.004,abs(uv.y-.502+.001*sin(p.x*3.)))':'1.-smoothstep(.01,.035,uv.y)'};
        `}
        vec3 rgb=mix(vec3(.085,.023,.032),vec3(.99,.57,.14),smoothstep(.18,.89,l));
        rgb+=vec3(.44,.32,.18)*smoothstep(.78,.99,l);
        rgb+=.17*vec3(1.,.79,.37)*step(.984,hash(vec3(floor(gl_FragCoord.xy),floor(age*14.))));
        // A moving crest marks the forming edge without opening sightlines.
        float front=${pool?'length(uv*2.-1.)':storm?'abs(uv.y-.5)*2.':'uv.y'};
        float wake=(1.-smoothstep(.0,.22,abs(front-age*${storm?'2.1':'3.4'})));
        rgb+=vec3(.34,.22,.10)*wake;
        ${storm?`
          // Long ochre currents and a gilded crest travel around the cylinder.
          float winding=uv.x*6.283185*4.+age*3.7-uv.y*24.;
          float roll=sin(winding+.74*sin(uv.x*50.26548-age)+n*1.7);
          float jet=pow(max(0.,roll),12.);
          float dust=noise(vec3(p*vec2(1.7,9.),age*2.));
          rgb=mix(vec3(.073,.018,.061),rgb,.31+.47*dust+.19*roll);
          rgb+=vec3(.74,.39,.09)*jet*(.23+.77*dust);
          rgb+=vec3(.39,.38,.26)*pow(max(roll,0.),78.);
          float lip=1.-smoothstep(.0,.058,edge-uv.y);
          rgb+=vec3(.69,.38,.09)*lip;
          rgb+=vec3(.63,.72,.62)*pow(lip,6.);
          rgb+=vec3(.36,.15,.02)*smoothstep(.0,.5,age-${sand.stormTime-sand.stormWarning}.)*
            (.5+.5*sin(uv.y*47.+age*9.+n*6.));
        `:''}
        vec3 tint=mix(rgb,team,.78*band);
        gl_FragColor=vec4(smokeRim(tint,band,age,hostile),alpha);
        #include <colorspace_fragment>
      }`
  });
  const m=new T.Mesh(geometry,material);
  let lastX,lastZ;
  if(pool) m.rotation.x=-Math.PI/2;
  if(!pool && !storm) m.rotation.y=o.yaw;
  m.userData.animate=(_,pov)=>{
    if(!storm && !pool && ground && (o.x!==lastX || o.z!==lastZ)){
      fitWall(geometry,o,ground);
      lastX=o.x;lastZ=o.z;
    }
    material.uniforms.hostile.value=Number(storm && !!pov && pov.team!==o.owner.team);
    material.uniforms.age.value=o.age;
    m.position.set(o.x,o.y+(pool||storm?0:o.h*.5),o.z);
  };
  const group=new T.Group();
  group.add(m);
  const grains=!pool && settling(o,storm);
  if(grains){
    group.add(grains);
    if(!storm) grains.rotation.y=o.yaw;
    group.userData.duration=.91;
    group.userData.sample=elapsed=>{
      m.visible=false;
      grains.visible=elapsed<group.userData.duration;
      const u=grains.material.uniforms;
      u.age.value=o.age+elapsed;u.end.value=elapsed;
      if(storm) {u.height.value=2.65;u.cascade.value=1;}
      else {
        // Sample under the drifting grains, including their sideways motion.
        const {position,foot}=grains.geometry.attributes;
        for(let i=0;i<foot.count;i++){
          const a=position.getX(i),v=position.getY(i),w=position.getZ(i);
          const phase=(v+o.age*(.65+.25*w))%1;
          const t=Math.max(0,elapsed-.115*w);
          const dx=(a-.5)*o.w+t*(.64+w);
          const dz=(.09+.66*t+.18*phase)*Math.sin(37*a+68*w+u.age.value*2);
          const y=ground?ground(o.x-dx*o.dir.z-dz*o.dir.x,o.z+dx*o.dir.x-dz*o.dir.z)-o.y:0;
          foot.setXYZ(i,dx,y,dz);
        }
        foot.needsUpdate=true;
      }
    };
  }
  group.userData.animate=(dt,pov)=>{
    m.userData.animate(dt,pov);
    if(!grains) return;
    grains.position.set(o.x,o.y,o.z);
    if(storm){
      const left=sand.stormTime-o.age;
      const rise=T.MathUtils.smoothstep(o.age,0,sand.stormRise);
      const fall=1-T.MathUtils.smoothstep(left,0,sand.stormWarning);
      const height=T.MathUtils.lerp(2.65,o.radius,rise*(1-fall));
      material.uniforms.crest.value=.5+.5*height/o.radius;
      grains.visible=true;
      const u=grains.material.uniforms;
      u.height.value=height;u.age.value=o.age;u.cascade.value=T.MathUtils.smoothstep(fall,0,.22);
    }
  };
  group.userData.dispose=()=>{
    geometry.dispose();material.dispose();
    if(grains){grains.geometry.dispose();grains.material.dispose();}
  };
  return group;
}
