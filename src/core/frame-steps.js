// Browser timestamps around 60 Hz commonly alternate between 16.6 and
// 16.7 ms. Avoid a second AI/physics pass for a rounding error. Split the
// full elapsed time evenly so no movement or cooldown time is discarded.
export function frameSteps(seconds,hz=60){
  return seconds>0?Math.max(1,Math.ceil((seconds-.0005)*hz)):0;
}
