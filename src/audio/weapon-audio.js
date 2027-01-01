import {cocoonClips,prepareCocoon} from './cocoon-audio.js';
import {guns} from '../weapons/loadout.js';
import {filmScore} from './film-score.js';
import {createVoiceBank} from './voice-bank.js';
import {createVoiceEffects} from './voice-effects.js';
import {connectHearing} from './hearing.js';
import {noiseKind,ultimateImpacts} from './acoustics.js';
import {contact,release} from '../weapons/ak-reload.js';
import {weaponClip,chamberTime} from '../agents/hand-motion.js';

// Seconds on Hands.glb, in clip time (including changes in bolt speed).
// Only a visible contact makes a click. Pulling and inserting are friction.
const charge=[[.45,'rack'],[chamberTime.Draw,'lock']];
const rifleMag=[[.433,'catch'],[.54,'remove'],[1.51,'slide'],[1.714,'seat']];
const rifleReload=[...rifleMag,[2.022,'rack'],[chamberTime.AKReload,'lock']];
export const cues={
  Draw:[[.14,'lift'],...charge],
  AKDraw:[[.14,'lift'],...charge],
  LeftDraw:[[.14,'lift'],...charge],
  KnifeDraw:[[0,'lift'],[.15,'blade']],
  Fire:[[0,'pistol']], AKFire:[[0,'rifle']],
  Reload:[[.27,'catch'],[.35,'remove'],[1.08,'slide'],[1.34,'seat'],[1.58,'rack'],[chamberTime.Reload,'lock']],
  AKSwap:[[contact,'catch'],[release,'remove'],...rifleReload.slice(2)],
  AKReload:rifleReload, LeftReload:rifleReload,
  // The M700 handle rotates up before travel and locks after travelling home.
  BoltDraw:[[.14,'lift'],[.41,'unlock'],[.45,'rack'],[.573,'return'],[chamberTime.BoltDraw,'lock']],
  BoltFire:[[0,'rifle'],[.195,'unlock'],[.258,'rack'],[.384,'return'],[.567,'lock']],
  BoltReload:[...rifleMag,[1.992,'unlock'],[2.022,'rack'],[2.15,'return'],[chamberTime.BoltReload,'lock']],
  Slash:[[.06,'swing']],Stab:[[.19,'swing']]
};

const solCues={rack:'solRack',seat:'solSeat',lock:'solLock'};
const lunaCues={rack:'lunaRack',seat:'lunaSeat',lock:'lunaLock'};
const firecrackerCues={rifle:'firecrackerShot',seat:'firecrackerSeat',lock:'firecrackerLock'};
const firecrackerInspect=[[.08,'firecrackerLift'],[1.15,'firecrackerFuse'],[2.09,'firecrackerTurn'],[3.91,'firecrackerSettle']];
const blossomCues={lift:'blossomWind',pistol:'blossomShot',rack:'blossomRack',lock:'blossomLock',seat:'blossomSeat'};
const blossomInspect=[[.18,'blossomTurn'],[1.66,'blossomTurn'],[3.33,'blossomTurn']];
const tapeCues={catch:'tapeEject',remove:'tapeLift',slide:'tapeSlide',seat:'tapeSeat'};

export function bindWeaponCues(motion,play,source=null) {
  motion.onInspect=(from,to)=>{
    if(motion.firstPerson===false) return;
    const id=motion.weaponId;
    const markers=id==='usp' && motion.blossom?blossomInspect:id==='acr' && motion.firecracker?firecrackerInspect:null;
    if(markers) {
      // Advance with the grip pose. No delayed timers survive an interruption.
      for(const [time,cue] of markers)
        if(from<time && time<=to) play(cue,motion.slot,source,id);
    } else if(motion.orrery) {
      play(motion.weaponId==='m1a'?'solWind':'lunaWind',motion.slot,source,motion.weaponId);
    }
  };
  motion.onInterval=(clip,from,to)=>{
    const id=motion.weaponId;
    const markers=cues[clip==='AKReload' && id==='ak'?'AKSwap':weaponClip(clip,id)];
    if(!markers) return;
    const festival=id==='usp' && motion.blossom?blossomCues:id==='acr' && motion.firecracker?firecrackerCues:null;
    const tape=!festival && !motion.orrery && motion.rewind && (clip.endsWith('Reload') || clip.endsWith('Fire'));
    const accent=festival ?? (motion.orrery?(id==='m1a'?solCues:lunaCues):tape?tapeCues:null);
    for(const [time,name] of markers) {
      // Starting mid-clip (e.g. a holster transition) skips earlier contacts.
      if(from<time && time<=to && !(from<0 && time<to)) {
        if(motion.firstPerson===false) {
          play(name,motion.slot,source,id);
          continue;
        }
        motion.orrery?.pulse(name,clip);
        const cue=accent?.[name]??name;
        if(tape) motion.rewind.pulse(cue);
        play(cue,motion.slot,source,id);
      }
    }
  };
}

// Transient level, body pitch, decay and upper edge of the muzzle noise.
// One event per shot, with a continuous tail instead of delayed copies.
const shots={
  usp:   [.52,340,.125,3000], p228:[1.03,372,.185,8600],
  bm93r:[.82,410,.112,8000],
  deagle:[1.45,261,.325,11100],mp5:[.97,390,.156,9600],
  m1a:   [1.42,202,.385,13500],acr:[.72,273,.165,4100],
  ak:    [1.35,240,.304,12300],m700:[1.58,175,.46,14500]
};
const pitchByGun={usp:1.14,p228:1.22,bm93r:1.24,deagle:.93,mp5:1.18,m1a:.88,acr:1.04,ak:.96,m700:.82};
const isShot=name=>name==='pistol'||name==='rifle'||name==='suppressed'||name==='firecrackerShot'||name==='blossomShot';

// Short mono samples built locally. Layer the transient, filtered air,
// resonant metal and early reflections, then cache for automatic fire.
import {wardenSample} from './warden-audio.js';
export function synthesize(name,rate=44100,weaponId) {
  if(name.startsWith('wd-')) return wardenSample(name,rate);
  const mix=new Float32Array(Math.ceil(rate*.85));
  let end=0;
  function layer(at,duration,volume,freq,tail,noise=false,attack=.0006) {
    const offset=Math.round(at*rate);
    let phase=0,low=0,high=0;
    const hp=1-Math.exp(-2*Math.PI*freq/rate),lp=1-Math.exp(-2*Math.PI*tail/rate);
    for(let i=0;i<duration*rate;i++) {
      const t=i/rate,u=t/duration;
      const env=Math.min(1,t/attack)*Math.exp(-5*u)*(1-u*u);
      let sample;
      if(noise) {
        const white=2*Math.random()-1;
        high+=hp*(white-high);
        low+=lp*(white-low);
        sample=low-high;
      } else {
        phase+=Math.PI*2*(tail+(freq-tail)*(1-u)**6)/rate;
        sample=Math.sin(phase);
      }
      mix[offset+i]+=volume*env*sample;
    }
    end=Math.max(end,offset+Math.ceil(duration*rate));
  }
  const air=(at,dur,amp,lo,hi,attack)=>layer(at,dur,amp,lo,hi,true,attack);
  function metal(t,g,p=1) {
    air(t,.041,g,740*p,13600);
    air(t,.083,g*.7,115,1800*p);
    for(const [f,a,d] of [[364,.3,.09],[1280,.16,.125],[2631,.1,.11],[4070,.08,.073]]) {
      layer(t,d,g*a,f*p*1.04,f*p);
    }
  }
  // A hollow plastic shell with two short, damped resonances.
  function shell(t,g,p) {
    air(t,.029,g,570,9900);
    layer(t,.068,.38*g,870*p,650*p);
    layer(t,.085,.22*g,370*p,260*p);
    layer(t,.041,.18*g,2330*p,1820*p);
  }
  switch(name) {
    case 'blossomWind':
      // First touch of cloth, a broad gust, then short flutters as the
      // petals pass. All layers decay within the existing draw animation.
      air(0,.16,.42,310,3500,.024);
      air(.048,.565,1.17,121,1350,.118);
      air(.101,.49,.68,410,3800,.099);
      air(.16,.43,.43,1350,7400,.085);
      for(const [i,t] of [.17,.214,.279,.31,.383,.45].entries())
        air(t,.123,.24-.021*i,1740,7700,.016);
      layer(.176,.405,.046,1010,756,false,.054);
      break;
    case 'blossomRack':
      air(0,.149,.64,290,4850,.006);
      metal(.008,.26,1.27);
      air(.045,.105,.38,1700,7750,.017);
      metal(.101,.25,1.51);
      break;
    case 'blossomLock':
      metal(0,.52,1.29);metal(.014,.31,1.54);
      layer(.002,.081,.22,362,137);
      layer(.014,.224,.051,2988,2972,false,.002);
      break;
    case 'blossomShot':
      // Same shot bus and acoustic range as the suppressed USP.
      air(0,.044,.81,355,4380);air(.002,.142,.69,119,1770);
      layer(0,.108,.39,383,94);layer(.001,.053,.14,816,255);
      air(.006,.174,.25,1380,6400,.011);
      metal(.032,.16,1.56);
      layer(.034,.185,.042,2790,2761,false,.003);
      break;
    case 'blossomSeat':
      metal(0,.39,1.21);metal(.024,.21,1.52);
      layer(.003,.103,.26,260,76);
      air(.019,.121,.32,915,4310);
      break;
    case 'blossomTurn':
      air(0,.47,.55,139,1890,.085);
      air(.055,.36,.27,1210,5100,.053);
      metal(.198,.124,1.31);
      break;
    case 'firecrackerShot':
      // Muted ACR body, paper snap, then a spray of smaller, fading pops.
      // This is one cached buffer, including its tail at full auto.
      air(0,.054,.97,390,4850);
      air(.001,.17,1.06,78,1590);
      layer(0,.134,.56,285,66);
      layer(.001,.041,.25,721,209);
      air(.003,.029,1.12,1320,11500,.00014);
      air(.009,.196,.32,1830,8800,.004);
      for(const [i,t] of [.018,.033,.041,.066,.103,.121,.163].entries()) {
        const g=.54*(1-i/8);
        air(t,.013,g,1090,11900,.00013);
        layer(t,.011,.36*g,1920+i*157,460);
      }
      break;
    case 'firecrackerSeat':
      metal(0,.59,.78);metal(.028,.28,1.38);
      layer(.002,.134,.42,186,83);
      air(.024,.093,.26,1840,7700);
      break;
    case 'firecrackerLock':
      metal(0,.52,1.16);metal(.018,.27,1.57);
      layer(.021,.17,.09,3370,3358);
      break;
    case 'firecrackerLift':
    case 'firecrackerTurn':
    case 'firecrackerSettle': {
      const lift=name==='firecrackerLift',turn=name==='firecrackerTurn';
      air(0,.56,.42,115,turn?2350:1590,.092);
      air(.036,.39,.28,turn?1240:570,6900,.068);
      metal(lift?.064:turn?.225:.364,.26,turn?1.39:.92);
      if(!turn) metal(lift?.11:.414,.185,1.45);
      break;
    }
    case 'firecrackerFuse':
      // Paper brushing across the magazine and a brief brass resonance.
      air(0,.54,.18,1860,9450,.023);
      for(const [i,t] of [0,.06,.109,.15,.19,.253,.349].entries()) {
        air(t,.039,.26,1300,9400);
        layer(t,.052,.06,1530+117*i,708+53*i);
      }
      metal(.389,.21,1.41);
      layer(.389,.45,.054,3190,3183,false,.003);
      break;
    case 'solWind':
      // Escapement starting up and a single, softly resonating bronze bowl.
      air(.012,.59,.16,560,5200,.016);
      for(let i=0;i<12;i++) metal(.019*i+.003*i*i,.16-i*.007,.87+.037*i);
      layer(.057,.739,.107,924,919,false,.014);
      layer(.061,.677,.062,930,924,false,.016);
      layer(.062,.415,.034,2180,2172,false,.012);
      break;
    case 'solRack':
      air(0,.12,.45,450,5800);
      for(let i=0;i<5;i++) metal(i*.016,.28-i*.026,.98+.108*i);
      break;
    case 'solSeat':
      metal(0,.65,.71);metal(.021,.33,1.07);
      layer(.006,.149,.39,208,98);air(.002,.084,.26,540,5200);
      break;
    case 'solLock':
      metal(0,.57,.89);metal(.027,.24,1.28);
      for(const [hz,level,decay] of [[929,.115,.56],[935,.05,.45],[2267,.051,.27],[3704,.03,.218]])
        layer(.012,decay,level,hz+4,hz,false,.004);
      break;
    case 'lunaRack':
    case 'lunaWind': {
      const inspect=name==='lunaWind';
      if(!inspect) metal(0,.58,1.08);
      air(.006,inspect?.61:.139,.23,650,5300,.021);
      for(let i=0;i<(inspect?9:5);i++) {
        const t=inspect?.038*i+.004*i*i:.014*i+.0013*i*i;
        metal(t,.22-i*.013,1.55-i*.044);
        layer(t,.032,.075,3300-i*54,2010);
      }
      break;
    }
    case 'lunaSeat':
      metal(0,.63,.74);metal(.026,.43,1.46);
      layer(.016,.145,.28,256,124);air(0,.094,.39,545,7400);
      break;
    case 'lunaLock':
      metal(0,.58,1.2);metal(.021,.25,.86);
      // Inharmonic partials of a single struck crystal.
      for(const [hz,level,decay] of [[1592,.115,.68],[1601,.065,.51],[3935,.055,.36],[5910,.028,.26]])
        layer(.012,decay,level,hz+2,hz,false,.003);
      break;
    case 'tapeEject':
      shell(0,.68,1.36);metal(.013,.27,1.3);
      shell(.047,.74,.86);air(.031,.085,.31,185,2800);
      break;
    case 'tapeLift':
      air(0,.23,.61,280,3900,.015);
      for(let i=0;i<5;i++) shell(.017*i+.003*i*i,.2-i*.022,1.75-i*.12);
      break;
    case 'tapeSlide':
      air(0,.235,.65,710,5900,.028);
      air(.051,.16,.45,135,1560,.023);
      shell(.048,.32,1.08);shell(.162,.41,1.22);
      break;
    case 'tapeSeat':
      // Cassette hits the guide, the lid snaps, then the spring catches.
      shell(0,.89,.88);layer(0,.12,.45,262,124);
      shell(.034,.44,1.37);metal(.067,.63,1.29);
      shell(.073,.65,.93);shell(.111,.26,1.53);
      air(.082,.15,.19,390,2100);
      break;
    case 'alloyBreak':
      // A brittle split on a low plate, then scattered metallic fragments.
      metal(0,.79,.77);air(.004,.22,.54,1300,11300);
      layer(0,.23,.41,205,62);
      for(const [i,f] of [1370,2663,4190,3190,1820,3780,2540].entries()) {
        const at=.009+i*i*.007;
        layer(at,.43-.025*i,.18/(1+.32*i),f*1.03,f);
        air(at,.04,.2/(1+.28*i),2400,11600);
      }
      break;
    case 'ricochet':
      layer(0,.118,.32,655,192);air(0,.096,.28,630,4300);break;
    case 'dash':
      air(0,.33,.84,180,3100,.023);layer(0,.27,.51,590,76);break;
    case 'surge':
      for(let i=0;i<5;i++) layer(i*.092,.33,.26,220*1.3**i,390*1.3**i,false,.028);
      break;
    case 'surgeBurst':
      // Give the electrical crack a hard leading edge before deafness sets in.
      air(0,.095,1.08,880,10200);
      layer(0,.16,.45,1540,240);
      layer(.003,.76,.81,213,48);
      air(.006,.69,.96,74,1780,.01);
      for(const t of [.019,.055,.118,.21]) {
        air(t,.047,.52,2100,10400);
        layer(t,.062,.16,2330,580);
      }
      break;
    case 'opticCharge':
      air(0,.63,.38,900,6800,.052);
      layer(0,.76,.29,390,1040,false,.045);
      layer(.053,.62,.13,2090,2170,false,.068);
      break;
    case 'opticBurst':
      // One dry lens snap, a short pressure wave and a fading glass fringe.
      air(0,.075,.92,1550,12000);
      layer(0,.14,.41,2480,880);
      layer(.002,.42,.58,310,83);
      air(.006,.32,.6,320,4540,.008);
      for(const [at,hz,g] of [[.009,1370,.32],[.018,2260,.19],[.039,3610,.105],[.097,1850,.11]]) {
        layer(at,.61,g,hz*1.03,hz,false,.002);
      }
      air(.047,.64,.35,2200,9100,.061);
      break;
    case 'echoScan':
    case 'echoBeat': {
      // Shorter, higher return at the midpoint of Coda's targeting window.
      const f=name==='echoScan'?630:935;
      layer(0,.32,.36,f*1.28,f);
      layer(.072,.31,.16,f*1.12,f);
      air(0,.13,.25,490,3400);
      break;
    }
    case 'echoBurst':
      // Damp two distinct reflections without stacking copies per target.
      for(const [at,g] of [[0,1],[.108,.48],[.218,.24]]) {
        layer(at,.42,.62*g,354,93);
        layer(at,.34,.35*g,975,620);
        air(at,.215,.68*g,420,4700);
      }
      layer(.013,.78,.44,128,59);
      break;
    case 'staticOpen':
      air(0,.57,.77,200,3000);layer(.03,.42,.35,1030,126);break;
    case 'interference':
      for(let i=0;i<6;i++) {
        air(i*.086,.22,.32,430,4600,.031);
        layer(i*.086,.17,.11,130+i*71,255,false,.021);
      }
      break;
    case 'pick':
      air(0,.16,.31,430,4800,.016);
      layer(.008,.125,.19,940,740);
      layer(.046,.24,.17,1110,1109);
      break;
    case 'pickLock':
      metal(0,.23,.7);
      layer(0,.38,.38,210,74);
      for(const [i,f] of [370,554,740].entries()) layer(.03+.066*i,.44,.21,f,f,false,.009);
      break;
    case 'countdown':
    case 'countdownLast': {
      const f=name==='countdownLast'?880:587.33;
      air(0,.064,.21,960,6100);
      layer(0,.21,.32,210,104);
      layer(.005,.32,.26,f,f,false,.003);
      layer(.012,.26,.14,f*2,f*2,false,.005);
      if(name==='countdownLast') layer(.14,.45,.21,1174.66,1174.66,false,.007);
      break;
    }
    case 'revealed':
      air(0,.19,.26,1230,6100,.006);
      layer(0,.17,.3,1830,1190,false,.005);
      layer(.094,.26,.36,1250,790,false,.004);
      layer(.095,.31,.14,640,395,false,.012);
      break;
    case 'cocoonEquip':
      air(0,.46,.19,750,4200,.16);
      layer(.06,.44,.17,335,744,false,.098);
      break;
    case 'cocoonFire':
      air(0,.35,.34,460,6500,.013);
      layer(.01,.29,.29,1620,146);
      layer(.03,.41,.17,213,730,false,.025);
      break;
    case 'cocoonBurst':
      layer(0,.31,.47,134,41);
      air(.005,.25,.41,530,4800,.009);
      break;
    case 'cocoonSeal':
      for(let i=0;i<4;i++) layer(.055*i,.53,.135,416+246*i,324+116*i,false,.024);
      air(.04,.5,.2,1420,5100,.08);
      break;
    case 'cocoonBreak':
      air(0,.33,.31,2300,9900,.004);
      for(let i=0;i<6;i++) layer(.021*i,.31,.13,1950+151*i,537+i*124);
      layer(0,.32,.21,205,71);
      break;
    case 'warp':
      air(0,.32,.39,360,4700,.013);
      layer(.01,.27,.33,1260,87);
      layer(.04,.36,.18,255,550);
      break;
    case 'suppressed':
    case 'rifle':
    case 'pistol': {
      const quiet=name==='suppressed';
      const [power,hz,decay,edge]=shots[weaponId]||shots[quiet?'usp':name==='pistol'?'p228':'ak'];
      air(0,decay*.33,power*1.4,quiet?260:690,edge);
      air(.001,decay,power*1.28,83,quiet?1330:3300);
      layer(0,decay*.77,power*.65,hz,hz*.24);
      layer(.002,decay*.34,power*.28,hz*2.3,hz*.84);
      if(!quiet) air(.012,decay*1.4,power*.48,115,1800,.014);
      break;
    }
    case 'jump':
      air(0,.128,.25,100,1260);air(.021,.16,.29,750,5200,.022);
      layer(.008,.092,.16,144,82);break;
    case 'land':
      // A short heel impact followed by sole contact and a scuff.
      layer(0,.205,.46,188,51);
      air(0,.165,.65,76,880);
      air(.008,.078,.30,930,6900);
      layer(.052,.17,.24,132,59);
      air(.049,.215,.43,115,1200);
      air(.076,.193,.21,680,3740,.016);break;
    case 'step':
      layer(0,.119,.27,152,58);air(.004,.125,.47,79,710);
      air(.033,.127,.21,630,3800,.008);break;
    case 'tap':
      air(0,.028,.34,850,7800);layer(0,.046,.18,453,188);
      layer(.009,.099,.19,1560,1550);break;
    case 'confirm':
      layer(0,.135,.22,990,990);layer(.112,.16,.21,1485,1485);break;
    case 'smokeDrop':
      // Valve snap, low pressure wave, then the widening jet of gas.
      metal(0,.28,.72);
      layer(.019,.39,.66,211,54,false,.009);
      layer(.042,.43,.22,307,104,false,.014);
      air(.016,.30,1.12,85,1290,.016);
      air(.038,.80,.95,105,2060,.086);
      air(.085,.68,.48,790,6300,.105);
      air(.21,.58,.33,270,3100,.09);
      break;
    case 'hiveCall':
      for(let j=0;j<6;j++){
        const t=j*.065;
        air(t,.42,.5,160,2350,.047);
        for(const f of [66,133,271])layer(t,.44,.145,f*(1+j*.11),f*1.44,false,.041);
      }
      break;
    case 'hiveTremor':
      for(let i=0;i<3;i++){
        metal(i*.22,.28,.38+i*.11);layer(i*.22,.36,.54,86+35*i,47);
      }
      break;
    case 'hiveRush':
      air(0,.51,1.4,170,1500,.046);layer(.02,.48,.53,227,51);
      air(.39,.44,1.28,450,6200,.057);break;
    case 'hiveDown':
    case 'hiveImpact':
      metal(0,.52,.38);layer(0,.82,.9,164,36);air(.02,.79,1.4,54,1280);
      for(let k=1;k<7;k++)metal(.053*k,.24/k,.26+k*.12);
      if(name==='hiveDown')for(const f of [158,219,224,340])layer(.13,.68,.18,f,f*.24,false,.122);
      break;
    case 'liftMotor':
    case 'vaultMotor': {
      // Adjacent motor cues overlap. Fade both ends to avoid a periodic click.
      const slide=name==='vaultMotor',f=slide?48:63;
      end=Math.floor(rate*.8);
      for(let i=0;i<end;i++){
        const t=i/rate,x=2*Math.PI*f*t;
        const env=Math.sin(Math.PI*i/end)**1.45;
        mix[i]=env*(.24*Math.sin(x)+.103*Math.sin(2*x+Math.sin(t*25))+.045*Math.sin(5.05*x));
      }
      air(.02,.75,.75,60,slide?1400:680,.18);
      if(slide)for(let j=0;j<4;j++)metal(.08+.122*j,.125,.29);
      break;
    }
    case 'liftBrake':
      air(0,.77,1.13,145,5900,.068);layer(.025,.68,.4,202,44,false,.026);
      metal(.037,.64,.37);metal(.186,.56,.32);
      layer(.103,.59,.15,593,364,false,.068);break;
    case 'breakerPull':
      metal(0,.58,.63);
      for(let i=0;i<6;i++)metal(.095+.065*i,.21,.78-.039*i);
      layer(.03,.47,.12,439,186,false,.052);air(.03,.46,.55,370,2850,.083);
      metal(.51,.85,.5);layer(.515,.32,.64,165,48);break;
    case 'hivePulse':
      for(const t of [0,.205]){
        layer(t,.595,.72,97,36,false,.029);air(t,.39,.81,48,532,.016);
        layer(t,.33,.17,164,88,false,.035);
      }
      break;
    case 'uvScan':
      air(0,.65,.65,640,4630,.057);
      for(let j=0;j<3;j++)layer(.115*j,.45,.165,308+j*119,1970+j*370,false,.028);
      break;
    case 'leapRise':
      air(0,.4,.65,98,1200);air(.19,.61,.56,500,6000,.06);
      layer(.03,.44,.24,110,440,false,.024);break;
    case 'ambush':
      for(let i=0;i<4;i++)air(i*.052,.24,.39,870+i*420,5600,.022);
      layer(.002,.34,.22,1477,439);air(.29,.39,.84,210,2430,.02);break;
    case 'stationRelay':
      metal(0,.42,.62);air(.02,.26,.6,120,1460);
      layer(.035,.33,.38,108,54);metal(.168,.43,.81);break;
    case 'stationLift':
      for(const f of [167,182,357])layer(0,.82,.14,f,3.1*f,false,.135);
      air(.045,.8,.48,150,1650,.16);break;
    case 'stationHorn':
      // A single two-chamber air horn and a short tunnel reflection.
      for(const f of [219,277])for(let h=1;h<5;h++){
        layer(0,.78,.45/h,1.035*f*h,f*h,false,.076);
        layer(.118,.71,.14/h,1.01*f*h,.995*f*h,false,.08);
      }
      air(0,.81,.65,116,720,.082);break;
    case 'harbourIdle':
    case 'boatStart':
    case 'boatDrive': {
      const start=name==='boatStart',drive=name==='boatDrive';
      if(start)metal(.013,.372,.38);
      for(let i=0;i<6;i++){
        const t=i*.108,base=drive?82:start?38+i*8:37;
        for(const h of [1,2,3])layer(t,.305,.197/h,base*h*1.124,base*h,false,.033);
        air(t,.294,drive?.52:.27,67,drive?1640:385,.04);
      }
      if(drive)air(.022,.79,.41,550,4400,.048);
      break;
    }
    case 'plunge':
      layer(0,.375,.67,124,47);air(.01,.58,.966,96,1161,.028);
      for(let i=0;i<23;i++){
        const t=.026+.025*i;
        air(t,.25,.357,860,4210+.5*i*310,.011);
        layer(t,.097,.094,311+i*43,175+i*23,false,.007);
      }
      break;
    case 'stationLatch':
      metal(0,.61,.51);layer(.006,.46,.45,125,49);
      air(0,.4,.6,65,1600);metal(.093,.42,.63);break;
    case 'stationRoll':
      air(0,.845,.61,45,600,.14);layer(0,.82,.33,52,87,false,.14);
      metal(.012,.36,.41);metal(.156,.27,.58);break;
    case 'stationDoors':
      air(0,.66,.72,680,5700,.031);air(.112,.68,.59,120,990,.068);
      layer(.06,.55,.21,385,173,false,.05);metal(.585,.54,.76);metal(.639,.36,.58);break;
    case 'zArc':
      for(let i=0;i<13;i++){
        const t=i*.057;
        air(t,.08,.35,1050,9300);layer(t,.066,.22,415,91);
      }
      break;
    case 'acidImpact':
      // Wet impact, scattered drops, then the brief sizzle at the contact.
      air(0,.17,.93,87,1320);layer(.005,.18,.37,259,61);
      air(.051,.75,.55,1050,7910,.085);
      for(let i=0;i<9;i++){
        const t=i*.031+.013,f=310+((i*257)%510);
        layer(t,.068,.14,f*.56,f*1.65,false,.008);
        air(t,.047,.19,148,2360);
      }
      break;
    case 'zShriek':
    case 'zRoar': {
      const shrill=name==='zShriek',base=shrill?390:82;
      for(let i=0;i<6;i++){
        const t=i*.083,f=base*(1+.28*Math.sin(i*.65));
        air(t,.36,.52,shrill?850:95,shrill?5700:1460,.026);
        for(let h=1;h<5;h++)layer(t,.36,.21/h,f*h*1.32,f*h*.93,false,.035);
      }
      break;
    }
    case 'stormWarning':
      // A falling pair of wind tones over a dry, granular rush.
      air(0,.73,.8,180,2340,.065);
      layer(.012,.49,.27,758,622,false,.014);
      layer(.023,.35,.08,1528,1246,false,.018);
      layer(.224,.59,.32,558,415,false,.016);
      layer(.235,.5,.13,1119,832,false,.022);
      air(.226,.62,.42,1100,6400,.046);
      break;
    case 'smokeWarning':
      // A rising glassy fifth follows the light travelling up the cloud.
      air(0,.54,.46,420,3120,.062);
      layer(0,.38,.26,405,440,false,.013);
      layer(.006,.28,.09,858,883,false,.018);
      layer(.139,.57,.27,614,660,false,.018);
      layer(.145,.39,.085,1260,1323,false,.022);
      air(.142,.64,.34,1230,6910,.078);
      layer(.239,.56,.05,676,663,false,.04);
      break;
    case 'deploy':
      layer(0,.21,.57,147,58);air(0,.185,.82,100,1640);
      metal(.024,.5,.82);metal(.093,.24,1.12);break;
    case 'defuseStart':
    case 'defuseHalf': {
      // A single contact click and tone. Raise the saved checkpoint a whole step.
      const hz=740*(name==='defuseHalf'?2**(2/12):1);
      air(0,.04,.22,850,5900);
      layer(.008,.31,.29,hz,hz,false,.004);
      layer(.008,.165,.07,hz*2,hz*2,false,.003);
      break;
    }
    case 'beep': layer(0,.099,.13,1190,1170);break;
    case 'boom':
      layer(0,.71,.95,133,32);air(0,.82,1.35,50,1200);air(0,.23,.9,450,4900);break;
    case 'lift': air(0,.235,.54,260,3300,.041);air(0,.18,.32,100,950,.032);break;
    case 'catch': metal(0,.41,1.62);break;
    case 'remove': air(0,.19,.7,360,5100,.024);air(0,.15,.46,120,1800,.02);break;
    case 'slide': air(0,.19,.62,970,8000,.035);air(0,.13,.26,240,2500,.021);break;
    case 'seat': metal(0,.74,.84);layer(0,.115,.34,190,105);break;
    case 'unlock': metal(0,.39,1.23);break;
    case 'rack': air(0,.115,.95,660,9600,.02);air(0,.115,.52,205,3100,.012);break;
    case 'return': air(0,.122,.71,450,6450,.017);break;
    case 'lock': metal(0,.85,1.06);layer(0,.081,.22,245,131);break;
    case 'defused': metal(0,.82,.82);layer(0,.12,.35,186,115);metal(.039,.55,1.48);break;
    case 'blade': air(0,.29,.52,1800,9600,.035);layer(.02,.36,.083,3160,2820);break;
    case 'swing': air(0,.24,.86,110,1950,.058);air(.043,.175,.45,540,6200,.032);break;
    case 'wall':
      metal(0,.78,1.32);
      layer(0,.36,.14,2100,2025);air(.007,.2,.46,270,4400);break;
    // OUTBREAK card accents sit below weapon fire and enemy warnings.
    case 'cardHeat':
      air(0,.32,.64,550,6200,.012);air(.04,.55,.32,1800,9000,.03);break;
    case 'cardPull':
      air(0,.58,1.35,180,2400,.29);layer(.29,.19,.48,330,68);break;
    case 'cardSpread':
      layer(0,.26,.45,360,98);air(.02,.26,.46,480,5000,.022);break;
    case 'cardCharge':
      layer(0,.51,.23,265,870,false,.045);air(.02,.51,.3,740,5500,.08);break;
    case 'cardEcho':
      for(const t of [0,.11])layer(t,.29,t?.19:.5,520,104);
      air(0,.24,.55,330,4600);break;
    case 'cardTrap':
      metal(0,.37,1.63);layer(.028,.28,.65,211,74);air(.028,.23,.56,115,3900);break;
    case 'cardDecoy':
      air(0,.33,.68,105,3400);layer(0,.38,.61,189,54);layer(.052,.23,.18,1130,176);break;
    case 'cardLine':
      for(let i=0;i<3;i++)metal(i*.042,.34-i*.05,1.19-i*.13);
      air(0,.29,.47,180,3400);break;
    case 'cardFence':
      metal(0,.34,.76);air(.033,.35,.58,1100,6800,.01);layer(.03,.24,.19,455,195);break;
    case 'cardCover':
      layer(0,.3,.35,310,142);metal(0,.21,.78);break;
    case 'cardSupport':
      metal(0,.26,1.32);metal(.045,.18,1.57);break;
    case 'cardAid':
      layer(0,.36,.25,490,830,false,.014);air(0,.34,.28,800,4000,.02);break;
    case 'cardHeal':
      layer(0,.23,.22,620,1140,false,.012);break;
    case 'cardLink':
      layer(0,.29,.25,365,704);layer(.052,.23,.19,1040,704);break;
    case 'cardRescue':
      layer(0,.21,.3,370,610);air(0,.19,.32,700,2900);break;
    case 'cardShock':
      for(let i=0;i<4;i++)air(i*.027,.072,.64,900,8200);
      layer(0,.22,.38,1510,145);break;
    case 'cardBreak':
      metal(0,.38,1.68);air(.015,.15,.5,1200,8500);break;
    case 'cardFocus':
      layer(0,.11,.24,1220,740);metal(0,.12,1.4);break;
    case 'landingPulse':
      layer(0,.36,.85,230,58);air(0,.18,.76,220,4700);
      layer(.018,.28,.26,1170,290);air(.035,.44,.72,460,6700,.046);
      break;
    case 'ground':
      layer(0,.19,.48,160,72);air(0,.23,1.26,60,2300);
      metal(.003,.79,.74);
      air(.09,.27,.41,270,4000,.019);break;
    case 'cut': air(0,.2,.88,940,9200,.014);metal(.008,.45,1.87);break;
    default: throw new Error('Unknown weapon sound '+name);
  }
  const samples=mix.slice(0,end);
  for(let i=0;i<samples.length;i++) samples[i]=Math.tanh(samples[i]);
  return samples;
}

export function ultimateVoice(caster,listener,event='X') {
  const side=caster.team===listener.team?'ally':'enemy';
  const suffix=event==='x-caught'?'caught-'+side:side;
  return 'ultimate-v2/'+caster.hero.toLowerCase()+'-'+suffix;
}

import {weatherClips,weatherURL} from './bruma-audio.js';
// Web Audio's compressor adds makeup gain. Coincident shots can still
// exceed full scale. Keep quiet samples linear, rounding only the peaks.
function connectOutput(context,compressor) {
  const trim=context.createGain(),ceiling=context.createWaveShaper();
  trim.gain.value=.25;
  ceiling.curve=Float32Array.from({length:4097},(_,i)=>{
    const x=(i-2048)/512;
    const excess=Math.abs(x)-.78;
    return excess<=0?x:Math.sign(x)*(.78+.18*Math.tanh(excess/.18));
  });
  compressor.connect(trim);
  trim.connect(ceiling).connect(context.destination);
}

export function createWeaponAudio(menu,camera,worldSound,listener,isolated=()=>false) {
  let context,output,voices,disabled=false;
  const bank=createVoiceBank(),announcements=new Map();
  const loading=new AbortController();
  const buffers=new Map(),prepared=new Map();
  let master=.65,effectsLevel=1,voiceLevel=1,effectsBus,shotBus,voiceBus;
  const paused=new Set();
  let setHearing,muffled=false,nextStatic=0;
  const staticSounds=new Set();
  const playing=new Map();
  let wind,score,musicLevel=1;
  function hearing(deaf,jammed,nearsight=false,stormLevel=0) {
    // Re-evaluate moving listeners and sources even after a sound started.
    for(const [node,{source}] of playing) if(source && isolated(source)) {
      node.stop();playing.delete(node);
    }
    if(voices) for(const {speaker} of voices.active.values()) if(isolated(speaker)) voices.silence(speaker);
    if(stormLevel && buffers.has('brWind')) {
      if(!wind) {
        const node=context.createBufferSource(),gain=context.createGain();
        node.buffer=buffers.get('brWind');node.loop=true;
        node.connect(gain);gain.connect(effectsBus);gain.gain.value=0;node.start();
        wind={node,gain};
      }
      wind.gain.gain.setTargetAtTime(stormLevel,context.currentTime,.045);
    } else if(wind) {
      wind.gain.gain.setTargetAtTime(0,context.currentTime,.018);
      wind.node.stop(context.currentTime+.09);wind=null;
    }
    voices?.update();
    muffled=!!deaf && !loading.signal.aborted;
    setHearing?.(muffled);
    // Minimap interference is visual only, even when a scrambler overlaps it.
    if(nearsight) {
      for(const sound of staticSounds) sound.stop();
      staticSounds.clear();
      nextStatic=0;
    } else if(context && jammed && context.currentTime>=nextStatic) {
      play('interference');nextStatic=context.currentTime+.49;
    }
  }
  function volume() {
    if(!output) return;
    output.gain.setTargetAtTime(master,context.currentTime,.035);
    effectsBus.gain.setTargetAtTime(effectsLevel,context.currentTime,.035);
    voiceBus.gain.setTargetAtTime(voiceLevel,context.currentTime,.035);
  }
  function stopScore(){
    score?.dispose();score=null;
  }
  function prepareScore(url){
    stopScore();
    if(context&&!disabled&&context.decodeAudioData&&!loading.signal.aborted)
      score=filmScore(context,output,url,musicLevel);
  }
  function mix(total,effects,lines,music=100) {
    musicLevel=music/100;score?.mix(musicLevel);
    master=total/100;effectsLevel=effects/100;voiceLevel=lines/100;
    volume();
  }
  function pause() {
    if(!context || disabled) return;
    for(const {voice} of announcements.values()) if(!voice.paused && !voice.ended) {
      voice.pause();paused.add(voice);
    }
    context.suspend().catch(()=>{});
  }
  let cocoonRequest;
  function loadCocoon() {
    return prepareCocoon(context,buffers,cocoonRequest.signal);
  }
  let weatherEnabled=false,weatherRequest;
  function loadWeather(){
    const request=weatherRequest=new AbortController();
    if(context.decodeAudioData)for(const name of weatherClips){
      fetch(weatherURL(name),{signal:request.signal}).then(r=>r.arrayBuffer()).then(data=>context.decodeAudioData(data))
        .then(buffer=>{if(!request.signal.aborted)buffers.set(name,buffer);}).catch(()=>{});
    }
  }
  function weather(enabled){
    if(enabled===weatherEnabled || loading.signal.aborted)return;
    weatherEnabled=enabled;
    if(enabled){
      if(context)loadWeather();
    }else{
      weatherRequest?.abort();
      for(const name of weatherClips)buffers.delete(name);
    }
  }
  function start() {
    if(disabled) return;
    try {
      if(!context) {
        context=new AudioContext();
        output=context.createGain();
        if(weatherEnabled)loadWeather();
        if(cocoonRequest)loadCocoon();
        effectsBus=context.createGain();effectsBus.connect(output);
        shotBus=context.createGain();shotBus.connect(effectsBus);
        voiceBus=context.createGain();voiceBus.connect(output);
        voices=createVoiceEffects(context,voiceBus,camera,listener);
        const limiter=context.createDynamicsCompressor();
        limiter.threshold.value=-12;
        limiter.ratio.value=6;
        limiter.attack.value=.002;
        setHearing=connectHearing(context,output,limiter);
        setHearing(muffled);
        connectOutput(context,limiter);
        volume();
      }
      if(context.state!=='running' || paused.size) context.resume().catch(()=>{});
      for(const voice of paused) voice.play().catch(()=>{});
      paused.clear();
    } catch {
      disabled=true;
    }
  }
  // Generate PCM during asset loading. The range may still be waiting for
  // a user gesture, so this must work without creating an AudioContext.
  const sampleKey=(name,id)=>isShot(name)&&id?name+'-'+id:name;
  async function prepare(extra=[],weapons=[],heroes=[]) {
    weather(heroes.includes('Bruma'));
    let clips;
    if(heroes.includes('Suture')) {
      if(!cocoonRequest) {
        cocoonRequest=new AbortController();
        clips=loadCocoon();
      }
    } else {
      cocoonRequest?.abort();cocoonRequest=null;
    }
    const names=new Set(['step','jump','land','tap','confirm','ricochet','cut','swing',...extra]);
    if(cocoonRequest)names.add('cocoonBurst');
    if(heroes.includes('Bastion'))names.add('alloyBreak');
    if(heroes.some(h=>['Bastion','Dune','Amore','Bruma'].includes(h))){
      names.add('smokeDrop');names.add('smokeWarning');
    }
    for(const contacts of Object.values(cues)) for(const [,name] of contacts)
      if(!isShot(name)) names.add(name);
    const queue=Array.from(names,name=>[name]);
    for(const id of new Set(weapons)) {
      const {slot}=guns[id];
      const name=slot===1?'rifle':'pistol';
      queue.push([noiseKind(name,id)==='suppressed'?'suppressed':name,id]);
    }
    // Called at a load boundary, after the outgoing sounds have stopped.
    const keep=new Set(queue.map(([name,id])=>sampleKey(name,id)));
    if(cocoonRequest) for(const key of cocoonClips) keep.add(key);
    for(const cache of [buffers,prepared])for(const key of cache.keys())
      if(!keep.has(key)&&!weatherClips.includes(key))cache.delete(key);
    let start=performance.now();
    for(const [name,id] of queue) {
      if(loading.signal.aborted || disabled) return;
      const key=sampleKey(name,id);
      if(!buffers.has(key) && !prepared.has(key))
        prepared.set(key,synthesize(name,44100,id));
      if(performance.now()-start>5) {
        await new Promise(resolve=>setTimeout(resolve,0));
        start=performance.now();
      }
    }
    await clips;
  }
  function play(name,slot,source=null,weaponId) {
    if(name==='cocoonBreak') for(const [node,s] of playing) {
      if(s.shell===source && source) {node.stop();playing.delete(node);}
    }
    if(loading.signal.aborted) return;
    // Muting the speakers must never make a player silent to bots.
    const kind=noiseKind(name,weaponId);
    const defusing=name==='defuseStart' || name==='defuseHalf';
    const gainAtListener=kind && worldSound?worldSound(kind,source,defusing?name:weaponId):undefined;
    if(!context||disabled||!master||gainAtListener===0 || (source && isolated(source))) return;
    if(kind==='suppressed' && (name==='pistol' || name==='rifle')) name='suppressed';
    const impact=ultimateImpacts.has(name);
    let level=defusing?1.2:impact?.88:name==='rifle'?.96:name==='pistol'?.62:.63,pan=0;
    if(source) {
      const dx=source.x-camera.position.x,dz=source.z-camera.position.z;
      const distance=Math.hypot(dx,dz);
      // Keep the impact audible near the far edge of a long ultimate. The
      // original distance cutoff, isolation and AI hearing still apply.
      if(gainAtListener!==undefined) level*=impact?Math.sqrt(gainAtListener):gainAtListener;
      else {
        if(distance>40) return;
        level*=.86/(1+.21*distance);
      }
      pan=(dx*camera.matrixWorld.elements[0]+dz*camera.matrixWorld.elements[2])/Math.max(1,distance);
    }
    // Give both defuse cues room in the gunfire mix, including shots already
    // ringing out. Scale by audibility so a distant tap cannot mute the fight.
    if(defusing && level>.08) {
      const now=context.currentTime,volume=shotBus.gain;
      volume.cancelScheduledValues(now);
      volume.setTargetAtTime(1-.34*Math.min(1,level),now,.008);
      volume.setTargetAtTime(1,now+.26,.045);
    }
    const shot=isShot(name),bus=shot?shotBus:effectsBus;
    const key=sampleKey(name,weaponId);
    if(!buffers.has(key)) {
      if(weatherClips.includes(name)||name==='cocoonContain') return;
      const samples=prepared.get(key)??synthesize(name,44100,weaponId);
      prepared.delete(key);
      const buffer=context.createBuffer(1,samples.length,44100);
      buffer.copyToChannel(samples,0);
      buffers.set(key,buffer);
    }
    const sound=context.createBufferSource(),gain=context.createGain();
    sound.buffer=buffers.get(key);
    const pitch=shot||name.startsWith('tape')||name.startsWith('luna')||name.startsWith('sol')?1:pitchByGun[weaponId]??
      (slot===1?.9:slot===2?1.12:1);
    const fixedPitch=name.startsWith('cocoon') || impact || name.startsWith('countdown') || defusing || name==='smokeWarning'||name==='stormWarning';
    sound.playbackRate.value=fixedPitch?1:pitch*(.966+.068*Math.random());
    gain.gain.value=name==='cocoonContain'?level*.19:level;
    sound.connect(gain);
    if(source && context.createStereoPanner) {
      const stereo=context.createStereoPanner();
      stereo.pan.value=Math.max(-1,Math.min(1,pan));
      gain.connect(stereo).connect(bus);
    } else gain.connect(bus);
    if(name==='interference') staticSounds.add(sound);
    // A shot remains at its origin when the shooter crosses the storm.
    playing.set(sound,{gain,shell:name==='cocoonContain'?source:null,source:source && {x:source.x,z:source.z}});
    sound.onended=()=>{playing.delete(sound);staticSounds.delete(sound);};
    sound.start();
  }
  function bind(motion,source=null) {
    bindWeaponCues(motion,play,source);
  }
  function preloadAnnouncement(name) {
    if(!context || disabled) return;
    if(!announcements.has(name)) {
      const version=name.includes('/suture')?'?v=voices6':name.includes('/vitra')?'?v=voices5':name.includes('/')?'?v=voices3':'';
      const voice=bank.create(name,version);
      (voice.element??voice).preload='auto';
      announcements.set(name,{voice});
    }
    return announcements.get(name).voice;
  }
  function announce(name,level=1,isDistant,speaker) {
    if(speaker?.hp<=0 || (speaker && isolated(speaker)) || !master) return;
    const voice=preloadAnnouncement(name);
    if(!voice) return;
    voices.start(announcements.get(name),name,isDistant,speaker);
    voice.volume=level;
    voice.currentTime=0;
    voice.play().catch(()=>{});
    return voice;
  }
  // Fade the old round before the opening call. Keep the mixer settings
  // and decoded samples, but discard positional audio and timed ducking.
  function resetRound(keepVoice) {
    muffled=false;
    setHearing?.(false,true);
    if(!context || disabled || loading.signal.aborted) return;
    const now=context.currentTime;
    for(const [node,{gain}] of playing) {
      gain.gain.setTargetAtTime(0,now,.004);
      node.stop(now+.025);
    }
    playing.clear();
    staticSounds.clear();
    nextStatic=0;
    if(wind) {
      wind.gain.gain.setTargetAtTime(0,now,.01);
      wind.node.stop(now+.06);
      wind=null;
    }
    shotBus.gain.cancelScheduledValues(now);
    shotBus.gain.setTargetAtTime(1,now,.008);
    for(const {voice} of announcements.values()) {
      if(voice===keepVoice) continue;
      if(!voice.paused) voice.pause();
      paused.delete(voice);
    }
    voices.reset(keepVoice);
  }
  // Release gameplay audio before starting the result announcer. The output
  // bus and volume control stay available through the scoreboard.
  function endMatch() {
    stopScore();loading.abort();weatherRequest?.abort();cocoonRequest?.abort();
    for(const node of playing.keys()) node.stop();
    wind?.node.stop();
    wind=null;
    playing.clear();
    staticSounds.clear();
    buffers.clear();prepared.clear();
    voices?.dispose();
    for(const {voice,source,analyser} of announcements.values()) {
      voice.pause();
      source?.disconnect();
      analyser?.disconnect();
      const element=voice.element??voice;
      element.removeAttribute('src');
      element.load();
    }
    announcements.clear();
    bank.clear();
    paused.clear();
    muffled=false;
    setHearing?.(false,true);
  }
  function dispose() {
    endMatch();
    disabled=true;
    if(context && context.state!=='closed') context.close().catch(()=>{});
  }
  return {start,pause,mix,prepare,weather,prepareScore,scoreAt:t=>score?.sync(t),stopScore,play,bind,announce,preloadAnnouncement,hearing,resetRound,endMatch,dispose,silence:p=>voices?.silence(p),
    get calls(){return master?voices?.active:null;}};
}
