import {Group,Vector3,MathUtils} from '../../../vendor/three.module.min.js';
import {createDevice} from '../../effects/skill-view.js';
import {bankLayout} from '../../maps/bank-layout.js';
import {tacticalMap,projection} from '../tactical-map.js';
import {smokeRadius} from '../../effects/smoke.js';
import {metre} from '../../effects/sand.js';
import {stormEnd} from '../../agents/bruma/bruma.js';

// Use the live renderer and projection on the room canvas. The room has
// no arena of its own, so the map demonstrates a pin at the bank's A site.
export function weatherMap(canvas,hands,camera) {
  const display=document.createElement('canvas');
  display.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  canvas.after(display);
  const player={x:20,z:10,team:0,kit:{E:2}},layout=bankLayout();
  const map=tacticalMap(display,layout,player,[],hands,camera,{clear:()=>true},canvas);
  const pin=layout.sites[0],at=projection(player).screen(pin);
  return (action,first)=>{
    display.hidden=!first || action?.kind!=='coldSmoke' || action.gesture.spent || action.age<.29;
    if(display.hidden) return;
    const move=MathUtils.smoothstep(action.age,.54,.92);
    map.draw({kind:action.kind,key:'E',x:at.x*move,y:at.y*move,targets:move===1?[pin]:[],
      opened:performance.now()-1000*(action.age-.29)});
  };
}

export function weatherScene(scene,body,first,kind) {
  const root=new Group();
  if(first) scene.add(root);
  else {body.add(root);root.scale.setScalar(kind==='cyclone'?.105:.28);}
  let model,age=0;
  const o={kind,x:0,y:first?-1.63:0,z:0,age:0,yaw:0,owner:{team:0},releaseHeight:1.4};
  if(kind==='mistJet') Object.assign(o,{start:new Vector3(0,first?0:1.63,0),dir:new Vector3(0,0,-1),radius:1.125*metre});
  if(kind==='pressure') Object.assign(o,{radius:3.6*metre,flying:true});
  if(kind==='coldSmoke') Object.assign(o,{kind:'smoke',cold:true,duration:13,radius:smokeRadius*metre,z:-7.7});
  function discard() {
    if(!model) return;
    if(o.cold) model.children[0].material.dispose();
    model.userData.dispose?.();model.removeFromParent();model=null;
  }
  return {
    advance(dt) {
      age+=dt;o.age=age;
      if(kind==='pressure') {
        const t=Math.min(1,age/.36);
        o.y=(first?-1.63:0)+1.5*(1-t)+.08+.54*t*(1-t);
        o.z=-.48-4.8*t;
        if(o.flying && t>=1) {discard();o.flying=false;}
        if(!o.flying) o.age=age-.36;
      }
      if(kind==='mistJet') o.traveled=Math.min(12*metre,age*25*metre);
      // Compress only the sustained portion for the gallery loop.
      if(kind==='cyclone') o.age=age<=1.5?age:age<3?1.5+(age-1.5)*10.4:17.1+age-3;
      if(!model) {model=createDevice(o);root.add(model);}
      model.userData.animate?.(dt,o.owner);
      if(o.cold) {
        model.children[0].material.uniforms.age.value=3+age;
        model.scale.setScalar(MathUtils.smoothstep(age,0,.26));
      }
      if(kind==='mistJet') model.visible=age<.48;
      if(kind==='cyclone') model.visible=o.age<stormEnd;
      return kind==='pressure'?age:o.age;
    },
    dispose(){discard();root.removeFromParent();}
  };
}
