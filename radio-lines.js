// Keys are also the file suffixes of the supplied recordings.
export const radioLabels={
  holding:'Holding',rushing:'Rushing','go-a':'Go A','go-b':'Go B','go-mid':'Go Mid',
  lurk:'Lurk',yes:'Yes',no:'No'
};
export const radioClip=(p,key)=>'radio/'+p.hero.toLowerCase()+'-'+key;
