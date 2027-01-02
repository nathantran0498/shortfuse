import * as T from '../../vendor/three.module.min.js';
import {group,H,sides,black,coal,slate,pearl,iron,chrome,ice,ink,copper,aqua,tau,css} from './mirage-kit.js';
import {labs} from './mirage-layout.js';

function oculus(root,k){
  const {ring,form,arc,lens,glow,work}=k,q=work(root),{b,r,p,label}=q;
  // Continuous square annulus. The central vertical shaft extends two decks below the bridge.
  const outline=new T.Shape();
  outline.moveTo(-12,-12);outline.lineTo(-12,12);outline.lineTo(12,12);outline.lineTo(12,-12);outline.closePath();
  const hole=new T.Path();hole.absarc(0,0,4.39,0,tau,false);outline.holes.push(hole);
  const deck=new T.ShapeGeometry(outline,40);deck.rotateX(-H);
  const v=deck.attributes.uv;for(let i=0;i<v.count;i++)v.setXY(i,v.getX(i)/3.25,v.getY(i)/3.25);
  form(root,'Research deck',deck,0,0,0,0x8ba1b8,'deck');
  b(0,-9.19,0,24,.28,24,black);b(0,11.47,0,24,.7,24,slate,'grille');
  arc(root,0,-4.55,0,4.4,9.12,chrome,'glass');
  for(let i=0;i<32;i++){
    const a=i*tau/32,x=Math.sin(a),z=Math.cos(a);
    b(4.49*x,.51,4.49*z,.058,1.065,.09,chrome,'steel',a);
    b(4.38*x,-4.51,4.38*z,.682,9,.12,iron,'sheet',a);
    b(4.305*x,-4.51,4.305*z,.056,8.8,.042,aqua,'lit',a);
    b(8.7*x,10.31,8.7*z,.27,.45,4.57,pearl,'sheet',a);
    b(8.7*x,10.063,8.7*z,.077,.062,3.48,ice,'lit',a);
    b(4.96*x,.012,4.96*z,.079,.022,i%4?.216:.56,pearl,'flat',a);
    if(i%4===0){
      r([3*x,7.48,3*z],[6*x,10.81,6*z],.073,ink);
      r([3*x,7.48,3*z],[3*x,10.81,3*z],.033,chrome);
      b(x*3,7.46,z*3,.468,.61,.826,coal,'steel',a);
      p(4.85*x,.017,4.85*z,3,3,0x2aa8be,'pool');
    }
  }
  for(const [y,rad,t,c,m] of [[.06,4.5,.119,iron],[.166,4.51,.022,aqua,'lit'],[1.07,4.49,.063,chrome],[1.018,4.49,.018,ice,'lit'],
    [-1.35,4.19,.046,ice,'lit'],[-4.5,4.19,.076,aqua,'lit'],[.016,5.4,.013,ice,'lit'],[.013,5.48,.01,chrome],
    [7.4,2.9,.3,chrome],[7.15,2.92,.078,aqua,'lit'],[7.82,2.68,.134,ink],[10.25,6.75,.29,chrome],[10.01,6.62,.08,ice,'lit'],
    [10.33,5.69,.09,slate],[10.35,4.71,.085,chrome],[-.29,2.8,.26,ink],[-.078,2.85,.04,aqua,'lit']])ring(root,0,y,0,rad,t,c,m);
  arc(root,0,.59,0,4.49,.87,ice);arc(root,0,3.49,0,2.88,7.22,0x8ddbfb);
  form(root,'Skylight',new T.CircleGeometry(6.68,80),0,10.66,0,0xd8f4ff,'lit').rotation.x=H;
  for(let j=0;j<12;j++){
    const a=tau*j/12;
    b(3.43*Math.sin(a),10.48,3.43*Math.cos(a),.109,.15,6.76,slate,'steel',a);
  }
  lens(root,0,7.68,0,5.4);lens(root,0,-1.16,0,5.4,0);
  glow(root,0,4,0,10,13,aqua,.26);
  const spindle=group(root,'Helical light lattice',0,3.35,0),coil=work(spindle);
  // Two counter-coloured fibre cores with articulated rungs inside the full-height glass.
  const at=(i,s)=>[1.085*s*Math.cos(i*.127),i*.072-3.51,1.085*s*Math.sin(i*.127)];
  for(const s of sides){
    const path=new T.CatmullRomCurve3(Array.from({length:99},(_,i)=>new T.Vector3(...at(i,s))));
    form(spindle,'Helix',new T.TubeGeometry(path,144,.056,8,false),0,0,0,s<0?aqua:0xffc574,'lit');
    for(let i=0;i<99;i+=3){
      const [x,y,z]=at(i,s);
      coil.r([x,y,z],[x*.05,y,z*.05],.018,s>0?0xffc575:0x97ebfa,'lit');
      coil.r([x,y-.055,z],[x,y+.055,z],.091,pearl,'steel');
    }
  }
  coil.finish();
  for(const s of sides){
    const orbit=group(spindle,'Gimbal');orbit.rotation.z=s*.77;orbit.rotation.x=s*.31;
    ring(orbit,0,0,0,2.22+.13*s,.052,chrome);ring(orbit,0,0,0,2.29+.13*s,.018,s>0?aqua:0xffb364,'lit',4.65);
  }
  q.finish();return spindle;
}

function portal(root,k,i){
  const [id,name,,,,yaw,col]=labs[i]||['0','ARRIVALS',null,0,0,Math.PI,ice];
  const wing=group(root,'Bridge / '+id);wing.rotation.y=yaw; // +Z local points towards the hub from the room
  const {wall,gate,work,glow}=k,q=work(wing),{b,p,d,label,r}=q;
  for(const s of sides){
    if(i<3&&s===(i===0?1:-1))wall(wing,s*9.44,-12,0,5.12,6,col);
    else wall(wing,s*7.5,-12,0,9,6,col,i===3?'porcelain':'window');
    b(s*7.5,8.52,-12.25,9,5.1,.43,iron,'grille');
    for(let j=0;j<7;j++){
      const x=s*(3.67+j*1.27);
      b(x,8.23,-11.97,.98,3.62,.2,pearl,'cement',.21*s);
      b(x,8.28,-11.79,.056,2.7,.03,ice,'lit');
    }
    b(s*7.43,6.07,-11.76,9.18,.376,.75,chrome);
    b(s*7.43,5.87,-11.44,9.18,.053,.095,col,'lit');
    b(s*3.62,3.14,-11.55,.49,6.26,.94,slate,'sheet');
    r([s*3.62,5.79,-11.43],[s*6.06,9.89,-10.92],.19,chrome);
    b(s*2.49,.016,-8.76,.069,.021,5.89,col,'lit');
    p(s*2.5,.023,-9.18,1.86,6,col,'pool');
  }
  b(0,8.48,-12.14,6.1,5.14,.514,coal,'sheet');
  gate(wing,0,-12,0,id+'    /    '+name,col);
  label(0,8.68,-11.84,4.38,.93,'HELIOS',css(col));
  if(i===3){q.finish();return}
  b(0,-.27,-14,6,.54,4,slate,'deck');b(0,4.59,-14,6.7,.699,4,ink,'grip');
  for(const s of sides){
    b(s*3.09,2.1,-14,.18,4.2,4,ice,'glass');
    b(s*3.26,2.07,-14,.16,4.3,4,coal,'grille');
    for(const y of [.25,1.1,4])b(s*3,y,-14,.125,.112,4,col,'lit');
    b(s*2.48,.02,-14,.085,.034,4,col,'lit');
  }
  const steps=[];
  for(let n=0;n<3;n++){
    const z=-12.68-1.334*n;
    b(0,4.16,z,5.6,.06,.135,col,'lit');
    if(i===0){
      b(0,.038,z,3.52,.067,1.074,coal,'grip');
      for(const s of sides)b(s*1.68,.077,z,.057,.043,.98,col,'lit');
      label(0,.078,z,.47,.52,'0'+(n+1),css(col),'',0,-H);
      const step=k.instance(wing,'Pressure inlay',w=>{
        for(const s of sides)w.b(s*.87,0,0,1.043,.018,.078,ice,'lit');
      },0,.079,z);
      steps.push(step);
    }
  }
  if(i===1)for(const s of sides){
    const x=s*2.48,z=-14-s*.92;
    r([x,0,z],[x,1.98,z],.075,chrome);
    r([x,1.42,z],[x,1.42,z+.17],.389,iron);
    r([x,1.42,z+.175],[x,1.42,z+.208],.323,col,'lit');
    r([x,1.42,z+.21],[x,1.42,z+.229],.278,chrome);
    r([x,1.92,z],[x,2.28,z],.144,black,'grille');
    r([x,2.14,z],[x,2.18,z],.15,col,'lit');
  }
  if(i===2){
    b(0,.017,-14,.14,.03,4,col,'lit');
    for(const s of sides)b(s*.21,.017,-14,.046,.03,4,chrome);
  }
  // A pair of footprints, an oscilloscope trace, and a target drawn in metal tubing.
  b(0,6.5,-11.78,3.2,2.53,.169,ink,'sheet');
  if(i===0)for(const s of sides){
    b(s*.307,6.83+s*.14,-11.64,.32,.62,.072,col,'lit',0,s*.177);
    b(s*.265,6.26+s*.14,-11.64,.284,.328,.072,col,'lit',0,s*.17);
  }
  if(i===1)for(let j=-6;j<=6;j++)b(j*.183,6.614,-11.65,.088,.24+1.34*Math.abs(Math.cos(j*.836))*(1-Math.abs(j/7)),.055,col,'lit');
  if(i===2){
    k.ring(wing,0,6.54,-11.66,.64,.05,col,'lit').rotation.x=0;
    for(let a=0;a<4;a++)b(.713*Math.sin(a*H),6.54+.713*Math.cos(a*H),-11.62,.046,.52,.057,col,'lit',0,-a*H);
  }
  glow(wing,0,6.5,-11.54,4,4,col,.23);q.finish();
  if(i===0)return eye=>steps.forEach(o=>o.visible=Math.abs(eye.z+24)<1.92&&Math.abs(eye.x-o.position.z)<.695);
}

function bench(parent,k,s,key,col){
  const {instance,work,lens}=k;
  const base=group(parent,'Workstation / '+key,s*5.45,0,1.42);base.rotation.y=-s*H;
  const q=work(base),{b,d,r,label,p}=q;
  b(0,.458,0,4.55,.857,1.64,slate,'sheet');
  b(0,.936,0,4.7,.131,1.85,pearl,'steel');
  b(0,.839,.824,4.43,.044,.045,col,'lit');
  p(0,.021,.1,7,3.77);
  for(const [x,z,w,l] of [[-.68,.296,1.37,.59],[-.68,-.483,1.74,.84],[-1.928,.335,.74,.91],[1.52,.39,1.5,.86]])p(x,1.011,z,w,l);
  // Optical slide, mouse and ID tags.
  r([.133,1.032,.284],[.133,1.089,.284],.089,ink);
  b(.133,1.095,.253,.012,.018,.057,chrome);
  b(.626,1.015,.389,.368,.028,.51,ice,'glass',.218);
  b(.626,1.039,.389,.291,.018,.404,coal,'flat',.218);
  label(.626,1.058,.389,.237,.115,'H L X',css(col),'',.218,-H);
  for(let i=0;i<6;i++)b(.51+.043*i,1.057,.501-i*.009,.015,.011,.032,i%2?col:chrome,'flat');
  for(let i=0;i<2;i++){
    b(-1.38,1.013,.63-i*.17,.299,.017,.112,0xcdfaff,'glass',-.15);
    r([-1.38,1.029,.63-i*.17],[-1.38,1.04,.63-i*.17],.031,col,'flat');
  }
  p(-.68,1.018,-.171,2.34,1.74,col,'pool');
  
  for(let i=-2;i<=2;i++){
    b(i*.882,.49,.824,.846,.65,.044,pearl,'enamel');
    b(i*.882,.729,.853,.44,.055,.043,iron);
  }
  b(-.68,1.52,-.533,.123,1.02,.14,chrome);
  b(-.68,1.075,-.483,.68,.081,.46,iron);
  b(-.68,1.825,-.363,1.64,.899,.096,black);
  d(-.68,1.833,-.308,1.54,.77,0xffffff,key);
  b(-.68,1.043,.296,.908,.07,.34,ink);
  for(let i=0;i<12;i++)for(let j=0;j<4;j++)b(-1.067+.07*i,1.086,.193+j*.066,.055,.024,.05,j===3&&i<3?col:chrome,'flat');
  // Specimen carousel with liquid menisci, tube stoppers and a UV task light.
  b(1.52,1.059,.39,1.038,.103,.46,iron);
  for(let j=0;j<2;j++)for(let i=0;i<6;i++){
    const x=1.127+i*.154,z=.29+j*.2,c=i%3===1?aqua:col;
    r([x,1.1,z],[x,1.477,z],.057,ice,'glass');
    r([x,1.119,z],[x,1.21+.06*((i+j)%4),z],.044,c,'lit');
    r([x,1.339,z],[x,1.393,z],.059,pearl,'flat');
    r([x,1.47,z],[x,1.529,z],.061,j?iron:chrome);
  }
  for(const a of [-.46,.46])b(1.52+a,1.196,.389,.04,.232,.44,chrome);
  b(1.52,1.256,.146,1.02,.06,.03,chrome);
  r([1.49,1,-.55],[1.62,1.989,-.55],.078,iron);
  r([1.62,1.989,-.55],[1.36,2.31,.36],.068,chrome);
  b(1.38,2.27,.331,.75,.112,.228,ink);b(1.38,2.213,.331,.708,.037,.19,ice,'lit');
  p(1.49,1.012,.239,1.8,1.45,col,'pool');
  instance(base,'Microscope',(w,o)=>{
    w.b(0,0,0,.46,.113,.62,iron);
    w.r([0,0,-.22],[0,.44,-.28],.055,chrome);
    w.r([0,.44,-.28],[0,.61,.02],.055,chrome);
    w.b(0,.21,0,.334,.058,.386,slate);
    lens(o,0,.507,.03,.32);
    w.r([0,.5,.03],[0,.87,.176],.064,ink);
    w.r([0,.85,.17],[0,.91,.194],.085,black);
  },-1.928,1.06,.335);
  q.finish();
}
function server(hub,k,[id,name,title,x,z,yaw,col],i){
  const lab=group(hub,id+' / '+name,x,0,z+24);lab.rotation.y=yaw;
  const key=['SYNAPSE','ECHO','IRIS'][i],{ring,arc,work,wall,gate,glow,lens}=k;
  const q=work(lab),{b,r,p,d,label}=q;
  b(0,-.154,0,14,.308,14,0x6c8095,'deck');b(0,6.32,0,14.6,.64,14.6,ink,'grille');
  for(const s of sides){
    wall(lab,s*7,0,-s*H,14,6,col,'porcelain');if(s!==(i===0?1:-1))wall(lab,s*5,7,Math.PI,4,6,col);
    if(i===2)wall(lab,s*5,-7,0,4,6,col);
    bench(lab,k,s,key,col);
    b(s*4.77,5.76,0,.72,.45,13.97,chrome,'sheet');
    b(s*4.77,5.54,0,.36,.051,12.86,ice,'lit');
    b(s*2.38,.018,0,.041,.033,14,col,'lit');p(s*2.48,.022,0,2.63,8,col,'pool');
    for(let j=-3;j<=3;j++)b(s*2.58,.018,j*1.83,.341,.033,.069,pearl);
    // Cooling array built into the back wall.
    const m=group(lab,'Cryostat',s*6.63,0,-3.72);m.rotation.y=-s*H;
    k.instance(m,'Tank / '+id,(a,o)=>{
      for(const u of [-1,0,1]){
        const X=u*1.04;
        a.r([X,.43,0],[X,3.35,0],.424,ice,'glass');
        a.r([X,.67,0],[X,2.17+.44*u,0],.389,col,'glass');
        a.r([X,.52,0],[X,3.38,0],.088,col,'lit');
        for(const y of [.46,.68,3.18,3.45])a.r([X,y-.108,0],[X,y+.103,0],.455,iron);
        for(let j=0;j<11;j++){
          const dx=.2*Math.sin(j*7+u),dz=.219+.078*Math.cos(j*2);
          a.r([X+dx,.85+j*.081,dz],[X+dx,.874+j*.081,dz],.013+j%3*.006,0xd4f9ff,'glass');
        }
        a.r([X,3.45,0],[X,5.98,0],.163,chrome);
        a.r([X,.774,0],[X,.82,0],.438,col,'lit');
        for(let h=0;h<13;h++)a.b(X-.163,.97+h*.14,.413,h%3?.068:.155,.022,.013,ice,'lit');
      }
    },0,0,0);
  }
  if(i===2)gate(lab,0,-7,0,'03   /   VALIDATION',ice);
  else{
    wall(lab,0,-7,0,14,6,col);
    b(0,3.41,-6.82,6.52,2.84,.189,coal,'sheet');
    label(0,3.82,-6.711,4.63,.944,name,css(col));
    label(0,2.86,-6.711,4,.279,'HELIOS   /   SIMULATION     0'+(i+1));
  }
  for(const [y,h,rad,c,mat] of [[0,.237,1.24,iron],[.24,.377,1.16,col,'lit'],[.38,.72,1.126,slate],
    [.72,.84,.957,chrome],[3.68,4,1.04,chrome],[4,4.14,1.14,col,'lit'],[4.15,4.59,1.17,iron],[4.61,6.18,.56,coal,'grille']])
    r([0,y,0],[0,h,0],rad,c,mat);
  ring(lab,0,.039,0,1.57,.038,col,'lit');ring(lab,0,5.58,0,2.77,.113,chrome);
  ring(lab,0,5.49,0,2.77,.054,ice,'lit');
  for(let j=0;j<8;j++){
    const a=tau*j/8,X=Math.sin(a),Z=Math.cos(a);
    r([X*.87,4.24,Z*.87],[X*2.79,5.58,Z*2.79],.081,iron);
    b(X*1.26,.018,Z*1.26,.12,.033,.33,pearl,'steel',a);
    if(j%2)b(X*.959,2.25,Z*.959,.114,2.93,.1,chrome,'steel',a);
  }
  const shell=group(lab,'Retractable glass '+id,0,2.25,0);
  for(const s of sides)arc(shell,0,0,0,.958,2.8,ice,'glass',s*H-.01,3.116);
  for(const y of [-1.38,-.967,.964,1.38])ring(shell,0,y,0,.96,.041,chrome);
  const heart=group(lab,'Simulation core',0,2.255,0);
  lens(heart,0,.129,0,1.48,H);
  for(const dir of sides){
    const half=group(heart,'Diode');half.rotation.y=dir*H;
    const o=ring(half,0,0,0,.728,.041,col,'lit');o.rotation.z=dir*.37;
  }
  ring(heart,0,0,0,.824,.025,col,'lit').rotation.x=0;
  glow(heart,0,0,.36,2.53,2.53,col,.43);
  p(0,.022,0,5.3,5.3,col,'pool');p(0,.026,0,3.4,3.4);
  if(i===1)for(const s of sides){
    b(s*4.92,2.47,-6.82,2.95,2.63,.164,coal,'sheet');
    b(s*4.92,2.53,-6.72,2.79,2.26,.06,ink,'grille');
    for(let j=-8;j<=8;j++)b(s*4.92+.153*j,2.62,-6.66,.081,.18+1.43*Math.abs(Math.cos(j*.79)),.068,col,'lit');
    label(s*4.92,1.61,-6.65,1.73,.144,s>0?'R    /     RESPONSE':'L    /     RESPONSE',css(col));
  }
  let mirror,dish;
  if(i===2){
    r([3.658,0,-3.4],[3.658,.415,-3.4],.147,chrome);
    r([3.658,0,-3.4],[3.658,.109,-3.4],.564,iron);
    ring(lab,3.658,.117,-3.4,.492,.029,col,'lit');
    r([1.65,0,3.45],[1.65,1.47,3.45],.093,chrome);
    r([1.65,0,3.45],[1.65,.17,3.45],.36,iron);
    dish=group(lab,'Beam director',1.65,1.47,3.45);
    const emitter=work(dish);
    emitter.r([0,0,-.28],[0,0,.16],.296,iron);
    emitter.r([0,0,.16],[0,0,.22],.224,col,'lit');
    emitter.r([0,0,.22],[0,0,.24],.161,ink,'visor');
    emitter.finish();
    const reflector=mirror=group(lab,'Turning mirror',3.658,1.47,-3.4);reflector.rotation.y=-.822;
    const t=work(reflector);t.b(0,0,0,1.62,2.64,.16,chrome);t.b(0,0,.085,1.46,2.47,.043,ice,'visor');t.finish();
    const line=group(lab,'Focus ray'),a=work(line);
    a.r([0,2.25,0],[3.57,1.47,-3.3],.019,col,'lit');a.r([3.57,1.47,-3.3],[0,.8,0],.019,col,'lit');a.finish();
  }
  // Short return gallery. Hinged consoles at the bridgehead carry the matching lab colour.
  const sx=(i===0?1:-1)*5.3;
  b(sx,5.23,9,3.7,1.58,4.41,iron,'grille');
  b(sx,3.96,9,3.66,1,4.41,slate,'sheet');
  b(sx,-3.51,9,3.79,.37,4.21,ink,'grille');
  for(const s of sides){
    b(sx+s*1.68,1.14,9,.32,7.23,4.01,iron,'grille');
    b(sx+s*1.51,.21,9,.046,.051,4,col,'lit');
    b(sx+s*1.51,1.09,9,.042,.034,4,ice,'lit');
    b(sx,3.39,9+s*1.663,3.057,.071,.127,col,'lit');
    b(sx+s*1.69,2,7,.35,4.01,.4,ink);
    b(sx+s*1.69,2,11,.35,4.01,.4,ink);
    label(sx,3.951,9+s*2.227,2.27,.376,'RETURN    /    '+id,css(col),'',s>0?0:Math.PI);
  }
  b(sx-Math.sign(sx)*1.914,2.93,9,.211,6.12,4.23,iron,'sheet');
  const hatch=group(lab,'Return interlocks'),h=work(hatch);
  for(const s of sides){
    h.b(sx,1.76,9+s*1.922,3.12,3.54,.154,slate,'sheet');
    h.b(sx,1.51,9+s*1.922,3.14,.39,.18,ink,'grille');
    h.b(sx,1.52,9+s*1.922,1.3,.073,.199,col,'lit');
    h.label(sx,2.37,9+s*2.014,1.23,.39,id+'  //',css(col),'',s>0?0:Math.PI);
  }
  h.finish();
  const deck=group(lab,'Return bridge'),j=work(deck);
  j.b(sx,-.124,9,3.16,.248,4.03,slate,'grip');
  for(const s of sides)j.b(sx+s*1.23,.014,9,.063,.024,4,col,'lit');
  j.finish();
  q.finish();
  return (st,eye,t)=>{
    hatch.position.y=st.armour[i]*3.52;deck.position.y=(st.armour[i]-1)*3;
    hatch.scale.y=1-st.armour[i]*.78;
    heart.visible=!st.dead?.[i];
    if(dish)dish.rotation.y=Math.atan2(2.008+((st.dial??3)-3)*1.56,-6.85);
    if(mirror)mirror.rotation.y=-.822+.39*(1-st.armour[i]);
    heart.rotation.y=.52*Math.sin(t*.61);heart.position.y=2.21+.073*Math.sin(t*1.9);
    shell.position.y=2.25+Math.min(1,st.armour[i])*1.91;
    shell.rotation.y=st.armour[i]*1.9;
    shell.scale.y=1-st.armour[i]*.905;
    lab.visible=Math.abs(x-eye.x)<33&&Math.abs(z-eye.z)<32;
  };
}
export function atrium(root,k){
  const hub=group(root,'Rotunda',0,0,-24),spindle=oculus(hub,k);
  const sense=portal(hub,k,0);
  for(let i=1;i<4;i++)portal(hub,k,i);
  const actions=labs.map((v,i)=>server(hub,k,v,i));k.passage(root,-54,-60,aqua);
  return (st,eye,t)=>{
    spindle.rotation.y=.269*t;sense(eye);
    actions.forEach(f=>f(st,eye,t));
  };
}
