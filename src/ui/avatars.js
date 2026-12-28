// The detailed card is for selection. Preload the compact alpha cutouts during
// the draft so a first kill never has to wait for the agent portrait.
export const agentCard=hero=>'assets/textures/agents/'+hero+'-card.webp';
export const agentIcon=hero=>'assets/textures/agents/'+hero+'.webp';
export function avatar(hero) {
  const img=new Image();
  img.src=agentIcon(hero);
  img.alt=img.title=hero;
  img.className='agentIcon';
  return img;
}
