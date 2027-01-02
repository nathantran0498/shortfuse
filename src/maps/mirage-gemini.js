import * as T from '../../vendor/three.module.min.js';
import {group,H,sides,black,coal,slate,pearl,iron,chrome,ice,ink,copper,aqua,tau,css} from './mirage-kit.js';
import {cols} from './mirage-layout.js';
const red=0xff433d,blue=0x42baff;
export function chamber(root,k){
  const o=group(root,'Gemini / chamber',0,0,-114);
  const {ring,work,form,arc,lens,glow}=k,q=work(o),{b,r,p,label}=q;
  const ground=new T.CircleGeometry(18.22,96);ground.rotateX(-H);
  const v=ground.attributes.uv;for(let i=0;i<v.count;i++)v.setXY(i,v.getX(i)*11,v.getY(i)*11);
  form(o,'Arena',ground,0,0,0,0x516379,'deck');
  form(o,'Vault',new T.CylinderGeometry(18.64,18.64,.5,96),0,11.26,0,ink,'grille');
  const pods=[];
  for(const s of sides){
    const col=s<0?red:blue;
    for(let i=2;i<=22;i++){
      const a=Math.PI*i/24*s;
      const bay=k.instance(o,'Arena cassette / '+s,({b,r})=>{
        b(0,5.51,-.29,2.422,11.07,.46,iron,'sheet');
        b(0,1.57,0,2.23,3.16,.178,slate,'grip');
        b(0,6.72,0,2.14,5.48,.22,black,'grille');
        b(0,6.42,.141,1.94,4.48,.033,col,'glass');
        for(let j=0;j<6;j++)b(0,4.54+j*.76,.139,1.96,.164,.075,chrome);
        b(.89,6.511,.239,.046,4.59,.045,col,'lit');
        b(0,3.54,.077,2.38,.57,.316,chrome);
        b(0,3.214,.18,2.365,.098,.155,col,'lit');
        b(0,.209,.139,2.36,.115,.097,col,'lit');
        b(-1.115,5.5,.088,.12,11,.215,coal);
        r([0,8.81,.18],[0,10.63,3.07],.124,chrome);
      },18.04*Math.sin(a),0,18.04*Math.cos(a),a+Math.PI);
      if(i%3===0){
        glow(bay,0,3.19,.37,4,1.64,col,.42);
        p(16.83*Math.sin(a),.018,16.83*Math.cos(a),6,5,col,'pool');
      }
    }
    // The slope and balcony use the same 30% grade as the collision surface.
    const slope=Math.atan(.3),len=Math.hypot(12,3.6);
    b(11*s,1.615,2.06,4,.384,len,slate,'grip',0,0,slope);
    b(11*s,3.4,-6,4,.4,4,pearl,'sheet');
    for(const edge of [9,13]){
      const x=edge*s;
      r([x,1.038,8],[x,4.638,-4],.047,col,'lit');
      r([x,4.638,-4],[x,4.638,-8],.048,col,'lit');
      r([x,.049,8],[x,3.649,-4],.067,chrome);
      b(x,2.319,2,.037,.974,len,ice,'glass',0,0,slope);
      b(x,4.11,-6,.038,1.028,4,ice,'glass');
      for(let j=0;j<=8;j++)b(x,.47+Math.min(3.6,j*.6),8-j*2,.091,1.2,.091,chrome);
    }
    b(11*s,4.08,-8,4,.95,.062,ice,'glass');b(11*s,4.625,-8,4,.069,.072,chrome);
    for(let n=0;n<9;n++)b(11*s,.152+n*.386,7.57-n*1.286,3.76,.02,.063,chrome,'steel',0,0,slope);
    for(const x of [9.53,12.57])b(s*x,1.68,-5.04,.39,3.36,.46,iron);
    // Alpha's pod is on the floor, Beta's higher one overlooks the centre.
    const x=s*7.35,y=s<0?0:3.6,z=-9.77;
    const pod=group(o,s<0?'Alpha':'Beta',x,y,z);
    pod.rotation.y=-s*.527;
    const a=work(pod);
    if(y)a.r([0,-y,0],[0,0,0],1.58,coal,'grille');
    for(const h of [.13,3.86]){
      a.r([0,h-.144,0],[0,h+.14,0],1.65,iron);
      ring(pod,0,h,0,1.641,.057,col,'lit');
    }
    a.r([0,3.97,0],[0,10.85-y,0],.79,slate,'grille');
    for(const i of sides)a.r([i*1.51,.277,0],[i*1.51,3.776,0],.107,chrome);
    const shell=arc(pod,0,2,0,1.553,3.57,col);
    a.b(0,2,-1.279,2.21,3.62,.211,ink,'grille');
    for(let j=-3;j<=3;j++)a.b(j*.306,2,-1.148,.058,3.34,.051,col,'lit');
    a.b(0,4.69,0,3.67,1.33,.35,coal,'sheet');
    a.label(0,4.74,.19,2.92,.66,s<0?'α   ALPHA':'β   BETA',css(col));
    a.finish();glow(pod,0,1.69,-.84,6,6,col,.48);pods.push(shell);
    for(let j=0;j<6;j++){
      const a=s*(.259+j*.507);
      r([4.13*Math.sin(a),9.62,4.13*Math.cos(a)],[16.32*Math.sin(a),10.84,16.32*Math.cos(a)],.33,slate);
      r([4.13*Math.sin(a),9.27,4.13*Math.cos(a)],[16.32*Math.sin(a),10.49,16.32*Math.cos(a)],.061,col,'lit');
    }
    for(const rad of [3.48,8.86,15.38]){
      const half=ring(o,0,.018,0,rad,.024,col,'lit',Math.PI-.018);half.rotation.order='YXZ';half.rotation.y=s<0?H:-H;
    }
    p(7.38*s,.012,-9.18,8,8,col,'pool');
  }
  for(const s of sides){
    k.gate(o,0,s*17.51,s===1?Math.PI:0,s===1?'03    /    VALIDATION':'04    /    NEXUS',ice,6,11.06);
    for(const x of [-3.24,3.24])b(x,5.51,17.71*s,.55,11.08,.62,iron);
  }
  for(const [y,rad,t,c,m] of [[10.03,14.9,.19,chrome],[9.85,14.9,.072,ice,'lit'],[9.44,4.41,.38,iron],[9.078,4.41,.099,ice,'lit'],
    [8.98,3.62,.079,chrome],[.038,1.99,.032,chrome],[.034,2.21,.024,ice,'lit']])ring(o,0,y,0,rad,t,c,m);
  lens(o,0,9.742,0,7.8);glow(o,0,8.18,0,9,4,ice,.39);
  for(let i=0;i<48;i++){
    const a=tau*i/48;
    b(3.092*Math.sin(a),.013,3.092*Math.cos(a),.064,.022,i%4?.19:.54,pearl,'flat',a);
  }
  q.panel(0,0,'GEMINI');
  const shields=cols.map(([x,z,m],i)=>{
    z+=114;
    const post=k.instance(o,'Isolation '+m,({b,r},obj)=>{
      r([0,0,0],[0,4.24,0],1.19,iron,'grille');
      for(let j=0;j<8;j++){
        const a=tau*j/8;
        b(1.11*Math.sin(a),2.08,1.11*Math.cos(a),.86,3.61,.23,m?pearl:slate,'sheet',a);
        b(1.24*Math.sin(a),2.08,1.24*Math.cos(a),.101,2.16,.042,m?copper:ice,'lit',a);
      }
      for(const y of [.26,3.99])ring(obj,0,y,0,1.19,.1,chrome);
    },x,0,z);
    ring(o,x,.057,z,1.32,.058,m?copper:ice,'lit');p(x,.02,z,5.37,5.37);
    if(m)q.panel(x-1.85*Math.sign(x),z,'GEMINI',0,-H*Math.sign(x),.664);
    return post;
  });
  q.finish();
  k.passage(root,-131.2,-136,red);
  const exit=group(root,'NEXUS / lift',0,0,-140),w=work(exit);
  w.b(0,-.23,0,10,.46,8,iron,'grip');w.b(0,4.95,0,10,.45,8,coal,'grille');
  for(const s of sides){
    k.wall(exit,5*s,0,-s*H,8,5,red,'shield');
    w.b(s*4,2,4,2,4.5,.23,slate);w.b(s*3,2,4,.086,4,.33,red,'lit');
    for(const j of sides)ring(exit,s*1.14,.031,j*.8,.597,.033,ice,'lit');
    w.b(s*2.84,4.63,0,.18,.073,7.44,red,'lit');
  }
  w.b(0,2.35,-4,10,4.7,.084,ice,'glass');
  w.b(0,2.19,-7.69,11,6,.22,black);w.b(0,-.21,-5.89,10,.42,4,coal);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*2.34;
    w.b(x,1.8,-6.36,2,3.6,.55,slate,'sheet');w.b(x,1.77,-6,1.58,3.08,.21,ink,'grille');
    for(const s of sides)w.b(x+s*.789,1.82,-5.872,.066,2.91,.056,red,'lit');
    w.label(x,2.45,-5.873,.79,.416,'0'+(i+1),'#f79580');
    glow(exit,x,2,-5.65,3,4,red,.48);
  }
  w.panel(0,-2,'NEXUS');w.label(0,3.87,-3.89,4.76,.77,'N E X U S');
  w.finish();
  return st=>{
    for(let j=0;j<2;j++){
      shields[j+2].position.y=-4.241*st.post[j];
      pods[j].scale.y=1-.985*st.pods;pods[j].position.y=2+st.pods*1.874;
    }
    exit.position.y=-st.descent;
  };
}
