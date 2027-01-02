import * as T from '../../vendor/three.module.min.js';
import {workshop,signage} from './breach-geometry.js';
import {truckX} from './breach-layout.js';
import {canvasCover} from './breach-frost.js';

export function carrier(parent,mats,wheel){
  const truck=new T.Group();
  truck.name='HELIOS / utility truck';truck.position.set(truckX,0,67);parent.add(truck);
  const {box:b,bar:r,patch,finish}=workshop(truck,mats),labels=signage(truck);
  const green=0x647360,trim=0x38453d,dark=0x17242b,metal=0x84959c,coal=0x111b21,cream=0xe3e7cf;
  const paint=(x,y,z,w,h,d,c=green,tilt=0)=>b(x,y,z,w,h,d,c,'enamel',0,0,tilt);
  const axles=[-2.44,1.26,2.78],wheels=[];
  patch(0,.025,0,5.9,10.7);
  b(0,.98,0,1.74,.36,7.14,dark);
  for(const z of axles){
    r([-1.23,.665,z],[1.23,.665,z],.101,dark);
    r([-.23,.665,z],[.23,.665,z],.196,metal);
    for(const s of [-1,1]){
      const hub=new T.Group(),rim=wheel.scene.clone(true);
      rim.rotation.y=s<0?Math.PI:0;
      hub.name='H-094 / axle';hub.position.set(s*1.196,.666,z);
      rim.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true});
      hub.add(rim);truck.add(hub);wheels.push(hub);
      patch(1.18*s,.026,z,1.86,2.3);
      b(1.21*s,1.398,z,.64,.103,1.43,trim);
    }
  }
  // Cargo bed and tie-downs. The hoops align with the folds in the flexible cover.
  canvasCover(truck,mats);
  paint(0,1.834,1.15,2.86,.86,4.86);
  for(const z of [-1.265,3.567]){
    b(0,2.746,z,2.78,1.27,.079,0x74765f,'canvas');
    b(0,3.415,z,2.52,.19,.08,0x74765f,'canvas');
    b(0,3.53,z,1.52,.095,.08,0x74765f,'canvas');
  }
  // Cab with separate inclined glazing, split windscreen and a shadowed dashboard.
  paint(0,1.825,-2.54,2.77,.86,2.34);
  b(0,2.64,-2.37,2.63,.89,1.89,0x223342,'black');
  b(0,2.655,-3.451,2.66,.914,.075,0x547585,'visor',0,0,.225);
  paint(0,2.66,-3.5,.064,.955,.073,trim,.225);
  paint(0,3.14,-2.39,2.86,.17,2.18);
  paint(0,3.065,-3.448,2.84,.068,.29,trim);
  b(0,3.255,-2.37,2.84,.093,2.15,0xe4efff,'snow');
  for(let i=-2;i<=2;i++){
    b(i*.59,3.125,-3.515,.174,.097,.094,dark);
    b(i*.59,3.128,-3.568,.124,.055,.02,0xff922c,'lit');
  }
  paint(0,1.421,-3.414,2.8,1.32,.58);
  b(0,1.548,-3.72,1.64,.901,.089,coal);
  b(0,1.559,-3.774,1.53,.804,.046,0x53636b,'grille');
  for(let i=-3;i<=3;i++)b(0,1.549+i*.109,-3.809,1.53,.034,.069,0x71817b);
  b(0,.865,-3.704,2.94,.348,.288,dark);
  b(0,.61,-3.626,1.7,.172,.23,metal);
  labels.mark(0,.879,-3.856,.62,.154,'HV  094','#152531','#f8f3df',Math.PI);
  labels.mark(0,2.105,-3.721,1,.212,'HELIOS','#e4ecde','',Math.PI);
  for(const s of [-1,1]){
    const x=1.393*s;
    // Rubber seals, blades, grab rail, mirror on a bent support and entry steps.
    b(1.323*s,2.651,-2.374,.031,.789,1.33,0x456378,'visor');
    paint(s*1.32,2.648,-3.47,.122,.965,.134,green,.225);
    paint(s*1.31,2.6,-1.57,.163,1.03,.312);
    paint(s*1.324,2.649,-2.914,.094,.847,.072,trim);
    paint(x,1.834,-2.457,.043,.781,1.648,trim);
    paint(x*1.009,1.832,-2.457,.046,.734,1.585);
    b(s*1.46,2.075,-1.969,.08,.073,.341,coal);
    labels.mark(s*1.445,1.772,-2.57,.985,.241,'HELIOS','#e1e5d4','',s*Math.PI/2);
    r([.97*s,2.235,-3.623],[.69*s,2.455,-3.553],.021,dark);
    r([1.121*s,2.398,-3.577],[.225*s,2.532,-3.546],.018,coal);
    for(const y of [2.33,2.923])r([x,y,-3.37],[1.57*s,y,-3.21],.024,dark);
    r([1.57*s,2.327,-3.21],[1.57*s,2.925,-3.21],.026,dark);
    b(1.587*s,2.656,-3.185,.217,.419,.122,dark,'steel',.27*s);
    b(1.59*s,2.656,-3.113,.173,.366,.021,0x6b7b88,'black',.27*s);
    for(const j of [-1,1]){
      paint(1.208*s,1.17,-2.44+j*.735,.62,.514,.102,trim,.23*j);
      paint(1.214*s,1.149,2.02+j*1.497,.584,.53,.107,trim,.19*j);
    }
    for(const y of [.59,.855,1.12])b(s*1.306,y,-1.409,.327,.056,.37,metal,'grip');
    b(1.074*s,.973,-.392,.621,.616,1.304,green,'enamel');
    for(const z of [-.83,.055])b(1.088*s,.965,z,.64,.64,.091,dark);
    b(1.098*s,1.373,-3.72,.497,.36,.113,dark);
    for(const dx of [-.102,.102]){
      const cx=1.095*s+dx;
      r([cx,1.376,-3.762],[cx,1.376,-3.82],.097,metal);
      r([cx,1.376,-3.819],[cx,1.376,-3.841],.077,0xffdea8,'lit');
    }
    b(1.1*s,1.627,-3.732,.302,.071,.068,0xff842c,'lit');
    b(1.13*s,.849,-3.848,.34,.175,.054,0x80939b,'grille');
    for(let j=0;j<3;j++)paint(s*1.448,1.625+j*.176,1.15,.054,.134,4.78,0x53634f);
    for(let i=0;i<=6;i++){
      const z=-1.28+i*.81;
      b(s*1.426,2.61,z,.061,1.51,.074,0x24302e,'canvas');
      b(s*1.468,2.18,z,.065,.172,.148,metal);
      b(s*1.5,2.183,z,.018,.084,.09,coal);
      b(s*1.478,1.829,z,.045,.69,.09,trim);
      if(i<6){
        r([1.449*s,2.372,z],[1.457*s,2.119,z+.405],.014,cream);
        r([1.457*s,2.119,z+.405],[1.449*s,2.372,z+.81],.014,cream);
        b(1.489*s,1.522,z+.4,.03,.058,.618,i%2?0xff6824:cream);
      }
    }
    // Rear locking rods, hinges and split tail lights recessed in a metal cage.
    b(1.128*s,.71,3.511,.601,.81,.083,coal,'flat');
    b(1.126*s,.32,3.56,.54,.067,.016,metal);
    paint(.68*s,1.775,3.624,1.311,.72,.07,trim);
    paint(.68*s,1.773,3.669,1.242,.628,.049);
    b(1.29*s,1.923,3.649,.096,1.142,.092,dark);
    r([.831*s,1.321,3.757],[.831*s,2.353,3.757],.034,metal);
    for(const h of [1.454,1.967,2.263]){
      b(.83*s,h,3.741,.158,.086,.112,trim);
      b(1.255*s,h,3.717,.235,.08,.083,metal);
    }
    b(.987*s,1.633,3.816,.403,.062,.055,coal);
    b(1.077*s,1.179,3.653,.604,.287,.176,dark);
    for(const j of [-1,0,1])b((1.077+.169*j)*s,1.18,3.752,.135,.157,.07,[0xf2e5ca,0xff3421,0xff8023][j+1],'lit');
    for(const y of [1.064,1.289])b(1.077*s,y,3.778,.595,.032,.052,metal);
    b(.64*s,.764,3.751,.09,.356,.09,metal);
    paint(.882*s,2.826,3.627,.069,1.175,.049,trim);
    for(let i=0;i<=4;i++){
      const y=2.338+i*.221;
      r([.903*s,y,3.651],[1.229*s,y+.11,3.623],.014,cream);
      r([1.229*s,y+.11,3.623],[.903*s,y+.221,3.651],.014,cream);
    }
  }
  paint(0,1.218,3.43,2.641,.428,.302,trim);
  b(0,.777,3.632,2.91,.206,.207,metal);
  b(0,.591,3.653,1.69,.086,.243,coal);
  b(0,1.079,3.664,.84,.311,.143,coal);
  b(0,3.422,3.622,2.445,.085,.075,trim);
  labels.mark(0,2.846,3.621,1.421,.373,'HELIOS','#e6e6d2');
  labels.mark(0,1.075,3.741,.633,.165,'HV  094','#152531','#faf5de');
  labels.mark(0,1.826,3.704,1.27,.198,'hazard','#ffb63b','#202930');
  labels.finish();finish();
  return {truck,wheels};
}
