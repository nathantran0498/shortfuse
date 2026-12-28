import * as T from '../../vendor/three.module.min.js';
import {gates} from '../modes/pvp/rounds.js';

// A light curtain viewed from spawn, a solid privacy screen viewed from the lane.
export function createBarriers(world,halfWidth,ground,lines=gates) {
  const group=new T.Group();
  const height=5.5, width=2*halfWidth;

  const back=new T.MeshBasicMaterial({side:T.BackSide,color:0x1a3447});
  const pulse={value:0};
  lines.forEach((z,team)=>{
    const geometry=new T.PlaneGeometry(width,height,ground?128:1);
    const pos=geometry.attributes.position;
    for(let i=0;ground && i<pos.count;i++) pos.setY(i,pos.getY(i)+ground(pos.getX(i),z));
    const face=new T.ShaderMaterial({
      uniforms:{pulse,tint:{value:team?new T.Color(.99,.42,.18):new T.Color(.15,.82,1)}},
      transparent:true,depthWrite:false,
      vertexShader:`
        varying vec2 point;
        void main(){
          point=vec2(position.x,(uv.y-.5)*5.5);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec2 point;
        uniform vec3 tint;
        uniform float pulse;
        void main(){
          float edge=2.75-abs(point.y);
          float band=1.-smoothstep(.03,.08,edge);
          float glow=exp(-edge*2.7);
          vec2 uv=vec2(point.x+point.y,point.y-point.x)*1.2;
          vec2 seam=abs(fract(uv)-.5);
          float grid=1.-smoothstep(.002,.025,min(seam.x,seam.y));
          float chevron=step(.48,fract(point.x*2.4+point.y*2.4))*step(.14,edge)*step(edge,.28);
          float wave=exp(-abs(point.y+2.75-pulse)*5.);
          float alpha=.18+.36*glow+.14*grid+.12*wave+.64*band+.49*chevron;
          gl_FragColor=vec4(mix(tint,vec3(1.),band*.8+wave*.2),min(1.,alpha));
        }`
    });
    for(const material of [face,back]) {
      const mesh=new T.Mesh(geometry,material);
      mesh.position.set(0,height/2,z);
      mesh.rotation.y=team?Math.PI:0;
      group.add(mesh);
    }
  });
  world.add(group);
  group.visible=false;
  return {
    // Permanent, flat spawn curtains use the same planes for fire and sight.
    cover:()=>lines.map(z=>new T.Box3(
      new T.Vector3(-halfWidth,0,z-.035),new T.Vector3(halfWidth,height,z+.035))),
    show(enabled,player,roster=[]) {
      group.visible=enabled;
      for(const p of roster) if(p.group) p.group.visible=!enabled || p.team===player.team;
    },
    update(seconds) {pulse.value=(seconds*1.45)%height;}
  };
}
