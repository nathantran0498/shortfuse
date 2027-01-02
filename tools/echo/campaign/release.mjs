import {build} from 'esbuild';
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {playTemplate} from '../breach/hud-build.mjs';
import {kit} from '../../../src/modes/campaign/echo-kit.js';
import {modelURL} from '../../../src/core/model-paths.js';
import {digest} from '../../pack-voices.mjs';

// Keep map textures, characters and voice packs cacheable across modes.
// Only the selected squad and the current stage's enemies are requested.
export async function releaseEcho(out){
  const media={voices:{},score:'assets/audio/transit/mirage.mp3'},models={};
  const page=playTemplate(media,true);
  for(const zone of ['breach','transit','mirage','nexus']){
    for(const folder of ['textures','models']){
      const dir=folder+'/'+zone+'/';
      for(const file of readdirSync('assets/'+dir))if(/\.(webp|glb)$/.test(file))media[dir+file]='assets/'+dir+file;
    }
  }
  for(const id of ['rock','snow','snow-n','bough','sky'])media[id]=media['textures/breach/'+id+'.webp'];
  for(const hero of Object.keys(kit)){
    media[hero]='assets/textures/agents/'+hero+'.webp';
    media[hero+'Card']='assets/textures/agents/'+hero+'-card.webp';
    models[hero]=modelURL(hero);
    models[hero+'Arms']=modelURL(hero+'Arms');
  }
  for(const name of ['Hands','Arsenal','WeaponDriver'])models[name]=modelURL(name);
  for(const file of readdirSync('assets/models/echo'))if(file.endsWith('.bin'))models[file.slice(0,-4)]='assets/models/echo/'+file;
  for(const folder of ['abilities','round','ultimate-v2']){
    for(const file of readdirSync('assets/voices/'+folder)){
      if(!/-(?:[qce]-[ab]|ally|ally-[a-z-]+)\.mp3$/.test(file))continue;
      const key=folder+'/'+file.slice(0,-4);
      media.voices[key]=key;
    }
  }
  const result=await build({entryPoints:['tools/echo/campaign/main.js'],write:false,bundle:true,minify:true,
    alias:{three:resolve('vendor/three.module.min.js')},define:{PLAY_CHECK:'false',ECHO_LINKED:'true',ECHO_LIVE:'true'}});
  const js='const PACK={},MEDIA='+JSON.stringify(media)+',MODEL_URLS='+JSON.stringify(models)+';'+result.outputFiles[0].text;
  const bundle='js/echo-'+digest(js)+'.js';
  writeFileSync(out+'/'+bundle,js);
  const fonts=[400,600,800].map(w=>'@font-face{font-family:Be;font-weight:'+w+';src:url(vendor/be-vietnam/be-vietnam-'+w+'.woff2)}').join('');
  const frame=page.replace('/*FONT*/',fonts).replace('</style>',()=>readFileSync('tools/echo/campaign/menu.css','utf8')+'</style>')
    .replace('<script>/*GAME*/</script>','').replace('Đang dựng trạm HELIOS…','Đang mở chiến dịch…').replace('<h1>BREACH</h1>','<h1>ECHO</h1>');
  const html='echo-'+digest(frame)+'.html';
  writeFileSync(out+'/'+html,frame);
  return {html,bundle};
}
