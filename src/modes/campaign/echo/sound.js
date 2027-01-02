import {controls} from '../../../core/controls.js';
import {synthesize,bindWeaponCues} from '../../../audio/weapon-audio.js';
export function sound(camera,session){
  const cache=new Map();
  let ctx,gain;
  function resume(){
    if(!window.AudioContext)return;
    if(!ctx){
      ctx=new AudioContext();gain=ctx.createGain();gain.gain.value=session.volume;
      const limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-12;
      gain.connect(limiter);limiter.connect(ctx.destination);
    }
    ctx.resume().catch(()=>{});
  }
  function play(name,pos,gun,delay=0,strength=1,rate=1){
    if(!ctx)return;
    const id=name+(gun||'');
    if(!cache.has(id)){
      const data=synthesize(name,ctx.sampleRate,gun),b=ctx.createBuffer(1,data.length,ctx.sampleRate);
      b.copyToChannel(data,0);cache.set(id,b);
    }
    const s=ctx.createBufferSource(),vol=ctx.createGain();
    s.buffer=cache.get(id);s.playbackRate.value=rate;s.connect(vol);
    if(pos){
      const pan=ctx.createStereoPanner();
      const x=pos.x-camera.position.x,z=pos.z-camera.position.z,r=Math.hypot(x,z);
      pan.pan.value=(camera.matrixWorld.elements[0]*x+camera.matrixWorld.elements[2]*z)/Math.max(1,r);
      strength*=.86/(1+r*.16);vol.connect(pan);pan.connect(gain);
    }else vol.connect(gain);
    vol.gain.value=strength*controls.effects/100;s.start(ctx.currentTime+delay);
  }
  let speaking;
  function silence(){
    speaking?.source?.stop();
    speaking=null;
  }
  async function voice(p,name){
    const clip=name;
    if(!ctx||!p.hp||!clip||speaking&&p.id)return;
    silence();
    const line=speaking={p};
    try{
      const bytes=await (await fetch(await session.voice(clip))).arrayBuffer();
      const buffer=await ctx.decodeAudioData(bytes);
      if(line!==speaking||!p.hp)return;
      const src=line.source=ctx.createBufferSource();
      const volume=ctx.createGain();volume.gain.value=controls.voices/100;
      src.buffer=buffer;src.connect(volume);volume.connect(gain);
      src.onended=()=>{if(speaking===line)speaking=null};
      src.start();
    }catch{if(line===speaking)speaking=null}
  }
  function event(e){
    if(e.type==='down'&&speaking?.p===e.p)silence();
    if(e.type==='skill'&&e.who){
      const id=e.who.hero.toLowerCase();
      const path='abilities/'+id+'-'+e.key.toLowerCase()+'-';
      voice(e.who,e.key==='X'?'ultimate-v2/'+id+'-ally':path+(Math.random()<.5&&session.hasVoice(path+'b')?'b':'a'));
    }
    if(e.type==='shot'&&e.who.id!==0){
      if(e.id==='sentinelMG')play('rifle',e.from,'acr',0,1.23,.78);
      else play('rifle',e.from,e.who.type==='Marksman'?'m700':'ak');
    }
    if(['blast','break-module','cannon','sentinel-defeated'].includes(e.type))play('boom',e.pos||e.to,undefined,0,1.2,.78);
    if(e.type==='impact'&&e.who.id===0)play(e.zone==='head'?'lock':'wall',null,null,0,.38,1.24);
    if(e.type==='contact'||e.type==='lock'||e.type==='sniper')play('stormWarning',null,null,0,.6);
    if(e.type==='lift'||e.type==='mobile')play('stationRoll');
    if(e.type==='rocket'||e.type==='intercept')play('zArc',e.from);
    if(e.type==='deploy'||e.type==='skill')play('deploy',e.e);
    if(e.type==='hurt'&&e.p.id===0)play('ground',null,null,0,.65,.78);
    if(e.type==='knife-hit')play('swing',e.e,null,0,.97,1.25);
    if(e.type==='bay'){
      play('stationLatch',e.pos);
      play('lock',e.pos,null,.16,1.05,1.14);play('lock',e.pos,null,.49,1.05,1.14);
    }
    if(e.type==='knock'){play('seat',null,null,0,1,.6);play('seat',null,null,.38,1,.6)}
    if(['clear','interact','revive'].includes(e.type))play('defused');
    if(e.type==='shop'||e.type==='won')play('stationLatch');
  }
  let score;
  function stop(){silence();if(score){if(score.buffer)score.stop();score=null}}
  async function music(){
    if(!session.music)return;
    if(!ctx)return;
    stop();
    const source=score=ctx.createBufferSource(),volume=ctx.createGain();
    try{
      const response=await fetch('./assets/audio/transit/mirage.mp3');
      if(!response.ok)throw Error('HTTP '+response.status);
      source.buffer=await ctx.decodeAudioData(await response.arrayBuffer());
    }catch(error){if(score===source)score=null;console.warn('Nhạc ECHO',error);return}
    if(source!==score)return;
    volume.gain.value=.63*controls.musicLevel/100;
    source.connect(volume);volume.connect(gain);source.start();
  }
  return {voice,dispose(){stop();cache.clear();ctx?.close().catch(()=>{})},resume,play,event,music,stop,mute:()=>ctx?.suspend(),bind:motion=>bindWeaponCues(motion,(name,slot,source,gun)=>play(gun==='usp'&&name==='pistol'?'suppressed':name,null,gun))};
}
