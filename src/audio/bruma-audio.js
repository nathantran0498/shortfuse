export const weatherClips=['brFog','brCloud','brSuction','brPull','brThrow','brRise','brWind','brFade','brDial'];
export const weatherURL=name=>'./assets/sounds/'+name+'.mp3';
export const releaseCue={mistJet:'brFog',pressure:'brThrow',coldSmoke:'brCloud',cyclone:'brRise'};

// The room follows its own pause and speed controls, independent of the match.
export function weatherPlayer() {
  const playing=new Set();
  function clear() {
    for(const clip of playing) clip.pause();
    playing.clear();
  }
  function update(action,speed,paused) {
    if(!action || !releaseCue[action.kind]) return;
    const cues=action.cues??=new Set();
    const cue=(name,volume=.45)=>{
      if(cues.has(name) || paused) return;
      cues.add(name);
      const clip=new Audio(weatherURL(name));
      clip.volume=volume;clip.dataset.cue=name;
      clip.onended=()=>playing.delete(clip);
      playing.add(clip);
    };
    if(action.kind==='cyclone' && action.age>.12) cue('brDial');
    if(action.gesture.spent) cue(releaseCue[action.kind]);
    const age=action.weatherAge;
    if(action.kind==='pressure' && age>=.36) cue('brSuction');
    if(action.kind==='pressure' && age>=1.16) cue('brPull');
    if(action.kind==='cyclone' && age>=1.5) cue('brWind',.19);
    if(action.kind==='cyclone' && age>=17.1) {
      for(const clip of playing) if(clip.dataset.cue==='brWind') {clip.pause();playing.delete(clip);}
      cue('brFade');
    }
    for(const clip of playing) {
      clip.playbackRate=speed;
      if(paused) clip.pause();
      else if(clip.paused) clip.play().catch(()=>playing.delete(clip));
    }
  }
  return {clear,update};
}
