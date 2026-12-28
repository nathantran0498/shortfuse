import * as T from '../../vendor/three.module.min.js';
import {mergeGeometries} from '../../vendor/BufferGeometryUtils.js';

// Model the upper, foregrip and magazine shoe in pistol-local coordinates.
// Bake each moving part by finish once, then share buffers across actors.
const models=new WeakMap();
export function machinePistol(library) {
  const frame=library.getObjectByName('p228Body');
  if(models.has(frame)) return models.get(frame);
  const parts=new T.Group();
  const finish=(color,metalness=.55,roughness=.4)=>new T.MeshStandardMaterial({color,metalness,roughness});
  const steel=finish(0x545861),edge=finish(0x868991,.7,.3),dark=finish(0x2c3038),
    inset=finish(0x11151b,.2),red=finish(0xfb4329,.12),white=finish(0xe5edcd,.1);
  const batches=new Map();
  function add(material,geometry) {
    if(!batches.has(material)) batches.set(material,[]);
    batches.get(material).push(geometry.index?geometry.toNonIndexed():geometry);
  }
  function bake(name) {
    const group=new T.Group();
    group.name=name;
    for(const [material,list] of batches) {
      const geometry=mergeGeometries(list);
      geometry.rotateY(.1).translate(132,0,-460).scale(.001,.001,.001);
      const mesh=new T.Mesh(geometry,material);
      mesh.name=name+'_'+group.children.length;
      group.add(mesh);
    }
    parts.add(group);
    batches.clear();
    return group;
  }
  // Distances run forward from the rear sight. Height is relative to the rig.
  function profile(material,width,outline,x=0,bevel=.5) {
    const path=new T.Shape(outline.map(([d,y])=>new T.Vector2(d,y)));
    const geometry=new T.ExtrudeGeometry(path,{depth:width,bevelThickness:bevel,
      bevelSize:bevel,bevelSegments:1,bevelEnabled:!!bevel});
    add(material,geometry.rotateY(Math.PI/2).translate(x-width/2,0,0));
  }
  function box(material,x,y,d,w,h,l,angle=0) {
    add(material,new T.BoxGeometry(w,h,l).rotateX(angle).translate(x,y,-d));
  }
  function round(material,d,y,r,l,x=0,across=false) {
    const mesh=new T.CylinderGeometry(r,r,l,24);
    if(across) mesh.rotateZ(Math.PI/2);
    else mesh.rotateX(Math.PI/2);
    add(material,mesh.translate(x,y,-d));
  }

  // Open slide, stepped breech, front bridge and raked cocking serrations.
  const rail=[[0,-94],[211,-94],[211,-69],[207,-65],[195,-65],[190,-78],
    [86,-78],[81,-64],[6,-64],[0,-74]];
  for(const side of [-1,1]) {
    profile(steel,6,rail,side*15.5,.8);
    box(dark,side*19.3,-91,105,.6,2,208);
    for(let i=0;i<11;i++) {
      box(dark,side*19.35,-76,14+i*3.5,.65,26,1.6,-.32);
      box(edge,side*19.44,-76,15+i*3.5,.4,26,.45,-.32);
    }
    profile(dark,10,[[1,-60],[17,-60],[17,-55],[9,-50],[1,-50]],side*10);
    round(white,.25,-54,1.7,1,side*9);
    for(const d of [52,55,58]) round(white,d,-83,.9,1,side*19.4,true);
    // Recessed side panel and contrasting milled lip.
    box(dark,side*19.31,-84.5,137,.25,5,88);
    box(edge,side*19.35,-87.1,137,.3,.35,88);
  }
  profile(steel,30,[[0,-92],[86,-92],[86,-67],[79,-60],[5,-60],[0,-68]],0,1.2);
  profile(dark,21,[[0,-90],[5,-90],[5,-68],[2,-68],[-1,-73]]);
  box(inset,0,-59,49,13,1,60);
  profile(steel,32,[[193,-92],[211,-92],[211,-67],[206,-60],[195,-60]],0,1);
  profile(dark,5,[[196,-60],[206,-60],[204,-51],[196,-51]]);
  box(white,0,-55,195.2,2.6,4,1);
  bake('bm93rSlide');

  // Fixed barrel, vented tip, hinge and deployed folding handle.
  round(edge,154,-74,10.6,147);
  round(dark,111,-74,11.7,49);
  round(steel,233,-74,11.5,44);
  round(dark,254,-74,11.9,2.5);
  round(inset,255.4,-74,8,1);
  for(const side of [-1,1]) {
    for(const d of [222,232,242]) {
      const slot=new T.CylinderGeometry(11.65,11.65,4,8,1,true,side>0?1.36:-2.51,1.15);
      add(inset,slot.rotateX(Math.PI/2).translate(0,-74,-d));
    }
    round(red,19,-87,1.7,1.5,side*19.5,true);
    profile(dark,2,[[21,-85],[42,-85],[47,-80],[40,-78],[23,-79]],side*20);
  }
  profile(dark,31,[[179,-117],[207,-117],[210,-112],[210,-96],[179,-96]]);
  round(steel,210,-106,7,2);
  round(dark,211,-106,5,1);
  profile(steel,24,[[120,-115],[146,-115],[146,-133],[133,-142],[124,-138]]);
  profile(dark,19,[[123,-130],[130,-121],[145,-124],[202,-190],[201,-193],
    [189,-190],[147,-158],[133,-153]],0,1);
  for(const side of [-1,1]) {
    profile(steel,2,[[138,-135],[144,-134],[190,-184],[147,-151]],side*10);
    round(dark,134,-132,8,3,side*13,true);
    round(edge,134,-132,5,3.4,side*13,true);
    box(inset,side*14.8,-132,134,.5,1.3,7,.65);
  }
  const body=bake('bm93rBody');
  // Exact lower frame shared with the fitted gloves and trigger guard.
  body.add(frame.clone());

  profile(dark,29,[[-12,-239],[32,-239],[24,-273],[-20,-273]],0,1);
  profile(steel,38,[[-21,-272],[27,-272],[28,-278],[-21,-278]]);
  box(inset,0,-279,3,36,1.5,45);
  bake('bm93rExtension');
  models.set(frame,parts);
  return parts;
}
