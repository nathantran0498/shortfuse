// The ruby cuff stays on the forearm. Finger rotations are local to the
// leather glove and leave the grip on the perfume devices slightly open.
export const amoreGrip={
  name:'AmoreGlove',
  R:{flexion:.89,gun:{
    opposition:[-1,-20,5],thumb01:[-4,18,13],thumb02:[4,0,4],thumb03:[7,0,-5],
    index01:[0,0,1],index02:[0,0,-5],middle02:[0,0,5],ring02:[0,0,6],little02:[0,0,7]
  },rifle:{opposition:[-2,-24,6],thumb01:[-5,21,15]},
    knife:{index01:[4,0,4],index02:[0,0,5],thumb01:[-4,0,16]},
    utility:{opposition:[0,-5,1],thumb01:[0,3,2],index02:[0,0,-2]}},
  L:{flexion:.87,gun:{
    thumb01:[-2,0,17],thumb02:[4,0,6],index02:[0,0,-4],ring02:[0,0,-6],little02:[0,0,-8]
  },knife:{thumb01:[2,0,-10],index02:[0,0,7],middle02:[0,0,4],little02:[0,0,-11]},
    rifle:{thumb01:[0,0,-11],index02:[0,0,-8]},utility:{thumb01:[-2,0,-5]}}
};
