import {noiseKind} from './acoustics.js?v=suture1';
// Cue times in seconds on the actual hand clips. Crossing a marker triggers
// just that sound, so interrupted reloads cannot keep playing future cues.
export const cues={
  AKDraw:[[0,'lift'],[.23,'catch'],[.45,'rack'],[.633,'lock']],
  Draw:[[0,'lift'],[.18,'slide'],[.45,'rack'],[.633,'lock']],
  KnifeDraw:[[0,'lift'],[.15,'blade']],
  BoltFire:[[0,'rifle'],[.225,'rack'],[.55,'lock']],
  BoltDraw:[[0,'lift'],[.23,'catch'],[.41,'rack'],[.705,'lock']],
  BoltReload:[[.05,'lift'],[.42,'catch'],[.53,'remove'],[1.04,'lift'],[1.49,'slide'],
    [1.74,'seat'],[1.98,'rack'],[2.30,'lock']],
  AKFire:[[0,'rifle']], Fire:[[0,'pistol']],
  AKReload:[[.05,'lift'],[.42,'catch'],[.53,'remove'],[1.04,'lift'],[1.49,'slide'],
    [1.74,'seat'],[2.022,'rack'],[2.216,'lock']],
  Reload:[[.05,'lift'],[.27,'catch'],[.35,'remove'],[.67,'lift'],[1.03,'slide'],[1.34,'seat'],[1.58,'rack'],[1.765,'lock']],
  Slash:[[.06,'swing']],Stab:[[.19,'swing']]
};

// Short mono samples built locally. Layer the transient, filtered air,
// resonant metal and early reflections, then cache for automatic fire.
export function synthesize(name,rate=44100) {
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
  switch(name) {
    case 'ricochet':
      layer(0,.118,.32,655,192);air(0,.096,.28,630,4300);break;
    case 'dash':
      air(0,.33,.84,180,3100,.023);layer(0,.27,.51,590,76);break;
    case 'surge':
      for(let i=0;i<5;i++) layer(i*.092,.33,.26,220*1.3**i,390*1.3**i,false,.028);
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
    case 'echo':
      for(let i=0;i<3;i++) layer(i*.102,.46,.19,344*2**(i/3),330*2**(i/3),false,.026);
      air(0,.56,.18,1100,5100,.11);
      break;
    case 'warp':
      air(0,.32,.39,360,4700,.013);
      layer(.01,.27,.33,1260,87);
      layer(.04,.36,.18,255,550);
      break;
    case 'suppressed':
      air(0,.072,.54,150,2600);
      layer(0,.118,.39,385,78);
      air(.01,.135,.39,80,960);
      metal(.031,.09,1.13);
      break;
    case 'rifle':
      air(0,.096,1.55,730,14800);
      air(.001,.36,1.55,80,2900);
      layer(0,.23,.91,226,52);
      layer(.004,.1,.38,570,156);
      metal(.032,.51,.93);metal(.066,.39,.75);
      air(.042,.64,.72,110,1700,.022);
      break;
    case 'pistol':
      air(0,.093,.99,260,5200);
      layer(0,.123,.6,374,90);
      air(.005,.14,.84,90,1300);
      metal(.012,.31,1.55);metal(.066,.34,1.21);
      break;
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
    case 'lift': air(0,.32,.48,260,3300,.054);air(.07,.18,.38,100,950,.032);break;
    case 'slide': air(0,.25,.46,1500,7800,.045);metal(.026,.19,2);break;
    case 'catch': metal(0,.47,1.55);metal(.024,.24,2.05);break;
    case 'remove': metal(0,.56,.83);air(.012,.22,.66,420,6600,.028);metal(.086,.29,1.18);break;
    case 'defused':
    case 'seat': metal(0,.82,.82);layer(0,.12,.35,186,115);metal(.039,.55,1.48);break;
    case 'rack': air(0,.145,.79,770,9600,.026);metal(.08,.59,.68);break;
    case 'lock': metal(0,.97,1.08);metal(.016,.61,.69);air(.02,.19,.43,180,2800);break;
    case 'blade': air(0,.29,.52,1800,9600,.035);layer(.02,.36,.083,3160,2820);break;
    case 'swing': air(0,.24,.86,110,1950,.058);air(.043,.175,.45,540,6200,.032);break;
    case 'wall':
      metal(0,.83,1.38);metal(.038,.45,1.62);
      layer(0,.36,.14,2100,2025);air(.007,.2,.46,270,4400);break;
    case 'ground':
      layer(0,.19,.48,160,72);air(0,.23,1.26,60,2300);
      metal(.003,.79,.74);metal(.079,.43,.98);metal(.151,.23,.86);
      air(.09,.27,.41,270,4000,.019);break;
    case 'cut': air(0,.2,.88,940,9200,.014);metal(.008,.45,1.87);break;
    default: throw new Error('Unknown weapon sound '+name);
  }
  if(name==='rifle'||name==='pistol') {
    const dry=mix.slice(0,end);
    for(const [delay,gain] of [[.049,.14],[.093,.09],[.152,.054]]) {
      const offset=Math.round(delay*rate);
      for(let i=0;i<dry.length;i++) mix[i+offset]+=gain*dry[i];
      end=offset+dry.length;
    }
  }
  const samples=mix.slice(0,end);
  for(let i=0;i<samples.length;i++) samples[i]=Math.tanh(samples[i]);
  return samples;
}

export function ultimateVoice(caster,listener) {
  const side=caster.team===listener.team?'ally':'enemy';
  return 'ultimate-v2/'+caster.hero.toLowerCase()+'-'+side;
}

export function createWeaponAudio(menu,camera,worldSound) {
  let context,output,disabled=false;
  const announcements=new Map();
  const buffers=new Map();
  const label=document.createElement('label');
  label.className='sensitivity';
  label.innerHTML='Âm thanh <input type="range" min="0" max="100" value="65" aria-label="Âm thanh"><output></output>';
  menu.querySelector('button').before(label);
  const input=label.querySelector('input');
  try {input.value=localStorage.getItem('shortfuse.volume')??65;} catch {}
  let muffled=false,nextStatic=0;
  function hearing(deaf,jammed) {
    if(muffled!==!!deaf) {muffled=!!deaf;volume();}
    if(context && jammed && context.currentTime>=nextStatic) {play('interference');nextStatic=context.currentTime+.49;}
  }
  function volume() {
    label.querySelector('output').value=input.value+'%';
    if(output) output.gain.setTargetAtTime(input.valueAsNumber/100*(muffled?.17:1),context.currentTime,.035);
  }
  input.oninput=()=>{
    volume();
    try {localStorage.setItem('shortfuse.volume',input.value);} catch {}
  };
  volume();

  function start() {
    if(disabled) return;
    try {
      if(!context) {
        context=new AudioContext();
        output=context.createGain();
        const limiter=context.createDynamicsCompressor();
        limiter.threshold.value=-12;
        limiter.ratio.value=6;
        limiter.attack.value=.002;
        output.connect(limiter).connect(context.destination);
        volume();
      }
      if(context.state!=='running') context.resume().catch(()=>{});
    } catch {
      disabled=true;
      input.disabled=true;
    }
  }
  function play(name,slot,source=null,weaponId) {
    // Muting the speakers must never make a player silent to bots.
    const kind=noiseKind(name,weaponId);
    const gainAtListener=kind && worldSound?worldSound(kind,source):undefined;
    if(!context||disabled||!input.valueAsNumber||gainAtListener===0) return;
    if(kind==='suppressed') name='suppressed';
    let level=name==='rifle'?.96:name==='pistol'?.62:.63,pan=0;
    if(source) {
      const dx=source.x-camera.position.x,dz=source.z-camera.position.z;
      const distance=Math.hypot(dx,dz);
      if(gainAtListener!==undefined) level*=gainAtListener;
      else {
        if(distance>40) return;
        level*=.86/(1+.21*distance);
      }
      pan=(dx*camera.matrixWorld.elements[0]+dz*camera.matrixWorld.elements[2])/Math.max(1,distance);
    }
    if(!buffers.has(name)) {
      const samples=synthesize(name);
      const buffer=context.createBuffer(1,samples.length,44100);
      buffer.copyToChannel(samples,0);
      buffers.set(name,buffer);
    }
    const sound=context.createBufferSource(),gain=context.createGain();
    sound.buffer=buffers.get(name);
    const pitch=({mp5:1.36,m1a:.81,m700:.67,acr:1.04,deagle:.87,p228:1.23})[weaponId]??
      (slot===1?.9:slot===2?1.12:1);
    const fixedPitch=name.startsWith('countdown') || name==='defuseStart' || name==='defuseHalf' || name==='smokeWarning';
    sound.playbackRate.value=fixedPitch?1:pitch*(.966+.068*Math.random());
    gain.gain.value=level;
    sound.connect(gain);
    if(source && context.createStereoPanner) {
      const stereo=context.createStereoPanner();
      stereo.pan.value=Math.max(-1,Math.min(1,pan));
      gain.connect(stereo).connect(output);
    } else gain.connect(output);
    sound.start();
  }
  function bind(motion,source=null) {
    motion.onInterval=(clip,from,to)=>{
      const id=motion.weaponId;
      const markers=cues[id==='m700'?clip.replace(/^AK/,'Bolt'):clip]||[];
      for(const [time,name] of markers) {
        if(from<time&&to>=time) play(name==='pistol' && id!=='usp'?'rifle':name,motion.slot,source,id);
      }
    };
  }
  function preloadAnnouncement(name) {
    if(!context || disabled) return;
    if(!announcements.has(name)) {
      const voice=new Audio('./audio/'+name+'.mp3');
      voice.preload='auto';
      context.createMediaElementSource(voice).connect(output);
      announcements.set(name,voice);
    }
    return announcements.get(name);
  }
  function announce(name,level=1) {
    if(!input.valueAsNumber) return;
    const voice=preloadAnnouncement(name);
    if(!voice) return;
    voice.volume=level;
    voice.currentTime=0;
    voice.play().catch(()=>{});
    return voice;
  }
  return {start,play,bind,announce,preloadAnnouncement,hearing};
}
