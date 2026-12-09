// PEAK PARK AAA look: deep-snow sink, tilt and trench (owner: WP3). Pure data. Read through LOOK.aaa.deep (PLAN.md 2.8).
export const DEEP = {
  filter: 'old', // 'old': deepSnow.js reproduces riderFrame.js's binary sink (0.1 m, press 1.2 m/s, lift 0.7 m/s); 'peak': the filter of 2.8
  sinkSlow: 0.22, sinkFast: 0.07, speed: [4, 18], press: 10, lift: 0.7,
  plunge: { max: 0.18, impact: [2, 15], decay: 3 }, maxSink: 0.42, airEase: 6,
  tilt: { deg: 10, speed: [1, 6], rate: 4, pivot: 0.25 },
  trench: { on: false, step: 0.1, minSink: 0.02, width: [0.5, 1.0] },
};
