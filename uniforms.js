import * as T from './vendor/three.module.min.js';
import {finish} from './finishes.js';
import {recolor} from './scout.js?v=parity1';

// Outfits use the same joint order as Scout. One skeleton drives the entire
// outfit, both hands, the original hit reactions and all the weapon clips.
export function dress(rig,outfits,hero,team) {
  const torso=rig.getObjectByName('Scout');
  if(torso) {
    rig.userData.outfit?.removeFromParent();
    torso.visible=hero==='Scout';
    if(!torso.visible) {
      let base;
      torso.traverse(m=>{if(m.isSkinnedMesh) base=m;});
      const body=outfits.getObjectByName(hero).clone();
      body.traverse(m=>{
        if(!m.isSkinnedMesh) return;
        m.bind(base.skeleton,base.bindMatrix);
        m.frustumCulled=false;
        if(m.material.name==='Team') {
          const original=m.material;
          m.material=original.clone();
          m.material.onBeforeCompile=original.onBeforeCompile;
          m.material.customProgramCacheKey=original.customProgramCacheKey;
        }
      });
      rig.userData.outfit=body;
      rig.add(body);
    }
  }
  sleeves(rig,hero,team);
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
const fabric=new Map();
export function sleeves(rig,hero,team) {
  if(rig.userData.sleeve!==hero) {
    if(rig.userData.sleeve==='Scout') scoutGloves(rig,false);
    rig.userData.sleeve=hero;
    rig.userData.cuffs?.forEach(m=>m.removeFromParent());
    const cuffs=rig.userData.cuffs=[];
    rig.userData.power=[];
    for(const side of ['L','R']) {
      const fore=rig.getObjectByName('forearm'+side);
      const wrist=rig.getObjectByName('wrist'+side);
      const group=new T.Group();
      group.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),wrist.position.clone().normalize());
      group.position.copy(wrist.position);
      fore.add(group);cuffs.push(group);
      function part(parent,geo,color,x,y,z,w,h,d) {
        if(!fabric.has(color)) fabric.set(color,new T.MeshStandardMaterial({color:color==='Team'?0xffffff:color,
          metalness:color===steel?.6:.17,roughness:.42}));
        const material=fabric.get(color);
        material.name=color===steel?'Silver':color==='Team'?'Team':'Rubber';
        finish(material);
        const m=new T.Mesh(geo,material);
        if(color==='Team') {m.material=material.clone();m.material.onBeforeCompile=material.onBeforeCompile;m.material.customProgramCacheKey=material.customProgramCacheKey;}
        m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m;
      }
      const band=(y,r,h,c)=>part(group,circle,c,0,y,0,r,h,r);
      if(hero==='Scout') {
        band(-.019,.047,.043,dark);
        band(-.033,.048,.006,'Team');
        band(-.007,.048,.004,0x657887);
        const back=new T.Group(),sign=side==='R'?1:-1;
        wrist.add(back);cuffs.push(back);
        back.position.set(sign*.018,.063,-.007);
        back.rotation.z=sign*-.04;
        part(back,box,0x334754,0,0,0,.012,.05,.059);
        for(const z of [-.016,0,.016]) part(back,box,0x121f2c,sign*.006,.008,z,.007,.02,.011);
        for(const z of [-.007,.007]) part(back,box,0x70eddf,sign*.007,-.011,z,.005,.005,.018);
      } else if(hero==='Dune') {
        const gold=0xf2af48,blue=0x231d40,linen=0xf4dcb9;
        part(group,cloth,blue,0,-.173,0,.069,.228,.069);
        band(-.12,.068,.047,'Team');
        for(const y of [-.148,-.088]) band(y,.069,.009,gold);
        if(side==='L') {
          for(let i=0;i<5;i++) {
            const strip=band(-.079+.017*i,.053-i*.0018,.025,i%2?0xd8b991:linen);
            strip.rotation.x=.11*(i%2?1:-1);
          }
          // Elliptical wraps follow the wrist, leaving the articulated fingers clear.
          for(let i=0;i<5;i++) {
            const strip=part(wrist,circle,i%2?0xe1be94:linen,0,.006+i*.017,0,.034-i*.001,.024,.039+i*.002);
            strip.rotation.x=i%2?.11:-.13;
            cuffs.push(strip);
          }
        } else {
          band(-.046,.052,.05,blue);
          band(-.028,.053,.008,gold);
          for(const name of ['ring01R','index01R']) {
            const finger=rig.getObjectByName(name);
            const ring=part(finger,circle,gold,0,.014,0,.0125,.008,.0125);
            cuffs.push(ring);
            if(name==='ring01R') cuffs.push(part(finger,box,0x31ebd7,.012,.014,0,.005,.009,.008));
          }
        }
      } else if(hero==='Bastion') {
        band(-.16,.064,.235,0x455668);
        for(let i=0;i<4;i++) band(-.14-.042*i,.068+i*.002,.032,i===2?'Team':steel);
        band(-.067,.061,.089,dark);
        band(-.027,.062,.01,steel);
        if(side==='L') {
          part(group,box,steel,0,-.078,.059,.095,.084,.024);
          part(group,box,dark,0,-.078,.074,.084,.074,.01).name='WristProjector';
          for(let i=0;i<4;i++) part(group,box,0x58ffdf,0,-.056-i*.014,.08,.059-i*.009,.005,.003);
        }
      } else if(hero==='Myth') {
        for(const y of [-.032,-.047,-.076]) band(y,.036-.095*y,.007,steel);
        const finger=new T.Group();rig.getObjectByName('ring01'+side).add(finger);cuffs.push(finger);
        part(finger,circle,steel,0,.013,0,.012,.008,.012);
        const gauntlet=new T.Group();
        group.add(gauntlet);
        part(gauntlet,circle,dark,0,-.088,0,.059,.145,.059);
        for(let i=0;i<4;i++) part(gauntlet,circle,i===3?'Team':0xffb91b,0,-.029-i*.034,0,.062,.015,.062);
        const palm=new T.Group();wrist.add(palm);cuffs.push(palm);
        part(palm,box,dark,0,.05,0,.056,.088,.09);
        part(palm,box,0xffbf2e,side==='R'?.029:-.029,.048,0,.006,.061,.069);
        gauntlet.visible=palm.visible=false;
        rig.userData.power.push(gauntlet,palm);
      } else if(hero==='Suture') {
        part(group,cloth,'Team',0,-.16,0,.068,.245,.068);
        band(-.047,.055,.07,0x20253d);
        band(-.022,.056,.005,steel);
        band(-.066,.059,.009,0xbb83ff);
        band(-.089,.069,.009,0x20253d);
      } else if(hero==='Miro') {
        part(group,cloth,'Team',0,-.16,0,.068,.245,.068);
        band(-.053,.058,.051,0xffedd6);band(-.035,.058,.004,0xe1ba87);
        band(-.104,.069,.026,0x51352b);band(-.093,.07,.005,0xffbe5b);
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
      if(hero==='Dune') m.color.setHex(m.name==='Skin'?0xad603e:0xd79173);
      if(hero==='Bastion') m.color.setHex(m.name==='Skin'?0x9c5637:0xb87657);
    }
  }
  if(hero==='Scout' && !rig.userData.gloved) scoutGloves(rig,true);
  rig.userData.gloved=hero==='Scout';
  recolor(rig,team);
}

// Build the glove in the bind pose. The original skin weights stay intact,
// including every joint in the exposed thumb and middle finger.
const gloves=new WeakMap();
export function gloveWeight(name) {
  return /^(thumb|middle)0[123][LR]$/.test(name)?0:1;
}
function scoutGloves(rig,on) {
  rig.traverse(m=>{
    if(!m.isSkinnedMesh || !['Skin','Natural nail'].includes(m.material.name)) return;
    let pair=gloves.get(m);
    if(!pair && !on) return;
    if(!pair) {
      const geometry=m.geometry.clone();
      const {position,normal,skinWeight,skinIndex}=geometry.attributes;
      const names=m.skeleton.bones.map(b=>b.name);
      const index=skinIndex.getX(0);
      const side=names[index].slice(-1);
      const wi=names.indexOf('wrist'+side),fi=names.indexOf('forearm'+side);
      if(wi<0 || fi<0) return;
      const local=m.skeleton.boneInverses[fi];
      const end=new T.Vector3().setFromMatrixPosition(m.skeleton.boneInverses[wi].clone().invert()).applyMatrix4(local);
      const length=end.length();
      end.normalize();
      const tint=new T.BufferAttribute(new Float32Array(position.count*3),3);
      const v=new T.Vector3(),n=new T.Vector3(),vColor=new T.Color(),base=new T.Color();
      const textile=new T.Color(0x253443),leather=new T.Color(0x16232e),seam=new T.Color(0x486071);
      for(let i=0;i<position.count;i++) {
        const d=v.fromBufferAttribute(position,i).applyMatrix4(local).dot(end)-length;
        let cover=0,main='',weight=0;
        for(let j=0;j<4;j++) {
          const w=skinWeight.array[i*4+j],joint=names[skinIndex.array[i*4+j]];
          cover+=gloveWeight(joint)*w;
          if(w>weight) {main=joint;weight=w;}
        }
        let color=base.copy(m.material.color);
        if(geometry.attributes.color) color.multiply(vColor.fromBufferAttribute(geometry.attributes.color,i));
        if(d>-.032 && cover>.5) {
          color=/^(index|ring|little)/.test(main)?leather:d<.01?seam:textile;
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
      pair={bare:{geometry:m.geometry,material:m.material},gloved:{geometry,material}};
      gloves.set(m,pair);
    }
    Object.assign(m,on?pair.gloved:pair.bare);
  });
}
