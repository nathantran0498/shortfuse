import * as T from '../../vendor/three.module.min.js';
import {workshop} from './breach-geometry.js';
import {yard} from './breach-layout.js';

export const transitLength=50.4;

// The last playable bay ends at z=-88. The bore continues behind it, including
// sleepers and the two service walks, so the exit dolly sees the same parallax.
export function transit(root,mats){
  const bore=new T.Group();
  bore.name='TRANSIT / north bore';bore.position.set(0,yard,-74);root.add(bore);
  const lining={};
  // Bake the lamps into the lining. Exterior fog must not brighten the far end.
  for(const key of ['cement','steel','grip','lit','flat','pool']){
    const mat=lining[key]=new T.MeshBasicMaterial({vertexColors:true,map:mats[key].map,fog:false,toneMapped:false});
    mat.name='TRANSIT / '+key;
    if(key==='pool')Object.assign(mat,{transparent:true,blending:T.AdditiveBlending,depthWrite:false});
  }
  const {box:b,patch,finish,decal}=workshop(bore,lining);
  const light=0xffce89,ivory=0xdceaf1,iron=0x405465,lip=0x93aec3,tar=0x192839;
  const bays=14,length=transitLength,pitch=length/bays;
  // Elliptical crown, formed concrete between pairs of flanged steel ribs.
  function arch(z,depth,inset,thickness,tint,material){
    const rx=4.55-inset,ry=2.31-inset,spring=3.18;
    for(const s of [-1,1])b(s*rx,spring/2,z,thickness,spring+.04,depth,tint,material);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/12,q=(i+1)*Math.PI/12,
        x=rx*Math.cos(a),y=ry*Math.sin(a),dx=rx*Math.cos(q)-x,dy=ry*Math.sin(q)-y;
      b(x+dx*.5,spring+y+dy*.5,z,Math.hypot(dx,dy)+thickness*.43,thickness,depth,tint,material,0,Math.atan2(dy,dx));
    }
  }
  for(let i=0;i<bays;i++){
    const z=-(i+.5)*pitch;
    arch(z,pitch+.01,-.075,.24,0x9aabb9,'cement');
    arch(z,.38,.14,.29,iron,'steel');
    for(const k of [-1,1])arch(z+k*.177,.06,.286,.06,lip,'steel');
    b(0,-.146,z,9.54,.31,pitch+.005,0x646974,'cement');
    // Suspended trough and hooded sodium fixtures.
    b(0,5.01,z,1.46,.15,pitch,tar);
    b(0,4.87,z,1.19,.19,.66,iron);
    b(0,4.78,z,1.03,.07,.55,light,'lit');
    b(0,4.813,z+.287,1.03,.088,.03,light,'lit');
    decal(0,4.75,z+.32,3.6,2.4,0x854a22,'pool');
    patch(0,.036,z,5.3,4.8,0x70452b,'pool');
    for(const s of [-1,1]){
      b(s*.665,4.93,z,.055,.14,pitch,lip);
      b(s*3.59,.134,z,1.61,.26,pitch-.015,0x9aa9b1,'grip');
      b(s*2.84,.196,z,.097,.19,pitch,0xe49638);
      b(s*4.07,.65,z,.31,.85,pitch,iron);
      b(s*3.9,.91,z,.052,.115,pitch,0xe08c36);
      for(let k=0;k<3;k++)b(s*4.04,2.93+k*.164,z,.138,.123,pitch,k===1?0xad5023:lip);
      b(s*3.99,3.08,z,.21,.61,.15,tar);
      b(s*4.065,1.89,z,.42,1.08,.48,tar);
      b(s*3.84,1.92,z,.07,.77,.13,light,'lit');
      b(s*3.94,1.92,z+.257,.16,.77,.038,light,'lit');
      decal(s*3.89,1.92,z+.29,1.8,2.43,0xa25426,'pool');
      patch(s*3.7,.271,z,2.85,3.4,0x884019,'pool');
      b(s*4.175,2.61,z,.078,.092,pitch,0xf49239);
      // Narrow strip of reflected lamplight on each running surface.
      b(s*1.55,.109,z,.1,.14,pitch,iron);
      b(s*1.55,.187,z,.15,.048,pitch,lip);
      b(s*1.506,.213,z,.046,.008,pitch,ivory);
      for(let k=0;k<5;k++){
        const zz=z+(k-2)*.72;
        if(s===1)b(0,.057,zz,4.42,.078,.258,0x4c535b);
        b(1.55*s,.102,zz,.425,.047,.184,iron);
        if(i<7)for(const j of [-1,1])b(1.55*s+.143*j,.136,zz,.065,.054,.076,lip);
      }
      if(!(i%2)){
        b(3.96*s,.65,z,.18,.67,.09,tar);
        b(3.87*s,.65,z,.04,.29,.06,0x8be2ff,'lit');
      }
    }
  }
  b(0,2.7,-length,10,5.9,.2,0x000000,'flat');
  finish();
  for(const mesh of bore.children){
    const {position:p,color:c,normal:n}=mesh.geometry.attributes;
    const lightSource=mesh.material===lining.lit||mesh.material===lining.pool;
    mesh.castShadow=false;mesh.receiveShadow=false;
    for(let j=0;j<p.count;j++){
      const d=-p.getZ(j),x=Math.abs(p.getX(j)),y=p.getY(j);
      const falloff=1-T.MathUtils.smoothstep(d,3,44);
      const fade=falloff**3*Math.exp(-.05*Math.max(0,d-5));
      const cool=.36+.54*Math.max(0,n.getY(j))+.39*Math.max(0,n.getZ(j));
      const bay=Math.sin(d*Math.PI/pitch)**4;
      const ambient=(.21+.38*Math.exp(-d*.28))*cool;
      const amber=bay*(.12+.54*Math.max(0,1-Math.abs(y-1.92)*.65)*Math.max(0,x-2)*.5);
      const k=lightSource?fade:fade*(1-.39*Math.max(0,Math.sin(d*Math.PI/pitch)**2-.62));
      c.setXYZ(j,c.getX(j)*k*(lightSource?1:.64*ambient+amber),
        c.getY(j)*k*(lightSource?1:.87*ambient+.47*amber),
        c.getZ(j)*k*(lightSource?1:1.25*ambient+.17*amber));
    }
  }
  return bore;
}
