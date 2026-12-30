import * as T from 'three';
import {paint,scenery} from './scenario-scenery.js';
import {finishes,trim,sides} from './station-materials.js';

const navy=0x113045,ice=0xe8f2ec,red=0xf45319,coal=0x101e27,steel=0x9aadba,teal=0x4ef2e2;
const pi=Math.PI,half=pi/2,across=[half,0,0],along=[0,0,half];
export const deckY=1.046;
// Offset from the transom, half beam, sheer. The chine narrows as it
// rises towards the stem. Each belt has a hard normal at its upper edge.
const stations=[
  [-4.55,1.73,.01],[-3.77,1.895,0],[-2.27,1.967,0],[.06,1.97,0],
  [1.83,1.94,.04],[3.04,1.79,.14],[4.17,1.43,.29],[5.07,.944,.46],[5.74,.399,.61],[6.01,.035,.67]
];
function hull(kit,m){
  const rings=[
    [-.64,.04,m.paint,navy],[-.12,.79,m.paint,navy],[.22,.91,m.paint,red],
    [.28,.93,m.paint,navy],[.635,.987,m.paint,red],[.858,1,m.gasket,coal],
    [.959,1.004,m.paint,ice],[1.037,.994,m.paint,ice]
  ];
  const at=([x,w,s],[y,k],j)=>[x+s*(y-1)*.88,y+s,w*k*j];
  const band=(mat,color,pts)=>{
    const g=new T.BufferGeometry(),p=[];
    for(let i=0;i<pts.length-2;i+=2){
      for(const k of [0,2,1,1,2,3])p.push(...pts[i+k]);
    }
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();
    kit.add(g,mat,color);
  };
  const flip=(a,b,j)=>j>0?[a,b]:[b,a];
  for(let i=1;i<rings.length;i++){
    const top=rings[i],base=rings[i-1];
    for(const j of sides){
      band(base[2],base[3],stations.flatMap(s=>flip(at(s,base,j),at(s,top,j),j)));
      const end=stations.at(j>0?-1:0);
      band(base[2],base[3],sides.flatMap(k=>flip(at(end,base,k),at(end,top,k),-j)));
    }
  }
  band(m.carbon,0x788889,stations.flatMap(s=>[at(s,rings.at(-1),1),at(s,rings.at(-1),-1)]));
  for(const j of sides){
    for(let i=1;i<stations.length;i++){
      const a=stations[i-1],b=stations[i];
      const edge=(s,h,k)=>[s[0],s[2]+h,j*s[1]*k];
      kit.bar(m.gasket,coal,edge(a,.921,1.009),edge(b,.921,1.009),.082);
      kit.bar(m.alloy,ice,edge(a,1.044,.982),edge(b,1.044,.982),.038);
      if(i===3&&j===1)continue; // open starboard entry
      for(const h of [1.36,1.741])kit.bar(m.alloy,ice,edge(a,h,.936),edge(b,h,.936),h>1.5?.027:.016);
    }
    for(const s of stations){
      const [x,w,h]=s;
      kit.cylinder(m.alloy,ice,x,1.39+h,w*.936*j,.026,.723);
      kit.cylinder(m.gasket,navy,x,1.078+h,w*.936*j,.067,.052);
    }
    for(const x of [-3.08,1.41,3.07]){
      const z=j*(x>2?1.87:2.024),y=x>2?.756:.636;
      kit.cylinder(m.gasket,coal,x,y,z,.119,.666,null,18);
      for(const k of sides)kit.cylinder(m.paint,ice,x,y+k*.235,z,.123,.048,null,18);
      kit.bar(m.gasket,coal,[x,y+.33,z],[x,1.37,z*.90],.012);
    }
    for(const x of [-3.86,4.18]){
      const z=(x<0?1.4:1.178)*j,y=x<0?1.082:1.371;
      kit.box(m.alloy,steel,x,y,z,.354,.049,.076,.014);
      for(const k of sides)kit.cylinder(m.alloy,steel,x+.074*k,y-.034,z,.027,.077);
    }
  }
}
function bridge(boat,kit,m){
  const {box,cylinder,bar,add}=kit;
  const glass=m.glass.clone();
  Object.assign(glass,{name:'Rescue launch glass',transparent:true,opacity:.31,depthWrite:false,side:T.DoubleSide,metalness:.22,roughness:.093});
  const marking=paint(768,156,c=>{
    c.fillStyle='#f0511e';c.fillRect(0,0,768,156);
    c.fillStyle='white';c.fillRect(46,23,34,110);c.fillRect(8,61,110,34);
    c.font='italic 900 114px sans-serif';c.textAlign='center';c.fillText('RESCUE  07',452,119,558);
    c.fillRect(132,18,4,121);
  });
  const label=new T.MeshBasicMaterial({map:marking,vertexColors:true});
  box(m.paint,ice,2.176,1.522,0,2.91,.966,2.58,.102);
  box(m.gasket,coal,2.187,2.017,0,2.973,.09,2.65,.032);
  box(m.paint,red,2.183,3.12,0,3.321,.155,2.95,.065);
  box(m.paint,ice,2.183,3.232,0,3.13,.081,2.77,.038);
  for(const j of sides){
    kit.panel(label,ice,2.189,1.628,j*1.296,2.463,.492,.029,j>0?0:pi);
    const z=j*1.234;
    box(m.paint,ice,.827,2.558,z,.14,1.075,.133,.034);
    box(m.paint,ice,2.01,2.558,z,.085,1.064,.129,.025);
    bar(m.paint,ice,[3.52,2.05,z],[3.18,3.097,z],.091,12);
    box(m.gasket,navy,2.041,3.018,z,2.43,.081,.106);
    box(glass,0x89ddfa,1.418,2.543,z,1.113,.972,.018);
    const pane=new T.BufferGeometry();
    pane.setAttribute('position',new T.Float32BufferAttribute([2.04,2.05,z,3.53,2.05,z,3.2,3.03,z,2.04,3.03,z],3));
    pane.setIndex([0,1,2,0,2,3]);pane.computeVertexNormals();add(pane,glass,0x81dcff);
    box(glass,0x86d9ec,3.35,2.543,j*.622,.019,1.075,1.251,0,[0,0,.314]);
    box(glass,0x84d5f9,.835,2.544,j*.62,.024,1.01,1.21);
    bar(m.gasket,coal,[3.558,2.096,j*.082],[3.375,2.714,j*.858],.017);
    bar(m.gasket,coal,[3.431,2.473,j*.641],[3.235,2.994,j*1.04],.02);
    // Helm seats with bolsters, console displays and throttles behind the panes.
    box(m.carbon,navy,1.231,2.137,j*.58,.22,.743,.724,.081,[0,0,-.094]);
    box(m.carbon,coal,1.186,2.553,j*.58,.238,.285,.41,.075);
    box(m.gasket,coal,2.922,2.15,j*.585,.636,.38,1.124,.057,[0,0,.13]);
    box(m.basic,teal,2.591,2.184,j*.602,.027,.14,.396,0,[0,0,.13]);
    for(let i=0;i<5;i++)cylinder(m.basic,i%2?0xff9737:teal,2.586,2.1,j*(.31+i*.13),.027,.04,along,8);
    box(m.gasket,coal,2.76,3.305,1.26*j,.337,.143,.237,.039);
    box(m.basic,j<0?0x2efab4:0xff3532,2.76,3.389,1.26*j,.296,.064,.18,.022);
    box(m.basic,0xfff0c2,.608,3.017,j*.818,.07,.065,.47);
    bar(m.alloy,steel,[1.22,3.22,.78*j],[1.67,3.89,.61*j],.045);
    bar(m.alloy,steel,[2.22,3.22,.78*j],[1.89,3.89,.61*j],.045);
    for(const k of sides)box(m.basic,0xdaffff,3.75,3.076,j*(.73+.18*k),.17,.09,.282,.02);
    cylinder(m.gasket,coal,1.04,3.85,j*.745,.014,1.249,[0,0,.18]);
    cylinder(m.basic,0xff6741,.929,4.467,j*.745,.022,.055);
  }
  for(const x of [.836,3.36])box(m.paint,ice,x,2.553,0,.084,1.105,.11,.02,[0,0,x>2?.314:0]);
  cylinder(m.gasket,coal,2.49,2.14,.54,.042,.545,along);
  add(new T.TorusGeometry(.215,.029,8,28),m.gasket,coal,2.254,2.17,.54,[0,half,0]);
  for(let i=0;i<3;i++)bar(m.alloy,steel,[2.25,2.17,.54],[2.25,2.17+.21*Math.sin(i*2*pi/3),.54+.21*Math.cos(i*2*pi/3)],.018);
  box(m.alloy,steel,1.782,3.858,0,.75,.098,1.61,.032);
  cylinder(m.paint,ice,1.782,3.992,0,.31,.197);
  cylinder(m.gasket,navy,1.782,4.056,0,.313,.04);
  cylinder(m.alloy,steel,1.782,4.34,0,.022,.528);
  cylinder(m.basic,ice,1.782,4.672,0,.072,.147);
  const signals=scenery(boat);
  const lights=sides.map(j=>{
    box(m.basic,0x49ceff,1.782,4.015,j*.68,.365,.163,.194,.032);
    return signals.light(1.78,4.051,j*.698,0x38baff,1.64);
  });
  signals.light(.558,2.94,0,0xffce84,2.32);
  signals.finish();
  return time=>lights.forEach((a,i)=>{a.material.opacity=.09+.87*Math.pow(Math.max(0,Math.sin(time*9.1+pi*i)),6);});
}
function rear(kit,m){
  const {box,cylinder,add,bar}=kit;
  const hatch=deckY-.019;
  box(m.carbon,0x495662,-1.997,hatch,0,4.828,.038,3.389,.014);
  for(let i=0;i<13;i++)box(m.gasket,navy,-4.236+i*.365,deckY+.001,0,.009,.004,3.296);
  box(m.paint,red,-4.46,1.204,0,.166,.342,3.436,.028);
  for(const j of sides){
    const z=j*.748;
    box(m.gasket,coal,-4.85,.87,z,.81,1.281,.724,.169,[0,0,-.092],3);
    box(m.paint,navy,-4.89,1.221,z,.858,.78,.811,.145,[0,0,-.092],3);
    box(m.paint,ice,-4.91,1.233,z,.867,.058,.821,.027,[0,0,-.092]);
    box(m.basic,0xff4027,-5.338,1.412,z,.032,.104,.422);
    bar(m.gasket,coal,[-4.39,1.4,z],[-4.67,1.258,z],.055);
    for(let i=0;i<4;i++)box(m.gasket,coal,-5.339,1.13-i*.051,z,.028,.025,.508);
    const x=j>0?-3.28:-1.984;
    box(m.paint,ice,x,1.222,j*1.557,1.48,.36,.398,.042);
    box(m.carbon,navy,x,1.44,j*1.557,1.555,.125,.47,.053);
    box(m.carbon,navy,x,1.594,j*1.759,1.51,.277,.092,.036);
    for(const k of sides)box(m.alloy,steel,x+k*.542,1.241,j*1.347,.139,.049,.032,.012);
  }
  // The orange horseshoe ring stands clear of the aisle.
  add(new T.TorusGeometry(.283,.079,10,32),m.paint,red,.627,1.612,-.623,[0,half,0]);
  for(let i=0;i<4;i++)add(new T.TorusGeometry(.283,.087,10,5,.31),m.paint,ice,.627,1.612,-.623,[0,half,i*half+.48,'XYZ']);
  for(const y of [1.227,1.579]){
    box(m.gasket,navy,.619,y,.999,.244,.058,.154);
    cylinder(m.gasket,coal,.468,y,.999,.113,.043);
  }
  cylinder(m.paint,red,.468,1.408,.999,.11,.638);
  cylinder(m.gasket,coal,.468,1.775,.999,.054,.133);
  box(m.alloy,steel,.398,1.859,.999,.215,.049,.042);
  box(m.basic,0xffbb34,-1.091,1.061,1.867,2.19,.046,.108,.011);
}
export function rescueLaunch(parent){
  const boat=new T.Group();boat.name='DOCK 07 • Rescue launch';parent.add(boat);
  const m=finishes(),kit=trim(boat,m);
  hull(kit,m);rear(kit,m);
  const lights=bridge(boat,kit,m);
  kit.finish();
  return {boat,lights};
}
