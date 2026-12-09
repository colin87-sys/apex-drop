// PEAK PARK AAA look (/mnt/project-files/aaa-peakpark/PLAN.md 2.1): the `aaa` block of look.js's PEAK_LOOK. Only spreads the per-package tables, which
// are pure data (this file loads in Node and in the tile worker). Each key is a part that `?aaa=-<part>` turns off (look.js sets it to false).
import { SKY, GRADE, RIG, SHADOW, MOUNTAINS } from './tables/sky.js';
import { SNOW } from './tables/snow.js';
import { DEEP } from './tables/deep.js';
import { SPRAY } from './tables/spray.js';
import { PERF } from './tables/perf.js';
import { PROPS } from './tables/props.js';

/** The parts `?aaa=` can switch off. `rig` and `perf` are platform data, not looks: they are always on. */
export const AAA_PARTS = ['sky', 'grade', 'snow', 'deep', 'spray', 'props', 'mountains'];

export const PEAK_AAA = {
  sky: { ...SKY },
  grade: { ...GRADE },
  rig: { ...RIG, shadow: { ...SHADOW } },
  mountains: { ...MOUNTAINS, layers: { ...MOUNTAINS.layers } },
  snow: { ...SNOW },
  deep: { ...DEEP },
  spray: { ...SPRAY },
  props: { ...PROPS },
  perf: { ...PERF },
};

/** The `aaa` block with the parts named in `?aaa=-snow,-spray` (or `none`) set to false. */
export function aaaWith(spec) {
  const a = { ...PEAK_AAA };
  const items = String(spec || '').split(',').map((s) => s.trim()).filter(Boolean);
  for (const it of items) {
    if (it === 'none') for (const p of AAA_PARTS) a[p] = false;
    else if (it[0] === '-' && AAA_PARTS.includes(it.slice(1))) a[it.slice(1)] = false;
  }
  return a;
}
