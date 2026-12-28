// Full leather fingers. Speare's energy poses already drive all five fingers,
// so only correct the curl for rigid grips. Keep the watch on the forearm.
const neutral=[0,0,0];
const utility={opposition:neutral,thumb01:neutral,thumb02:neutral,thumb03:neutral,
  index01:neutral,index02:neutral,middle02:neutral,ring02:neutral,little02:neutral};
export const speareGrip={
  name:'SpeareGlove',
  R:{flexion:.86,gun:{
    opposition:[-2,-21,4],thumb01:[-5,15,13],thumb02:[4,0,5],thumb03:[8,0,-6],
    index01:[0,0,3],index02:[0,0,-6],middle02:[0,0,6],ring02:[0,0,7],little02:[0,0,9]
  },rifle:{opposition:[-2,-24,6],thumb01:[-6,18,14]},
    knife:{index01:[4,0,5],index02:[0,0,4],thumb01:[-4,0,17]},utility},
  L:{flexion:.82,gun:{
    thumb01:[-2,0,20],thumb02:[5,0,8],index02:[0,0,-5],ring02:[0,0,-6],little02:[0,0,-8]
  },knife:{thumb01:[2,0,-10],index02:[0,0,6],middle02:[0,0,5],little02:[0,0,-9]},
    rifle:{thumb01:[0,0,-11],index02:[0,0,-9]},utility}
};
