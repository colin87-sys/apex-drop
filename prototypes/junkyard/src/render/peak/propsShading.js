// PEAK PARK AAA look: props and trees (PLAN.md 2.7, 3.3; PLAN_REV2 R2.4; owner: WP5b). Pure (no imports): loads in Node, the page and the tools.
//
// Material classes: every scenery vertex carries its class in the junk attribute's x (the old `rust` slot, unused on Three Lines' scenery) as
// class / 8, so it survives the compact buffers' Uint8 (round(c / 8 * 255) / 255 * 8 rounds back to c). junk.js's JJ_AAA branch decodes it.

/** Class ids (junk.x = id / 8). 0: generic (vertex colour, grain from prop_detail G); 8 snow: the trail's groomed lane, lit as snow. */
export const CLASS_IDS = { generic: 0, rock: 1, wood: 2, roof: 3, metal: 4, painted: 5, foliage: 6, bark: 7, snow: 8 };
export const classValue = (name) => (CLASS_IDS[name] ?? 0) / 8;

/** The class of a VISUALS part ('PEAK-go4872.0'): PROPS.classes by part id, else by record id ('PEAK-go4872'), else by name pattern
 *  (PROPS.classByName: [[regex source, class], ...] on the manifest name, given as `name`), else PROPS.classDefault. */
export function classOfPart(cfg, id, name = '') {
  const C = cfg?.classes || {};
  if (C[id]) return C[id];
  const rec = String(id).replace(/\.\d+$/, '');
  if (C[rec]) return C[rec];
  for (const [re, cls] of cfg?.classByName || []) if (new RegExp(re, 'i').test(name)) return cls;
  return cfg?.classDefault || 'generic';
}

/** Extra options for propStream.js createPropStream's `opts`: no ink hulls (decision D1, R2.4.5) and compact merge buffers (PLAN 3.3). cfg: PROPS. */
export function peakStreamOpts(cfg) {
  if (!cfg) return {};
  return { ...(cfg.ink === false ? { ink: false } : {}), ...(cfg.compact ? { compact: true } : {}) };
}

/** Defines for junk.js's material under LOOK.aaa.props: JJ_AAA and the detail texture's taps for the tier. */
export function peakPropDefines(cfg, tier = 'medium') {
  if (!cfg || cfg.shading !== 'peak') return {};
  return { JJ_AAA: 1, PROP_TAPS: cfg.taps?.[tier] ?? 1 };
}
