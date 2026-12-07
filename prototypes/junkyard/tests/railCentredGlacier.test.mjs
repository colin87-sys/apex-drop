// Feel pass R1 on Glacier (JJ_MAP=glacier): the centred approach from each rail's uphill end, at 12 m/s. Physics only,
// no Glacier geometry changes: the lock work belongs to the backcountry thread (its plan's S2 and S6) and these
// exceptions are its list, not edited here (layout/glacier/play.js untouched). The list may only shrink.
process.env.JJ_MAP = 'glacier';
const { railCentredTests } = await import('./railCentred.mjs');

const BC = 'backcountry thread (S2/S6): no lock from a centred ride-in from the uphill end';
const NEIGHBOUR = 'backcountry thread (S2/S6): a neighbouring rail takes the centred ride-in';
await railCentredTests({
  uphill: true,
  minRails: 80,
  exceptions: {
    MR25: BC, MR20: BC, MR15: BC, MR19: BC, LR24: BC, LR7: BC, UR2: BC,
    MR14: NEIGHBOUR, MR13: NEIGHBOUR, MR16: NEIGHBOUR, LR9: NEIGHBOUR, LR42: NEIGHBOUR, LR55: NEIGHBOUR, LR36: NEIGHBOUR,
  },
});
