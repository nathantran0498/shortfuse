import * as T from '../../vendor/three.module.min.js';

const {sin,cos,PI}=Math;
const steps=(n,a=0,b=1)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);

// Sew each material into a single indexed mesh. Only positions and normals
// change in the wind, so the weave and stitched borders follow the threads.
function cloth(scene,name,material){
  const colors=[],texels=[],indices=[],pieces=[];
  function piece(us,vs,paint,move){
    const start=colors.length/3,n=us.length;
    for(const [j,v] of vs.entries())for(const [i,u] of us.entries()){
      const [color,s,t]=paint(u,v);
      colors.push(color.r,color.g,color.b);
      texels.push(s,t);
      const p=start+j*n+i;
      if(i&&j)indices.push(p-n-1,p-1,p,p,p-n,p-n-1);
    }
    // Local warp/weft tangents avoid accumulating normals over every triangle.
    pieces.push((pos,normals,t)=>{
      move(pos,t,start,n,us,vs);
      const p=pos.array,out=normals.array;
      for(let j=0;j<vs.length;j++)for(let i=0;i<n;i++){
        const k=start+j*n+i;
        const a=3*(i?k-1:k),b=3*(i===n-1?k:k+1);
        const c=3*(j?k-n:k),d=3*(j===vs.length-1?k:k+n);
        const rx=p[b]-p[a],ry=p[b+1]-p[a+1],rz=p[b+2]-p[a+2];
        const cx=p[d]-p[c],cy=p[d+1]-p[c+1],cz=p[d+2]-p[c+2];
        const x=cy*rz-cz*ry,y=cz*rx-cx*rz,z=cx*ry-cy*rx;
        const scale=1/(Math.sqrt(x*x+y*y+z*z)||1);
        out[3*k]=x*scale;out[3*k+1]=y*scale;out[3*k+2]=z*scale;
      }
    });
  }
  function finish(){
    const geo=new T.BufferGeometry();
    const pos=new T.BufferAttribute(new Float32Array(colors.length),3).setUsage(T.DynamicDrawUsage);
    geo.setAttribute('position',pos);
    geo.setAttribute('normal',new T.BufferAttribute(new Float32Array(colors.length),3).setUsage(T.DynamicDrawUsage));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(texels,2));
    geo.setIndex(indices);
    const mesh=new T.Mesh(geo,new T.MeshPhongMaterial({side:T.DoubleSide,vertexColors:true,...material}));
    mesh.name=name;mesh.raycast=()=>{};mesh.userData.skipMirror=true;scene.add(mesh);
    function update(t){
      for(const move of pieces)move(pos,geo.attributes.normal,t);
      pos.needsUpdate=geo.attributes.normal.needsUpdate=true;
    }
    update(0);
    geo.computeBoundingBox();geo.boundingBox.expandByScalar(1.6);
    geo.boundingSphere=geo.boundingBox.getBoundingSphere(new T.Sphere());
    let previous=-Infinity;
    return (t,frustum,eye)=>{
      if(frustum&&!frustum.intersectsBox(geo.boundingBox)){
        previous=-Infinity;
        return false;
      }
      // Keep nearby fabric smooth. Distant scenery can reuse its buffers.
      const distance=eye?geo.boundingBox.distanceToPoint(eye):0;
      const hz=distance>24?15:distance>12?30:60;
      if(t<previous||t-previous>=1/hz-.001){previous=t;update(t);}
      return true;
    };
  }
  return {piece,finish};
}

export function hangFabrics(scene,maps,{cord,detail,pole}){
  const silk=cloth(scene,'QuartersSilk',{
    map:maps.loom,normalMap:maps['loom-n'],normalScale:new T.Vector2(.37,.37),
    shininess:23,specular:0x8b7054,emissive:0x5e260d,emissiveIntensity:.28
  });
  const brass=0xbf8b4b,frame=0x514434;
  const x=30.94,y=7.27,width=1.84;
  const us=[0,.01,.015,.021,...steps(30,.029,.971),.979,.985,.99,1];
  const vs=[0,.013,...steps(23,.021,.866),.878,.884,.89,.90,.93,.938,.944,.95,.982,.986,.995,1];
  // Separate the row and column phases with the angle addition formulas.
  // Each moving wave then needs one sine/cosine pair per column, not per vertex.
  const waveSin=vs.map(v=>sin(2.45*v)),waveCos=vs.map(v=>cos(2.45*v));
  const foldSin=vs.map(v=>sin(2.45*v*.26)),foldCos=vs.map(v=>cos(2.45*v*.26));
  const curlSin=vs.map(v=>sin(2.45*v*1.84)),curlCos=vs.map(v=>cos(2.45*v*1.84));
  const rippleSin=vs.map(v=>.24*v*v*sin(8.3*v)),rippleCos=vs.map(v=>.24*v*v*cos(8.3*v));
  const edge=vs.map(v=>.48*Math.exp(-v*7)+.049);
  const pleats=us.map(u=>vs.map(v=>.52*cos(PI*u*2*4.4-2.3*v)));
  const sway=new Float64Array(vs.length),gust=new Float64Array(vs.length);
  const lengths=[2.87,3.23,2.78,3.15,3.04];
  const dyes=[0xff4631,0xcb1818,0xffdc8f,0xee331d,0xffba58];
  for(const [k,drop] of lengths.entries()){
    const z=15.93+k*1.98,dip=.31+.06*(k%3);
    cord([x,y,z],[x,y,z+width],dip,.029,frame);
    for(const end of [z,z+width]){
      const wall=end<17?32:33;
      detail(frame,(x+wall)/2,y+.018,end,wall-x+.08,.057,.061);
      cord([wall,y+.61,end],[x,y+.018,end],0,.022,frame);
      pole(brass,x,y,end,.085,.119,.085);
    }
    silk.piece(us,vs,(u,v)=>{
      const edge=Math.min(u,1-u);
      const piping=edge<=.011||v>=.986||(v>=.884&&v<=.89)||(v>=.938&&v<=.944);
      const band=(edge>.014&&edge<.022)||(v>=.90&&v<=.93);
      const tint=piping?0xffe292:band?(k===2||k===4?0xb5491f:0xf8af4f):dyes[k];
      const shade=.98+.39*v+.22*sin(PI*u);
      return [new T.Color(tint).multiplyScalar(shade),u*1.42,v*drop*.77];
    },(pos,t,start,n,cols,rows)=>{
      // Gusts arrive along the street, then propagate from the line to the hem.
      // Integrate unit tangents down each warp to preserve its hanging length.
      const time=t*1.52-k*.71;
      for(let j=1;j<rows.length;j++){
        sway[j]=.034*sin(1.62*t-2.4*rows[j]);
        gust[j]=.29+.094*sin(time*.47-1.55*rows[j]);
      }
      for(let i=0;i<n;i++){
        const u=cols[i],phase=PI*u*2;
        const wave=time-.6*u,fold=phase*2.54+wave*.26+.3*sin(time)+.77*k,tip=time*2.17+phase*.74;
        const sw=sin(wave),cw=cos(wave),sf=sin(fold),cf=cos(fold),skew=.016*sin(phase);
        const sc=sin(wave*1.84),cc=cos(wave*1.84),sr=sin(tip),cr=cos(tip);
        let px=x,py=y-4*dip*u*(1-u),pz=z+width*u;
        pos.setXYZ(start+i,px,py,pz);
        for(let j=1;j<rows.length;j++){
          const v=rows[j],ds=drop*(v-rows[j-1]);
          const crease=sf*foldCos[j]-cf*foldSin[j]+pleats[i][j];
          const billow=gust[j]+.16*(sw*waveCos[j]-cw*waveSin[j])+.06*(cc*curlCos[j]+sc*curlSin[j]);
          const ripple=sr*rippleCos[j]-cr*rippleSin[j];
          const dx=T.MathUtils.clamp(billow+edge[j]*crease+ripple,-.34,.70);
          const dz=sway[j]+skew*(cw*waveCos[j]+sw*waveSin[j]);
          px-=ds*dx;py-=ds*Math.sqrt(1-dx*dx-dz*dz);pz+=ds*dz;
          pos.setXYZ(start+j*n+i,px,py,pz);
        }
      }
    });
  }
  const canvas=cloth(scene,'QuartersCanvas',{
    map:maps.canvas,shininess:5,specular:0x24221d,emissive:0x17202b,emissiveIntensity:.45
  });
  function awning(cx,back,top,span,fall,depth,stripes){
    const front=back-depth,bar=top-fall;
    for(const s of [-1,1]){
      const side=cx+s*(span*.5-.078);
      cord([side,top-.59,back],[side,bar-.043,front+.038],0,.029,frame);
      cord([side,top-.044,back],[side,bar-.044,front+.023],0,.042,frame);
    }
    for(const [z,h] of [[back,top],[front+.027,bar-.033]])
      detail(frame,cx,h,z,span+.04,.052,.047);
    // Millimetre-wide piping at stripe seams, scalloped and bound lower edge.
    const cols=[0];
    for(let s=0;s<stripes;s++)for(const f of [.03,.125,.25,.375,.5,.625,.75,.875,.97,1])cols.push((s+f)/stripes);
    canvas.piece(cols,[...steps(10),1.06,1.16,1.32,1.49,1.66,1.83,1.91,1.95,1.99,2],(u,v)=>{
      const stripe=u*stripes;
      const seam=Math.abs(stripe-Math.round(stripe))<.01;
      const tint=v>=1.95?0xffe2a0:seam?0xa99976:Math.floor(stripe)%2?0xfff4cc:0x4878a4;
      const shade=(v>1?.99:1.15)+.26*u;
      return [new T.Color(tint).multiplyScalar(shade),u*span*1.82,v>1?1.5+(v-1)*.39:v*1.5];
    },(pos,t,start,n,us,vs)=>{
      for(let i=0;i<n;i++){
        const u=us[i],x=cx+(u-.5)*span;
        const ripple=cos(2*PI*u*stripes);
        const edge=.203-.031*ripple;
        const wave=t*2.15-x*2;
        const breeze=.5*sin(wave)+.32*sin(wave*.46+2.31)+.18*sin(t*4.3-x*5.9);
        const tilt=.18+.41*breeze+.074*ripple;
        for(let j=0;j<vs.length;j++){
          const v=vs[j];
          let y,z;
          if(v<=1){
            y=top-fall*v-sin(PI*v)*(.046-.005*ripple-.026*breeze);
            z=back-depth*v;
          }else{
            const d=v-1,a=tilt+.23*d*sin(wave+2.2-2*d);
            y=bar-d*edge*cos(a);z=front-.016-d*edge*sin(a);
          }
          pos.setXYZ(start+j*n+i,x,y,z);
        }
      }
    });
  }
  // The next house returns at x = -8. Keep the free end clear of its shutters.
  awning(-6.66,-.72,2.64,2.32,.27,.837,13);
  awning(-8.4,9.02,3.86,1.2,.29,.84,7);
  const swing=silk.finish(),flap=canvas.finish();
  const planes=new T.Frustum(),clip=new T.Matrix4();
  return (t,camera)=>{
    // The wave phase is absolute, so off-screen fabric can skip whole frames.
    if(camera){
      camera.updateWorldMatrix(true,false);
      planes.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    }
    const a=swing(t,camera&&planes,camera?.position),b=flap(t,camera&&planes,camera?.position);
    return a||b;
  };
}
