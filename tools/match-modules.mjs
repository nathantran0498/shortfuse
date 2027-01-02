// Follow only static imports. A lazy stage, map or cosmetic must never
// become a login download just because several modes can request it.
export function matchModules(outputs) {
  const entries=new Map();
  for(const [file,info] of Object.entries(outputs))if(info.entryPoint)entries.set(info.entryPoint,file);
  function imports(entry) {
    const files=new Set();
    function visit(file) {
      if(files.has(file))return;
      files.add(file);
      for(const item of outputs[file].imports)
        if(!item.external && item.kind==='import-statement')visit(item.path);
    }
    if(!entries.has(entry))throw Error('Missing match entry '+entry);
    visit(entries.get(entry));
    return files;
  }
  const boot=imports('src/cloud/start.js');
  const modes=['pvp/deathmatch','campaign/scenario','range/game'].map(mode=>imports('src/modes/'+mode+'.js'));
  return [...modes[0]].filter(file=>!boot.has(file) && modes.every(set=>set.has(file)))
    .sort((a,b)=>outputs[b].bytes-outputs[a].bytes);
}
