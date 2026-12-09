// PEAK PARK AAA look: deep-snow sink, tilt and trench (owner: WP3). Pure data. Read through LOOK.aaa.deep (PLAN.md 2.8).
export const DEEP = {
  filter: 'peak', // 'old': deepSnow.js reproduces riderFrame.js's binary sink (0.1 m, press 1.2 m/s, lift 0.7 m/s); 'peak': the filter of 2.8
  // the sink's target: d x (sinkFast + (sinkSlow - sinkFast) x (1 - smoothstep(speed[0], speed[1], vReal))) m; pressed in at `press`/s (exponential),
  // lifted out at no more than `lift` m/s (Shredders' DeepSnowPressureSpeed 10, DeepSnowLiftSpeed 0.7)
  // the powder weight the filter uses: smoothstep(dRange[0], dRange[1], powderAt().powder). The Peak line's piste sits at 0.51 on the surface map (the
  // shader blends it 34% powder; the sim's surfaceAt calls it groomed): no sink, no tilt and no trench there; full powder stays 1
  dRange: [0.4, 0.9],
  sinkSlow: 0.22, sinkFast: 0.07, speed: [4, 18], press: 10, lift: 0.7,
  // a landing in powder: up to plunge.max m more, by clamp((impact - impact[0]) / (impact[1] - impact[0])) x d, held `hold` s (the drawn sink needs
  // that long to get down at under 1 cm per frame), then decaying at decay/s
  plunge: { max: 0.18, impact: [2, 15], decay: 3, hold: 0.2 }, maxSink: 0.42, airEase: 6,
  // the drawn sink follows the filter through a critically damped smoother (smooth s) whose speed never passes `slew` m/s: under 1 cm per 60 Hz frame
  smooth: 0.06, slew: 0.59,
  // nose up: deg x d x smoothstep(speed[0], speed[1], vReal), filtered at rate/s, about a point `pivot` m behind the board's centre (the tail stays put)
  tilt: { deg: 10, speed: [1, 6], rate: 4, pivot: 0.25 },
  // the ground map's A channel (PLAN.md 2.8): stamped with the groove (every PAINT.STEP of travel) while the sink is over minSink, value sink / maxSink,
  // width[0] m straight to width[1] m carving; a powder landing stamps a crater of crater[0]..crater[1] m radius
  trench: { on: true, step: 0.12, minSink: 0.02, width: [0.5, 1.0], crater: [0.55, 0.9] },
  // the rider meets the snow (riderView.js): blended to the snow's colour over the first `band` m above the snow plane, cut below it, once the sink
  // passes contact[0]..contact[1] m; the live shadow multiplies the snow instead of painting a flat colour
  contact: { band: 0.06, on: [0.005, 0.03], multiplyShadow: true },
};
