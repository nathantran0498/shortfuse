// Bare fingers with a wider fan and a longer thumb than the gloved rigs.
// The ability poses supply their own curls and opposition.
const open=[0,0,0];
const utility={opposition:open,thumb01:open,thumb02:open,thumb03:open,
  index01:open,index02:open,middle02:open,ring02:open,little02:open};
export const sutureGrip={
  name:'SutureGlove',
  R:{flexion:.94,gun:{
    opposition:[-2,-18,4],thumb01:[-6,12,14],thumb02:[5,0,4],thumb03:[10,0,-5],
    index01:[0,0,2],index02:[0,0,-4],middle02:[0,0,4],ring02:[0,0,6],little02:[0,0,9]
  },rifle:{opposition:[-2,-22,6],thumb01:[-5,17,15]},
    knife:{index01:[4,0,5],index02:[0,0,4],thumb01:[-4,0,16]},utility},
  L:{flexion:.94,gun:{
    thumb01:[-3,0,21],thumb02:[4,0,6],index02:[0,0,-3],ring02:[0,0,-4],little02:[0,0,-8]
  },knife:{thumb01:[2,0,-11],index02:[0,0,7],middle02:[0,0,4],little02:[0,0,-11]},
    rifle:{thumb01:[0,0,-10],index02:[0,0,-8]},utility}
};
