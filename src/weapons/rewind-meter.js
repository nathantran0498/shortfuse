import {ShaderMaterial} from '../../vendor/three.module.min.js';

// Both views of the same gun
// read the same impulse, while other players have independent envelopes.
export function rewindMeter() {
  let start=-Infinity,peak=0,phase=0;
  return {
    pulse(name) {
      start=performance.now();
      peak=name==='pistol'||name==='rifle'?1:name==='tapeSeat'?.94:name==='lock'?.83:.66;
      phase=(phase+2.4)%100;
    },
    read(target) {
      if(this.follow) return this.follow.read(target);
      const t=Math.min(1,(performance.now()-start)/1000);
      target.level.value=peak*Math.exp(-7.5*t);
      target.phase.value=phase+17*t;
    }
  };
}

// All four windows share a draw call. Sample the envelope at draw time
// so there is no per-gun timer or audio node to dispose on a drop.
let display;
export function connectRewind(part,meter) {
  const screen=part.getObjectByName('Signal');
  if(!screen || !meter) return;
  display??=new ShaderMaterial({
    uniforms:{level:{value:0},phase:{value:0}},
    vertexShader:`
      varying vec2 coord;
      void main(){
        coord=vec2(uv.x,1.-uv.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float level,phase;
      varying vec2 coord;
      void main(){
        vec2 grid=coord*vec2(13.,8.);
        vec2 cell=floor(grid);
        float band=.66+.22*sin(cell.x*1.27+phase)+.12*cos(cell.x*.76-phase*1.6);
        float height=1.+floor(level*band*9.);
        vec3 ink=cell.y>=6.?vec3(1.,.105,.025):cell.y>=5.?vec3(1.,.56,.07):vec3(.04,1.,.68);
        float area=1.-smoothstep(.38,.48,max(abs(fract(grid.x)-.5),abs(fract(grid.y)-.5)));
        float lit=cell.y<height?(cell.y<.5?.48+level*.52:1.):.025;
        gl_FragColor=vec4(vec3(.004,.016,.022)+area*ink*lit,1.);
        #include <colorspace_fragment>
      }`
  });
  screen.material=display;
  screen.onBeforeRender=()=>{
    meter.read(display.uniforms);
    display.uniformsNeedUpdate=true;
  };
}
