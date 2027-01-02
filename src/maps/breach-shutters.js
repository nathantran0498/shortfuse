import {workshop} from './breach-geometry.js';

// Horizontal sliding sections, overlapping weather seals and locking shoes.
export function shutter(deck,mats,w,d,h,transit){
  const {box:b,finish}=workshop(deck,mats);
  const gun=0x233443,edge=0x62778c,ink=0x101e2a,face=transit?0x607782:0x506475;
  const rows=Math.round(h/.98),unit=(h-.22)/rows;
  b(0,h/2,0,w,h,d,gun,'sheet');
  for(let i=0;i<rows;i++){
    const y=.22+(i+.5)*unit;
    b(0,y-unit*.48,0,w,.075,d+.045,ink);
    for(const s of [-1,1]){
      const span=w*.388,x=w*.233*s;
      b(x,y,0,span,unit-.1,d+.054,face,'enamel');
      b(x,y+unit*.375,0,span,.041,d+.101,edge);
      b(x,y-unit*.344,0,span,.067,d+.086,gun);
      b(s*w*.459,y,0,w*.046,unit*.71,d+.092,0x344856,'grille');
      b(s*w*.042,y,0,.117,unit-.04,d+.101,edge);
      if(i===Math.floor(rows*.47)){
        b(x,y,0,span,.23,d+.081,transit?0xff8b25:0xe66031,'enamel');
        b(x,y+.151,0,span,.047,d+.078,0xfad49a,'enamel');
      }else{
        b(x,y,0,span*.79,unit*.395,d+.061,0x394c5a,'enamel');
        b(x,y+.008,0,span*.762,unit*.318,d+.072,face,'enamel');
      }
      for(const k of [-1,1])b(x+k*(span/2-.13),y+.01,0,.047,.062,d+.094,0x97a9ae);
    }
  }
  b(0,h*.5,0,w*.045,h,d+.108,ink);
  for(const s of [-1,1]){
    b(s*w*.427,h*.5,0,.112,h,d+.162,gun);
    for(const yy of [.19,.81]){
      b(s*w*.427,h*yy,0,.224,h*.215,d+.235,edge,'enamel');
      b(s*w*.427,h*yy,0,.112,h*.175,d+.254,ink);
      b(s*w*.427,h*yy,0,.043,h*.15,d+.266,0xffaa4e,'lit');
    }
    b(s*w*.012,h*.5,0,.046,h*.92,d+.126,0xff7435,'lit');
    for(const yy of [.245,.745]){
      b(s*w*.023,h*yy,0,w*.053,.184,d+.16,gun);
      b(s*w*.027,h*yy,0,.114,.085,d+.171,edge);
    }
  }
  b(0,.136,0,w,.28,d+.15,ink);
  const count=Math.floor((w-.5)/.35);
  for(let i=0;i<count;i++)b(.35*(i-(count-1)*.5),.139,0,.143,.183,d+.162,0xf5a739,'enamel',0,-.47);
  finish();
}

// Clip the raised part at the lintel. Only moving shutters update their vertex
// buffers. Clones in the ambush bays need their own copy of the coordinates.
const slides=new WeakMap();
export function slide(door,fraction,h,base=0){
  door.position.y=base+h*fraction;
  door.visible=fraction<.99;
  if(!door.visible)return;
  let state=slides.get(door);
  if(!state){
    if(!fraction)return;
    state={parts:door.children.map(m=>{
      if(!m.geometry.boundingSphere)m.geometry.computeBoundingSphere();
      const source=m.geometry.attributes.position;
      m.geometry=m.geometry.clone();
      return {source,p:m.geometry.attributes.position};
    })};
    slides.set(door,state);
  }
  if(state.fraction===fraction)return;
  state.fraction=fraction;
  const top=h*(1-fraction);
  for(const {source,p} of state.parts){
    for(let j=0;j<p.count;j++)p.setY(j,Math.min(top,source.getY(j)));
    p.needsUpdate=true;
  }
}
