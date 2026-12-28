// Distances in metres. A device may be visible before it can trigger.
export const placementRange=7;
export const setupRanges={
  interceptor:{place:placementRange,detect:3.5,effect:10},gate:{place:12,detect:2.75},gateEnd:{detect:2.75},
  trap:{trigger:.7,effect:3.25,detect:1.75},
  alarm:{trigger:2.75,effect:3.25,detect:3.5},
  camera:{detect:4,linger:.5},
  rift:{detect:1.75},
  atomizer:{detect:3},
  sensor:{detect:3.5}
};
