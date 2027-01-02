import {playTemplate} from '../breach/hud-build.mjs';
import {build} from 'esbuild';
import {readFileSync as read,writeFileSync as write,readdirSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {kit} from '../../../src/modes/campaign/echo-kit.js';

const [cache,out]=process.argv.slice(2);
const dir='tools/echo/campaign/',media={};
mkdirSync(out+'/data',{recursive:true});
const data=(p,type)=>'data:'+type+';base64,'+read(p).toString('base64');
for(const name of ['breach','transit','mirage','nexus']){
  for(const [folder,type] of [['textures/','image/webp'],['models/','model/gltf-binary']]){
    for(const file of readdirSync('assets/'+folder+name)){
      if(!/\.(webp|glb)$/.test(file))continue;
      const key=folder+name+'/'+file;
      media[key]=data('assets/'+key,type);
    }
  }
}
for(const id of ['rock','snow','snow-n','bough','sky'])media[id]=media['textures/breach/'+id+'.webp'];
for(const hero of Object.keys(kit)){
  for(const suffix of ['','-card'])media[hero+(suffix?'Card':'')]=data('assets/textures/agents/'+hero+suffix+'.webp','image/webp');
}
media.voices={};
for(const folder of ['abilities','round','ultimate-v2']){
  const path='assets/voices/'+folder+'/';
  for(const file of readdirSync(path)){
    if(!/-(?:[qce]-[ab]|ally|ally-[a-z-]+)\.mp3$/.test(file))continue;
    media.voices[folder+'/'+file.slice(0,-4)]=data(path+file,'audio/mpeg');
  }
}
media.score=data('assets/audio/transit/mirage.mp3','audio/mpeg');
const template=playTemplate(media);
const js=await build({entryPoints:[dir+'main.js'],write:false,bundle:true,minify:true,alias:{three:resolve('vendor/three.module.min.js')},
  define:{PLAY_CHECK:JSON.stringify(!!process.env.PLAY_CHECK),ECHO_LINKED:'true'}});
for(const name of readdirSync(cache).filter(n=>n.endsWith('.gz'))){
  const key=name.slice(0,-3);
  write(out+'/data/'+key+'.js','PACK.'+key+'="'+read(cache+'/'+name).toString('base64')+'";');
}
const fonts=[400,600,800].map(w=>'@font-face{font-family:Be;font-weight:'+w+';src:url('+data('vendor/be-vietnam/be-vietnam-'+w+'.woff2','font/woff2')+')}').join('');
write(out+'/data/game.js','const PACK={},MEDIA='+JSON.stringify(media)+';'+js.outputFiles[0].text);
write(out+'/index.html',template.replace('ECHO — BREACH','ECHO').replace('/*FONT*/',()=>fonts)
  .replace('</style>',()=>read(dir+'menu.css','utf8')+'</style>')
  .replace('<script>/*GAME*/</script>','<script src="data/game.js"></script>')
  .replace('Đang dựng trạm HELIOS…','Đang mở chiến dịch…').replace('<h1>BREACH</h1>','<h1>ECHO</h1>'));
