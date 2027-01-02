import {createVoiceBank} from './voice-bank.js';
import {voiceLibrary} from './ability-voices.js';
import {intercepts,recast,crossing} from '../agents/warden/warden-motion.js';
import {wardenSpec} from '../agents/warden/warden-devices.js';

// Event list doubles as a cue sheet for offline capture. Contact is the
// reference for the timer, not the moment the hand starts its throw.
export function wardenCues({key,perform,release,contact}){
  const events=[];
  const add=(at,id,pan=0,gain=1,length=0)=>events.push({at,id,pan,gain,length});
  add(.045,'draw',.19);add(.318,'latch',.11,.74);add(.48,'ready',0,.65);
  if(!perform)return events;
  const hit=(time,...args)=>add(contact+time,...args);
  const spec=wardenSpec[key];
  add(release-.125,'throw',key==='E'?-.24:.14,key==='X'?1.28:1);
  hit(0,'impact',key==='E'?-.55:0,key==='X'?1.23:.87);
  if(key==='Q'){
    hit(.066,'servo');hit(spec.arm,'ready');
    hit(recast,'switch');hit(recast,'field',0,.38,spec.duration);
    intercepts.forEach((t,i)=>hit(t,'zap',[-.46,.49,-.12][i]));
    hit(recast+spec.duration,'collapse');
  }else if(key==='C'){
    hit(0,'bind');hit(.11,'field',0,.95,spec.duration-.11);
    hit(.17,'snap',-.52);hit(.21,'snap',.52);
    hit(spec.duration,'collapse');
  }else if(key==='E'){
    hit(.008,'bridge',-.39);hit(spec.link,'latch',.6);hit(spec.link,'ready',.46,.78);
    hit(spec.link,'field',0,.52,crossing-spec.link);
    hit(crossing,'trip',.08);hit(crossing+spec.delay,'scan',.14);
  }else{
    hit(.035,'servo');hit(0,'coil',0,1,spec.fuse);
    for(let n=0;n<spec.fuse*4;n++){
      const fast=n/4>=spec.fuse-2;
      if(fast||n%4===0)hit(n/4,fast?'alarm':'tick',0,fast?.63:.81);
    }
    hit(spec.fuse,'pulse',0,1,spec.sweep);hit(spec.fuse+spec.sweep,'collapse',0,.8);
  }
  return events.sort((a,b)=>a.at-b.at);
}

// Dry metallic transients, narrow electrical whines and a low magnetic bed.
// Seed the noise so the recording and the studio play identical takes.
export function wardenSample(name,rate) {
  const id=name.slice(3),length=id==='pulse'?wardenSpec.X.sweep:0;
  return wardenSound({perform:true,duration:length+1.05},rate,[{id,at:0,pan:0,gain:1,length}])[0];
}
export function wardenSound(action,rate=48000,cues=wardenCues(action)){
  const size=Math.ceil(rate*(action.perform?action.duration:1.22));
  const left=new Float32Array(size),right=new Float32Array(size);
  let seed=871;
  for(const {id,at,pan,gain,length} of cues){
    const start=Math.round(rate*at);
    function layer(offset,duration,hz,end,volume,noise=0,shape=4,attack=.004,drift=0,mod=0){
      const base=start+Math.round(rate*offset),n=Math.min(size-base,Math.floor(duration*rate));
      let phase=0,lp=0;
      for(let i=0;i<n;i++){
        const t=i/rate,u=t/duration,f=hz+(end-hz)*(1-(1-u)**3);
        const x=pan+drift*(u-.5);
        const env=Math.min(1,t/attack,(duration-t)/.024)*Math.exp(-shape*u);
        phase+=6.2831853*f/rate;
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        const white=seed/2147483648-1;
        lp+=(white-lp)*Math.min(1,6.28*f/rate);
        const wave=noise?lp*noise:Math.sin(phase+.22*Math.sin(phase*2.04));
        const val=gain*volume*env*wave*(mod?.7+.3*Math.sin(t*mod*6.283):1);
        left[base+i]+=val*(1-x);right[base+i]+=val*(1+x);
      }
    }
    function click(t,level){
      layer(t,.059,6400,1040,.31*level,1,6,.0007);
      layer(t,.083,1940,1630,.119*level,0,7,.0004);
      layer(t,.106,444,191,.23*level,0,6,.001);
    }
    switch(id){
      case 'draw':
        layer(0,.33,450,2800,.32,1,3,.075,-.58);
        click(.046,.83);click(.085,.47);break;
      case 'latch':
        click(0,1.05);click(.046,.86);
        layer(.021,.15,305,77,.23);break;
      case 'ready':
        layer(0,.13,540,1420,.102);layer(.063,.24,1790,1750,.084);
        layer(0,.19,117,75,.144);break;
      case 'throw':
        layer(0,.34,282,1880,.52,1.04,2.1,.122,-.69);
        layer(.017,.285,198,48,.154,0,2,.096);break;
      case 'impact':
        layer(0,.37,201,48,.53,0,4.4,.001);
        layer(.002,.248,2090,220,.44,1,4.6,.001);
        click(.016,.86);click(.044,.56);break;
      case 'servo':
        layer(0,.59,160,590,.087,0,1,.058,.28,45);
        layer(.065,.49,3190,1400,.154,1,1,.044,.13,32);
        click(.247,.56);click(.48,.81);break;
      case 'switch':
        click(0,1);layer(0,.41,320,1040,.163);
        layer(.045,.45,128,66,.23);break;
      case 'field':
        layer(0,length,77,66,.117,0,.28,.09,.26,5);
        layer(0,length,124,152,.053,0,.33,.16,-.4,7);
        layer(0,length,1220,650,.071,1,.19,.19,.45,13);break;
      case 'zap':
        layer(0,.175,2920,124,.19,0,3.5,.001);
        layer(0,.217,770,51,.34,0,4.4,.001);
        layer(0,.164,6600,400,.39,1,3.7,.001);
        layer(.032,.258,2170,1840,.073,0,4,.002,-.19,51);break;
      case 'bind':
        layer(0,.78,96,37,.41,0,3,.014);
        layer(.005,.52,2560,180,.44,1,2.8,.01,.88);
        layer(.043,.48,543,108,.14,0,2,.02,-.75,19);break;
      case 'snap':
        click(0,.85);layer(0,.36,918,248,.137,0,4,.002,.19,26);break;
      case 'bridge':
        layer(0,.363,370,1490,.137,0,.25,.034,1.08);
        layer(0,.355,3270,540,.25,1,.7,.043,.9);break;
      case 'trip':
        layer(0,.54,608,139,.18,0,2,.002,-.47,19);
        layer(0,.58,188,67,.28);click(0,.73);break;
      case 'scan':
        layer(0,.38,590,1760,.11,0,3,.007,.78,14);
        layer(.038,.39,2180,219,.32,1,2.7,.013,-.69);
        layer(0,.54,124,54,.22);break;
      case 'coil':
        layer(0,length,42,101,.088,0,0,.36,-.35,5);
        layer(0,length,172,411,.032,0,0,.58,.4,7);
        layer(length-1.6,1.6,180,2200,.117,1,0,1.45,.13,22);break;
      case 'tick':case 'alarm':{
        const f=id==='alarm'?1260:880;
        layer(0,.155,f,f,.132,0,3.3,.002);layer(0,.13,f*1.99,f*1.95,.038);
        layer(0,.16,181,48,.18);break;
      }
      case 'pulse':
        layer(0,.93,164,36,.71,0,3.4,.003);
        layer(.04,length,63,46,.25,0,1.4,.023);
        layer(0,length+.45,4220,135,.72,1,2.9,.012,.97);
        layer(.02,length,814,94,.174,0,3.9,.032,-.87,21);
        layer(.23,length,1380,313,.34,1,1.4,.34,-.8,9);break;
      case 'collapse':
        layer(0,.39,1330,120,.184,0,3.1,.01,-.31);
        layer(.064,.43,116,44,.267);layer(.042,.4,1700,220,.24,1);break;
    }
  }
  const delay=Math.round(.079*rate);
  for(let i=0;i<size;i++){
    const a=left[i],b=right[i];
    left[i]=.84*Math.tanh(a+(right[i-delay]||0)*.22);
    right[i]=.84*Math.tanh(b+(left[i-delay-613]||0)*.22);
  }
  return [left,right];
}

// The room plays the same recorded takes as the voice director. The
// detection line belongs to the first hit, not every frame of the effect.
export function studioDialogue(hero){
  const bank=createVoiceBank();
  const clips=new Map(voiceLibrary(hero).map(g=>[g.key,g.clips]));
  const next=new Map();
  let current,voice;
  function play(key){
    const choices=clips.get(key),n=next.get(key)||0;
    if(!choices?.length)return;
    next.set(key,(n+1)%choices.length);
    voice?.pause();
    const name=choices[n];
    voice=bank.create(name);
    voice.volume=.65;
  }
  function clear(){
    voice?.pause();voice=current=null;
  }
  function update(action,speed,paused,enemy){
    if(action!==current){clear();current=action;}
    if(paused||!action?.perform){voice?.pause();return;}
    const {key,time,landed}=action;
    if(time>=0&&!action.called){
      action.called=true;
      play(key==='X'?(enemy?'enemy':'ally'):key);
    }
    const hit=action.reply??(key==='Q'&&landed>=intercepts[0]?'q-first-intercept':
      key==='E'&&landed>=crossing?'e-detect':null);
    if(hit&&!action.reported&&(!voice||voice.ended||voice.error)){
      action.reported=true;
      play(hit==='x-caught'?(enemy?'caught-enemy':'caught-ally'):hit);
    }
    if(voice&&!voice.ended&&!voice.error){
      voice.playbackRate=speed;
      if(voice.paused)voice.play().catch(()=>{});
    }
  }
  return {update,clear};
}

// While the buffer is running, sample its clock instead of restarting it
// on dropped video frames. Pausing or switching takes releases the source.
export function wardenPlayer(){
  let ctx,node,take,rate=1,base=0,when=0;
  const buffers=new Map(),speech=typeof Audio==='function'?studioDialogue('Warden'):null;
  function unlock(){
    if(!window.AudioContext)return;
    ctx??=new AudioContext();
    if(ctx.state==='suspended')ctx.resume().catch(()=>{});
    return ctx;
  }
  function stopSound(){
    if(node){node.stop();node.disconnect();node=null;}
    take=null;
  }
  function elapsed(action,dt){
    if(action!==take||!node||ctx.state!=='running')return dt;
    return Math.max(0,base+(ctx.currentTime-when)*rate-action.age);
  }
  function clear(){stopSound();speech?.clear();}
  function update(action,speed,paused,enemy){
    if(!ctx||ctx.state!=='running'||action?.kind!=='warden'){clear();return;}
    speech?.update(action,speed,paused,enemy);
    if(paused){stopSound();return;}
    const id=action.key+Number(action.perform);
    if(!buffers.has(id)){
      const channels=wardenSound(action);
      const buffer=ctx.createBuffer(2,channels[0].length,48000);
      channels.forEach((data,i)=>buffer.copyToChannel(data,i));buffers.set(id,buffer);
    }
    const buffer=buffers.get(id);
    if(action.age>=buffer.duration){clear();return;}
    if(take===action&&speed===rate)return;
    stopSound();take=action;rate=speed;base=action.age;when=ctx.currentTime;
    node=ctx.createBufferSource();node.buffer=buffer;node.playbackRate.value=rate;
    node.connect(ctx.destination);node.start(when,base);
  }
  return {unlock,clear,update,elapsed};
}
