// The wrapped left palm needs more clearance than Dune's ring hand.
// Keep the cast poses independent of the weapon grip corrections.
const neutral=[0,0,0];
const utility={opposition:neutral,thumb01:neutral,thumb02:neutral,thumb03:neutral,
  index01:neutral,index02:neutral,middle02:neutral,ring02:neutral,little02:neutral};
export const duneGrip={
  name:'DuneGlove',
  R:{flexion:.93,gun:{
    opposition:[-1,-19,4],thumb01:[-4,14,13],thumb02:[4,0,4],thumb03:[9,0,-5],
    index01:[0,0,2],index02:[0,0,-5],middle02:[0,0,4],ring02:[0,0,5],little02:[0,0,8]
  },rifle:{opposition:[-2,-23,5],thumb01:[-6,17,14]},
    knife:{index01:[4,0,4],index02:[0,0,4],thumb01:[-3,0,15]},utility},
  L:{flexion:.84,gun:{
    thumb01:[-2,0,20],thumb02:[4,0,7],index02:[0,0,-5],ring02:[0,0,-7],little02:[0,0,-9]
  },knife:{thumb01:[2,0,-10],index02:[0,0,7],middle02:[0,0,4],little02:[0,0,-10]},
    rifle:{thumb01:[0,0,-12],index02:[0,0,-9]},utility}
};
