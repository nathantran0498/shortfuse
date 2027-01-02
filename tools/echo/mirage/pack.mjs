import {execFileSync} from 'node:child_process';
const root='../shared/Shortfuse/ECHO/',dest=process.env.MIRAGE_PACK||'../scratch/mirage-fps';
// Rebuild directly from source rigs, independent of any earlier playtest exports.
for(const actor of ['Juggernaut','Myth','Griffin','Alpha','Beta']){
  const folder=['Alpha','Beta'].includes(actor)?'Gemini':actor;
  const source=actor==='Myth'?'assets/models/Myth.glb':root+folder+'/Motion/'+actor+'-Motion.glb';
  execFileSync('python3',['tools/echo/transit/griffin.py',source,dest],{stdio:'inherit'});
}
