import {findDifficulty,stages} from './scenario-stages.js';

export function outbreakURL(stage,level){
  const params=new URLSearchParams({campaign:'outbreak'});
  if(level)params.set('difficulty',level.id);
  if(stage)params.set('stage',stage.id);
  return 'scenario.html?'+params;
}

export const echoStages=['BREACH','TRANSIT','MIRAGE','NEXUS'].map((name,i)=>({id:i+1,name}));
export const echoURL=level=>'scenario.html?campaign=echo'+(level?'&difficulty='+level.id:'');

export function campaignRoute(search){
  const params=new URLSearchParams(search);
  const campaign=params.get('campaign');
  if(campaign==='echo'){
    const difficulty=findDifficulty(params.get('difficulty'));
    return {campaign,screen:difficulty?'draft':'difficulty',entry:echoStages[0],difficulty};
  }
  // Older links to individual stages and difficulty presets predate the picker.
  const legacy=campaign===null && (params.has('stage')||params.has('difficulty'));
  if(campaign!=='outbreak' && !legacy)return {screen:'campaigns'};
  const requested=stages.find(stage=>String(stage.id)===params.get('stage'));
  const difficulty=findDifficulty(params.get('difficulty'));
  return {screen:difficulty?'draft':'difficulty',entry:requested??stages[0],requested,difficulty};
}
