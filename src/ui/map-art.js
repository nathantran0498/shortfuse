// CSS variables resolve relative URLs against the stylesheet that reads
// them. Resolve against the page first, including the Pages project prefix.
const versions={lab:'lab07',quay:'dock3',temple:'cloister2',bank:'aurelia2',quarters:'oldtown1'};
export function mapArt(map) {
  const version=versions[map]??'port3';
  const src=new URL('assets/textures/'+map+'.webp?v='+version,document.baseURI);
  return 'url("'+src.href+'")';
}
