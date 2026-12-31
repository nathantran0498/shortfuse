import * as T from '../../vendor/three.module.min.js';
import {batch,texture} from './map-geometry.js';
import {chandelier} from './bank-layout.js';
import {bankReflections} from './bank-materials.js';

const pi=Math.PI,gold=0xffca6a,pale=0xffe6aa,alloy=0xa8bdca,navy=0x172535,black=0x080f1a;

export function fittings(scene,maps,parts,glow,cyl) {
  const cube=new T.BoxGeometry(),envMap=bankReflections();
  const reflective=(map,reflectivity,solid=false)=>batch(scene,new T.MeshPhongMaterial({
    map,vertexColors:true,side:T.DoubleSide,envMap,reflectivity,
    specular:0x928374,shininess:39
  }),solid,false);
  const bright=reflective(null,.43),metal=reflective(maps.satin,.47);
  const bullion=reflective(null,.37,true);
  const crystal=batch(scene,new T.MeshBasicMaterial({vertexColors:true}),false,false);
  const strip=(...args)=>bright.shape(cube,...args);
  const print=texture(512,256,c=>{
    c.fillStyle='#95ac87';c.fillRect(0,0,512,256);
    c.strokeStyle='#26493e';
    for(const b of [9,14,28,34]) c.strokeRect(b,b,512-2*b,256-2*b);
    for(let x=40;x<480;x+=8) {
      c.beginPath();c.ellipse(x,128,31,83,.3,0,pi*2);c.stroke();
    }
    c.fillStyle='#254a43';c.beginPath();c.ellipse(256,128,67,94,0,0,pi*2);c.fill();
    c.textAlign='center';c.fillStyle='#ede0a2';c.font='800 118px "Be Vietnam"';c.fillText('A',256,169);
    c.fillStyle='#e0d8a1';c.fillRect(144,4,38,248);
    for(const x of [82,430]){
      c.fillStyle='#122921';c.fillRect(x-47,91,94,74);
      c.fillStyle='#efe6bd';c.font='800 43px "Be Vietnam"';c.fillText('100',x,145);
    }
  });
  const cash=batch(scene,new T.MeshLambertMaterial({map:print,vertexColors:true}),false,false);
  // The sunburst recurs on the entrance, the executive wing and the
  // vertical inlays. Its parts project only a few centimetres from the wall.
  function sunburst(x,y,z,r,c=gold) {
    for(let i=-8;i<=8;i++) {
      const a=i*pi/17,l=r*(1-.14*(Math.abs(i)%2));
      strip(i%2?c:pale,x+.5*l*Math.sin(a),y+.5*l*Math.cos(a),z,r*.039,l,.054,0,-a);
    }
    for(let i=0;i<3;i++) strip(c,x,y-i*r*.076,z-.01,2*r-i*.28*r,.047*r,.053);
    strip(c,x,y+r*.09,z-.048,.54*r,.54*r,.054,0,pi/4);
    strip(navy,x,y+r*.09,z-.08,.423*r,.423*r,.044,0,pi/4);
    strip(pale,x,y+r*.09,z-.105,.168*r,.168*r,.035,0,pi/4);
  }
  function chandelierModel() {
    for(const s of [-1,1]) {
      strip(gold,1.73*s,8.03,-32,.092,.92,.092);
      strip(gold,0,8.03,-32+1.73*s,.092,.92,.092);
    }
    for(const [r,y] of chandelier) {
      cyl(0xb57b39,0,y-.325,-32,1.92*r,.79,1.92*r);
      for(const h of [y,y-.63])bright.shape(parts.crown,gold,0,h,-32,r,1,r);
      for(let i=0;i<48;i++) {
        const a=i*pi/24,u=Math.sin(a),v=Math.cos(a);
        crystal.shape(parts.prism,[0xffebad,0xfffcdd,0xffd27f,0xfff6c7][i%4],
          u*r,y-.67,-32+v*r,r*.59,1,r*.62,a);
        if(i%4===0) {
          strip(gold,u*(r+.1),y-.29,-32+v*(r+.1),.088,.76,.096,a);
          strip(pale,u*(r+.14),y-.31,-32+v*(r+.14),.15,.15,.08,a,pi/4);
        }
      }
    }
    bright.shape(parts.finial,gold,0,5.15,-32,1.7,1,1.7);
    // A wind rose inlaid into the floor directly below the chandelier.
    for(let i=0;i<48;i++) {
      const a=i*pi/24,u=Math.sin(a),v=Math.cos(a);
      for(const [r,w] of [[3.48,.062],[3.37,.036],[2.85,.09],[1.46,.052]])
        strip(r===2.85?navy:gold,u*r,.008,-32+v*r,r*.132,.014,w,a);
      const l=i%6===0?1.1:i%3===0?.67:.28;
      strip(i%6?gold:navy,u*(2.63-l/2),.008,-32+v*(2.63-l/2),.08,.014,l,a);
    }
    for(const r of [1.4,1.29,1.16,.68,.42]) strip(r===1.29||r===.68?gold:navy,0,.022-r*.009,-32,r,.006,r,pi/4);
  }

  function vault(x,y,z,r) {
    // The wheel, locking dogs and pins share one tilted face frame.
    const tilt=.135,cs=Math.cos(tilt),sn=Math.sin(tilt);
    const axis=new T.Vector3(cs,sn,0),euler=new T.Euler(),basis=new T.Matrix4();
    const at=(u,v,t)=>[x+cs*t-sn*v,y+r+sn*t+cs*v,z+u];
    const face=(g,c,t,scale=1)=>metal.shape(g,c,...at(0,0,t),scale,scale,scale,0,tilt-pi/2);
    const radial=(g,c,a,dist,t,w=1,h=1,d=1)=>{
      const u=Math.sin(a),v=Math.cos(a);
      const radialAxis=new T.Vector3(-sn*v,cs*v,u);
      basis.makeBasis(new T.Vector3().crossVectors(axis,radialAxis),axis,radialAxis);
      euler.setFromRotationMatrix(basis,'YXZ');
      bright.shape(g,c,...at(dist*u,dist*v,t),w,h,d,euler.y,euler.z,euler.x);
    };
    for(const [c,diameter,d,t] of [[navy,2*r,1.14,0],[alloy,4.76,.08,.57],
        [black,3.9,.09,.644],[0x405972,3.48,.09,.716],[navy,2.58,.09,.78],
        [0x7695a8,2.35,.054,.855],[navy,1.03,.22,.972]]) {
      cyl(c,...at(0,0,t),diameter,d,diameter,0,tilt-pi/2);
    }
    face(parts.bezel,alloy,.593);
    face(parts.bezel,0x7891a4,.748,.69);
    face(parts.bezel,gold,.81,.55);
    face(parts.dial,alloy,.91,1.35);
    face(parts.wheel,gold,1.19);
    face(parts.dial,navy,1.18,.69);
    face(parts.bolt,gold,1.39,1.6);
    for(let i=0;i<48;i++) {
      const a=i*pi/24;
      radial(cube,i%4?navy:gold,a,2.13,.764,.037,.026,i%4?.102:.235);
      if(i%2===0) radial(parts.bolt,0x263745,a+pi/48,2.115,.763,.84,1,.84);
      if(i%4===0) {
        radial(parts.tongue,alloy,a,1.605,.896,1,1,.94);
        radial(parts.bolt,black,a,1.72,.971);
        radial(cube,0x425466,a,1.36,.988,.17,.04,.19);
        radial(parts.bolt,pale,a+pi/12,1.13,.926,.62,1,.62);
      }
      if(i%8===0) radial(cube,gold,a,.605,1.164,.103,.097,.61);
    }
    for(const s of [-1,1]) {
      strip(navy,x+1.15,y+r+s*1.4,z-1.87,.46,.51,.85,0,tilt);
      strip(alloy,x+1.32,y+r+s*1.4,z-1.91,.36,.29,.88,0,tilt);
    }
  }

  function bar(x,y,z) {
    // The extrusion runs along local Y, with the tapered face pointing up.
    bullion.shape(parts.ingot,0xffbb3d,x,y,z-.27,1,1,1,0,0,pi/2);
    strip(0xe8a125,x,y+.134,z,.104,.006,.207);
    strip(0xffdc86,x,y+.138,z,.079,.004,.161);
    strip(0xbe7d19,x,y+.141,z,.049,.004,.049,pi/4);
  }
  function notes(x,y,z,a,w,d) {
    const at=(u,v)=>[x+Math.cos(a)*u*w+Math.sin(a)*v*d,y,z-Math.sin(a)*u*w+Math.cos(a)*v*d];
    cash.quad(at(-.5,.5),at(.5,.5),at(.5,-.5),at(-.5,-.5),0xffffff);
  }
  function lamp(x,y,z) {
    bright.shape(parts.dial,gold,x,y,z,.66,.63,.66);
    strip(gold,x,y+.37,z,.066,.66,.066);
    for(const s of [-1,1])strip(gold,x+.27*s,y+.66,z,.056,.275,.058);
    strip(gold,x,y+.59,z,.58,.053,.059);
    crystal.shape(parts.shade,0x24c48f,x-.39,y+.71,z,1,1,1,pi/2,0,pi/2);
    glow(pale,x,y+.706,z,.755,.037,.325);
    strip(gold,x+.27,y+.55,z-.1,.014,.35,.013);
    strip(gold,x+.27,y+.36,z-.1,.052,.084,.052);
  }
  function finish() {
    for(const b of [bright,metal,crystal,cash,bullion]) b.finish();
    cube.dispose();
  }
  return {sunburst,chandelierModel,vault,bar,notes,lamp,strip,finish};
}
