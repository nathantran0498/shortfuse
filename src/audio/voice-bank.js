// Source pages use loose MP3s. The release embeds the byte offsets once in
// the shared module, so finding the right pack needs no extra HTTP request.
const index=typeof __VOICE_PACKS__==='undefined' ? {} : __VOICE_PACKS__;

export function createVoiceBank(entries=index) {
  const packs=new Map(),urls=new Map();
  let controller=new AbortController();
  function url(name,version='') {
    const entry=entries[name];
    // In local builds the match and studio both load the loose recordings.
    if(name.startsWith('ultimate-v2/suture-')) version='?v=sutureX2';
    if(!entry) return './assets/'+(name.includes('/')?'voices/':'sounds/')+name+'.mp3'+version;
    if(urls.has(name)) return urls.get(name);
    const [file,start,size]=entry,{signal}=controller;
    if(!packs.has(file)) {
      const request=fetch('./assets/voices/'+file,{signal}).then(response=>{
        if(!response.ok) throw Error(file+' HTTP '+response.status);
        return response.blob();
      }).catch(error=>{
        if(!signal.aborted) packs.delete(file);
        throw error;
      });
      packs.set(file,request);
    }
    return packs.get(file).then(blob=>{
      signal.throwIfAborted();
      if(blob.size<start+size) {
        packs.delete(file);
        throw Error('Incomplete voice pack '+file);
      }
      if(!urls.has(name)) urls.set(name,URL.createObjectURL(blob.slice(start,start+size,'audio/mpeg')));
      return urls.get(name);
    });
  }
  function create(name,version) {
    if(!entries[name]) return new Audio(url(name,version));
    return new PackedVoice(()=>url(name));
  }
  function clear() {
    controller.abort();
    controller=new AbortController();
    for(const src of urls.values()) URL.revokeObjectURL(src);
    urls.clear();
    packs.clear();
  }
  return {url,create,clear,has:name=>Object.hasOwn(entries,name)};
}

// Keep one native element per clip for Web Audio routing. Pending playback
// counts as busy and can be cancelled on death, pause or a change of round.
class PackedVoice {
  element=new Audio();
  pending=null;
  constructor(resolve) {
    this.resolve=resolve;
    this.loadSource().catch(()=>{}); // A failed preload can be retried on play.
  }
  loadSource() {
    if(!this.loading) {
      this.failure=null;
      this.loading=Promise.resolve(this.resolve()).then(src=>{
        this.element.src=src;
      }).catch(error=>{
        this.loading=null;
        this.failure=error;
        throw error;
      });
    }
    return this.loading;
  }
  get paused(){return !this.pending && this.element.paused;}
  get ended(){return this.element.ended;}
  get error(){return this.failure || this.element.error;}
  get readyState(){return this.element.readyState;}
  set currentTime(t){this.element.currentTime=t;}
  set volume(level){this.element.volume=level;}
  set playbackRate(rate){this.element.playbackRate=rate;}
  async play() {
    const ticket=this.pending={};
    try {
      if(!this.element.src) await this.loadSource();
      if(this.pending===ticket) await this.element.play();
    } finally {
      if(this.pending===ticket) this.pending=null;
    }
  }
  pause() {
    this.pending=null;
    this.element.pause();
  }
}
