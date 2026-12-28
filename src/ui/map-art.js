// CSS variables resolve relative URLs against the stylesheet that reads
// them. Resolve against the page first, including the Pages project prefix.
export function mapArt(map) {
  const src=new URL('assets/textures/'+map+'.webp?v=port3',document.baseURI);
  return 'url("'+src.href+'")';
}
