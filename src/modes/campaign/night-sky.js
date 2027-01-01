import * as T from 'three';

export function nightSky(scene){
  const sky=new T.Mesh(new T.SphereGeometry(86,44,26),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:'varying vec3 v;void main(){ v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 v;
      float hash(vec2 p){
        vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float noise(vec2 x){
        vec2 i=floor(x),u=fract(x);u=u*u*(3.-2.*u);
        return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),u.x),u.y);
      }
      void main(){
        vec3 p=normalize(v);
        vec2 uv=p.xz/max(.25,p.y+.18);
        float cloud=noise(uv*3.)*.55+noise(uv*8.)*.29+noise(uv*20.)*.16;
        vec3 col=mix(vec3(.145,.255,.38),vec3(.011,.029,.087),smoothstep(.04,.69,p.y));
        col+=vec3(.055,.092,.14)*smoothstep(.45,.78,cloud);
        vec2 grid=uv*98.;
        col+=step(.984,hash(floor(grid)))*(1.-smoothstep(.02,.165,length(fract(grid)-.5)))*vec3(.54,.66,.81);
        float a=length(p-normalize(vec3(.62,.535,-1.)));
        col+=vec3(.32,.51,.68)*(exp(-7.*a)*.58+exp(-26.*a));
        col=mix(col,vec3(.81,.92,1.)-noise(uv*50.)*.087,1.-smoothstep(.046,.048,a));
        gl_FragColor=vec4(col,1.);
      }`
  }));sky.renderOrder=-1;sky.onBeforeRender=(_,s,c)=>{sky.position.copy(c.position);sky.updateMatrixWorld();};scene.add(sky);
}
