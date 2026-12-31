import * as T from '../../vendor/three.module.min.js';
import {mergeGeometries} from '../../vendor/BufferGeometryUtils.js';

// The recessed bay faces +X. The front wheel points down the lane towards -Z.
export function parkedBike(scene,kit,envMap,x,z){
  const pi=Math.PI,sea=0x186860,deep=0x123f40,cream=0xffedba,tyre=0x232328,leather=0x3b2720;
  const silver=0xbec7bd,iron=0x646960,gold=0xd6a358;
  const rubber=[],lacquer=[],metal=[];
  function add(group,color,shape){
    const g=shape.index?shape.toNonIndexed():shape;
    const c=new T.Color(color),rgb=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<rgb.length;i+=3)c.toArray(rgb,i);
    for(const attr of Object.keys(g.attributes))if(attr!=='position'&&attr!=='normal')g.deleteAttribute(attr);
    g.setAttribute('color',new T.BufferAttribute(rgb,3));
    group.push(g);
  }
  const ball=(group,color,a,b,c,w,h,d)=>add(group,color,new T.SphereGeometry(1,16,10).scale(w,h,d).translate(a,b,c));
  const ring=(group,color,a,b,c,r,thick)=>add(group,color,new T.TorusGeometry(r,thick,8,40).rotateY(pi/2).translate(a,b,c));
  function shaft(group,color,A,B,r,top=r,sides=10){
    const a=new T.Vector3(...A),b=new T.Vector3(...B);
    const mid=a.clone().lerp(b,.5);
    const g=new T.CylinderGeometry(top,r,a.distanceTo(b),sides);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),b.sub(a).normalize()));
    add(group,color,g.translate(...mid.toArray()));
  }
  function pipe(group,color,r,...points){
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    add(group,color,new T.TubeGeometry(curve,points.length*3,r,7));
  }
  function panel(group,color,d,b,pts,offset=0){
    const outline=new T.Shape();
    outline.moveTo(...pts[0]);
    for(const p of pts.slice(1)){
      if(p.length===2)outline.lineTo(...p);
      else outline.quadraticCurveTo(...p);
    }
    outline.closePath();
    const g=new T.ExtrudeGeometry(outline,{depth:d,bevelSegments:3,bevelSize:b,bevelThickness:b,curveSegments:5});
    add(group,color,g.translate(0,0,-d*.5).rotateY(-pi/2).translate(offset,0,0));
  }

  // Spoked steel wheels, brake drums, stepped tyre walls and pressed fenders.
  const height=.331;
  for(const wheel of [-.652,.652]){
    ring(rubber,tyre,0,height,wheel,.284,.047);
    ring(metal,silver,0,height,wheel,.247,.017);
    add(metal,iron,kit.wheelHub.clone().rotateZ(-pi/2).translate(0,height,wheel));
    for(const side of [-1,1]){
      ring(rubber,0x46413a,.043*side,height,wheel,.288,.003);
      ring(metal,silver,.014*side,height,wheel,.24,.004);
      shaft(metal,iron,[0,height,wheel],[.108*side,height,wheel],.019,.019,6);
      for(let i=0;i<14;i++){
        const a=(i+(side+1)*.25)*pi/7;
        shaft(metal,0xaaa498,[.039*side,height+.074*Math.sin(a+.45*side),wheel+.074*Math.cos(a+.45*side)],
          [.011*side,height+.247*Math.sin(a),wheel+.247*Math.cos(a)],.0034,.0034,4);
      }
    }
    const rear=wheel>0;
    const rim=new T.Shape();
    rim.moveTo(-.061,-.022);rim.quadraticCurveTo(-.059,.019,0,.023);rim.quadraticCurveTo(.061,.019,.063,-.022);
    rim.lineTo(.055,-.022);rim.quadraticCurveTo(0,.042,-.054,-.022);rim.closePath();
    const arc=[];
    for(let i=0;i<=16;i++){
      const a=rear?-1.07+i*.183:-1.53+i*.16;
      arc.push(new T.Vector3(0,height+.388*Math.cos(a),wheel+.388*Math.sin(a)));
    }
    add(lacquer,sea,new T.ExtrudeGeometry(rim,{steps:30,bevelEnabled:false,extrudePath:new T.CatmullRomCurve3(arc)}));
    for(const side of [-1,1]){
      pipe(metal,silver,.005,...arc.map(p=>[side*.062,p.y-.008,p.z]));
    }
  }
  // Backbone, side panel, painted leg shield and flared front skirt.
  panel(lacquer,sea,.15,.027,[[-.15,.39],[.12,.42],[.239,.795],[.76,.795],[.695,.708],[.37,.664],[.28,.42],[.21,.317],[-.13,.322]]);
  panel(lacquer,cream,.16,.026,[[-.465,1.014],[-.351,.992],[-.283,.641,-.187,.499],[.019,.417],[-.019,.34],[-.252,.351],[-.355,.381,-.33,.53],[-.335,.699,-.465,.827]]);
  panel(lacquer,sea,.128,.017,[[-.472,1.074],[-.397,1.055],[-.469,.817],[-.528,.833]]);
  panel(lacquer,deep,.196,.012,[[.186,.735],[.201,.81],[.737,.819],[.777,.754],[.44,.711]]);
  // A softly rolled saddle with edge piping and a passenger strap.
  panel(rubber,leather,.231,.036,[[.178,.854],[.192,.82],[.767,.829],[.796,.884],[.774,.942],[.27,.93],[.181,.924,.178,.854]]);
  for(const k of [-1,1]){
    pipe(rubber,0xb3956e,.006,[k*.13,.836,.156],[k*.151,.841,.33],[k*.151,.848,.714],[k*.138,.857,.82]);
    shaft(rubber,tyre,[k*.154,.841,.573],[k*.154,.945,.556],.013);
    // Shield bead, colour pinstripe and the removable pressed side panel.
    pipe(metal,silver,.007,[k*.091,1.018,-.35],[k*.10,.744,-.303],[k*.103,.49,-.213],[k*.095,.409,.018]);
    panel(lacquer,sea,.018,.013,[[.173,.538],[.245,.73],[.464,.705],[.344,.515],[.231,.491]],k*.098);
    pipe(lacquer,gold,.008,[k*.121,.547,.191],[k*.121,.708,.257],[k*.121,.683,.423]);
    ball(metal,silver,k*.122,.62,.32,.009,.039,.065);
    ball(lacquer,deep,k*.13,.62,.32,.004,.028,.054);
    // Front suspension, mudguard stay, swingarm and shock spring.
    shaft(metal,silver,[k*.077,.328,-.652],[k*.077,.837,-.495],.021);
    shaft(lacquer,sea,[k*.077,.51,-.597],[k*.077,.87,-.485],.033,.04);
    shaft(metal,iron,[k*.074,.334,-.657],[k*.061,.51,-.979],.008);
    shaft(metal,iron,[k*.083,.327,.183],[k*.087,.339,.652],.033,.022);
    shaft(metal,silver,[k*.086,.336,.652],[k*.097,.759,.519],.022);
    shaft(lacquer,deep,[k*.096,.644,.555],[k*.099,.778,.513],.038,.041);
    for(let j=0;j<8;j++){
      const y=.422+.024*j,c=.625-.0076*j;
      shaft(metal,iron,[k*.088,y,c],[k*.088,y+.012,c-.004],.034);
    }
    // Luggage rack and indicator lenses.
    pipe(metal,silver,.01,[k*.099,.676,.51],[k*.124,.786,.786],[k*.119,.812,.967],[k*.105,.806,1.006]);
    shaft(metal,iron,[k*.071,.684,.69],[k*.119,.812,.953],.008);
    for(const [y,c] of [[.717,.916],[1.074,-.514]]){
      shaft(metal,silver,[0,y,c],[k*.155,y,c],.012);
      ball(lacquer,0xfd8523,k*.154,y,c,.034,.031,.046);
    }
    // Cranked bars, rubber grips, brake levers and stems with rear-view glass.
    pipe(metal,silver,.019,[0,1.08,-.417],[k*.123,1.11,-.391],[k*.203,1.14,-.332]);
    shaft(rubber,tyre,[k*.186,1.137,-.34],[k*.302,1.141,-.322],.022);
    pipe(metal,silver,.007,[k*.165,1.14,-.348],[k*.214,1.139,-.393],[k*.292,1.129,-.386]);
    pipe(metal,iron,.007,[k*.143,1.14,-.36],[k*.16,1.288,-.37],[k*.246,1.355,-.399]);
    ball(rubber,tyre,k*.246,1.355,-.399,.069,.048,.018);
    ball(metal,silver,k*.246,1.355,-.389,.061,.04,.013);
    shaft(rubber,tyre,[k*.078,.307,.02],[k*.202,.301,.024],.021);
  }
  shaft(rubber,0x28211d,[-.148,.973,.555],[.148,.973,.555],.012);
  for(let j=0;j<5;j++)shaft(metal,silver,[-.116,.81,.831+j*.04],[.116,.81,.831+j*.04],.007);
  ball(lacquer,0x941e0f,0,.736,.97,.081,.052,.037);
  // Clutch case, cooling fins, foot lever and chrome muffler.
  ball(metal,iron,0,.355,.069,.132,.118,.185);
  add(metal,silver,kit.clutch.clone().rotateZ(-pi/2).translate(.094,.355,.083));
  for(let i=0;i<7;i++)shaft(metal,0x787775,[0,.307,-.149+i*.018],[0,.307,-.142+i*.018],.075,.075,12);
  pipe(metal,iron,.021,[.057,.32,-.167],[.104,.189,-.122],[.143,.178,.158],[.149,.196,.386]);
  shaft(metal,silver,[.149,.19,.306],[.148,.27,.941],.039,.056,16);
  shaft(rubber,tyre,[.148,.27,.935],[.148,.271,.951],.034);
  pipe(metal,iron,.009,[.161,.352,.122],[.198,.289,.032],[.191,.288,-.074]);
  shaft(metal,iron,[.09,.292,.238],[.195,.015,.336],.014);
  ball(rubber,tyre,.195,.013,.336,.036,.012,.051);
  // Enamel headlamp shell, rolled bezel, glass prism and brake lines.
  ball(lacquer,sea,0,1.09,-.459,.128,.115,.153);
  add(metal,silver,kit.bezel.clone().rotateX(-pi/2).translate(0,1.09,-.581));
  ball(lacquer,0xffefc6,0,1.09,-.586,.077,.077,.023);
  for(let i=-3;i<=3;i++)shaft(metal,0xcfc4a9,[i*.017,1.04,-.603],[i*.017,1.14,-.603],.0018,.0018,4);
  pipe(rubber,tyre,.006,[.167,1.137,-.36],[.145,1.024,-.422],[.129,.753,-.536],[.102,.354,-.686]);
  pipe(rubber,tyre,.005,[-.148,1.117,-.36],[-.014,.94,-.297],[0,.556,-.197],[.083,.363,-.09]);

  // World-space batches preserve the curved normals in three draw calls.
  for(const [parts,opts] of [[rubber,{shininess:11,specular:0x353031}],
    [lacquer,{shininess:39,specular:0x999081,envMap,reflectivity:.11,combine:T.MixOperation}],
    [metal,{shininess:71,specular:0xc4bdb1,envMap,reflectivity:.49,combine:T.MixOperation}]]){
    const g=mergeGeometries(parts).translate(x,0,z);
    const m=new T.Mesh(g,new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,...opts}));
    m.name='QuartersBike';m.raycast=()=>{};m.userData.skipMirror=true;scene.add(m);
  }
}
