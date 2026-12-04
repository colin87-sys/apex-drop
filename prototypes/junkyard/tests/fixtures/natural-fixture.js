// The natural skin's fixture (zone themes Z3a, FABLE-ZONE-THEMES-PLAN 2.2): three pairs of twin kickers on the bare
// main lane (JJ_BARE_LANE=1), never in the park, the left one of each pair with today's park skin and the right one
// with `skin: 'natural'`. tests/naturalSkin.test.mjs sets globalThis.JJ_FIXTURE_KICKERS to these before it imports
// the layout. The shapes are the plan's: a wind lip (SPG1), a pillow (BCB2) and the stump kicker (BCA1).
const SHAPES = [
  ['LIP', 230, { L: 6, W: 8, H: 1.2, lip: 8 }],
  ['PIL', 330, { L: 5, W: 7, H: 1.4, lip: 4 }],
  ['STU', 440, { L: 9, W: 6, H: 2.6, lip: 24 }],
];
export const NATURAL_TWINS = SHAPES.map(([id, pz, s]) => ({
  park: { id: `FXP${id}`, name: `Fixture park ${id}`, c: [-30, pz], ...s, zone: 'fixture' },
  natural: { id: `FXN${id}`, name: `Fixture natural ${id}`, c: [30, pz], ...s, zone: 'fixture', skin: 'natural' },
}));
export const FIXTURE_KICKERS = NATURAL_TWINS.flatMap((t) => [t.park, t.natural]);
