import {playerStorage} from '../../cloud/storage.js';
import {bindWeaponCues,synthesize} from '../../audio/weapon-audio.js';
import {orreryDial} from '../../weapons/orrery.js';
import {rewindMeter} from '../../weapons/rewind-meter.js';
import {noiseKind} from '../../audio/acoustics.js';
import {controls} from '../../core/controls.js';

// Follow the viewer's clip clock, including slow motion, pause and replay.
export function rewindPreview(id='bm93r') {
  const dials={m700:orreryDial('m700'),m1a:orreryDial('m1a')};
  const playing=new Set();
  let first=true;
  const motion={weaponId:id,
    get firstPerson(){return first;},
    set firstPerson(value){
      if(first===value) return;
      first=value;
      for(const source of playing) source.stop();
      playing.clear();
    },slot:id==='bm93r'?2:1,rewind:rewindMeter(),
    get orrery(){return dials[this.weaponId];}
  };
  const samples=new Map();
  let context,volume=.65;
  try { volume=Math.min(1,Math.max(0,Number(playerStorage.getItem('shortfuse.volume')??65)/100)); } catch {}
  function unlock() {
    if(!window.AudioContext || !volume || !controls.effects) return;
    context??=new AudioContext();
    if(context.state==='suspended') context.resume().catch(()=>{});
  }
  window.addEventListener('pointerdown',unlock);
  window.addEventListener('keydown',unlock);
  bindWeaponCues(motion,name=>{
    if(!context || document.hidden) return;
    if(motion.firstPerson===false && noiseKind(name,motion.weaponId)==='suppressed') name='suppressed';
    const key=motion.weaponId+':'+name;
    if(!samples.has(key)) {
      const sample=synthesize(name,44100,motion.weaponId);
      const buffer=context.createBuffer(1,sample.length,44100);
      buffer.copyToChannel(sample,0);
      samples.set(key,buffer);
    }
    const source=context.createBufferSource(),gain=context.createGain();
    source.buffer=samples.get(key);
    gain.gain.value=volume*controls.effects/100*.46;
    if(name==='rack'||name==='lock') source.playbackRate.value=motion.weaponId==='mp5'?1.18:1.24;
    source.connect(gain).connect(context.destination);
    playing.add(source);
    source.onended=()=>playing.delete(source);
    source.start();
  });
  return motion;
}
