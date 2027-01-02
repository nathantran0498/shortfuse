import * as T from '../../vendor/three.module.min.js';
import {group,H,sides,black,coal,slate,pearl,iron,chrome,ice,ink,copper,aqua,tau,css} from './mirage-kit.js';
import {lanes} from './mirage-layout.js';

export function validation(root,k){
  const {gate,wall,work,glow,ring,lens}=k;
  const q=work(root),{p,b,r,label}=q;
  b(0,-.21,-74,26,.42,28,0x465869,'deck');b(0,6.27,-74,26,.54,28,coal,'grille');
  for(const s of sides){
    wall(root,13*s,-74,-s*H,28,6,aqua,'porcelain');
    wall(root,8*s,-60,Math.PI,10,6,aqua);
    wall(root,8*s,-88,0,10,6,copper);
    b(s*4,2.19,-74,.061,4.38,16,0x83daef,'glass');
    for(const y of [.18,.352,4.3])b(s*4,y,-74,.17,y===.18?.36:.068,16,y===.352?aqua:chrome,y===.352?'lit':'steel');
    for(let j=0;j<=6;j++)b(s*4,2.21,-66-j*16/6,.146,4.42,.124,iron);
    for(const y of [1.22,1.31])b(s*4,y,-74,.074,.025,16,pearl,'flat');
  }
  gate(root,0,-60,Math.PI,'02    /    OPTICS',aqua);
  gate(root,0,-88,0,'04    /    GEMINI',copper);k.passage(root,-88,-97,ice);
  q.panel(2.16,-87.4,'ACCESS');
  const doors=sides.map(s=>k.instance(root,'Access lock',w=>{
    w.b(0,2.07,0,3,4.14,.27,slate,'sheet');w.b(0,1.577,0,2.73,2.78,.29,chrome,'cement');
    w.b(0,2.51,0,1.97,.479,.302,ink);w.b(0,2.53,0,1.88,.066,.32,copper,'lit');
    w.label(0,1.6,.15,1.55,.38,'HELIOS','#31445e');
  },s*1.5,0,-88));
  // Four independent overhead projectors with separate power feeds.
  for(const [x,z] of [[-8,-73],[0,-74],[8,-73],[1.7,-79]]){
    r([x,4.92,z],[x,6.04,z],.182,chrome);
    r([x,5.43,z],[x+2.86,5.43,z],.065,copper);
    r([x+2.86,5.43,z],[x+2.86,5.43,-62.7],.064,copper);
    b(x,5.06,z,1.33,.27,1.36,iron);
    lens(root,x,4.44,z,1.59);ring(root,x,4.18,z,.304,.028,aqua,'lit');
    glow(root,x,4.02,z,2.02,1.61,aqua,.5);p(x,.018,z,4.63,4.63,0x59bdcc,'pool');
  }
  b(0,5.43,-62.7,25,.37,.42,chrome);
  // Broken pipe, drops and left/right impressions on the wet ceramic.
  r([-.55,5.59,-66],[-.55,5.59,-71],.101,chrome);r([-.55,5.6,-71],[-.55,4.23,-71],.105,chrome);
  r([-.55,4.31,-71],[-.55,4.21,-71],.137,copper);
  const ripples=[0,1,2].map(()=>ring(root,-.55,.011,-71,.55,.008,0x86cbda,'lit'));
  const drops=group(root,'Leak',-.55,0,-71),dr=work(drops);
  for(let i=0;i<24;i++)dr.r([.015*Math.sin(i),.17*i,0],[.015*Math.sin(i),.17*i+.086,0],.007,ice,'lit');
  dr.finish();
  for(let j=0;j<12;j++){
    const x=.11*(j%2?1:-1)+Math.sin(j*.52)*.38,z=-70.4-j*.513;
    for(const [u,sz] of [[-.063,.198],[.105,.078]])b(x,(z> -72.04?.043:.011),z+u,.124,.011,sz,0x132131,'flat',.19*Math.cos(j*.52));
  }
  const laneUpdates=lanes.map((x,i)=>{
    const col=[0xf7a256,0x55e8ff,0xa59bff][i];
    for(const s of sides){
      b(x+3.44*s,.017,-74,.086,.033,19.4,col,'lit');
      b(x+2.14*s,5.65,-74,.41,.2,27,iron);b(x+2.14*s,5.526,-74,.12,.051,25.57,ice,'lit');
      for(let j=0;j<5;j++)b(x+3.18*s,.02,-66-j*4,.46,.033,.108,pearl);
    }
    for(const z of [-70,-81]){
      b(x,4.43,z,7.98,.88,.47,slate,'sheet');
      b(x,4.02,z,7.68,.082,.532,col,'lit');
      b(x,4.53,z+.25,3.57,.62,.114,black);
      label(x,4.51,z+.318,2.82,.443,'LN    /    0'+(i+1),css(col));
      glow(root,x,3.9,z+.32,7,1.23,col);
    }
    label(x,.017,-64.9,2.49,1.05,'0'+(i+1),css(col),'',0,-H);
    b(x,.019,-71.3,4.18,.034,1.47,iron,'grip');
    for(const s of sides)b(x+s*2.05,.044,-71.3,.049,.052,1.46,col,'lit');
    const strips=[];
    for(let j=-10;j<=10;j++){
      const u=j*.373;
      const strip=k.instance(root,'PVC strips',w=>{
        w.b(0,-1.89,0,.384,3.78,.014,0x9edaf8,'glass');
        w.b(-.18,-1.87,0,.009,3.74,.017,0xabcedc,'flat');
        w.b(0,-.08,0,.364,.159,.062,ink);
        w.b(0,-2.74,0,.329,.033,.033,pearl,'flat');
        w.b(0,-3.76,0,.338,.033,.039,chrome);
      },x+u,3.98,-70+(j%2)*.019);
      strips.push(strip);
    }
    const valve=group(root,'Fog valve',x+2.54,0,-68);
    const pump=work(valve);
    pump.b(0,.66,0,.84,1.32,.74,pearl,'sheet');
    pump.b(0,1.47,0,.878,.366,.78,coal);pump.b(0,1.433,.403,.679,.074,.042,col,'lit');
    const wheel=ring(valve,0,.929,.52,.262,.036,copper,'enamel');wheel.rotation.x=0;
    pump.r([0,.929,.316],[0,.929,.61],.075,iron);
    for(let j=0;j<5;j++)pump.r([0,.929,.52],[.256*Math.cos(j*tau/5),.929+.256*Math.sin(j*tau/5),.52],.021,copper,'enamel');
    pump.label(0,.382,.393,.477,.146,'MIST','#202633');
    pump.r([0,1.62,-.267],[0,5.38,-.267],.093,iron);pump.finish();
    q.panel(x-2.56,-79.5,'ACCESS',0,0,.66);
    const shutter=k.instance(root,'Roll-up isolation gate',w=>{
      w.b(0,1.99,0,7.84,4,.17,ink,'grille');
      for(let n=0;n<13;n++)w.b(0,.25+n*.289,.063,7.81,.245,.077,slate,'sheet');
      w.label(0,.39,.108,7.71,.29,'hazard','#ffd27c','#1d242d');
    },x,4,-81);
    const vapour=[];
    for(let j=0;j<22;j++)vapour.push(glow(root,x,0,-69,3.52,2.84,0x9fe3ff,.22));
    return (st,eye,t)=>{
      const age=t-st.fog[i];
      for(const [j,s] of vapour.entries()){
        s.visible=age<4;
        if(!s.visible)continue;
        const v=(age*.68+j*.193)%1;
        s.position.set(x+Math.sin(j*17)*3.2,3.78-v*3.64,-70-Math.sin(j+age)*1.7);
        s.material.opacity=Math.sin(v*Math.PI)*.37*Math.min(1,(4-age)*3);
      }
      strips.forEach((o,j)=>{
        const near=Math.min(Math.hypot(eye.x-o.position.x,eye.z+70),st.body?Math.hypot(st.body.x-o.position.x,st.body.z+70):Infinity);
        o.rotation.x=.024*Math.sin(t*2.62+j*.42)+Math.max(0,1-near/1.3)*.71+(age<4?.11*Math.sin(5*t+j*.34):0);
      });
      shutter.position.y=4*(1-st.gate[i]);
    };
  });
  q.finish();
  return (st,eye,t)=>{
    laneUpdates.forEach(f=>f(st,eye,t));drops.position.y=.116-(t*3.94)%.17;
    ripples.forEach((o,i)=>{const a=(t*.92+i/3)%1;o.scale.setScalar(.113+a);o.visible=a<.86});
    doors.forEach((o,i)=>o.position.x=sides[i]*(1.5+3.1*st.door));
  };
}
