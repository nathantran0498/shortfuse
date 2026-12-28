// Angles in degrees, timing in seconds. Spread is the half-angle of the shot cone.
// Lift changes where the camera aims. Scatter only affects the actual bullet.
const rad=Math.PI/180;
const mp5={lift:.46,cap:4.2,sway:.91,bloom:1.05,run:1.85,settle:.39};
export const handling={
  //       lift/shot  max lift   side sway  full burst   running   settle time
  ak:     {lift:.78,  cap:6.6,   sway:1.15,  bloom:1.28, run:2.9,  settle:.50},
  mp5,
  bm93r:mp5,
  acr:    {lift:.31,  cap:3.15,  sway:.48,   bloom:.66,  run:2.1,  settle:.36},
  m1a:    {lift:.38,  cap:1.25,  sway:.14,   bloom:.28,  run:2.35, settle:.24},
  m700:   {lift:1.55, cap:1.55,  sway:.08,   bloom:0,    run:3.3,  settle:.52},
  usp:    {lift:.44,  cap:1.6,   sway:.19,   bloom:.48,  run:1.5,  settle:.29},
  p228:   {lift:.63,  cap:2,     sway:.28,   bloom:.56,  run:1.7,  settle:.34},
  deagle: {lift:1.18, cap:2.4,   sway:.41,   bloom:.86,  run:2.0,  settle:.54}
};

export class Recoil {
  constructor() {this.reset();}
  reset() {
    this.id=null;
    this.speed=this.age=this.heat=this.pitch=this.yaw=0;
    this.step=0;
  }
  advance(dt,speed) {
    this.speed=speed;
    if(!this.id) return;
    const profile=handling[this.id];
    this.age+=dt;
    if(this.age>=profile.settle) {
      this.reset();
      this.speed=speed;
      return;
    }
    // Rise over 35 ms, hold the kick through a burst, then return to centre.
    const rise=Math.min(1,this.age/.035);
    const hold=Math.min(.12,profile.settle*.35);
    const recovery=Math.max(0,(this.age-hold)/(profile.settle-hold));
    const remaining=1-recovery*(2-recovery);
    this.pitch=(this.startPitch+(this.peakPitch-this.startPitch)*rise)*remaining;
    this.yaw=(this.startYaw+(this.peakYaw-this.startYaw)*rise)*remaining;
    this.heat=this.peakHeat*remaining;
  }
  spread(id,scoped,kit) {
    const profile=handling[id];
    const hip=id==='m700' && !scoped?4.5:0;
    const moving=profile.run*Math.min(1,this.speed/6.6);
    return (hip+moving+(id===this.id?profile.bloom*this.heat:0))*(kit?.calm?.35:1)*(kit?.cardSpread??1);
  }
  // Only call after the trigger has actually consumed a round. The current
  // bullet uses the pre-kick aim, so tapping after recovery is accurate.
  fire(id,scoped,direction,quaternion,random=Math.random,kit) {
    const cone=this.spread(id,scoped,kit);
    if(cone>0) {
      const angle=random()*Math.PI*2;
      const radius=Math.sqrt(random())*Math.tan(cone*rad);
      direction.set(Math.cos(angle)*radius,Math.sin(angle)*radius,-1)
        .normalize().applyQuaternion(quaternion);
    }
    const profile=handling[id];
    if(this.id!==id) {this.heat=0;this.step=0;}
    this.id=id;
    this.age=0;
    this.startPitch=this.pitch;
    this.startYaw=this.yaw;
    const kick=rad*(kit?.intoxicated?1.65:1)*(kit?.cardKick??1);
    this.peakPitch=Math.min(profile.cap*kick,this.pitch+profile.lift*kick);
    this.peakHeat=Math.min(1,this.heat+(id==='deagle'?1:.17));
    this.step++;
    this.peakYaw=kick*profile.sway*this.peakHeat*Math.sin(.86*this.step);
    this.heat=this.peakHeat;
  }
}
