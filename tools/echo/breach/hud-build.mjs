import {readFileSync} from 'node:fs';
const read=path=>readFileSync(path,'utf8');
// Package the production campaign markup and cascade, isolated from the playtest menu.
export function playTemplate(media,live=false){
  const campaign=read('scenario.html');
  const slice=(start,end)=>{
    const a=campaign.indexOf(start),b=campaign.indexOf(end,a);
    if(a<0||b<0)throw Error('Missing campaign template '+start);
    return campaign.slice(a,b);
  };
  const markup=slice('<div id="hud"','<div id="departure"').replace('>OUTBREAK<','>ECHO<')+
    slice('<div id="waveComplete"','<section class="layer" id="cardDraft"');
  const css=['hud','agents','scenario','dock-hud'].map(name=>read('styles/'+name+'.css')).join('\n')
    .replaceAll(':root{',':host{').replace(/url\([^)]+\)/g,'none');
  const overlay='<div id="campaignUI" hidden></div><template id="campaignTemplate"><style>'+
    css+read('tools/echo/breach/echo-hud.css')+'</style><div data-level="normal">'+markup+'<div hidden id="cardTip"></div><div hidden id="tabCursor"></div></div></template>';
  for(const id of ['ak','usp','acr','mp5','m700','deagle','bm93r','m1a','p228'])media[id]=live?'assets/textures/'+id+'.webp':'data:image/webp;base64,'+readFileSync('assets/textures/'+id+'.webp').toString('base64');
  return read('tools/echo/breach/play.html').replace('<div id="touch"',()=>overlay+'<div id="touch"');
}
