// A shared recording counts once even when both potential subjects are present.
const topics={
  Bruma:{map:['quay','temple','lab'],ally:['Bastion','Miro-Coda-Scout','Myth','Speare'],enemy:['Bastion','Bruma','Coda','Dune','Miro-Scout','Speare']},
  Bastion:{map:['quay','bank'],ally:['Coda','Dune','Miro','Scout'],enemy:['Bastion','Coda-Myth','Miro','Suture']},
  Miro:{map:['temple','lab'],ally:['Amore','Bastion','Myth','Vitra'],enemy:['Dune','Miro','Speare','Suture']},
  Myth:{map:['temple','bank'],ally:['Bastion','Dune','Speare','Suture'],enemy:['Amore','Coda','Miro','Myth','Vitra']},
  Scout:{map:['lab'],ally:['Bastion','Bruma','Coda','Speare','Suture'],enemy:['Amore','Dune','Scout','Vitra']},
  Suture:{map:['quay','temple','bank'],ally:['Bastion','Myth','Scout','Vitra'],enemy:['Coda','Dune','Speare','Suture']},
  Amore:{map:['quay','bank','lab'],ally:['Dune','Miro','Myth','Scout','Speare'],enemy:['Amore','Bastion-Scout','Bruma','Coda','Suture','Vitra']},
  Coda:{map:['quay','temple','bank'],ally:['Amore','Bruma','Miro','Myth','Scout'],enemy:['Bruma','Coda','Dune','Scout','Speare','Suture','Vitra']},
  Dune:{map:['quay','temple','bank'],ally:['Amore','Bastion','Myth','Vitra'],enemy:['Bastion','Bruma','Dune','Scout','Speare','Suture']},
  Speare:{map:['quay','temple','bank'],ally:['Amore','Bastion','Coda','Myth'],enemy:['Amore','Bastion','Dune','Speare','Suture','Vitra']},
  Vitra:{map:['temple','lab'],ally:['Amore','Bastion','Coda','Miro','Speare'],enemy:['Amore','Dune','Myth','Scout','Suture','Vitra']}
};

export function roundLines(hero) {
  return Object.entries(topics[hero]??{}).flatMap(([kind,targets])=>targets.map(target=>{
    const key=kind+'-'+target.toLowerCase();
    const path='round/'+hero.toLowerCase()+'-'+key;
    const pair=kind==='enemy' && target===hero && (hero==='Coda' || hero==='Bruma');
    const clips=pair?[path+'-a',path+'-b']:[path];
    return {kind,target,key,clips};
  }));
}

export function openingOptions(roster,team,round,map) {
  const openings=[],interactions=[];
  for(const p of roster) {
    if(p.team!==team) continue;
    for(const {kind,target,clips} of roundLines(p.hero)) {
      if(kind==='map') {
        if(round===1 && target===map) for(const name of clips) openings.push({p,name});
        continue;
      }
      const subjects=target.split('-');
      if(!roster.some(q=>q!==p && (q.team===team)===(kind==='ally') && subjects.includes(q.hero))) continue;
      for(const name of clips) interactions.push({p,name});
    }
  }
  return openings.length?openings:interactions;
}
