// Unranked local playtest. Nothing in this build contacts Firebase or the Worker.
import {build,transform} from 'esbuild';
import {cpSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {packVoices} from '../pack-voices.mjs';
process.chdir(fileURLToPath(new URL('../../',import.meta.url)));
const out=resolve('.model-build/quarters');
const read=f=>readFileSync(f,'utf8');
const save=(f,s)=>writeFileSync(join(out,f),s);
mkdirSync(join(out,'styles'),{recursive:true});
cpSync('node_modules/three-mesh-bvh/LICENSE',join(out,'vendor/three-mesh-bvh-LICENSE'));
for(const file of ['shortfuse.png','coin.svg','vendor/be-vietnam','vendor/LICENSE','assets/sounds','assets/models','assets/textures']){
  cpSync(file,join(out,file),{recursive:true,filter:p=>!/(outbreak|[\\/](LabKit|Quay|Port|TempleKit|HeistKit)\.glb$)/.test(p)});
}
const packs=packVoices('assets/voices',join(out,'assets/voices'));
const source=read('defuse.html'),css=[];
let first=true;
const html=source.replace(/<script type="importmap">.*?<\/script>/,'')
  .replace(/<link rel="stylesheet" href="(.*?)">/g,(_,file)=>{
    css.push(read(file));
    if(!first)return '';
    first=false;return '<link rel="stylesheet" href="./styles/play.css">';
  }).replace('body inert','body').replaceAll('DOCK','QUARTERS')
  .replace('src/cloud/start.js','game.js').replace('href="range.html"','href="./play.html#solo"')
  .replace('Trường tập bắn','Tập một mình');
save('play.html',html);
save('styles/play.css',(await transform(css.join('\n'),{loader:'css',minify:true})).code);
await build({entryPoints:['src/modes/pvp/deathmatch.js'],bundle:true,format:'esm',target:'es2022',
  alias:{three:resolve('vendor/three.module.min.js')},outfile:join(out,'game.js'),
  banner:{js:'const ephemeral=new Map(),trialStorage={getItem:k=>ephemeral.get(k)??null,setItem:(k,v)=>ephemeral.set(k,String(v)),removeItem:k=>ephemeral.delete(k)};'},
  define:{__QUARTERS_TRIAL__:'true',__SHORTFUSE_CLOUD__:'null',__VOICE_PACKS__:JSON.stringify(packs),localStorage:'trialStorage'},
  minify:true});
console.log('QUARTERS',out);

const src=file=>'data:'+(file.endsWith('.webp')?'image/webp':file.endsWith('.glb')?'model/gltf-binary':file.endsWith('.png')?'image/png':'font/woff2')+';base64,'+readFileSync(file).toString('base64');
const template=read('tools/quarters/index.html');
for(const inline of [false,true]){
  const assets={};
  if(inline){
    for(const file of ['models/QuartersKit.glb',...readdirSync('assets/textures/quarters').filter(n=>n.endsWith('.webp')).map(n=>'textures/quarters/'+n)])assets[file]=src('assets/'+file);
  }
  const tour=await build({entryPoints:['tools/quarters/tour.js'],bundle:true,format:'iife',target:'es2022',
    alias:{three:resolve('vendor/three.module.min.js')},write:false,define:{__INLINE_ASSETS__:JSON.stringify(assets)},minify:true});
  const css=read('styles/fonts.css').replace(/\.\.\/(vendor[^")]+)/g,(_,f)=>inline?src(f):f);
  const code=tour.outputFiles[0].text.replaceAll('</script','<\\/script');
  const page=template.replace('@fonts',()=>css).replace('@code',()=>code)
    .replace('@body',inline?'offline':'').replace('@logo',inline?src('shortfuse.png'):'shortfuse.png');
  if(inline)writeFileSync(resolve('.model-build/QUARTERS-3D.html'),page);
  else save('index.html',page);
}
