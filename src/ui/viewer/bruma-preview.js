import {MathUtils} from '../../../vendor/three.module.min.js';
import {bankLayout} from '../../maps/bank-layout.js';
import {tacticalMap,projection} from '../tactical-map.js';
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
    display.hidden=!first || !['coldSmoke','smoke','barrage'].includes(action?.kind) || action.gesture.spent || action.age<.29;
    if(display.hidden) return;
    const move=MathUtils.smoothstep(action.age,.54,.92);
    map.draw({kind:action.kind,key:action.key,x:at.x*move,y:at.y*move,targets:move===1?[pin]:[],
      opened:performance.now()-1000*(action.age-.29)});
  };
}
