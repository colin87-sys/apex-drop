// Rails 2, step 1: the entry rule as a pure function (plan "Rail spin-on and rail tricks", section "Entry rule").
// From how the rider arrives (travel direction, rail direction, spin turned so far, sideways miss, descent) it returns the quarter
// turn the board sits at and the part of the board that is on the rail, and from those the stance. It always returns a stance.
// Angles are radians in the game's heading convention (heading = atan2(vx, vz)). A board yaw of -PI/2 across the rail is the
// BOARDSLIDE side, +PI/2 the LIPSLIDE side (jib.stanceYaw). Pure: no three.js, no DOM, no rider. Nothing calls it yet (step 3 does).
const DEG = Math.PI / 180;

export const ENTRY = {
  SNAP_TIE: 10 * DEG, // within this of a halfway point the quarter rounds in the spin's direction
  BOARD_LEN: 1.5, // m: the board's length (the middle third of it is "centred")
  PARALLEL: 0.2, // |sin(board angle to the rail)| under this: the board is along the rail and the descent picks the contact
  STEEP: 25 * DEG, // a straight-on drop steeper than this lands on the nose
  FLAT: 8 * DEG, // flatter than this (or rising) lands on the tail
  OFFSET: 0.35, // m the rail sits off the board's centre for a nose or tail contact (Shredders clips: 0.22 to 0.49)
};

const TAU = Math.PI * 2, HALF = Math.PI / 2;
const wrap = (a) => { a %= TAU; return a > Math.PI ? a - TAU : a <= -Math.PI ? a + TAU : a; };

/** [quarter][contact] -> stance id. quarter: 0 along the rail, -1 across (boardslide side), 2 along switch, 1 across (lipslide side). */
export const ENTRY_STANCE = {
  0: { centre: '5050', nose: 'nosepress', tail: 'tailpress' },
  '-1': { centre: 'boardslide', nose: 'noseslide', tail: 'tailslide' },
  2: { centre: 'sw5050', nose: 'swnosepress', tail: 'swtailpress' },
  1: { centre: 'lipslide', nose: 'noseblunt', tail: 'bluntslide' },
};
export const ENTRY_NAMES = {
  '5050': '50-50', nosepress: 'NOSE PRESS', tailpress: 'TAIL PRESS', boardslide: 'BOARDSLIDE', noseslide: 'NOSE SLIDE', tailslide: 'TAIL SLIDE',
  sw5050: 'SW 50-50', swnosepress: 'SW NOSE PRESS', swtailpress: 'SW TAIL PRESS', lipslide: 'LIPSLIDE', noseblunt: 'NOSE BLUNT', bluntslide: 'BLUNT SLIDE',
};

/** The quarter (-1, 0, 1 or 2) a board angle to the rail rounds to: nearest, and within SNAP_TIE of a halfway point in the spin's direction (spin > 0 up, < 0 down). */
export function quarterOf(ang, spin = 0) {
  const w = wrap(ang), sg = w < 0 ? -1 : 1, u = Math.abs(w) / HALF, sp = spin * sg; // (worked on the positive side so left and right are exact mirrors)
  const f = Math.floor(u), frac = u - f, tie = ENTRY.SNAP_TIE / HALF;
  const k = Math.abs(frac - 0.5) <= tie + 1e-9 && sp !== 0 ? (sp > 0 ? f + 1 : f) : Math.round(u);
  const q = (((k * sg) % 4) + 4) % 4; // 0..3
  return q === 3 ? -1 : q;
}

/**
 * railEntry({ travel, rail, spin, miss, descent }) -> { quarter, contact, stance, name, yaw, off, offset, t }
 *  travel   heading of the travel direction (atan2(vx, vz)).
 *  rail     heading of the rail along the way the rider moves on it.
 *  spin     the board's turn so far from the travel direction (signed, same sense as heading).
 *  miss     the rail's sideways miss before the pull: its signed distance from the board's centre, positive on the side the heading turns toward as it grows (the rider's right in the plan's sketches), m.
 *  descent  the angle of the path below the rail's slope when it arrives (positive falling, negative rising).
 * quarter: the board's quarter turn to the rail; yaw: that quarter as an angle; off: the board's angle off square at the lock (rad, to settle);
 * contact: 'centre' | 'nose' | 'tail'; offset: where the rail sits along the board from the centre (+ toward the nose), m.
 */
export function railEntry({ travel = 0, rail = 0, spin = 0, miss = 0, descent = 0.3 } = {}) {
  const ang = wrap(wrap(travel - rail) + spin);
  const quarter = quarterOf(ang, spin);
  const yaw = quarter * HALF;
  const off = wrap(ang - yaw);
  const sn = Math.sin(ang);
  let contact, t = 0;
  if (Math.abs(sn) < ENTRY.PARALLEL) {
    // the board lies along the rail: it cannot cross it, so the way down decides the contact
    contact = descent > ENTRY.STEEP ? 'nose' : descent < ENTRY.FLAT ? 'tail' : 'centre';
  } else {
    // where the rail line crosses the board's long axis: miss / sin(angle to the rail), + toward the nose
    t = miss / sn;
    contact = Math.abs(t) < ENTRY.BOARD_LEN / 6 ? 'centre' : t > 0 ? 'nose' : 'tail';
  }
  const stance = ENTRY_STANCE[quarter][contact];
  return { quarter, contact, stance, name: ENTRY_NAMES[stance], yaw, off, offset: contact === 'nose' ? ENTRY.OFFSET : contact === 'tail' ? -ENTRY.OFFSET : 0, t };
}
