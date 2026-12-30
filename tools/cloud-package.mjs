import {options} from './cloud-options.mjs';
import {build} from 'esbuild';
import {mkdirSync,copyFileSync,readFileSync,writeFileSync} from 'node:fs';

const dir='dist-cloud';
mkdirSync(dir,{recursive:true});
await build({entryPoints:['worker/index.js'],outfile:dir+'/worker.js',bundle:true,
  platform:'browser',format:'esm',target:'es2022',minify:true,legalComments:'inline'});
for(const [src,name] of [
  ['docs/online.md','KET-NOI.md'],
  ['docs/SHORTFUSE_CLOUD.example.json','SHORTFUSE_CLOUD.example.json']
])copyFileSync(src,dir+'/'+name);
writeFileSync(dir+'/schema.sql',['0001_players','0002_sessions','0003_gift_timer'].map(file=>
  readFileSync('worker/migrations/'+file+'.sql','utf8')).join('\n'));
const escaped=name=>JSON.stringify(readFileSync(dir+'/'+name,'utf8')).replaceAll('<','\\u003c');
const page=readFileSync('tools/connect.html','utf8')
  .replace('__CHECK__',()=>`(${options.toString()})(JSON.stringify(config))`)
  .replace('__SCHEMA__',()=>escaped('schema.sql'))
  .replace('__WORKER__',()=>escaped('worker.js'));
writeFileSync(dir+'/Ket-noi.html',page);
