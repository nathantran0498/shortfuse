// The rigid wrist display and the plates belong to BastionArms. Adjust
// opposition and grip locally so the exposed fingers clear the trigger guard.
export const bastionGrip={
  name:'BastionGlove',
  R:{flexion:.83,gun:{
    opposition:[-3,-24,6],thumb01:[-6,22,14],thumb02:[4,0,3],thumb03:[9,0,-5],
    index01:[2,0,2],index02:[0,0,-6],middle02:[0,0,3],ring02:[0,0,4],little02:[0,0,5]
  },rifle:{opposition:[-2,-29,7],thumb01:[-6,26,15]},
    knife:{index01:[6,0,6],index02:[0,0,4],thumb01:[-5,0,21]},
    utility:{opposition:[0,-9,0],thumb01:[-5,0,14],thumb02:[0,0,2],thumb03:[0,0,0],index01:[0,0,0]}},
  L:{flexion:.82,gun:{
    thumb01:[-4,0,-20],thumb02:[6,0,6],index02:[0,0,-4],ring02:[0,0,-4],little02:[0,0,-8]
  },knife:{thumb01:[2,0,-14],index02:[0,0,8],middle02:[0,0,4],little02:[0,0,-10]},
    rifle:{thumb01:[0,0,-11],index02:[0,0,-7]},utility:{thumb01:[-3,0,-5]}}
};
