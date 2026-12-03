// APEX DROP — Course 2 biome recipes (plans/terrain-course/PLAN.md, section 4).
//
// Each ground biome has two recipes that use the same pieces in a different order (so both solve
// to the same scales), and lap 0 opens on `alpineOpen`: a gentle bench and a modest first air,
// then a face, then the first big air. Slots are [class, nominal metres]; jumps name the slot the
// kicker stands on (S and M at the end of a bench, flying the roll-over; L and XL on the deck).

export const RECIPES = {
  alpineOpen: {
    id: 'alpine-open',
    slots: [['B', 160], ['F', 46], ['D', 82], ['P', 46], ['F', 24], ['B', 140], ['F', 36], ['K', 40]],
    jumps: [{ cls: 'M', slot: 0, first: true, stunts: ['tyres', 'hoop'] }, { cls: 'L', slot: 2, stunts: ['bus'] }, { cls: 'S', slot: 5, split: true }],
  },
  alpine: [
    {
      id: 'alpine-A',
      slots: [['B', 146], ['F', 42], ['B', 158], ['F', 42], ['D', 82], ['P', 46], ['F', 24], ['K', 40]],
      jumps: [{ cls: 'S', slot: 0, stunts: ['tyres'] }, { cls: 'M', slot: 2, split: true, stunts: ['container', 'hoop'] }, { cls: 'L', slot: 4, stunts: ['bus', 'hoop'] }],
    },
    {
      id: 'alpine-B',
      slots: [['B', 140], ['F', 46], ['D', 82], ['P', 46], ['F', 24], ['B', 160], ['F', 36], ['K', 40]],
      jumps: [{ cls: 'S', slot: 0, stunts: ['tyres'] }, { cls: 'L', slot: 2, stunts: ['snowcat', 'hoop'] }, { cls: 'M', slot: 5, split: true, stunts: ['container', 'hoop'] }],
    },
  ],
  canyon: [
    {
      id: 'canyon-A',
      slots: [['B', 112], ['F', 40], ['B', 118], ['F', 40], ['D', 96], ['P', 55], ['F', 20], ['K', 40]],
      jumps: [{ cls: 'M', slot: 0, stunts: ['carts'] }, { cls: 'M', slot: 2, stunts: ['crates'] }, { cls: 'L', slot: 4, funnel: true, stunts: ['truck', 'headframe'] }],
    },
    {
      id: 'canyon-B',
      slots: [['B', 100], ['F', 40], ['D', 96], ['P', 55], ['F', 20], ['B', 130], ['F', 40], ['K', 40]],
      jumps: [{ cls: 'M', slot: 0, stunts: ['carts'] }, { cls: 'L', slot: 2, funnel: true, stunts: ['truck', 'headframe'] }, { cls: 'M', slot: 5, stunts: ['crates'] }],
    },
  ],
  sunset: [
    {
      id: 'sunset-A',
      slots: [['B', 80], ['F', 140], ['D', 122], ['P', 60], ['F', 100], ['B', 125]],
      jumps: [{ cls: 'XL', slot: 2, funnel: true, stunts: ['cameraTruck', 'ledRing'] }, { cls: 'S', slot: 5, stunts: ['podium'] }],
    },
    {
      id: 'sunset-B',
      slots: [['B', 125], ['F', 100], ['D', 122], ['P', 60], ['F', 140], ['B', 80]],
      jumps: [{ cls: 'M', slot: 0, stunts: ['podium'] }, { cls: 'XL', slot: 2, funnel: true, stunts: ['cameraTruck', 'ledRing'] }],
    },
  ],
};

/** Jump-over props (PLAN 5.3): width across, length along s, top height; smashable ones break for the bike. */
export const OVER_SKINS = {
  tyres: { biome: 'alpine', w: 5, len: 2, topS: 1.0, top: 1.6, name: 'TYRE HOP' },
  container: { biome: 'alpine', w: 6.5, len: 2.6, top: 2.6, name: 'CONTAINER GAP' },
  bus: { biome: 'alpine', w: 9, len: 2.8, top: 3.1, name: 'BUS GAP' },
  snowcat: { biome: 'alpine', w: 6, len: 4, top: 3.2, name: 'SNOWCAT GAP' },
  carts: { biome: 'canyon', w: 6, len: 3, top: 2.0, name: 'MINE CART HOP' },
  crates: { biome: 'canyon', w: 6, len: 2, top: 1.6, name: 'DYNAMITE HOP', smashable: true },
  truck: { biome: 'canyon', w: 8, len: 3.2, top: 3.4, name: 'TRUCK GAP' },
  cameraTruck: { biome: 'sunset', w: 8, len: 3, top: 3.6, name: 'BROADCAST GAP' },
  podium: { biome: 'sunset', w: 5, len: 2.5, top: 1.2, name: 'PODIUM POP' },
};

/** Fly-through skins: tractor tyre on a crane (alpine), timber headframe (canyon), LED ring (sunset). */
export const HOOP_SKINS = {
  hoop: { biome: 'alpine', name: 'THREADED', frame: 'crane' },
  headframe: { biome: 'canyon', name: 'HEADFRAME', frame: 'headframe', box: true },
  ledRing: { biome: 'sunset', name: 'RING OF FIRE', frame: 'gantry' },
};

/** Bench dressing per biome (PLAN 4.1 to 4.3), one item per beat. */
export const BENCH_KIT = {
  alpine: ['rail', 'box', 'rollers', 'rail', 'side', 'butter'],
  canyon: ['rollers', 'crate', 'rollers', 'turbo', 'logRail', 'side'],
  sunset: ['shards', 'turbo', 'shards'],
};
