import {group,H,sides,black,coal,slate,pearl,iron,chrome,ice,ink,copper,aqua} from './mirage-kit.js';
import {cart} from './mirage-layout.js';
import {makeTrain} from './transit-train.js';
import {track} from './transit-landscape.js';

export function arrival(root,k,mats,wheel){
  const {wall,gate,glow,work}=k,q=work(root),{b,r,p,d,label,panel}=q,red=0xff5432;
  Object.assign(mats,{rail:mats.GRID,meter:mats.ACCESS});
  const {train,coaches}=makeTrain(root,mats,wheel,[]);
  train.position.set(-12,0,20);coaches.slice(2).forEach(o=>o.removeFromParent());
  track(q,-12,0,48);b(-12,-2.16,24,7,.42,48,ink,'grip');
  b(2,-1,15,21.4,2,30,slate,'deck');
  b(-1.4,7.34,15,28.5,.68,30,coal,'grille');
  b(-12,2.6,30.48,6.8,9.1,.24,black);
  wall(root,-15.4,15,H,30,7,red,'shield');wall(root,12.7,15,-H,30,7,red);
  wall(root,-9.2,0,0,12.4,7,red,'shield');wall(root,7.85,0,0,9.7,7,red,'porcelain');
  wall(root,2,30,Math.PI,21.4,7,red,'shield');
  b(-12,-1,-.25,7,2,.5,ink);b(-12,2.1,0,6.56,2.7,.36,black);
  label(-12,2.3,.208,5.62,1.11,'00   M I R A G E','#ffb69b');
  label(-12,1.44,.21,4.3,.346,'HELIOS   /   NORTH TERMINUS','#a9bdc7');
  for(const s of sides){
    b(-12+s*3.36,2.42,15,.115,.173,30,red,'lit');
    b(-12+s*3.21,4.91,15,.32,.43,30,iron);
    b(-12+s*2.75,4.92,15,.1,.11,30,red,'lit');
    glow(root,-12+1.67*s,.73,9.86,2,1.2,0xffc275,.61);
    glow(root,-12+1.67*s,.73,9.86,.52,.28,0xffffff,.92);
  }
  // Maintenance gallery over the public route and insulated feed to the ticket kiosk.
  b(10.36,3.49,10.18,4.67,.32,10.74,iron,'grip');
  b(8.02,3.41,10.18,.19,.41,10.74,chrome);
  b(7.913,3.421,10.18,.042,.086,10.67,red,'lit');
  q.rail(8.09,10.18,10.64,1.1,3.65);
  for(const z of [4.87,15.45]){
    b(10.37,4.21,z,4.55,1.07,.047,ice,'glass');
    b(10.37,4.77,z,4.55,.075,.082,chrome);
    r([12.59,1.58,z],[9.6,3.43,z],.135,iron);
  }
  b(10.83,4.28,8,1.48,1.27,1.28,iron,'enamel');
  d(10.066,4.21,8,.74,.37,0xffffff,'GRID',-H);
  for(let i=0;i<7;i++){
    const z=11.88+i*.37;
    r([12.18,.048,z],[12.18,3.64,z],.05,chrome);
  }
  for(let j=0;j<3;j++){
    const xx=.53+1.26*j;
    b(xx,2.55,10.34,1.179,.688,.081,black);
    d(xx,2.55,10.39,1.101,.55,0xffffff,j===1?'ACCESS':'GRID');
    b(xx,2.245,10.34,.083,.43,.12,chrome);
  }
  p(1.8,.021,11,6.39,7.48);
  const lamps=[];
  for(let i=0;i<8;i++){
    const z=2+i*3.72;
    b(-1.37,6.69,z,28,.54,.36,iron);
    for(const x of [-4.35,2.2,9.4]){
      b(x,6.32,z,4.72,.15,.67,black);
      const block=k.instance(root,'Emergency',w=>w.b(0,0,0,4.43,.043,.26,0xffffff,'lit'),x,6.223,z);
      const light=block.children[0];light.material=mats.lit.clone();
      const spr=glow(root,x,6.12,z,6,1.27,red);
      lamps.push({light,spr,z});
    }
    r([-15.18,4.8,z],[-14.07,6.48,z],.14,chrome);
    b(-15.12,2.36,z,.44,4.88,.41,iron);
    b(-14.84,2.39,z,.044,3.76,.091,red,'lit');
    b(12.4,3.31,z,.29,6.53,.42,chrome);
    r([12.54,4.33,z],[10.37,6.58,z],.23,slate);
    p(8,.016,z,8,5,0x793529,'pool');
  }
  for(const x of [-7.4,-6.9,5.2,5.8,6.3])r([x,6.23,0],[x,6.23,30],.176,x===5.2?red:iron);
  b(-8.54,.015,15,.22,.025,30,copper,'enamel');
  for(const [z,l] of [[7.91,15.82],[24.26,11.72]]){
    b(-6.14,1.6,z,.034,3.16,l,0x7eb5ce,'glass');
    for(const y of [.14,3.2])b(-6.14,y,z,.23,.26,l,slate);
    for(const y of [.74,.81,2.91])b(-6.14,y,z,.051,.033,l,y===.74?red:chrome,y===.74?'lit':'steel');
    const n=Math.ceil(l/3);
    for(let j=0;j<=n;j++)b(-6.14,1.61,z+l*(j/n-.5),.159,3.22,.105,ink);
  }
  // Service crossing, ticket office and points lever.
  b(-8.98,-.15,17,.94,.29,2.48,iron,'grip');
  b(-8.66,.62,17,1.04,1.24,1.44,copper,'enamel');d(-8.133,.84,17,.92,.46,0xffffff,'GRID',H);
  b(1.8,1,11,3.7,2,4.1,iron,'sheet');b(1.8,2.44,11,3.65,1.76,4.03,ice,'glass');
  b(1.8,3.42,11,3.95,.32,4.34,black);
  b(1.8,3.64,11,3.86,.14,4.32,red,'lit');
  b(1.8,2.045,11,3.8,.126,4.23,chrome);
  label(1.8,1.34,13.066,3,.61,'M I R A G E');label(1.8,.76,13.066,1.76,.254,'TICKETS   /   00','#ff967c');
  for(const s of sides){
    for(const a of sides)b(1.8+s*1.77,2.66,11+a*1.97,.114,1.36,.13,chrome);
    d(1.8+s*1.859,1.28,11,1.78,.89,0xffffff,'GRID',H*s);
    const x=1.8+s*5;
    for(const off of [-.39,.39]){
      r([1.8,0,17+off],[x+off*s,0,13],.046,chrome);
      r([x+off*s,0,13],[x+off*s,0,9],.046,chrome);
      r([x+off*s,0,9],[1.8+off*s,0,5],.046,chrome);
      r([-7,0,17+off],[1.8,0,17+off],.039,chrome);
    }
    const line=group(root,'Rail '+s),a=work(line);
    for(const [u,v,h,j] of [[1.8,17,x,13],[x,13,x,9],[x,9,1.8,5]])a.r([u,.022,v],[h,.022,j],.023,aqua,'lit');
    a.finish();line.userData.branch=s;
  }
  panel(3.78,17,'GRID',0,0,.8);panel(4,2,'GRID',0,0,1.36);
  b(1.8,.03,3.6,1.95,.06,2.42,black,'grip');
  for(const x of [-2.74,0,2.74]){
    b(x,.58,1,.47,1.16,1.31,pearl,'steel');b(x,1.182,1,.413,.08,1.2,coal);
    b(x,1.23,1.4,.24,.02,.24,aqua,'lit');b(x,.96,1.674,.386,.12,.06,red,'lit');
    p(x,.021,1,1.94,2.62);
  }
  gate(root,0,.01,0,'MIRAGE    /    00',ice,6,7);
  b(0,3.34,.51,2.81,1.41,.19,black);d(0,3.35,.62,2.67,1.335,0xffffff,'ACCESS');
  k.passage(root,0,-12,aqua);
  for(let i=0;i<31;i++){
    b(0,.031,-.19-i*.386,5.51,.017,.027,chrome);
  }
  for(const s of sides){
    b(s*2.78,.563,-6,.1,1.124,11.59,ice,'glass');
    b(s*2.78,1.144,-6,.144,.095,11.68,black);
  }
  const plates=[];
  for(const x of [-1.37,1.37]){
    b(x,.024,1,1.76,.045,1.44,ink,'grip');
    plates.push(k.instance(root,'Foot sensor',a=>a.b(0,0,0,1.59,.016,1.25,aqua,'lit'),x,.053,1));
  }
  q.finish();
  const trolley=group(root,'Accumulator'),w=work(trolley);
  w.p(0,.086,0,3.15,3.74);w.b(0,.249,0,1.35,.34,1.8,ink);
  w.b(0,.672,0,1.12,.59,1.48,copper,'enamel');w.b(0,1,0,1.28,.186,1.64,iron);
  for(const s of sides){
    for(const j of [-.61,0,.61]){
      w.r([.57*s,.24,j],[.72*s,.24,j],.192,black,'grip');
      w.r([.71*s,.24,j],[.739*s,.24,j],.12,chrome);
      w.b(.571*s,.663,j,.042,.41,.216,ink,'grille');
    }
    w.b(.515*s,1.112,0,.095,.061,1.33,aqua,'lit');
    w.d(0,.681,.752*s,.9,.45,0xffffff,'GRID',s<0?Math.PI:0);
  }
  w.finish();
  return (st,eye,t)=>{
    const [x,z,a]=cart(st.t,st.branch);trolley.position.set(x,0,z);trolley.rotation.y=a;
    for(const o of root.children)if(o.userData.branch)o.visible=st.branch===o.userData.branch;
    for(const o of plates)o.visible=Math.hypot(eye.x-o.position.x,eye.z-1)<1;
    for(const {light,spr,z} of lamps){
      const on=st.on&&t-st.on>z*.044;
      light.material.color.set(on?ice:red);spr.material.color.set(on?ice:red);
    }
  };
}
