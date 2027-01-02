// Run from the repository root. Write a self-contained folder outside
// the release tree so no test entry point can ship in the Pages build.
import {build} from 'esbuild';
import {readFileSync,writeFileSync,cpSync,mkdirSync,readdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {join,resolve,dirname} from 'node:path';
import {stages} from '../../src/modes/campaign/scenario-stages.js';
import {modelRoom} from './models.mjs';

const entry=stages[process.argv.includes('--hivemind')?3:process.argv.includes('--greenhouse')?2:process.argv.includes('--station')?1:0];
const out=resolve(process.argv.slice(2).find(v=>!v.startsWith('--'))||'../'+entry.name.replaceAll(' ','-'));
const put=(file,content)=>{
  const target=join(out,file);
  mkdirSync(dirname(target),{recursive:true});
  writeFileSync(target,content);
};
const source=readFileSync('scenario.html','utf8');
const css=[...source.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map(m=>readFileSync(m[1],'utf8')).join('\n');
put('styles/game.css',css.replace(/url\(\.\.\/(vendor\/[^)]+)\)/g,(_,file)=>'url(data:font/woff2;base64,'+readFileSync(file).toString('base64')+')')+`
#campaignMenu .trial{color:#ffcc80;font-weight:800;letter-spacing:.16em;font-size:.85em}
#route{letter-spacing:0}
#missionInfo .express{display:inline-block;border:1px solid #75d6be70;background:#123738da;color:#93fdd9;border-radius:4px;padding:.62em 1em;font-weight:800}
#missionInfo .express:hover,#missionInfo .express:focus-visible{color:#061f23;background:#93fdd9}
#route button{white-space:normal;text-align:left}
@media(max-width:920px){#route{display:grid;grid-template-columns:1fr 1fr;row-gap:0}#route li:after{display:none}}
`);
put('index.html',source.replace(/<link rel="stylesheet"[\s\S]*?<\/script>/,'<link rel="stylesheet" href="styles/game.css">')
  .replace(/<a id="campaignBack"[\s\S]*?<\/button>/,'<span class="trial">OUTBREAK　/　BẢN CHƠI THỬ</span>')
  .replace(/<section id="campaigns"[\s\S]*?<\/section>/,'')
  .replace('Chiến dịch 01 · OUTBREAK','Stage 0'+entry.id+' · Chọn độ khó').replace('Chọn độ khó</h1>',entry.name+'</h1>')
  .replace('data-map="DOCK 07"','data-map="'+entry.name+'"')
  .replaceAll('Chọn chế độ','Đổi độ khó').replaceAll('./#modes','index.html').replace('href="scenario.html"','href="index.html"')
  .replace('<script type="module" src="./src/cloud/start.js"></script>','<script src="./play.js"></script>'));
const result=await build({
  entryPoints:['tools/dock-trial/play.js'],outfile:join(out,'play.js'),bundle:true,format:'iife',
  alias:{three:resolve('vendor/three.module.min.js')},metafile:true,minify:true,target:'es2022',
  define:{TRIAL_STAGE:String(entry.id)},
  plugins:[{name:'local-trial',setup(b){
    b.onResolve({filter:/\/cloud\/(?:storage|checkpoints)\.js$/},()=>({path:resolve('tools/dock-trial/storage.js')}));
    b.onResolve({filter:/gift-account\.js$/},()=>({path:'gifts',namespace:'trial'}));
    b.onLoad({filter:/.*/,namespace:'trial'},()=>({contents:'export const mountGifts=()=>({finish(){}});'}));
  }}]
});
if(Object.keys(result.metafile.inputs).some(path=>path.startsWith('src/cloud/')))throw Error('Cloud module in trial');
if(process.argv.includes('--station'))put('models.html',await modelRoom());
if(entry.exitScore)pack('assets/sounds/'+entry.exitScore);
if(process.argv.includes('--code-only'))process.exit(0);
for(const file of ['shortfuse.png','coin.svg','vendor/LICENSE','assets/textures','assets/voices/abilities','assets/voices/lock','assets/voices/ultimate-v2','assets/sounds/pick.mp3','assets/sounds/lobby.mp3']){
  cpSync(file,join(out,file),{recursive:true});
}
for(const file of readdirSync('assets/voices/round'))if(file.includes('-ally-')){
  cpSync('assets/voices/round/'+file,join(out,'assets/voices/round',file));
}
function pack(file){
  const data=gzipSync(readFileSync(file),{level:5}).toString('base64');
  put(file+'.js','document.currentScript.unpack("'+data+'");');
}
for(const file of readdirSync('assets/models')){
  if(file.endsWith('.glb')&&!['Quay.glb','Port.glb','Case.glb','Hands-Base.glb'].includes(file))pack('assets/models/'+file);
}
for(const id of entry.models)pack('assets/models/outbreak/'+id+'.glb');
for(const name of readdirSync('assets/sounds'))if(name.startsWith('br'))pack('assets/sounds/'+name);
