import {uid} from './storage.js';
import {savedName} from '../ui/profile.js';
import {parseSave,exportSave} from '../core/player-save.js';

// Keep only fields supported by the old save format. Linking sends one POST
// to the verified account without ever replacing the browser's original data.
function snapshot(text){
  const save={game:'Shortfuse',version:2,...parseSave(text)};
  if(new TextEncoder().encode(JSON.stringify({guest:save})).byteLength>256*1024)throw Error('size');
  return save;
}
export function browserProfile(){
  return !uid && savedName()?snapshot(exportSave()):null;
}
export async function fileProfile(file){
  if(uid)throw Error('conflict');
  if(file.size>256*1024)throw Error('size');
  try{return snapshot(await file.text());}
  catch(error){throw Error(error.message==='size'?'size':'file');}
}
