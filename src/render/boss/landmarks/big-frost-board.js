// Boss landmark: big-frost-board, jump 9 THE GIANT'S BOARD (called with `this` = the BossScenery, like a method)
import * as THREE from 'three';
import { bossPerchDeck } from '../../../sim/boss.js';
import { FROST, FROST_MODEL, bigFrost, featherFlag, frostFunnel, frostKicker, snowGun } from '../frost.js';
import { FROST_SIDE } from './breach.js';

/** Frost Park dressing: the lip as the nose of a giant snowboard, orange netting down the run-in. */
export const dress = {
  scaffold(g, b) {
    frostKicker.call(this, g, b, 'board');
  },
  funnel(g, b) {
    frostFunnel.call(this, g, b);
  },
};

/**
 * THE GIANT'S BOARD (lap 3, conquer). BIG FROST stands beside the landing, leaning in, and holds
 * his snowboard out over it like a slide: its nose high on the LEGEND arc in his hands, its tail
 * low over the end of the landing. ROOKIE lands in front of the board, PRO flies under it, LEGEND
 * lands on the nose (the perch, sim/boss.js), rides the whole board down over three boost pads and
 * shoots off the upturned tail. Two small frosts flank the lip so the ramp keeps a frame.
 */
export default function big_frost_board(g, b) {
  const t = this.terrain;
  const deck = bossPerchDeck(b, t);
  const at = (xx, u, y) => new THREE.Vector3(t.centerX(b.lipS + xx) + u, y, -(b.lipS + xx));
  const yawAt = (xx) => -Math.atan2(t.centerXSlope(b.lipS + xx), 1);
  let frost = null;
  if (deck) {
    const yAt = (xx) => deck.y0 + ((deck.y1 - deck.y0) * (xx - deck.x0)) / (deck.x1 - deck.x0);
    const BW = 18; // board width (the landing is 25 m; the catch only looks at x)
    const TH = 1.4;
    // The board: a dark top, a blue base, bright edges, a glowing nose, three pink boost pads
    this._beam(g, at(deck.x0, 0, deck.y0 - TH / 2 - 0.1), at(deck.x1, 0, deck.y1 - TH / 2 - 0.1), BW, TH, FROST.boardBase);
    this._beam(g, at(deck.x0, 0, deck.y0 - 0.08), at(deck.x1, 0, deck.y1 - 0.08), BW - 1.6, 0.2, FROST.boardTop);
    for (const side of [-1, 1]) this._beam(g, at(deck.x0, side * (BW / 2 - 0.4), deck.y0 - 0.2), at(deck.x1, side * (BW / 2 - 0.4), deck.y1 - 0.2), 0.9, 0.7, FROST.boardEdge);
    // Upturned nose (rising back up the arc, under it) and tail (the kick you leave on)
    this._beam(g, at(deck.x0 - 6, 0, deck.y0 + 2.2), at(deck.x0 + 0.2, 0, deck.y0 - 0.4), BW, TH, FROST.boardBase);
    this._beam(g, at(deck.x0 - 0.3, -BW / 2, deck.y0 + 0.05), at(deck.x0 - 0.3, BW / 2, deck.y0 + 0.05), 1.2, 0.6, FROST.noseGlow);
    // the tail turns up a little: it runs on at a third of the deck's drop, so you leave it
    // still moving down the slide
    const tailDrop = ((deck.y0 - deck.y1) / (deck.x1 - deck.x0)) * 5 * 0.33;
    this._beam(g, at(deck.x1 - 0.2, 0, deck.y1 - 0.1 - TH / 2), at(deck.x1 + 5, 0, deck.y1 - tailDrop - TH / 2), BW, TH, FROST.boardBase);
    this._beam(g, at(deck.x1 + 4.8, -BW / 2, deck.y1 - tailDrop + 0.1), at(deck.x1 + 4.8, BW / 2, deck.y1 - tailDrop + 0.1), 0.8, 0.5, FROST.boardEdge);
    for (const f of [0.28, 0.52, 0.76]) {
      const xa = deck.x0 + (deck.x1 - deck.x0) * f;
      this._beam(g, at(xa - 2.5, 0, yAt(xa - 2.5) + 0.06), at(xa + 2.5, 0, yAt(xa + 2.5) + 0.06), 8, 0.12, FROST.pad);
    }
    // His graphics on the top: white chevrons between the pads
    for (const f of [0.15, 0.4, 0.64, 0.88]) {
      const xa = deck.x0 + (deck.x1 - deck.x0) * f;
      for (const side of [-1, 1]) this._beam(g, at(xa, 0, yAt(xa) + 0.04), at(xa - 3, side * 6, yAt(xa - 3) + 0.04), 1.0, 0.08, FROST.snow);
    }
    // BIG FROST, leaning in from the side, the board's nose across his open hands. His height
    // comes from the board: palms (FROST_MODEL.hold.hands) right under it, a few metres down from
    // the nose, standing beside the landing.
    const hands = FROST_MODEL.hold.hands;
    const xh = deck.x0 + 4;
    const SINK = 0.18; // his boots stand in a snow drift, this fraction of his height deep
    let H = 100;
    let U = FROST_SIDE * (hands.fwd * H + BW / 2 - 1); // palms under the board's near edge: his arms stay off the lane
    for (let i = 0; i < 5; i++) {
      const gy = t.groundY(b.lipS + xh, U);
      H = (yAt(xh) - TH - 0.2 - gy) / (hands.y - SINK);
      U = FROST_SIDE * (hands.fwd * H + BW / 2 - 1); // palms under the board's near edge: his arms stay off the lane
    }
    const gy = t.groundY(b.lipS + xh, U);
    frost = bigFrost.call(this, g, { pose: 'hold', H, pos: at(xh, U, gy - SINK * H), yaw: yawAt(xh) - FROST_SIDE * (Math.PI / 2) });
    // The drift round his boots
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      this._put(g, this.sphere, FROST.snow, at(xh + Math.cos(a) * H * 0.12, U + Math.sin(a) * H * 0.1, gy), H * 0.3, H * 0.2, H * 0.26);
    }
    g.userData.frost = { x: xh, u: U, H };
  }
  // Two small frosts (25 m) flank the lip outside the kicker, so the ramp keeps a frame
  for (const side of [-1, 1]) {
    const u = side * (10 + FROST_MODEL.stand.halfWidth * 25 + 3);
    bigFrost.call(this, g, { pose: 'stand', H: 25, pos: t.toWorld(b.lipS - 8, u, -0.3), yaw: yawAt(-8) - side * 0.3 });
  }
  // Run-in: snow guns and feather flags, nothing overhead
  let k = 0;
  for (let s = b.windupS + 24; s < b.rampS - 6; s += 22, k++) {
    for (const side of [-1, 1]) {
      const u = side * (21 + (k % 2) * 3);
      if ((k + (side > 0 ? 1 : 0)) % 2 === 0) snowGun.call(this, g, t.toWorld(s, u, 0), side);
      else featherFlag.call(this, g, t.toWorld(s, u, 0), 7, k % 3 === 0 ? FROST.flagCyan : FROST.flagWhite);
    }
  }
  // Show moment: his face watches the flight (!!), shows a heart when you land on his board and
  // x_x if you bail
  if (frost) {
    g.userData.anim = (u, game) => {
      const ba = game.bossAir;
      if (ba && ba.boss && ba.boss.id === b.id && !u.alerted) {
        u.alerted = true;
        frost.userData.face('alert');
      }
      const lb = game.lastBoss;
      if (lb && lb !== u.seen && lb.n === b.n) {
        u.seen = lb;
        frost.userData.face(!lb.clean ? 'bail' : lb.perched ? 'heart' : 'idle');
      }
      if (!ba && game.s < b.windupS) {
        u.alerted = false;
        frost.userData.face('idle');
      }
    };
  }
}
