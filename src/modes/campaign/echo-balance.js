// ECHO base stats. Difficulty is applied at spawn, never to these shared templates.
export const replica={
  hp:650,summonedHP:1000,gunFactor:.35,castBody:1.2,cooldown:15,
  hpScale:[1,1.10,1.25],cooldownScale:[1,.8,.6]
};
export const units={
  Trooper:{hp:240,speed:3.15,eye:1.43,power:6},
  Specter:{hp:200,speed:3.4,eye:1.44,power:12},
  Marksman:{hp:185,speed:0,eye:1.51,power:35},
  Bulwark:{hp:480,speed:2.85,eye:1.42,power:30,shield:400},
  Engineer:{hp:200,speed:2.95,eye:1.47,power:6},
  Sentry:{hp:160,speed:0,eye:.65,power:6},
  Wasp:{hp:150,speed:4.4,eye:0,power:6},
  Juggernaut:{hp:1600,speed:2.1,eye:1.75,power:8},
  Replica:{hp:replica.hp,speed:3.9,eye:1.49,power:0},
  Alpha:{hp:15000,speed:5.3,eye:1.55,power:35},
  Beta:{hp:13750,speed:5.8,eye:1.58,power:44}
};
export const courier={hp:600,power:0};
export const sentinel={
  hp:18000,bullet:7,direct:56,splash:34,rocket:46,
  parts:{Turret:4000,Sensor_L:2500,Sensor_R:2500,Pod_L:3250,Pod_R:3250}
};
export const griffin={
  hp:25000,primary:64,secondary:52,
  parts:{Engine_L:3750,Engine_R:3750,Pod_L:3250,Pod_R:3250}
};
export const architect={
  hp:37000,laser:50,sweep:17,melee:35,crush:40,
  scout:90,bastion:45,shock:55,area:25,mythHeal:10,
  parts:{I:5200,II:5000,III:5000}
};
