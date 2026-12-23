import {bindNative} from './native-rig.js?v=vitra78';
import {buildAgentRig} from './agent-rig.js?v=vitra78';
import {fitSkeleton} from './locomotion.js?v=vitra78';
import * as T from './vendor/three.module.min.js';
import {finishHem} from './miro.js?v=original1';
import {finish} from './finishes.js';

// Rebalance existing pairs only. A rigid buckle, a coat panel or the other
// leg must never acquire a new influence. Each shared mesh is fitted once.
const fittedWeights=new WeakSet();
function fitLegWeights(mesh) {
  const {skinWeight:w,skinIndex:index,position}=mesh.geometry.attributes;
  if(fittedWeights.has(w)) return;
  const bones=mesh.skeleton.bones;
  const rank=bones.map(b=>/Hips/.test(b.name)?1:/Thigh/.test(b.name)?2:/Shin/.test(b.name)?3:0);
  const get=['getX','getY','getZ','getW'],set=['setX','setY','setZ','setW'];
  for(let i=0;i<w.count;i++) {
    const y=position.getY(i);
    if(y<.35 || y>1.04) continue;
    const top=y>.68?1:2;
    let a=-1,b=-1;
    for(let k=0;k<4;k++) {
      if(!w[get[k]](i)) continue;
      const bone=rank[index[get[k]](i)];
      if(bone===top) a=k;
      if(bone===top+1) b=k;
    }
    if(a<0 || b<0) continue;
    const u=w[get[a]](i),v=w[get[b]](i);
    const gain=top===1?3.6:1.9;
    const shift=u*v*(gain-1)/(u+gain*v);
    w[set[a]](i,u-shift);
    w[set[b]](i,v+shift);
  }
  w.needsUpdate=true;
  fittedWeights.add(w);
}

// The control rig owns the original weapon tracks. Rebuild the deform rig
// on each character change, including when returning to Scout.
export function dress(rig,outfits,hero) {
  const torso=rig.getObjectByName('ScoutControl')??rig.getObjectByName('Scout');
  if(torso) {
    rig.userData.train?.dispose();
    delete rig.userData.train;
    delete rig.userData.hem;
    rig.userData.outfit?.removeFromParent();
    const nativeScout=hero==='Scout' && !!outfits?.animations?.length;
    torso.name=nativeScout?'ScoutControl':'Scout';
    torso.visible=hero==='Scout' && !nativeScout;
    let base;
    torso.traverse(m=>{if(m.isSkinnedMesh) base=m;});
    const driver=rig.userData.controls??=base.skeleton;
    rig.userData.deform?.dispose();
    fitSkeleton(rig,driver,hero);
    if(nativeScout || hero==='Vitra' || hero==='Coda' || ((hero==='Amore'||hero==='Speare'||hero==='Myth'||hero==='Suture'||hero==='Bastion'||hero==='Dune'||hero==='Miro') && outfits?.animations)) {
      rig.userData.cuffs?.forEach(m=>m.removeFromParent());
      rig.userData.cuffs=[];
      rig.userData.sleeve=null;
      rig.userData.power=[];
      rig.userData.deform=bindNative(rig,outfits,hero);
      if(hero==='Myth') sleeves(rig,hero);
      return;
    }
    const deform=rig.userData.deform=buildAgentRig(rig,driver,hero);
    if(torso.visible) torso.traverse(m=>{if(m.isSkinnedMesh) {fitLegWeights(m);m.bind(deform.skeleton,base.bindMatrix);}});
    else {
      const body=outfits.getObjectByName(hero).clone();
      body.traverse(m=>{
        if(!m.isSkinnedMesh) return;
        fitLegWeights(m);
        if(hero==='Amore' && !rig.userData.train) rig.userData.train=coatTrain(deform.skeleton,m.skeleton,rig.userData.pelvisOffset);
        m.bind(rig.userData.train?.skeleton||deform.skeleton,base.bindMatrix);
        m.frustumCulled=false;
        if(hero==='Miro' && m.material.map) {
          const original=m.material;
          m.material=original.clone();
          m.material.onBeforeCompile=original.onBeforeCompile;
          m.material.customProgramCacheKey=original.customProgramCacheKey;
          finishHem(m.material);
        }
      });
      if(hero==='Dune'||hero==='Miro') rig.userData.hem=fitHem(body);
      rig.userData.outfit=body;
      rig.add(body);
    }
  }
  sleeves(rig,hero);
}

// The long coats on these scans use hip weights down to the hem. Give
// just that panel clearance over the trailing leg and the floor.
const hems=new WeakMap();
function fitHem(body) {
  const panels=[];
  body.traverse(mesh=>{
    if(!mesh.isSkinnedMesh) return;
    const geo=mesh.geometry;
    if(!hems.has(geo)) {
      const {position,skinIndex,skinWeight}=geo.attributes;
      const delta=new T.BufferAttribute(new Float32Array(position.count*3),3);
      for(let i=0;i<position.count;i++){
        const y=position.getY(i);
        if(y>.87) continue;
        let amount=0;
        for(let k=0;k<4;k++) if(component(skinIndex,i,k)===1) amount+=component(skinWeight,i,k);
        const bend=amount*(1-T.MathUtils.smoothstep(y,.37,.87));
        delta.setXYZ(i,position.getX(i)*.18*bend,.157*bend,.178*bend);
      }
      const fitted=geo.clone();
      fitted.morphTargetsRelative=true;
      fitted.morphAttributes.position=[delta];
      hems.set(geo,fitted);
    }
    mesh.geometry=hems.get(geo);
    mesh.updateMorphTargets();
    panels.push(mesh);
  });
  return (low,move,cycle)=>{
    for(const panel of panels) panel.morphTargetInfluences[0]=low*.98+move*(.21+.046*Math.sin(2*cycle))*(1-low);
  };
}

// Both coat tails have their own three-joint chain. Share the body bones
// with the weapon rig but keep the cloth and its inverse binds per actor.
function coatTrain(body,source,offset) {
  const joints=source.bones.slice(body.bones.length).map(b=>b.clone(false));
  for(const root of [joints[0],joints[3]]) root.position.y-=offset;
  const rest=joints.map(b=>b.position.clone());
  joints.forEach((joint,i)=>(i%3?joints[i-1]:body.bones[1]).add(joint));
  const skeleton=new T.Skeleton([...body.bones,...joints],[...body.boneInverses,...source.boneInverses.slice(body.bones.length)]);
  const lift=[.014,.047,.043],back=[.016,.018,.006],bend=[-6,1,1],low=[-47,-7,17];
  return {skeleton,update(duck,moving,phase,run) {
    joints.forEach((joint,i)=>{
      const j=i%3,side=i<3?-1:1;
      const sway=Math.sin(phase-.46*j)*side;
      joint.position.copy(rest[i]);
      joint.position.y+=duck*lift[j];
      joint.position.z+=duck*back[j];
      const wind=j===0?moving*(8+13*run)*(1-duck):0;
      joint.rotation.x=T.MathUtils.degToRad(bend[j]+(low[j]-bend[j])*duck-wind+sway*(.65+moving*(3.6-2*duck)));
      joint.rotation.z=T.MathUtils.degToRad(side*(6*duck+sway*(.4+moving*2.7)));
    });
  },dispose() {
    joints[0].removeFromParent();joints[3].removeFromParent();skeleton.dispose();
  }};
}

const steel=0xbbd2e0,dark=0x172637;
// Rounded seams leave a narrow lip around the wrist instead of a flat cap.
function cuff(profile) {
  return new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),36);
}
const circle=cuff([[0,-.5],[.9,-.5],[.97,-.45],[1,-.32],[1,.32],[.97,.45],[.9,.5],[0,.5]]);
const cloth=cuff([[0,-.5],[.98,-.5],[1,-.46],[1.04,-.39],[.99,-.34],[1.035,-.29],
  [.99,-.23],[.975,-.1],[.942,.13],[.89,.24],[.95,.3],[.89,.34],[.92,.4],[.82,.49],[0,.5]]);
const box=new T.BoxGeometry();
const tailored=cuff([[0,-.5],[.95,-.5],[1,-.46],[.93,-.39],[1,-.34],[.94,-.26],
  [.97,-.18],[.91,-.12],[.94,.03],[.86,.24],[.9,.31],[.84,.41],[.82,.5],[0,.5]]);
const turnback=cuff([[0,-.5],[.99,-.5],[1,-.46],[.97,-.38],[.94,.34],[.96,.42],
  [.96,.48],[.91,.5],[.82,.49],[.81,.27],[0,.27]]);

const silk=cuff([[0,-.5],[.83,-.5],[.84,-.29],[.80,-.19],[.88,-.1],[.90,.06],
  [.94,.18],[1,.28],[.97,.34],[.90,.39],[.70,.43],[.67,.5],[0,.5]]);
// Flutes taper into the gathered end of the sleeve.
const clothPos=silk.attributes.position;
for(let i=0;i<clothPos.count;i++) {
  const x=clothPos.getX(i),y=clothPos.getY(i),z=clothPos.getZ(i);
  const fold=1+(.034+.03*y)*Math.sin(9*Math.atan2(x,z)+y*4)+.022*Math.sin(21*y+4*x);
  clothPos.setXYZ(i,x*fold,y,z*fold);
}
silk.computeVertexNormals();
for(let i=0;i<clothPos.count;i++) {
  if(!clothPos.getX(i) && !clothPos.getZ(i))
    silk.attributes.normal.setXYZ(i,0,Math.sign(clothPos.getY(i)),0);
}
// Suture's rib knit and gathered jacket stop short of the wrist crease.
const knit=cuff([[0,-.5],[.92,-.5],[1,-.425],[.99,.27],[.96,.475],[.85,.50],[0,.50]]);
const rib=knit.attributes.position;
for(let i=0;i<rib.count;i++) {
  const x=rib.getX(i),z=rib.getZ(i);
  const k=1+.022*Math.cos(18*Math.atan2(x,z));
  rib.setXYZ(i,x*k,rib.getY(i),z*k);
}
knit.computeVertexNormals();
for(let i=0;i<rib.count;i++) {
  if(!rib.getX(i) && !rib.getZ(i))
    knit.attributes.normal.setXYZ(i,0,Math.sign(rib.getY(i)),0);
}
// The scanned arm already has a bent elbow. Taper only the hidden
// forearm of the shared hand rig so it cannot poke through on flexion.
const fitted=new WeakMap(),slimArms=new WeakMap();
function fitForearm(rig,side,fore,wrist,hero) {
  if(!rig.getObjectByName('UpperArm'+side)) return;
  rig.getObjectByName('Hand'+side)?.traverse(m=>{
    if(!m.isSkinnedMesh || m.material.name!=='Skin') return;
    const base=m.userData.baseArmGeometry??=m.geometry;
    const bare=hero==='Amore'||hero==='Myth'||hero==='Scout'||hero==='Speare',cache=bare?slimArms:fitted;
    if(!bare && hero!=='Vitra' && hero!=='Coda' && hero!=='Suture' && hero!=='Bastion') {m.geometry=base;return;}
    if(!cache.has(base)) {
      const bind=bone=>new T.Vector3().setFromMatrixPosition(
        m.skeleton.boneInverses[m.skeleton.bones.indexOf(bone)].clone().invert()
      ).applyMatrix4(m.bindMatrixInverse);
      const origin=bind(wrist),axis=bind(fore).sub(origin).normalize();
      const geom=base.clone(),p=geom.attributes.position,v=new T.Vector3();
      for(let i=0;i<p.count;i++) {
        v.fromBufferAttribute(p,i).sub(origin);
        const t=v.dot(axis);
        const start=bare ? .043 : .11;
        if(t<=start) continue;
        const shrink=(bare ? .96 : .88)*T.MathUtils.smoothstep(t,start,bare ? .094 : .198);
        v.multiplyScalar(1-shrink).addScaledVector(axis,t*shrink).add(origin);
        p.setXYZ(i,v.x,v.y,v.z);
      }
      cache.set(base,geom);
    }
    m.geometry=cache.get(base);
  });
}
// Broad bevels on the first person vambrace match the scanned plates.
const vambrace=new T.LatheGeometry([[0,-.5],[.93,-.5],[1,-.45],[1,-.28],
  [.86,-.19],[.815,.36],[.77,.5],[0,.5]].map(([r,y])=>new T.Vector2(r,y)),10);
const gem=new T.OctahedronGeometry(1);
function diamondBorder() {
  const vertices=[];
  const point=(a,y)=>[.0656*Math.sin(a),y,.0656*Math.cos(a)];
  for(let j=0;j<36;j++) {
    const a=j*Math.PI/18,b=(j+1)*Math.PI/18;
    for(const sign of [-1,1]) {
      const h=sign*(j%2?.016:0),k=sign*(j%2?0:.016);
      const A=point(a,h-.0022),B=point(b,k-.0022),C=point(b,k+.0022),D=point(a,h+.0022);
      vertices.push(...A,...B,...C,...A,...C,...D);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setIndex(Array.from({length:vertices.length/3},(_,i)=>i));
  g.computeVertexNormals();
  return g;
}
const filigree=diamondBorder();
const scoutSleeve=new T.LatheGeometry([[0,-.5],[1.16,-.5],[1.09,-.22],[.98,-.18],[.98,.04],[.9,.09],
  [.82,.39],[.74,.5],[0,.5]].map(([r,y])=>new T.Vector2(r,y)),24);
const scoutPlate=new T.LatheGeometry([[0,-.5],[.63,-.46],[1,-.31],[1,.16],[.72,.41],[0,.5]]
  .map(([r,y])=>new T.Vector2(r,y)),10);
const fabric=new Map();
export function sleeves(rig,hero) {
  if(rig.userData.sleeve!==hero) {
    if(rig.userData.gloved) setGloves(rig,null);
    rig.userData.sleeve=hero;
    rig.userData.cuffs?.forEach(m=>m.removeFromParent());
    const cuffs=rig.userData.cuffs=[];
    rig.userData.power=[];
    for(const side of ['L','R']) {
      const native=hero==='Myth' && rig.userData.outfit?.getObjectByName(side+'_Hand');
      const fore=native?native.parent:rig.getObjectByName('forearm'+side);
      const wrist=native||rig.getObjectByName('wrist'+side);
      if(!native) fitForearm(rig,side,fore,wrist,hero);
      const group=new T.Group();
      group.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),wrist.position.clone().normalize());
      group.position.copy(wrist.position);
      fore.add(group);cuffs.push(group);
      function part(parent,geo,color,x,y,z,w,h,d) {
        if(!fabric.has(color)) fabric.set(color,new T.MeshStandardMaterial({color,
          metalness:color===steel?.6:.17,roughness:.42}));
        const material=fabric.get(color);
        material.name=color===steel?'Silver':'Rubber';
        finish(material);
        const m=new T.Mesh(geo,material);
        m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m;
      }
      const band=(y,r,h,c)=>part(group,circle,c,0,y,0,r,h,r);
      if(hero==='Vitra') {
        part(group,tailored,0xe9dcc5,0,-.278,0,.069,.38,.069);
        part(group,knit,0x0d4737,0,-.079,0,.052,.077,.052);
        for(const y of [-.116,-.101,-.044]) band(y,.054,.004,0xd6a05b);
        for(const sign of [-1,1]) {
          part(group,box,0xe4b669,sign*.051,-.078,0,.006,.032,.032).rotation.x=.785;
          part(group,box,0x138c69,sign*.055,-.078,0,.005,.023,.023).rotation.x=.785;
        }
      } else if(hero==='Coda') {
        const first=!rig.getObjectByName('UpperArm'+side);
        const ink=0x152033,orange=0xff770e;
        if(first) {
          part(group,tailored,0x185955,0,-.30,0,.067,.419,.067);
          band(-.23,.068,.004,orange);
          band(-.188,.067,.009,0xd7d6c2);
          band(-.205,.069,.018,0x2a766d);
        }
        part(group,knit,ink,0,-.066,0,.052,.087,.052);
        band(-.103,.054,.009,0x2a766d);
        band(-.034,.053,.006,0x384653);
        band(-.045,.055,.004,orange);
        if(side==='L'){
          const face=new T.Group();group.add(face);
          face.rotation.y=first?-.14:-1.5;
          band(-.136,.065,.051,0x152034);
          for(const [radius,depth,c] of [[.047,.058,ink],[.042,.067,0x52616a],[.038,.073,0x111726],[.033,.078,orange]])
            part(face,circle,c,0,-.136,depth,radius,.012,radius).rotation.x=Math.PI/2;
          for(const x of [-.012,0,.012])part(face,box,ink,x,-.136,.085,.006,x?.027:.038,.003);
        }
        if(side==='R'&&!first) {
          const head=rig.getObjectByName('Head'),ear=new T.Group();
          head.add(ear);cuffs.push(ear);
          ear.position.set(.084,.055,.028);ear.rotation.y=1.82;
          for(const [radius,depth,c] of [[.043,.002,ink],[.038,.009,0x425256],[.035,.013,0x131b23],[.031,.018,orange]])
            part(ear,circle,c,0,0,depth,radius,.009,radius).rotation.x=Math.PI/2;
          for(const x of [-.011,0,.011])part(ear,box,ink,x,0,.023,.006,x?.026:.035,.002);
        }
      } else if(hero==='Amore') {
        const first=!rig.getObjectByName('UpperArm'+side);
        const gold=0xe9ad5b,ink=0x201320,wine=0x790726,red=0xd0103b;
        const metal=m=>{m.material.metalness=.6;m.material.roughness=.28;return m};
        if(first){
          part(group,silk,0xead6cb,0,-.248,0,.074,.19,.074);
          part(group,turnback,0xf6e6d8,0,-.175,0,.078,.077,.078);
          band(-.144,.078,.018,wine);
          for(const y of [-.153,-.135])metal(band(y,.079,.003,gold));
          for(let i=0;i<12;i++){
            let a=Math.PI*i/6;
            const petal=part(group,gem,i%2?gold:wine,.077*Math.sin(a),-.17,.077*Math.cos(a),.008,i%2?.012:.021,.005);
            petal.rotation.y=a;
          }
        }
        band(-.043,.045,.069,ink);
        band(-.047,.047,.036,wine);
        for(const y of [-.066,-.029])metal(band(y,.0476,.0048,gold));
        for(let i=0;i<8;i++){
          let a=Math.PI*i/4+.21;
          const ring=new T.Group();group.add(ring);ring.rotation.y=a;
          const ray=(w,h,d,z,c)=>part(ring,gem,c,0,-.047,z,w,h,d);
          metal(ray(.017,.025,.005,.047,gold));
          metal(ray(.021,.008,.004,.047,gold));
          ray(.011,.018,.005,.049,ink);
          ray(.0087,.014,.007,.052,i%2?red:0xa70630);
        }
      }
      if(hero==='Speare') {
        const first=!rig.getObjectByName('UpperArm'+side);
        if(first) part(group,turnback,0xf8e2c9,0,-.283,0,.065,.093,.065);
        band(-.056,.047,.068,0x201b24);
        band(-.081,.048,.004,0x644139);
        if(side==='L') {
          const gold=0xd7a250;
          band(-.057,.048,.031,gold);
          for(const y of [-.044,-.07]) band(y,.049,.004,0xffcf80);
          const face=new T.Group();group.add(face);
          face.rotation.y=first?-.91:-1.45;
          for(const [r,z,col] of [[.028,.047,gold],[.023,.052,0x10392f]]) {
            part(face,circle,col,0,-.057,z,r,.007,r).rotation.x=Math.PI/2;
          }
          for(const a of [-.95,.91]) part(face,box,0xffdb91,.007*Math.sin(a),-.052,.057,.002,.017,.002).rotation.z=-a;
        }
      } else if(hero==='Scout') {
        const first=!rig.getObjectByName('UpperArm'+side),sign=side==='R'?1:-1;
        // The modelled cuff overlaps both the scanned sleeve and the first-person sleeve.
        if(first) {
          part(group,scoutSleeve,0x30313a,0,-.245,0,.065,.353,.065);
          for(const y of [-.215,-.228]) band(y,.061,.009,0x171b24);
        }
        band(-.066,.051,.068,0x20232c);
        band(-.089,.053,.011,0x393e49);
        band(-.068,.052,.018,0x121720);
        band(-.038,.049,.012,0x515966);
        band(-.022,.045,.031,0x191e26);
        const shield=new T.Group();
        shield.rotation.y=sign*Math.PI*(first ? .32 : .5);group.add(shield);
        const outer=part(shield,scoutPlate,0x159cd1,0,-.148,.050,.043,.124,.013);
        outer.rotation.x=-.088;
        for(const y of [-.119,-.129,-.139]) {
          part(shield,box,0x152635,0,y,.063-(y+.148)*.088,.039,.004,.003);
        }
        const back=new T.Group();wrist.add(back);cuffs.push(back);
        back.position.set(sign*.020,.052,-.002);
        back.rotation.y=sign*Math.PI*(first ? .32 : .5);
        part(back,scoutPlate,0x2e333c,0,0,0,.033,.057,.010);
        for(const x of [-.015,0,.015]) part(back,box,0x111822,x,.007,.010,.009,.023,.005);
        part(back,box,0x81effb,0,-.011,.010,.024,.003,.003);
      } else if(hero==='Dune') {
        const gold=0xe3a240,light=0xffce73,linen=0xe8c596;
        const first=!rig.getObjectByName('UpperArm'+side);
        // A tucked silk sleeve and an engraved cuff, clear of the wrist pivot.
        part(group,silk,linen,0,first?-.306:-.202,0,.083,first?.40:.196,.083);
        band(-.124,.064,.066,0x663713);
        const enamel=band(-.124,.0645,.049,0x32205e);
        enamel.material.name='Dune enamel';
        for(const y of [-.152,-.096])band(y,.066,.010,gold);
        for(const y of [-.144,-.105])band(y,.0655,.0025,light);
        part(group,filigree,gold,0,-.124,0,1,1,1);
        for(const face of [-1,1]) {
          const frame=part(group,box,light,0,-.124,.066*face,.026,.026,.005);
          frame.rotation.z=Math.PI/4;
          part(group,gem,0x14becc,0,-.124,.070*face,.014,.015,.006);
        }
        if(side==='L') {
          for(let i=0;i<5;i++) {
            const strip=band(-.085+.016*i,.049-i*.002,.023,i%2?0xceb190:0xf6dcb8);
            strip.rotation.x=.12*(i%2?1:-1);
            strip.rotation.z=.066;
          }
        } else {
          for(const name of ['thumb03R','ring01R','index01R']) {
            const finger=rig.getObjectByName(name);
            const radius=name==='thumb03R'?.0128:.0119;
            for(const [dy,w,c] of [[0,.009,gold],[-.003,.0018,light],[.003,.0018,light]]) {
              cuffs.push(part(finger,circle,c,0,.012+dy,0,radius+(dy?.0004:0),w,radius+(dy?.0004:0)));
            }
            if(name==='ring01R') cuffs.push(part(finger,gem,0x36dac8,.012,.012,0,.005,.007,.006));
          }
        }
      } else if(hero==='Bastion') {
        const first=!rig.getObjectByName('UpperArm'+side);
        const brass=0xd69632,bevel=0xffce6b,graphite=0x25232c,inset=0x131522;
        const metal=m=>{m.material.metalness=.56;m.material.roughness=.36;return m;};
        if(first) {
          band(-.359,.068,.176,graphite);
          const sleeve=part(group,tailored,0x8a370d,0,-.414,0,.098,.185,.098);
          sleeve.material.name='Bastion plate';
          metal(band(-.337,.086,.014,brass));
          metal(part(group,vambrace,0x4b4b5a,0,-.193,0,.079,.214,.079));
          for(const [y,r,h,c] of [[-.285,.082,.014,graphite],[-.271,.081,.008,brass],
            [-.156,.071,.022,0x686878],[-.165,.072,.004,bevel],[-.103,.065,.009,inset]]) metal(band(y,r,h,c));
          for(let j=0;j<5;j++){
            const plate=new T.Group();plate.rotation.y=(j*4+1)*Math.PI/10;group.add(plate);
            const ridge=metal(part(plate,box,0x555465,0,-.182,.0635,.030,.137,.010));
            ridge.rotation.x=-.068;
            metal(part(plate,box,brass,0,-.20,.071,.021,.034,.005)).rotation.z=Math.PI/4;
          }
        }
        // Keep the same contact surface for both hands and the map projection.
        band(-.063,.057,.107,graphite);
        metal(band(-.075,.060,.062,0x454450));
        for(const y of [-.091,-.047]) metal(band(y,.061,.007,brass));
        band(-.023,.051,.008,inset);
        if(side==='L') {
          metal(part(group,box,brass,0,-.078,.058,.094,.083,.024));
          metal(part(group,box,bevel,0,-.078,.071,.087,.075,.005));
          part(group,box,inset,0,-.078,.074,.080,.069,.006).name='WristProjector';
          part(group,box,0x007d88,0,-.078,.077,.069,.059,.002);
          for(const d of [-1,1]) {
            metal(part(group,box,0x8a531e,.047*d,-.078,.061,.008,.031,.014));
            for(const y of [-.051,-.105]) part(group,box,graphite,.041*d,y,.074,.004,.004,.003);
          }
          for(let i=0;i<4;i++) part(group,box,0x7affed,0,-.06-i*.012,.079,.057-i*.011,.004,.002);
        } else {
          const mark=metal(part(group,box,brass,0,-.073,.062,.034,.034,.007));
          mark.rotation.z=Math.PI/4;
          part(group,box,graphite,0,-.073,.067,.023,.023,.005).rotation.z=Math.PI/4;
        }
      } else if(hero==='Myth') {
        const silver=0xc0c7d6,shadow=0x424357,ink=0x191c2c,amber=0xffbd36;
        const sign=side==='R'?1:-1;
        const alloy=m=>{m.material.metalness=.68;m.material.roughness=.28;return m;};
        // The native scan already includes its headset, ring and wristband.
        if(native) {
          group.scale.setScalar(1/1.82);
        } else {
          // The bracelet sits over the join between the scan and the wrist rig.
          alloy(band(-.069,.038,.035,silver));
          for(const y of [-.083,-.055]) alloy(band(y,.039,.003,shadow));
          alloy(band(-.069,.039,.009,0xbad1df));
          alloy(band(-.043,.034,.006,silver));
          const finger=new T.Group();
          rig.getObjectByName('index01'+side).add(finger);cuffs.push(finger);
          alloy(part(finger,circle,silver,0,.016,0,.0135,.008,.0135));
          alloy(part(finger,circle,shadow,0,.016,0,.0137,.002,.0137));
          const head=rig.getObjectByName('Head');
          if(head && side==='R') {
            // A single padded ear cup. The mic boom follows the cheek.
            const ear=new T.Group();head.add(ear);cuffs.push(ear);
            ear.name='MythHeadset';
            ear.position.set(.083,.017,-.003);
            for(const [x,r,h,c] of [[.004,.043,.028,ink],[.018,.040,.015,shadow],
              [.026,.034,.011,0xbad1df],[.032,.031,.012,0x159cd1],[.039,.022,.005,ink],
              [.042,.011,.003,0x70edff]]) {
              part(ear,circle,c,x,0,0,r,h,r).rotation.z=Math.PI/2;
            }
            const path=[[.008,-.019,-.016],[-.006,-.044,-.033],[-.026,-.061,-.055],[-.055,-.077,-.071]];
            for(let i=1;i<path.length;i++) {
              const a=new T.Vector3(...path[i-1]),b=new T.Vector3(...path[i]);
              const boom=part(ear,circle,ink,...a.clone().lerp(b,.5).toArray(),.0035,a.distanceTo(b)+.002,.0035);
              boom.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.sub(a).normalize());
            }
            const mic=part(ear,circle,shadow,-.057,-.078,-.072,.008,.024,.008);
            mic.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(-1,-.36,-.32).normalize());
          }
        }
        // Powered shell stays clear of the trigger finger and wrist crease.
        const gauntlet=new T.Group(),palm=new T.Group();
        group.add(gauntlet);wrist.add(palm);cuffs.push(palm);
        gauntlet.name='MythGauntlet'+side;
        if(native) {
          palm.scale.setScalar(1/1.82);
          palm.rotation.y=-sign*1.04;
        }
        part(gauntlet,circle,ink,0,-.097,0,.054,.152,.054);
        for(const y of [-.163,-.033]) {
          alloy(part(gauntlet,circle,shadow,0,y,0,.059,.023,.059));
          part(gauntlet,circle,amber,0,y,0,.060,.006,.060);
        }
        for(let i=0;i<6;i++) {
          const section=new T.Group();section.rotation.y=Math.PI*i/3;gauntlet.add(section);
          alloy(part(section,box,shadow,0,-.097,.054,.044,.093,.010));
          part(section,box,ink,0,-.097,.060,.025,.079,.005);
          for(const s of [-1,1]) {
            part(section,box,amber,.006*s,-.093,.064,.006,.045,.004).rotation.z=-s*.32;
          }
        }
        part(palm,circle,ink,0,.045,0,.030,.084,.048);
        alloy(part(palm,box,shadow,sign*.026,.054,0,.012,.058,.068));
        part(palm,box,amber,sign*.033,.054,0,.004,.032,.032).rotation.x=Math.PI/4;
        part(palm,box,ink,sign*.036,.054,0,.005,.021,.021).rotation.x=Math.PI/4;
        part(palm,box,0xffee91,sign*.039,.054,0,.003,.012,.012).rotation.x=Math.PI/4;
        gauntlet.visible=palm.visible=false;
        rig.userData.power.push(gauntlet,palm);
      } else if(hero==='Suture') {
        const first=!rig.getObjectByName('UpperArm'+side);
        const hem=part(group,silk,0x64118e,0,first?-.307:-.192,0,.078,first?.337:.108,.078);
        hem.material.name='Suture cloth';
        hem.material.roughness=.83;
        part(group,knit,0x211c2e,0,-.131,0,.052,.066,.052);
        band(-.103,.051,.006,0x16172c);
        band(-.112,.053,.004,0xea22b0);
        band(-.151,.054,.006,0x171629);
        // Enamel badge on the two outer faces of the cuff.
        for(const d of [-1,1]) {
          const edge=part(group,box,0xbebbd8,0,-.132,.052*d,.023,.023,.004);
          edge.rotation.z=Math.PI/4;
          const inlay=part(group,box,0x8631e3,0,-.132,.054*d,.017,.017,.003);
          inlay.rotation.z=Math.PI/4;
          const core=part(group,box,0xf3e8ff,0,-.132,.056*d,.008,.008,.002);
          core.rotation.z=Math.PI/4;
        }
        if(first) {
          for(const y of [-.281,-.338]) band(y,.082,y===-.281?.015:.032,0xe61bb5);
        }
      } else if(hero==='Miro') {
        const gold=0xe4a443;
        const coat=(geo,y,r,h)=>{
          const m=part(group,geo,0x20458c,0,y,0,r,h,r);
          m.material.name='Miro cloth';
          m.material.roughness=.81;
          m.material.metalness=0;
        };
        const fps=!rig.getObjectByName('UpperArm'+side);
        // Extend past the near plane during wide-FOV rifle poses.
        if(fps) coat(tailored,-.312,.069,.46);
        else coat(tailored,-.186,.064,.228);
        coat(turnback,-.076,.061,.096);
        band(-.117,.0615,.014,gold);
        band(-.035,.059,.013,gold);
        band(-.023,.038,.009,0x252131);
        band(-.105,.0595,.002,0x142542);
        band(-.046,.058,.002,0x142542);
        band(-.113,.062,.0016,0xffdb85);
        band(-.034,.0594,.0014,0xffdb85);
        // Mirrored enamel clasps on opposite faces of each cuff.
        for(const d of [-1,1]) {
          part(group,box,0x201e2b,0,-.079,d*.059,.028,.036,.004);
          part(group,box,steel,0,-.078,d*.062,.023,.031,.004);
          const pin=part(group,box,0x86725b,0,-.078,d*.0645,.012,.012,.002);
          pin.rotation.z=Math.PI/4;
          const inset=part(group,box,gold,0,-.078,d*.066,.008,.008,.002);
          inset.rotation.z=Math.PI/4;
        }
      }
    }
    if(!rig.userData.skin) {
      const skins=[];
      rig.traverse(m=>{if(['Skin','Natural nail'].includes(m.material?.name)) {
        const old=m.material;
        m.material=old.clone();
        m.material.onBeforeCompile=old.onBeforeCompile;
        m.material.customProgramCacheKey=old.customProgramCacheKey;
        skins.push([m.material,old.color]);
      }});
      rig.userData.skin=skins;
    }
    for(const [m,color] of rig.userData.skin) {
      m.color.copy(color);
      if(hero==='Suture') m.color.setHex(m.name==='Skin'?0xd28c69:0xe6ac99);
      if(hero==='Dune') m.color.setHex(m.name==='Skin'?0xad603e:0xd79173);
      if(hero==='Amore') m.color.setHex(0xf3c6b3);
      if(hero==='Speare') m.color.setHex(m.name==='Skin'?0xc17c55:0xdf9767);
      if(hero==='Myth') m.color.setHex(m.name==='Skin'?0xd99069:0xedb09a);
      if(hero==='Bastion') m.color.setHex(m.name==='Skin'?0x9c5637:0xb87657);
    }
  }
  const style=['Vitra','Coda','Scout','Miro','Dune','Bastion','Speare','Amore'].includes(hero)?hero:null;
  if(style && rig.userData.gloved!==style) setGloves(rig,style);
  rig.userData.gloved=style;
}

// Build the glove in the bind pose. The original skin weights stay intact,
// including Scout's uncovered thumb and middle finger. Cache each style
// separately so spectating another player never bakes one glove over another.
const gloves=new WeakMap();
// Imported rigs may interleave joint indices, weights and positions.
function component(attr,i,j) {
  return j===0 ? attr.getX(i) : j===1 ? attr.getY(i) : j===2 ? attr.getZ(i) : attr.getW(i);
}
export function gloveWeight(name) {
  return /^(thumb|middle)0[123][LR]$/.test(name)?0:1;
}
function setGloves(rig,style) {
  rig.traverse(m=>{
    if(!m.isSkinnedMesh || !['Skin','Natural nail'].includes(m.material.name)) return;
    let pair=gloves.get(m);
    if(!style) {
      if(pair) Object.assign(m,pair.bare);
      return;
    }
    if(!pair?.[style]) {
      const geometry=m.geometry.clone();
      const {position,normal,skinWeight,skinIndex}=geometry.attributes;
      const names=m.skeleton.bones.map(b=>b.name);
      const index=skinIndex.getX(0);
      const side=names[index].slice(-1);
      const wi=names.indexOf('wrist'+side),fi=names.indexOf('forearm'+side);
      if(wi<0 || fi<0) return;
      if(style==='Dune' && side!=='L') return;
      const local=m.skeleton.boneInverses[fi];
      const end=new T.Vector3().setFromMatrixPosition(m.skeleton.boneInverses[wi].clone().invert()).applyMatrix4(local);
      const length=end.length();
      end.normalize();
      const tint=new T.BufferAttribute(new Float32Array(position.count*3),3);
      const v=new T.Vector3(),n=new T.Vector3(),vColor=new T.Color(),base=new T.Color();
      const textile=new T.Color(0x253443),leather=new T.Color(0x16232e),seam=new T.Color(0x486071);
      const leatherBase=new T.Color(0x322d40),pad=new T.Color(0x211d2c),edge=new T.Color(0x49435a);
      for(let i=0;i<position.count;i++) {
        const d=v.fromBufferAttribute(position,i).applyMatrix4(local).dot(end)-length;
        let cover=0,main='',weight=0;
        for(let j=0;j<4;j++) {
          const w=component(skinWeight,i,j),joint=names[component(skinIndex,i,j)];
          cover+=gloveWeight(joint)*w;
          if(w>weight) {main=joint;weight=w;}
        }
        let color=base.copy(m.material.color);
        if(geometry.attributes.color) color.multiply(vColor.fromBufferAttribute(geometry.attributes.color,i));
        if(style==='Vitra') {
          const digit=/^(thumb|index|middle|ring|little)/.test(main);
          color=base.setHex(d<-.054?0xf2e1c8:d<-.048||d>-.015&&d<-.01?0xe8b365:
            digit && /0[23]/.test(main)?0xe2a27d:digit?0x132a25:0x07533e).multiplyScalar(.76+.24*weight);
          v.fromBufferAttribute(position,i).addScaledVector(n.fromBufferAttribute(normal,i),digit?.0009:d<-.048?.003:.0015);
          position.setXYZ(i,v.x,v.y,v.z);
        } else if(style==='Coda') {
          const digit=/^(thumb|index|middle|ring|little)/.test(main);
          const tip=digit && /03/.test(main);
          color=base.setHex(tip?0xf97914:digit?0x1a2233:0x212e40);
          color.multiplyScalar(.65+.35*weight);
          if(d<-.01 && d>-.018) color.setHex(0x0b1426);
          v.fromBufferAttribute(position,i).addScaledVector(n.fromBufferAttribute(normal,i),digit?.0011:.0018);
          position.setXYZ(i,v.x,v.y,v.z);
        } else if(style==='Amore') {
          if(d>-.062 || main!=='forearm'+side) {
            const tip=/03/.test(main);
            color=base.setHex(tip?0x3e2636:d>-.03?0x271d28:0x391d29).multiplyScalar(.67+.33*weight);
            if(d<-.011&&d>-.016)color.setHex(0x77122e);
            if(tip&&m.material.name!=='Skin')color.setHex(0x671124);
            v.fromBufferAttribute(position,i).addScaledVector(n.fromBufferAttribute(normal,i),.001);
            position.setXYZ(i,v.x,v.y,v.z);
          }
        } else if(style==='Speare') {
          if(d>-.065 || main!=='forearm'+side) {
            color=base.setHex(d>-.01?0x241c22:0x33262a).multiplyScalar(.76+.27*weight);
            v.fromBufferAttribute(position,i).addScaledVector(n.fromBufferAttribute(normal,i),.0013);
            position.setXYZ(i,v.x,v.y,v.z);
          }
        } else if(style==='Bastion') {
          const exposed=/^(thumb|index)03/.test(main);
          if(!exposed) {
            const finger=/^(thumb|index|middle|ring|little)0/.test(main);
            color=base.setHex(finger?0x22212b:0x34333e);
            if(d<.002 && d>-.015) color.setHex(0x181820);
            if(finger) color.lerp(edge,.65*(1-weight));
            if(geometry.attributes.color) color.multiplyScalar(.65+.36*vColor.r);
            v.fromBufferAttribute(position,i).addScaledVector(n.fromBufferAttribute(normal,i),finger?.0011:.0019);
            position.setXYZ(i,v.x,v.y,v.z);
          }
        } else if(style==='Dune') {
          // The wrap bends with the palm and thumb. Finger joints stay bare.
          v.fromBufferAttribute(position,i).applyMatrix4(m.skeleton.boneInverses[wi]);
          const across=v.z+.36*v.x;
          const line=v.y+across*(v.y<.043?.31:-.28);
          const edgeDistance=Math.abs(line/.019-Math.round(line/.019));
          const finger=/^(index|middle|ring|little)0|^thumb0[23]/.test(main);
          if(!finger && d>-.11 && v.y<.087) {
            const seam=T.MathUtils.smoothstep(edgeDistance,0,.20);
            color=base.setHex(0xffe3be).multiplyScalar(.51+.43*seam);
            v.fromBufferAttribute(position,i).addScaledVector(n.fromBufferAttribute(normal,i),.0015+.001*seam);
            position.setXYZ(i,v.x,v.y,v.z);
          }
        } else if(style==='Miro') {
          const digit=/^(index|middle|ring|little|thumb)/.test(main);
          color=base.copy(digit?pad:leatherBase);
          if(!digit && d<.006 && d>-.017) color.copy(edge);
          if(digit) color.lerp(edge,.58*(1-weight));
          if(geometry.attributes.color) color.multiplyScalar(.71+.34*vColor.r);
          v.fromBufferAttribute(position,i).addScaledVector(n.fromBufferAttribute(normal,i),.0011);
          position.setXYZ(i,v.x,v.y,v.z);
        } else if(cover>.5) {
          color=base.copy(/^(index|ring|little)/.test(main)?leather:d<.01?seam:textile);
          if(d<-.014) color.setHex(0x242630);
          if(d>0) color.multiplyScalar(.8+.22*weight);
          if(geometry.attributes.color) color.multiplyScalar(.72+.28*vColor.r);
          v.fromBufferAttribute(position,i).addScaledVector(n.fromBufferAttribute(normal,i),.00155);
          position.setXYZ(i,v.x,v.y,v.z);
        }
        tint.setXYZ(i,color.r,color.g,color.b);
      }
      geometry.setAttribute('color',tint);
      const material=m.material.clone();
      material.onBeforeCompile=m.material.onBeforeCompile;
      material.customProgramCacheKey=m.material.customProgramCacheKey;
      material.vertexColors=true;material.color.setHex(0xffffff);
      if(style==='Miro'||style==='Bastion') {material.roughness=.54;material.metalness=.035;}
      pair??={bare:{geometry:m.geometry,material:m.material}};
      pair[style]={geometry,material};
      gloves.set(m,pair);
    }
    Object.assign(m,pair[style]);
  });
}
