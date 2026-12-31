import * as T from '../../vendor/three.module.min.js';
import {lockHealth,zoneState,zoneLabel} from './zones.js';

const floor=new T.PlaneGeometry(2,2);
const fence=new T.CylinderGeometry(1,1,1,128,1,true);

// Keep the actual rim stationary. Only the inner scan, stripes and light move.
// Depth testing lets cover hide the projection without hiding the HUD warning.
const shell=new T.SphereGeometry(1,128,64);
// The shell is centred on the device, including its elevation. UV longitude
// and latitude form a scanning lattice on both faces of the boundary.
function hologram(uniforms) {
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`
      varying vec2 coord;
      varying float facing;
      void main(){
        coord=uv;
        vec4 eye=modelViewMatrix*vec4(position,1.);
        facing=abs(dot(normalize(normalMatrix*normal),normalize(eye.xyz)));
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec2 coord;
      varying float facing;
      uniform vec3 tint;
      uniform float age,progress;
      void main(){
        vec2 grid=abs(fract(coord*vec2(72.,36.))-.5);
        float line=1.-smoothstep(.003,.027,min(grid.x,grid.y));
        float node=1.-smoothstep(.02,.062,length(grid));
        float pulse=.5+.5*cos(6.28318*(age*1.2+age*age*.08));
        float scan=1.-smoothstep(0.,.037,abs(fract(coord.y-age*.21)-.5));
        float rim=pow(1.-clamp(facing,0.,1.),3.);
        float equator=1.-smoothstep(.0005,.003,abs(coord.y-.5));
        float light=.48*line+.7*node+.58*scan+.8*rim+.75*equator;
        float opacity=.036+light*(.56+.16*pulse+.14*(1.-progress));
        gl_FragColor=vec4(mix(tint,vec3(1.),min(.78,light*.52)),min(.87,opacity));
        #include <colorspace_fragment>
      }`
  });
  return new T.Mesh(shell,material);
}

export function warningIcon() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=96;
  const c=canvas.getContext('2d');
  c.beginPath();c.moveTo(48,6);c.lineTo(92,82);c.lineTo(4,82);c.closePath();
  c.fillStyle='#a62245';c.strokeStyle='#fff4e1';c.lineWidth=5;c.lineJoin='round';c.fill();c.stroke();
  c.fillStyle='white';c.fillRect(44,33,8,24);c.fillRect(44,63,8,8);
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  const icon=new T.Sprite(new T.SpriteMaterial({map:texture,depthWrite:false}));
  icon.scale.setScalar(.46);
  return icon;
}

function field(uniforms,wall) {
  const mat=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`
      varying vec2 coord;
      void main(){
        coord=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 coord;
      uniform vec3 tint;
      uniform float age, radius, progress, activeFire;
      const float tau=6.283185307;
      float stripe(float phase){return step(.47,fract(phase));}
      void main(){
        float pulse=.5+.5*cos(age*(activeFire>.5?18.:8.));
        float alpha,highlight;
        ${wall?`
          float y=coord.y;
          float bars=1.-smoothstep(.004,.035,abs(fract(coord.x*floor(radius*2.5))-.5));
          float tape=step(.18,y)*step(y,.31);
          float hatch=stripe(coord.x*floor(radius*6.)+y*2.-age*.38);
          alpha=(1.-y)*(1.-y)*(.29+.14*pulse)+tape*(.25+.35*hatch)+bars*(1.-y)*.69;
          highlight=tape*hatch*.52+bars*.44;
        `:`
          vec2 local=coord*2.-1.;
          float d=length(local);
          if(d>1.) discard;
          float edge=(1.-d)*radius;
          float angle=atan(local.y,local.x+.00001)/tau+.5;
          float rim=1.-smoothstep(.09,.16,edge);
          float ticks=step(.24,edge)*step(edge,.53)*stripe(angle*floor(radius*5.)+edge*1.3);
          float sweep=abs(d-fract(age*(activeFire>.5?1.5:.55)));
          float scan=1.-smoothstep(.0,.075,sweep);
          float arc=step(angle,progress)*step(.61,edge)*step(edge,.68);
          float centre=1.-smoothstep(.035,.085,abs(d*radius-.87));
          float crosshair=step(.48,d*radius)*step(d*radius,1.26)*step(min(abs(local.x),abs(local.y))*radius,.04);
          alpha=.105+.045*pulse+.18*scan+.9*rim+.7*ticks+.85*max(centre,crosshair)+arc;
          highlight=.54*rim+.34*centre+arc;
        `}
        gl_FragColor=vec4(mix(tint,vec3(1.),clamp(highlight,0.,1.)),min(.97,alpha));
        #include <colorspace_fragment>
      }`
  });
  return new T.Mesh(wall?fence:floor,mat);
}

// An occluded device should not show a floating health bar through the wall.
function deviceMarker(root,color) {
  const plane=new T.PlaneGeometry();
  const frame=new T.Group();frame.position.y=1.55;root.add(frame);
  const ink=new T.MeshBasicMaterial({color:0x08131e});
  const accent=new T.MeshBasicMaterial({color});
  function panel(material,w,h,x,y,z) {
    const m=new T.Mesh(plane,material);
    m.scale.set(w,h,1);m.position.set(x,y,z);frame.add(m);return m;
  }
  panel(ink,.98,.116,0,.12,0);
  const hp=panel(accent,.92,.065,0,.12,.006);
  panel(ink,.238,.238,0,-.12,0).rotation.z=Math.PI/4;
  panel(accent,.19,.19,0,-.12,.005).rotation.z=Math.PI/4;
  panel(ink,.095,.095,0,-.12,.009).rotation.z=Math.PI/4;
  return {
    update(o,camera) {
      frame.quaternion.copy(camera.quaternion);
      hp.scale.x=.92*Math.max(0,o.hp/lockHealth);
      hp.position.x=(hp.scale.x-.92)/2;
      accent.color.copy(color);
    },
    dispose(){plane.dispose();ink.dispose();accent.dispose();}
  };
}

function lockTimer(stack) {
  const row=document.createElement('div');
  row.className='zoneAlert';
  row.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/>
    <path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/></svg>
    <span><strong></strong> - Thiết Bị Cầm Chân</span><b></b><i></i>`;
  stack.append(row);
  const title=row.querySelector('strong'),timer=row.querySelector('b'),bar=row.querySelector('i');
  return {
    update(o,pov,visible,{ally,color,remaining,fraction}) {
      row.hidden=!visible || !pov.hp;
      if(row.hidden) return;
      const label=zoneLabel(o,pov);
      if(title.textContent!==label) {
        title.textContent=label;
        row.style.setProperty('--zone',color);
        row.style.order=ally?'1':'0';
      }
      const time=(Math.max(1,Math.ceil(remaining*10-1e-7))/10).toFixed(1).replace('.',',')+' s';
      if(timer.textContent!==time) timer.textContent=time;
      bar.style.transform='scaleX('+fraction+')';
    },
    dispose(){row.remove();}
  };
}

export function attachZone(g,o,stack) {
  const tint=new T.Color();
  const uniforms={tint:{value:tint},age:{value:0},radius:{value:o.radius},progress:{value:1},activeFire:{value:0}};
  const ground=field(uniforms,false),rim=o.kind==='lock'?hologram(uniforms):field(uniforms,true);
  ground.rotation.x=-Math.PI/2;
  ground.position.y=.036;
  ground.scale.set(o.radius,o.radius,1);
  if(o.kind==='lock') {rim.scale.setScalar(o.radius);ground.visible=false;}
  else {rim.scale.set(o.radius,1.4,o.radius);rim.position.y=.7;}
  g.add(ground,rim);
  const marker=o.kind==='lock'?deviceMarker(g,tint):null;
  const timer=marker && stack?lockTimer(stack):null;
  g.userData.updateZone=(pov,camera)=>{
    const state=zoneState(o,pov);
    tint.set(state.color);
    uniforms.age.value=o.age;
    uniforms.progress.value=state.fraction;
    uniforms.activeFire.value=Number(state.firing);
    marker?.update(o,camera);
    timer?.update(o,pov,g.visible,state);
  };
  g.userData.dispose=()=>{
    timer?.dispose();
    ground.material.dispose();rim.material.dispose();marker?.dispose();
  };
}
