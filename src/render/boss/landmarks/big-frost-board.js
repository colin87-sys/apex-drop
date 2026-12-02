// Boss landmark: big-frost-board, jump 9 THE GIANT'S BOARD (called with `this` = the BossScenery, like a method)
import * as THREE from 'three';
import { bossPerchDeck } from '../../../sim/boss.js';
import { FROST, FROST_MODEL, bigFrost, featherFlag, frostFunnel, frostKicker, snowGun } from '../frost.js';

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
 * THE GIANT'S BOARD (lap 3, conquer), the person's design (2026-11-30): BIG FROST stands centred
 * on the flight line, both arms up in a goalpost, holding his snowboard flat over his head like
 * the statue the Descenders favela jump flies over. LEGEND lands on the board (the perch,
 * sim/boss.js), rides it over his head and floats off its far end to the LEGEND zone. PRO flies
 * between his raised forearms, under the board. ROOKIE clears his head, under his hands. His
 * forearms stand outside the riding width (|u| <= TRACK.halfWidth), so no line through him ever
 * crosses an arm: you can always steer clear. The sim's arcs fix his size: the palms are right
 * under the board, and the board is where LEGEND comes down.
 */
/** How far (m) he pushes the board up while you climb the ramp (plans/boss-jumps/overhaul/replan). */
export const BOARD_LIFT = 10;

export default function big_frost_board(g, b) {
  const t = this.terrain;
  const deck = bossPerchDeck(b, t);
  const at = (xx, u, y) => new THREE.Vector3(t.centerX(b.lipS + xx) + u, y, -(b.lipS + xx));
  const yawAt = (xx) => -Math.atan2(t.centerXSlope(b.lipS + xx), 1);
  let frost = null;
  if (deck) {
    const n0 = g.children.length;
    const yAt = (xx) => deck.y0 + ((deck.y1 - deck.y0) * (xx - deck.x0)) / (deck.x1 - deck.x0);
    const TH = 1.4;
    const spec = FROST_MODEL.lift;
    const SINK = 0.08; // his boots stand in a snow drift, this fraction of his height deep
    const xh = (deck.x0 + deck.x1) / 2;
    const gy = t.groundY(b.lipS + xh, 0);
    // palms (the top of the model) right under the board at his spot
    const H = (yAt(xh) - TH - gy) / (1 - SINK);
    const armU = spec.armX * H;
    const BW = 2 * (armU + spec.armR * H) + 4; // the board rests across both palms
    // The board: a dark top, a blue base, bright edges, a glowing nose, three pink boost pads.
    // Its own group, so he can push it up as you climb the ramp (BOARD_LIFT)
    const outer = g;
    g = new THREE.Group();
    g.userData.dynamic = true;
    outer.add(g);
    const boardG = g;
    this._beam(g, at(deck.x0, 0, deck.y0 - TH / 2 - 0.1), at(deck.x1, 0, deck.y1 - TH / 2 - 0.1), BW, TH, FROST.boardBase);
    this._beam(g, at(deck.x0, 0, deck.y0 - 0.08), at(deck.x1, 0, deck.y1 - 0.08), BW - 1.6, 0.2, FROST.boardTop);
    for (const side of [-1, 1]) this._beam(g, at(deck.x0, side * (BW / 2 - 0.4), deck.y0 - 0.2), at(deck.x1, side * (BW / 2 - 0.4), deck.y1 - 0.2), 0.9, 0.7, FROST.boardEdge);
    // Upturned nose (toward you, under the arc) and tail (the kick you float off)
    const slope = (deck.y0 - deck.y1) / (deck.x1 - deck.x0);
    this._beam(g, at(deck.x0 - 5, 0, deck.y0 + 2.0), at(deck.x0 + 0.2, 0, deck.y0 - 0.4), BW, TH, FROST.boardBase);
    this._beam(g, at(deck.x0 - 0.3, -BW / 2, deck.y0 + 0.05), at(deck.x0 - 0.3, BW / 2, deck.y0 + 0.05), 1.2, 0.6, FROST.noseGlow);
    this._beam(g, at(deck.x1 - 0.2, 0, deck.y1 - 0.1 - TH / 2), at(deck.x1 + 5, 0, deck.y1 - 5 * slope * 0.2 + 0.6 - TH / 2), BW, TH, FROST.boardBase);
    this._beam(g, at(deck.x1 + 4.8, -BW / 2, deck.y1 + 0.7), at(deck.x1 + 4.8, BW / 2, deck.y1 + 0.7), 0.8, 0.5, FROST.boardEdge);
    for (const f of [0.22, 0.5, 0.78]) {
      const xa = deck.x0 + (deck.x1 - deck.x0) * f;
      this._beam(g, at(xa - 2.5, 0, yAt(xa - 2.5) + 0.06), at(xa + 2.5, 0, yAt(xa + 2.5) + 0.06), 10, 0.12, FROST.pad);
    }
    // His graphics on the top: white chevrons between the pads
    for (const f of [0.1, 0.36, 0.64, 0.9]) {
      const xa = deck.x0 + (deck.x1 - deck.x0) * f;
      for (const side of [-1, 1]) this._beam(g, at(xa, 0, yAt(xa) + 0.04), at(xa - 3, side * 7, yAt(xa - 3) + 0.04), 1.0, 0.08, FROST.snow);
    }
    this._bake(boardG);
    g = outer;
    // BIG FROST, centred, facing up the course at you (his forearms stretch with the board)
    frost = bigFrost.call(this, g, { pose: 'lift', H, pos: at(xh, 0, gy - SINK * H), yaw: yawAt(xh), stretch: BOARD_LIFT });
    frost.userData.boardG = boardG;
    // The drift round his boots
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      this._put(g, this.sphere, FROST.snow, at(xh + Math.cos(a) * H * 0.12, Math.sin(a) * H * 0.13, gy), H * 0.3, H * 0.16, H * 0.26);
    }
    this._heroFrom(g, n0);
    g.userData.frost = { x: xh, u: 0, H, headTop: gy + (spec.headTop - SINK) * H, palms: gy + (1 - SINK) * H, armU, armR: spec.armR * H, boardW: BW };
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
    g.userData.anim = (u, game, dt) => {
      const ba = game.bossAir;
      // As you reach the ramp he pushes the board up to full stretch and holds it there while you
      // climb, so his forearms and the board stand in the sky over the lip; as you take off he
      // brings it back down to where LEGEND lands, about three seconds later
      const climbing = game.mode !== 'air' && game.s >= b.rampS && game.s < b.lipS;
      const target = climbing ? 1 : 0;
      const rate = climbing ? 1 / 0.6 : 1 / 0.9;
      u.liftK = Math.max(0, Math.min(1, (u.liftK || 0) + Math.sign(target - (u.liftK || 0)) * rate * (dt || 0)));
      const e = u.liftK * u.liftK * (3 - 2 * u.liftK);
      frost.userData.boardG.position.y = e * BOARD_LIFT;
      frost.userData.stretchTo(e);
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
