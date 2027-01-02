import {releaseEcho} from './echo/campaign/release.mjs';
import {matchModules} from './match-modules.mjs';
import {options} from './cloud-options.mjs';
import {build,transform} from 'esbuild';
import {cpSync,mkdirSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
import {basename,join,relative,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {digest,packVoices} from './pack-voices.mjs';

process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const cloud=options(process.env.SHORTFUSE_CLOUD);
if(!cloud && process.env.GITHUB_ACTIONS==='true')throw Error('SHORTFUSE_CLOUD is required for Pages');
console.log(cloud?'Online accounts enabled':'SHORTFUSE_CLOUD missing, sign-in and play disabled');
const out='dist';
rmSync(out,{recursive:true,force:true});
mkdirSync(join(out,'styles'),{recursive:true});
cpSync('node_modules/three-mesh-bvh/LICENSE',join(out,'vendor/three-mesh-bvh-LICENSE'));
for(const path of ['coin.svg','shortfuse.png','vendor/be-vietnam','vendor/LICENSE',
                   'assets/models','assets/audio','assets/textures','assets/sounds']) {
  cpSync(path,join(out,path),{recursive:true});
}
writeFileSync(join(out,'.nojekyll'),'');
const voices=packVoices('assets/voices',join(out,'assets/voices'));
mkdirSync(join(out,'js'),{recursive:true});
const echo=await releaseEcho(out);
const pages=new Map(),entries=new Set();
const script=/<script type="module" src="([^"]+)"><\/script>/g;
const styles=/<link rel="stylesheet" href="([^"]+)"[^>]*>|<style>([\s\S]*?)<\/style>/g;
for(const file of readdirSync('.').filter(f=>f.endsWith('.html')).sort()) {
  const source=readFileSync(file,'utf8');
  const modules=[...source.matchAll(script)];
  if(modules.length!==1) throw Error('Expected one module in '+file);
  const entry=resolve(modules[0][1]);
  entries.add(entry);
  pages.set(file,{source,entry});
}
const result=await build({
  entryPoints:[...entries],outdir:join(out,'js'),bundle:true,format:'esm',splitting:true,
  entryNames:'[name]-[hash]',chunkNames:'chunks/[name]-[hash]',target:'es2022',
  alias:{three:resolve('vendor/three.module.min.js')},define:{__ECHO_RELEASE__:JSON.stringify(echo),__SHORTFUSE_CLOUD__:JSON.stringify(cloud),__VOICE_PACKS__:JSON.stringify(voices)},
  minify:true,legalComments:'inline',metafile:true
});
const bundles=new Map();
for(const [file,info] of Object.entries(result.metafile.outputs)) {
  if(info.entryPoint) bundles.set(resolve(info.entryPoint),relative(out,file).replaceAll('\\','/'));
}
const shared=matchModules(result.metafile.outputs).map(file=>'./'+relative(out,file).replaceAll('\\','/'));
for(const [file,{source,entry}] of pages) {
  const bundle=bundles.get(entry);
  if(!bundle) throw Error('Missing bundle for '+file);
  // Inline blocks on the range and preview pages participate in the cascade.
  const css=[...source.matchAll(styles)].map(([,href,inline])=>href?readFileSync(href,'utf8'):inline).join('\n');
  const {code,warnings}=await transform(css,{loader:'css',minify:true,target:'es2022'});
  if(warnings.length) throw Error(file+' '+warnings.map(w=>w.text).join('\n'));
  const style='styles/'+basename(file,'.html')+'-'+digest(code)+'.css';
  writeFileSync(join(out,style),code);
  let first=true;
  const html=source.replace(/<script type="importmap">[\s\S]*?<\/script>/g,'')
    .replace('</head>',file==='index.html'?'<meta name="match-modules" content="'+shared.join(' ')+'">\n</head>':'</head>')
    .replace(script,'<script type="module" src="./'+bundle+'"></script>')
    .replace(styles,()=>{
      if(!first) return '';
      first=false;
      return '<link rel="stylesheet" href="./'+style+'">';
    });
  if(first || /<style>|type="importmap"|(?:src|href)="\.\/src\//.test(html)) throw Error('Unprocessed page '+file);
  writeFileSync(join(out,file),html);
}
console.log(pages.size+' pages, '+Object.keys(result.metafile.outputs).length+' JS files, '+
  Object.keys(voices).length+' clips in '+new Set(Object.values(voices).map(([file])=>file)).size+' packs');
