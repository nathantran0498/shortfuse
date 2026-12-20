import * as T from './vendor/three.module.min.js';
import {metre} from './skills.js?v=zones1';
import {lockHealth,zoneState,exitAngle} from './zones.js';

const floor=new T.PlaneGeometry(2,2);
const fence=new T.CylinderGeometry(1,1,1,128,1,true);

// Keep the actual rim stationary. Only the inner scan, stripes and light move.
// Depth testing lets cover hide the projection without hiding the HUD warning.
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

const icons={
  barrage:'<circle cx="12" cy="12" r="7"/><path d="M12 1v7m0 8v7M1 12h7m8 0h7"/><circle cx="12" cy="12" r="1"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>'
};

export function attachZone(g,o,stack) {
  const tint=new T.Color();
  const uniforms={tint:{value:tint},age:{value:0},radius:{value:o.radius},progress:{value:1},activeFire:{value:0}};
  const ground=field(uniforms,false),rim=field(uniforms,true);
  ground.rotation.x=-Math.PI/2;
  ground.position.y=.036;
  ground.scale.set(o.radius,o.radius,1);
  rim.scale.set(o.radius,1.4,o.radius);rim.position.y=.7;
  g.add(ground,rim);
  const marker=o.kind==='lock'?deviceMarker(g,tint):null;
  const row=document.createElement('div');
  row.className='zoneAlert';
  row.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true">${icons[o.kind]}</svg>
    <div><strong></strong><span></span>
      <svg class="exit" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21V3M4 11l8-8 8 8"/></svg>
    </div><b></b><i></i>`;
  const title=row.querySelector('strong'),info=row.querySelector('span'),timer=row.querySelector('b'),bar=row.querySelector('i');
  const arrow=row.querySelector('.exit');
  stack.append(row);
  g.userData.updateZone=(pov,camera)=>{
    const state=zoneState(o,pov);
    const {artillery,ally,inside,dangerous,color,firing,remaining,fraction,edge}=state;
    tint.set(color);
    uniforms.age.value=o.age;
    uniforms.progress.value=fraction;
    uniforms.activeFire.value=Number(firing);
    marker?.update(o,camera);
    // Keep the caster informed, but don't clutter other players' screens
    // with distant strikes or harmless allied devices.
    row.hidden=!g.visible || !pov.hp || (pov!==o.owner && (!dangerous || edge>3*metre));
    if(row.hidden) return;
    const danger=inside && dangerous;
    const phase=artillery?(firing?'ĐANG PHÁO KÍCH':'VÙNG CHIẾN TRANH'):'THIẾT BỊ KHOÁ CHÂN';
    const team=ally?'Phe mình':'Đối thủ';
    const metres=(Math.ceil(Math.abs(edge)/metre*10)/10).toFixed(1).replace('.',',');
    const hint=!dangerous?Math.ceil(o.hp)+' HP':danger?'Rời vùng · '+metres+' m':'Ngoài vùng · '+metres+' m';
    row.style.setProperty('--zone',color);
    row.style.order=danger?'0':'1';
    row.classList.toggle('danger',danger);
    const angle=danger && !pov.remote?exitAngle(o,pov,camera.rotation.y):null;
    arrow.style.display=angle===null?'none':'inline-block';
    if(angle!==null) arrow.style.transform='rotate('+angle+'rad)';
    const description=team+'  /  '+hint;
    const time=(Math.max(1,Math.ceil(remaining*10-1e-7))/10).toFixed(1).replace('.',',')+' s';
    if(title.textContent!==phase) title.textContent=phase;
    if(info.textContent!==description) info.textContent=description;
    if(timer.textContent!==time) timer.textContent=time;
    bar.style.transform='scaleX('+fraction+')';
  };
  g.userData.dispose=()=>{
    row.remove();
    ground.material.dispose();rim.material.dispose();marker?.dispose();
  };
}
