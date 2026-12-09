// PEAK PARK AAA look: snow spray (owner: WP4). Pure data. Read through LOOK.aaa.spray (PLAN.md 2.9).
export const SPRAY = {
  on: false, // false: createPeakSpray reports inactive and effects.js keeps today's emitters (WP0)
  pool: { low: 256, medium: 512, high: 768 },
  cloudCap: { low: 30, medium: 60, high: 90 },
  nearFade: 1.2,
  speedLerp: [5, 30],
};
