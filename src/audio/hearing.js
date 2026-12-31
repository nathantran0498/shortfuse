// A short, diffuse reflection rather than a distinct repeat. One mono
// impulse filters the stereo channels independently, preserving direction.
function reflections(context) {
  const rate=context.sampleRate,delay=.009,length=.12;
  const buffer=context.createBuffer(1,Math.ceil(length*rate),rate);
  const samples=buffer.getChannelData(0);
  // Keep reflection times fixed across devices with different sample rates.
  const density=24000;
  let seed=127;
  for(let i=0;i<(length-delay)*density;i++) {
    const t=i/density;
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    samples[Math.floor((delay+t)*rate)]+=(seed/2147483648-1)*Math.min(1,t/.004)*Math.exp(-44*t);
  }
  const scale=1/Math.sqrt(samples.reduce((sum,x)=>sum+x*x,0));
  for(let i=0;i<samples.length;i++)samples[i]*=scale;
  const room=context.createConvolver();
  room.normalize=false;
  room.buffer=buffer;
  return room;
}

// Crossfade after positional mixing and before the output limiter. Only
// feed the filters during the debuff, including sounds already in flight.
export function connectHearing(context,input,output) {
  const dry=context.createGain();
  input.connect(dry).connect(output);
  let wet,tail,active=false;
  function setup() {
    wet=context.createGain();
    wet.gain.value=0;
    const low=context.createBiquadFilter();
    low.type='lowpass';
    low.frequency.value=620;
    low.Q.value=-3; // Lowpass Q is expressed in dB in Web Audio.
    const body=context.createBiquadFilter();
    body.type='peaking';
    body.frequency.value=235;
    body.Q.value=.85;
    body.gain.value=2.5;
    input.connect(wet).connect(low).connect(body).connect(output);
    tail=context.createGain();
    tail.gain.value=0;
    body.connect(reflections(context)).connect(tail).connect(output);
  }
  return (enabled,reset=false)=>{
    if(enabled===active && !reset)return;
    active=enabled;
    if(!wet && !active)return;
    if(!wet)setup();
    const now=context.currentTime,fade=reset ? .004 : active ? .012 : .045;
    dry.gain.setTargetAtTime(active?0:1,now,fade);
    wet.gain.setTargetAtTime(active?1:0,now,fade);
    tail.gain.setTargetAtTime(active ? .28 : 0,now,fade);
  };
}
