import {mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {createHash} from 'node:crypto';

export const digest=bytes=>createHash('sha256').update(bytes).digest('hex').slice(0,16);

// Group what the match actually preloads. A rival only needs their enemy
// ultimate. Lock, map and conversation clips are selected individually.
function groupFor(name) {
  const [folder,id]=name.split('/');
  const hero=id.split('-')[0];
  if(folder==='abilities') return hero+(id.includes('-invalid-')?'-personal':'-team');
  if(folder==='ultimate-v2' && id.endsWith('-ally')) return hero+'-team';
  if(folder==='ultimate-v2' && hero==='suture' && id.endsWith('-enemy')) return hero+'-enemy';
  if(folder==='combat' || folder==='radio') return hero+'-personal';
}

export function packVoices(source,output) {
  const groups=new Map(),index={};
  function emit(file,bytes) {
    if(!output) return;
    const path=join(output,file);
    mkdirSync(dirname(path),{recursive:true});
    writeFileSync(path,bytes);
  }
  for(const file of readdirSync(source,{recursive:true}).sort()) {
    if(!file.endsWith('.mp3')) continue;
    const name=file.replaceAll('\\','/').slice(0,-4),group=groupFor(name);
    const bytes=readFileSync(join(source,file));
    if(!group) {emit(file,bytes);continue;}
    if(!groups.has(group)) groups.set(group,new Map());
    groups.get(group).set(name,bytes);
  }
  for(const [group,clips] of groups) {
    const data=Buffer.concat([...clips.values()]);
    const file='packs/'+group+'-'+digest(data)+'.bin';
    emit(file,data);
    let offset=0;
    for(const [name,bytes] of clips) {
      index[name]=[file,offset,bytes.length];
      offset+=bytes.length;
    }
  }
  return index;
}
