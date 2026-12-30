import {inspectMount} from './rewind-inspect.js';
import * as T from '../../vendor/three.module.min.js';
import {polishGoldsmith} from './goldsmith.js';

export async function loadHive(loader,item) {
  const asset=await loader.loadAsync('./assets/models/'+item.model+'.glb');
  return polishGoldsmith(asset.scene.getObjectByName(item.weapon==='dagger'?'Keris':item.weapon==='ak'?'AK47':'USP'));
}

let burst,halo;
function glowMap() {
  if(halo) return halo;
  const size=64,data=new Uint8Array(size*size*4);
  for(let i=0;i<size*size;i++) {
    const r=Math.hypot(i%size-31.5,Math.floor(i/size)-31.5)/32;
    const core=Math.exp(-r*r*32);
    data.set([255,68+176*core,5+137*core,255*Math.max(0,1-r)**2],4*i);
  }
  halo=new T.DataTexture(data,size,size);
  halo.magFilter=T.LinearFilter;
  halo.needsUpdate=true;
  return halo;
}

// A broken comb ring with a tapered jet and a fan of amber flecks.
function flareGeometry() {
  if(burst) return burst;
  const vertices=[],colors=[];
  function point(a,r,z,color) {
    vertices.push(r*Math.cos(a),r*Math.sin(a),-z);
    colors.push(...color);
  }
  const hot=[1,.91,.48],amber=[1,.38,.035],tip=[.84,.08,.005];
  const turn=Math.PI/3;
  for(let i=0;i<6;i++) {
    const a=i*turn,b=a+turn;
    for(const [x,y] of [[a,a+turn*.85],[b-turn*.12,b]]) {
      point(x,.049,.045,amber);point(y,.049,.045,amber);point(y,.053,.046,tip);
      point(x,.049,.045,amber);point(y,.053,.046,tip);point(x,.053,.046,tip);
    }
    point(a,.013,0,hot);point(b,.013,0,hot);point(a+.45,.004,.145,amber);
    point(a,.024,.05,hot);point(b,.024,.05,amber);point(a+.5,.083,.11,tip);
    for(let j=0;j<3;j++) {
      const d=a+j*.36,l=.065+.04*Math.sin(i*5+j);
      point(d,l,l,amber);point(d+.062,l,l,hot);point(d+.14,l+.023,l+.035,tip);
    }
  }
  burst=new T.BufferGeometry();
  burst.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  burst.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return burst;
}

// The pulse follows clip time, so pause, slow motion and replay remain in sync.
// Each camera has its own uniforms. The GLB and static previews stay untouched.
export function hiveEffects(rig,id) {
  if(!inspectMount(rig)) return null;
  const rifle=id==='ak',gun=rig.getObjectByName(rifle?'AK47':'USP');
  const film=new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,
    vertexColors:true,toneMapped:false});
  const flare=new T.Mesh(flareGeometry(),film);
  flare.name='HiveBurst';
  if(rifle) flare.position.set(0,.101,-.659);
  else {
    flare.position.set(.111,-.077,-.667);
    flare.rotation.y=Math.PI/30;
  }
  flare.visible=false;
  const glow=new T.Sprite(new T.SpriteMaterial({map:glowMap(),depthWrite:false,toneMapped:false}));
  glow.position.z=-.035;
  flare.add(glow);
  gun.add(flare);
  const coatings=[],wave={value:-1},charge={value:0};
  function pulse(root,magazine=false) {
    root.traverse(mesh=>{
      if(!mesh.isMesh || !mesh.material.emissive?.getHex()) return;
      const original=mesh.material,material=mesh.material=original.clone();
      coatings.push({mesh,original,material});
      const coord=magazine?'-position.y*4.8':rifle?'(.08-position.z)*1.36':'(-position.z-.44)*5.';
      material.customProgramCacheKey=()=>'hive:'+coord;
      material.onBeforeCompile=shader=>{
        shader.uniforms.hiveWave=magazine?charge:wave;
        shader.vertexShader='varying float hiveZ;\n'+shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\n hiveZ='+coord+';');
        shader.fragmentShader='uniform float hiveWave; varying float hiveZ;\n'+shader.fragmentShader.replace(
          '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance*=1.+5.*(1.-smoothstep(.0,.26,abs(hiveZ-hiveWave)));');
      };
    });
  }
  pulse(gun.getObjectByName(rifle?'RifleFinish':'p228Slide'));
  if(rifle) for(const name of ['AKMagazineFinish','AKFreshMagazineFinish']) pulse(gun.getObjectByName(name),true);
  return {
    sample(action,t) {
      const clip=action?.replace(/^AK/,''),firing=clip==='Fire';
      wave.value=firing?t*6:clip==='Reload'?(rifle?(t-1.68)*1.9:(1.82-t)*2.6):clip==='Draw'?(t-.16)*2.7:-1;
      charge.value=clip==='Reload'?(1.71-t)*1.14:-1;
      flare.visible=firing && t>=0 && t<.16;
      if(flare.visible) {
        const phase=t/.16;
        flare.scale.setScalar((rifle?1.12:1)*(.62+phase*1.18));
        flare.rotation.z=phase*.52;
        film.opacity=(1-phase)**1.25;
        glow.scale.setScalar(.21-.06*phase);
        glow.material.opacity=(1-phase)**2;
      }
    },
    dispose() {
      flare.removeFromParent();
      film.dispose();
      glow.material.dispose();
      for(const {mesh,original,material} of coatings) {
        mesh.material=original;
        material.dispose();
      }
    }
  };
}
