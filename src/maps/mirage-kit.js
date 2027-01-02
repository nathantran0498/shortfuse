import * as T from '../../vendor/three.module.min.js';
import {kit,group,H,sides,ink,iron,black,ice,chrome} from './transit-kit.js';
export {group,H,ink,iron,black,ice,chrome,sides};
export const pearl=0xe6eef2,coal=0x172331,slate=0x55677c,copper=0xf89647,aqua=0x63f9fd;
export const tau=Math.PI*2;
export const css=c=>'#'+c.toString(16).padStart(6,'0');
export function atelier(surface,optic){
  const {mats,haze}=surface,stash=new Map(),paints=new Map();
  const work=o=>kit(o,mats);
  function form(parent,name,geometry,x,y,z,col,key='steel'){
    const k=key+col;
    if(!paints.has(k)){
      const m=mats[key].clone();m.vertexColors=false;m.color.set(col);
      if(key==='glass')m.onBeforeCompile=mats.glass.onBeforeCompile;
      paints.set(k,m);
    }
    const obj=new T.Mesh(geometry,paints.get(k));obj.name=name;obj.position.set(x,y,z);parent.add(obj);return obj;
  }
  function ring(parent,x,y,z,r,d,col,key='steel',len=tau){
    const o=form(parent,'Annulus',new T.TorusGeometry(r,d,8,r>4?96:48,len),x,y,z,col,key);
    o.rotation.x=-H;return o;
  }
  function arc(parent,x,y,z,r,h,col,key='glass',start=0,len=tau){
    return form(parent,'Shield',new T.CylinderGeometry(r,r,h,Math.max(16,Math.ceil(r*len*2)),1,true,start,len),x,y,z,col,key);
  }
  function glow(parent,x,y,z,w,h,c,alpha=.33){
    const spr=new T.Sprite(new T.SpriteMaterial({map:haze,color:c,opacity:alpha,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    spr.position.set(x,y,z);spr.scale.set(w,h,1);parent.add(spr);return spr;
  }
  function lens(parent,x,y,z,scale=1,tilt=Math.PI){
    const o=optic.clone();parent.add(o);o.position.set(x,y,z);o.rotation.x=tilt;o.scale.setScalar(scale);return o;
  }
  function instance(parent,name,build,x,y,z,yaw=0){
    if(!stash.has(name)){
      const o=new T.Group();o.name=name;const q=work(o);build(q,o);q.finish();stash.set(name,o);
    }
    const o=stash.get(name).clone();o.position.set(x,y,z);o.rotation.y=yaw;parent.add(o);return o;
  }
  // Factory-built wall cassette, interior faces local +Z. Equipment remains visible behind glazing.
  function wall(parent,x,z,yaw,length,height,col,kind='window'){
    const n=Math.round(length/3.5),w=length/n;
    for(let i=0;i<n;i++){
      const off=(i+.5-n/2)*w;
      instance(parent,[kind,w,height,col].join('/'),({b,r,d,p})=>{
        b(0,height/2,-.73,w,height,.18,coal,'sheet');
        b(0,.44,-.18,w-.018,.88,.36,slate,'cement');
        b(0,.18,0,w,.25,.1,black);b(0,.86,0,w,.09,.12,chrome);
        b(0,height-.49,-.23,w-.02,.98,.45,slate,'grille');
        const top=height-1.03;
        if(kind==='window'){
          b(0,(top+.9)/2,-.09,w-.08,top-.88,.04,0x96dcff,'glass');
          for(const s of sides){
            const dx=s*w*.224;
            b(dx,(top+.95)/2,-.53,w*.38,top-.93,.18,ink,'grille');
            b(dx+s*w*.15,(top+1)/2,-.375,.036,top-1,.04,col,'lit');
            for(let j=0;j<5;j++){
              const y=1.1+j*.337;
              b(dx,y,-.414,w*.245,.236,.08,iron,'grip');
              b(dx-w*.075,y,-.36,.069,.023,.024,j%3?ice:col,'lit');
              b(dx+w*.071,y,-.36,.128,.024,.024,j%2?col:chrome,'lit');
            }
          }
          b(0,1.34,-.04,w,.028,.025,pearl,'flat');
          b(0,1.23,-.04,w,.01,.025,pearl,'flat');
          b(0,top-.15,-.29,w*.88,.038,.33,col,'lit');
          d(0,top-.49,-.3,w,1,col,'pool');
        }else{
          b(0,(top+.85)/2,-.165,w-.026,top-.85,.29,kind==='porcelain'?pearl:iron,'cement');
          b(0,1.31,.006,w-.07,.145,.024,col,'enamel');
          b(0,1.14,.01,w-.07,.023,.024,chrome);
          b(0,top-.49,0,w*.75,.38,.043,black,'grille');
        }
        b(0,top,0,w,.18,.18,chrome);
        b(0,top+.29,.035,w*.83,.07,.086,ice,'lit');
        b(-w/2,height*.5,.012,.112,height,.13,black);
        b(-w/2,1.61,.075,.039,1.29,.015,col,'lit');
        p(0,.018,.25,w*1.95,1.65);p(0,.022,.66,w*1.26,.85,col,'pool');
      },x+Math.cos(yaw)*off,0,z-Math.sin(yaw)*off,yaw);
    }
  }
  function gate(parent,x,z,yaw,title,colour,width=6,top=6){
    const f=group(parent,title,x,0,z);f.rotation.y=yaw;
    const q=work(f),{b,label,p,d}=q;
    for(const s of sides){
      b(s*(width/2+.3),2.1,0,.59,4.2,.73,pearl,'steel');
      b(s*(width/2+.12),1.96,.33,.2,3.92,.24,ink);
      b(s*(width/2+.093),1.98,.47,.071,3.86,.039,colour,'lit');
      b(s*(width/2+.25),.55,.33,.44,1.1,.31,slate,'grip');
      b(s*(width/2-.27),3.82,.4,.145,1.13,.14,colour,'lit',0,-s*.78);
      p(s*width*.5,.024,.35,2.7,2.4,colour,'pool');
      d(s*(width/2+.093),2,.51,.69,4.7,colour,'pool');
    }
    b(0,(top+4.16)/2,0,width+1.09,top-4.16,.58,iron,'sheet');
    b(0,4.62,.34,width+.48,.99,.32,black);
    b(0,4.14,.39,width,.086,.23,colour,'lit');
    b(0,.014,0,width,.026,.68,ink,'grip');
    label(0,4.62,.51,Math.min(title.length*.315,width-1.85),.56,title,css(colour));
    for(const s of sides)label(s*(width/2-.48),4.635,.51,.56,.14,'hazard',css(colour));
    q.finish();return f;
  }
  function passage(parent,z1,z2,col){
    const z=(z1+z2)/2,l=Math.abs(z1-z2),q=work(parent),{b,p}=q;
    b(0,-.16,z,6.12,.32,l,slate,'grip');b(0,4.73,z,6.4,.88,l,ink,'grille');
    for(const s of sides){
      b(s*3.16,2.25,z,.32,4.5,l,iron,'sheet');
      b(s*2.99,1.1,z,.027,.057,l,col,'lit');
      b(s*2.4,.013,z,.04,.024,l,col,'lit');
    }
    for(let i=0;i<l;i+=1.7){
      b(0,4.17,z1-i,6,.19,.16,chrome);
      b(0,4.06,z1-i,4,.05,.19,i%2?ice:col,'lit');
      for(const s of sides)b(s*2.93,2.1,z1-i,.145,4.2,.17,black);
      p(0,.013,z1-i,6,2.4,0x345264,'pool');
    }
    q.finish();
  }
  return {work,form,ring,arc,glow,lens,instance,wall,gate,passage};
}
