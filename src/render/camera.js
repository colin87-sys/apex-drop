// APEX DROP — Dynamic High-Octane Chase Camera (Heroic Framing, Big-Air Dutch-Tilt, Crest Clearance & Title Vista)
import { bossHero, bossKick, bossPerch, bossPerchDeck, bossPerchX } from '../sim/boss.js';

const DEG = Math.PI / 180;
/** Boss crane camera (plans/boss-jumps/overhaul/PLAN.md, "The new camera"): distance behind the rider, top pitch, pitch rate. */
export const BOSS_CRANE = { back: 8.5, maxPitch: 38 * DEG, rate: 35 * DEG, riderDrop: 12 * DEG, minPitch: 6 * DEG, heroAbove: 5 * DEG, landAbove: 11 * DEG, settle: 0.35 };

/** Lowest camera y over a perch deck d at lip-relative x (its top plus `clear`), or -Infinity off it. */
export function perchCamFloor(d, x, clear = 2.5) {
  if (!d || x < d.x0 - 6 || x > d.x1 + 2) return -Infinity;
  const k = Math.max(0, Math.min(1, (x - d.x0) / (d.x1 - d.x0)));
  return d.y0 + (d.y1 - d.y0) * k + clear;
}

/**
 * Highest camera y under a perch deck d at lip-relative x, for a rider riding or flying beneath it
 * (PRO and ROOKIE under TORII's deck or Big Frost's board), or +Infinity off it. The deck is `thick`
 * metres deep under its top line; the camera stays `clear` below that, so it never sits inside the
 * deck or above it looking down at its roof (the "wall" that blocked the view under the torii).
 */
export function perchCamCeil(d, x, thick = 2.4, clear = 0.7) {
  if (!d || x < d.x0 - 3 || x > d.x1 + 3) return Infinity;
  const k = Math.max(0, Math.min(1, (x - d.x0) / (d.x1 - d.x0)));
  return d.y0 + (d.y1 - d.y0) * k - thick - clear;
}

export class ChaseCamera {
  constructor(camera) {
    this.camera = camera;
    this.offsetX = 0;
    this.offsetY = 2.45;
    this.offsetZ = 6.6;
    this.lookOffX = 0;
    this.lookOffY = 1.2;
    this.fov = 64;
    this.roll = 0;
    this.shake = 0;
    this.shakePhase = 0;
    this.airDutchSign = 1;
    this.titleAngle = 0.0;
    this._wasBoosting = false;
    this.boostKick = 0;
    this.flareKick = 0;
    this.chatterPhase = 0;
    // Boss jumps (plans/boss-jumps): windup reveal and the wide side shot in the air
    this.bossBlend = 0;
    this.bossReveal = 0;
    this.bossLock = 0;
    this.bossLockHold = 0;
    this.cranePitch = 0;
  }

  addShake(amount) {
    this.shake = Math.min(1.4, this.shake + amount);
  }

  snap(game, riderPos) {
    this.offsetX = 0;
    this.offsetY = 2.45;
    this.offsetZ = 6.6;
    this.lookOffX = 0;
    this.lookOffY = 1.2;
    this.roll = 0;
    this.shake = 0;
    this._wasBoosting = false;
    this.boostKick = 0;
    this.flareKick = 0;
    this.bossBlend = 0;
    this.bossReveal = 0;
    this.bossLock = 0;
    this.bossLockHold = 0;
    this.cranePitch = 0;
    this.update(game, riderPos, 1 / 60, 'play');
  }

  _minClearanceY(game, camX, camZ, riderPos, pad = 2.35) {
    const camS = Math.max(0, -camZ);
    const camU = camX - game.terrain.centerX(camS);
    let minY = -99999;

    if (!game.terrain.getChasmInfo(camS).inChasm) {
      minY = Math.max(minY, game.terrain.groundY(camS, camU) + pad);
    }

    // Also guard midpoint between camera and rider so sharp terrain crests never clip the lens
    const midZ = (camZ + riderPos.z) * 0.5;
    const midS = Math.max(0, -midZ);
    if (!game.terrain.getChasmInfo(midS).inChasm) {
      const midX = (camX + riderPos.x) * 0.5;
      const midU = midX - game.terrain.centerX(midS);
      minY = Math.max(minY, game.terrain.groundY(midS, midU) + pad * 0.58);
    }

    return minY;
  }

  update(game, riderPos, dt, state = 'play') {
    if (state === 'title') {
      // Heroic Title Showcase: full sculpted rider + board/skis/bike stands cleanly in the
      // upper-center 55% of the viewport, 100% ABOVE the bottom vehicle dock (zero waist-slicing!),
      // with the sunlit alpine peaks & sweeping mountain course framed behind them.
      this.titleAngle += dt * 0.26;
      const swayX = Math.sin(this.titleAngle) * 0.55;
      const swayY = Math.sin(this.titleAngle * 0.7) * 0.14;
      const swayZ = Math.cos(this.titleAngle * 0.5) * 0.25;

      const camX = riderPos.x - 1.1 + swayX;
      const camZ = riderPos.z + 5.15 + swayZ;
      const minY = this._minClearanceY(game, camX, camZ, riderPos, 1.25);
      const camY = Math.max(riderPos.y + 1.38 + swayY, minY);

      this.camera.position.set(camX, camY, camZ);
      // Pitch gently downhill so the rider's feet sit around ~54% from top & head at ~19% from top
      this.camera.lookAt(riderPos.x - 0.55, riderPos.y - 2.75, riderPos.z - 20);
      this.camera.rotation.z = 0.02 * Math.sin(this.titleAngle * 0.5);
      this.camera.fov += (56 - this.camera.fov) * Math.min(1, dt * 5);
      this.camera.updateProjectionMatrix();
      return;
    }

    const isWingAir = game.vehicle === 'wing' && game.mode === 'air';
    const isBigAir = game.mode === 'air' && !isWingAir;
    const speedRatio = Math.max(0, Math.min(1, (game.speed - 28) / 55));
    const carve = game.carveIntensity || 0;

    // Punchy Boost ignition G-force kick + Wingsuit Dive-to-Flare Slingshot camera surge!
    if (game.boosting && !this._wasBoosting) {
      this.boostKick = 1.0;
      this.addShake(0.26);
    }
    this._wasBoosting = Boolean(game.boosting);
    this.boostKick = Math.max(0, this.boostKick - dt * 2.8);

    const flareActive = (game.wingFlareBurstT || 0) > 0;
    const targetFlareKick = flareActive ? Math.min(1, game.wingFlareBurstT / 0.7) : 0;
    this.flareKick += (targetFlareKick - this.flareKick) * Math.min(1, dt * (flareActive ? 14 : 4.5));

    // Remember steer direction on launch so Big-Air Dutch-tilt leans heroically into the jump
    if (game.mode === 'ground' && Math.abs(game.steerSmooth) > 0.12) {
      this.airDutchSign = game.steerSmooth >= 0 ? -1 : 1;
    }

    // v2 per-vehicle framing: the camera reads the edge (lean) instead of the raw stick
    const v2 = game.handling === 2;
    const v2Ground = v2 && game.mode === 'ground';
    const edge = v2Ground ? game.edge || 0 : game.steerSmooth || 0;
    const isBikeV2 = v2Ground && game.vehicle === 'bike';
    const isSkiTuck = v2Ground && game.vehicle === 'ski' && game.tucking;
    const leadK = v2Ground ? (game.vehicle === 'ski' ? 0.9 : game.vehicle === 'bike' ? 1.15 : 1.3) : 1.15;

    // Punchy tight Riders Republic / Steep athletic chase framing on snow & terracotta dirt
    const kickPullback = this.boostKick * 1.25 + this.flareKick * 1.45;
    let targetBack = 6.4 + speedRatio * 1.1 + (game.boosting ? 0.45 : 0) + kickPullback;
    let targetUp = 2.45 - carve * 0.22 - (game.boosting ? 0.16 : 0) - this.boostKick * 0.22;
    if (isBikeV2) {
      targetBack -= 0.4; // lower & closer: the ground rushes by
      targetUp -= 0.3;
    } else if (isSkiTuck) {
      targetBack -= 0.4;
      targetUp -= 0.35;
    }
    let targetLookUp = 1.05 + this.flareKick * 0.65;
    let lookAhead = 33;
    let lateralLead = -edge * leadK;

    if (isBigAir) {
      // Heroic Shredders / Riders Republic Big-Air close low-angle framing:
      // keeps the inverted grab silhouette commanding at 22-28% of screen height against the sky!
      const h = Math.max(0, game.h || 0);
      targetBack = Math.min(7.8, 6.2 + h * 0.08 + kickPullback * 0.6);
      targetUp = 1.2 - Math.min(0.4, h * 0.025);
      targetLookUp = 0.9 - Math.min(0.45, h * 0.025);
      lookAhead = 34;
      lateralLead = -game.steerSmooth * 1.15 + this.airDutchSign * Math.min(0.55, h * 0.04);
    } else if (isWingAir) {
      // Sweeping Steep / Riders Republic wingsuit dive framing with deep horizon sightline.
      // Proximity tightens the shot through a slow blend, so skimming in and out of the
      // proximity band never makes the camera jump back and forth.
      this.proxBlend = (this.proxBlend || 0) + ((game.proximityActive ? 1 : 0) - (this.proxBlend || 0)) * Math.min(1, dt * 1.2);
      targetBack = 6.6 + 0.65 - this.proxBlend * 1.6 + kickPullback;
      targetUp = 2.0 - this.proxBlend * 0.22 - this.flareKick * 0.35;
      targetLookUp = -0.35 + this.flareKick * 0.85;
      lookAhead = 48;
      lateralLead = -(v2 ? game.wingBank || 0 : game.steerSmooth) * 1.5;
    } else if (game.mode === 'rail') {
      // Punchy close-up rail grind framing to showcase cyan sparks & stylish balance
      targetBack = 6.0 + this.boostKick * 0.7;
      targetUp = 2.25;
      targetLookUp = 1.0;
      lookAhead = 30;
    }

    // Boss jumps (plans/boss-jumps/overhaul/PLAN.md): from the start of the windup to 1 s after
    // touchdown the camera is locked straight ahead (no yaw, no roll), so you always face the
    // landing. The run-in keeps the chase framing; on the ramp the camera rises a little and keeps
    // looking at the landmark over the lip (never up at the sky); in the air it cranes up and tilts
    // down (BOSS_CRANE) so the landmark and then the landing are both on screen.
    const gauge = game.bossGauge;
    const ba = game.mode === 'air' ? game.bossAir : null;
    if (gauge || ba) this.bossLockHold = 1;
    else this.bossLockHold = Math.max(0, this.bossLockHold - dt);
    const lockT = this.bossLockHold > 0 ? 1 : 0;
    this.bossLock = lockT ? Math.min(1, this.bossLock + dt / 0.5) : Math.max(0, this.bossLock - dt);
    const lock = this.bossLock * this.bossLock * (3 - 2 * this.bossLock);
    lateralLead *= 1 - lock;
    const revealT = gauge && gauge.toLip > 0 ? Math.max(0, Math.min(1, (150 - gauge.toLip) / 90)) : 0;
    this.bossReveal += (revealT - this.bossReveal) * Math.min(1, dt * 2.5);
    const bRamp = gauge && game.course && game.course.bossAt ? game.course.bossAt(game.s) : null;
    const rampLen = bRamp ? bRamp.lipS - bRamp.rampS : 42;
    const onRamp = gauge && gauge.toLip > 0 && gauge.toLip < rampLen ? 1 - gauge.toLip / rampLen : 0;
    targetBack += this.bossReveal * 0.8;
    targetUp += this.bossReveal * 0.5 + onRamp * 3;
    targetLookUp += this.bossReveal * 0.6;
    // Boss air (it settles back in over the last 0.35 s, so the landing zone stays on screen to
    // the touch: readability contract R4)
    const bossTarget = ba && game.airT < (ba.T || 2) - BOSS_CRANE.settle ? 1 : 0;
    this.bossBlend += (bossTarget - this.bossBlend) * Math.min(1, dt * (bossTarget ? 3 : 2.6));
    const w = this.bossBlend * this.bossBlend * (3 - 2 * this.bossBlend);
    if (ba) this.bossSteep = bossKick(ba.boss.n).fwd < 1;
    // The crane: one pitch p drives it. Before the landmark it aims just over the landmark's top
    // (which then slides down under you); from 0.3 s before you reach it, it eases over 0.9 s to
    // the landing zone of the tier you are flying, held at about 35 % of the screen height.
    // Height follows pitch, so the rider stays at about 60 % of the screen height.
    let craneUp = 0;
    if (ba && ba.boss) {
      const C = BOSS_CRANE;
      const b = ba.boss;
      if (this._heroFor !== b) {
        this._heroFor = b;
        this._hero = bossHero(b, game.terrain);
      }
      const hero = this._hero;
      const camS = game.s - this.offsetZ;
      const camY = riderPos.y + this.offsetY;
      const down = (s, y) => Math.atan2(camY - y, Math.max(2, s - camS));
      const z = b.zones[ba.tier] || b.zones.ROOKIE;
      const landS = b.lipS + z.x;
      const pHero = down(b.lipS + hero.x, hero.topY) + C.heroAbove;
      const pLand = down(landS, game.terrain.groundY(landS, 0)) + C.landAbove;
      const v = Math.max(10, game.speed);
      const xr = game.s - b.lipS;
      const kk = Math.max(0, Math.min(1, (xr - (hero.x - 0.3 * v)) / (0.9 * v)));
      const aim = pHero + (pLand - pHero) * kk * kk * (3 - 2 * kk);
      const target = Math.max(C.minPitch, Math.min(C.maxPitch, aim));
      const step = C.rate * dt;
      this.cranePitch += Math.max(-step, Math.min(step, target - this.cranePitch));
      craneUp = C.back * Math.tan(this.cranePitch + C.riderDrop);
      targetBack += (C.back - targetBack) * w;
      targetUp += (craneUp - targetUp) * w;
    } else if (bRamp && onRamp > 0) {
      // On the ramp the crane already aims over the landmark's top, so the take-off frame looks
      // at it (not down into the gap) and the air crane starts from the same pitch
      const C = BOSS_CRANE;
      if (this._heroFor !== bRamp) {
        this._heroFor = bRamp;
        this._hero = bossHero(bRamp, game.terrain);
      }
      const hero = this._hero;
      const camS = game.s - this.offsetZ;
      const camY = riderPos.y + this.offsetY;
      const aim = Math.atan2(camY - hero.topY, Math.max(2, bRamp.lipS + hero.x - camS)) + C.heroAbove;
      const target = Math.max(0, Math.min(C.maxPitch, aim));
      const step = C.rate * dt;
      this.cranePitch += Math.max(-step, Math.min(step, target - this.cranePitch));
    } else {
      this.cranePitch = Math.max(0, this.cranePitch - BOSS_CRANE.rate * dt);
    }
    // TORII RUN perch: a LEGEND flight comes down onto the deck on the giant torii, so the camera
    // climbs over it on the way in (looking down onto the touch) and settles as you ride down it
    let perchT = 0;
    // (any tier with a perch of its own: the deck the sim keeps on the flight, else LEGEND's)
    const tierDeck = ba && ba.perchDeck ? ba.perchDeck : null;
    const px = tierDeck ? tierDeck.x0 : ba && ba.tier === 'LEGEND' ? bossPerchX(ba.boss) : null;
    const carry = !!(ba && ba.perch && ba.perch.kind === 'carry');
    if (px !== null && !carry) {
      const x = game.s - ba.boss.lipS;
      const sm = (e0, e1, v) => { const q = Math.max(0, Math.min(1, (v - e0) / (e1 - e0))); return q * q * (3 - 2 * q); };
      const D = tierDeck ? tierDeck.x1 - tierDeck.x0 : bossPerch(ba.boss.n).deck;
      perchT = sm(px - 60, px - 25, x) * (1 - sm(px + D, px + D + 28, x));
    }
    this.perchLift = (this.perchLift || 0) + (perchT - (this.perchLift || 0)) * Math.min(1, dt * 4);
    // (the crane already looks down onto the deck: the lift only acts as the crane hands back,
    // else the two stack and push the rider to the bottom of the screen)
    const lift = this.perchLift * (1 - w);
    targetUp += lift * 5;
    targetBack -= lift * 2;
    targetLookUp -= lift * 8;

    // Track tangent smoothly swings camera around sweeping mountain bends!
    const xSlope = game.terrain.centerXSlope(game.s);
    const targetOffX = -xSlope * targetBack * 0.62 + lateralLead;

    const smooth = Math.min(1, dt * 9.0);
    this.offsetX += (targetOffX - this.offsetX) * smooth;
    this.offsetY += (targetUp - this.offsetY) * smooth;
    this.offsetZ += (targetBack - this.offsetZ) * smooth;

    // Punchy organic impact shake decay
    this.shake = Math.max(0, this.shake - dt * 4.2);
    this.shakePhase += dt * 46;
    const shakeMag = this.shake * this.shake * 0.52;
    let sx = (Math.sin(this.shakePhase) * 0.6 + (Math.random() - 0.5) * 0.8) * shakeMag;
    let sy = (Math.cos(this.shakePhase * 1.27) * 0.6 + (Math.random() - 0.5) * 0.8) * shakeMag;

    // v2 MTB dirt chatter: small high-frequency jitter that grows with speed
    if (isBikeV2 && game.getBiomeInfo().biome.surface === 'dirt') {
      this.chatterPhase += dt * 95;
      const amp = 0.012 + speedRatio * 0.018;
      sx += Math.sin(this.chatterPhase) * amp * 0.5;
      sy += (Math.sin(this.chatterPhase * 1.37) + (Math.random() - 0.5) * 0.6) * amp;
    }

    // Position locked directly to rider + damped offsets, with rock-solid terrain-crest clearance
    const camX = riderPos.x + this.offsetX;
    const camZ = riderPos.z + this.offsetZ;
    const minCamY = this._minClearanceY(game, camX, camZ, riderPos, 2.35);
    let camY = Math.max(riderPos.y + this.offsetY, minCamY);
    // A perch deck (TORII's torii deck, THE GIANT'S BOARD's slide): the camera never goes under
    // its top. It trails you down a steep deck, so a plain offset over the rider would sit inside it
    const ba2 = game.mode === 'air' ? game.bossAir : null;
    const carried = !!(ba2 && ba2.perched && !ba2.perchDone && ba2.perch && ba2.perch.kind === 'carry');
    // riding a creature's back (WINGSPAN's DINO RIDER): its body runs back under the camera, so
    // the camera rides higher over you (perch.camUp m)
    const upOn = !!(ba2 && ba2.perched && !ba2.perchDone && ba2.perch && ba2.perch.camUp);
    if (upOn) this._camUpH = ba2.perch.camUp;
    this._camUpK = (this._camUpK || 0) + ((upOn ? 1 : 0) - (this._camUpK || 0)) * Math.min(1, dt * 2.5);
    if (this._camUpK > 0.01 && this._camUpH) camY = Math.max(camY, riderPos.y + this._camUpH * this._camUpK);
    if (carried) {
      // carried in a creature's claws (WINGSPAN's AIR LIFT): the camera stays under its belly (its
      // body hangs about 15 m over you), so its body never sits between the camera and you
      camY = Math.min(camY, riderPos.y + 6);
    } else if (ba2 && (ba2.tier === 'LEGEND' || ba2.perchDeck)) {
      if (this._perchFor !== ba2 || this._perchDeck !== ba2.perchDeck) {
        this._perchFor = ba2;
        this._perchDeck = ba2.perchDeck !== undefined ? ba2.perchDeck : bossPerchDeck(ba2.boss, game.terrain);
      }
      // (only while the rider is over the deck: a LEGEND that comes in short and drops past its
      // edge is followed down, not left behind above the roof)
      const xr = game.s - ba2.boss.lipS;
      const top = perchCamFloor(this._perchDeck, Math.max(this._perchDeck ? this._perchDeck.x0 : 0, xr), 0);
      if (ba2.perched || riderPos.y > top - 1.5) camY = Math.max(camY, perchCamFloor(this._perchDeck, Math.max(0, -camZ) - ba2.boss.lipS));
    }
    const camS = Math.max(0, -camZ);
    // Riding or flying under a perch deck (not on it): the camera stays under the deck too
    {
      const b = game.course && game.course.bossAt ? game.course.bossAt(camS) || game.course.bossAt(game.s) : null;
      const onDeck = ba2 && ba2.perched;
      if (b && !onDeck) {
        if (this._ceilFor !== b) {
          this._ceilFor = b;
          this._ceilDeck = bossPerchDeck(b, game.terrain);
        }
        const d = this._ceilDeck;
        const xr = game.s - b.lipS;
        // only while the rider is beneath it (a LEGEND flight on its way onto it stays above)
        if (d && xr > d.x0 - 8 && xr < d.x1 + 3 && riderPos.y < perchCamCeil(d, Math.max(d.x0, Math.min(d.x1, xr)), 0, 0) - 1) {
          const ceil = perchCamCeil(d, camS - b.lipS);
          if (ceil < camY) camY = Math.max(ceil, riderPos.y + 0.6);
        }
      }
    }
    // Under the Rift's ice arch the camera stays below its underside (never inside the bridge)
    const archRift = game.mode === 'air' && game.terrain.riftAt ? game.terrain.riftAt(camS) : null;
    const arch = archRift && archRift.arch;
    if (arch && camS >= arch.s0 - 3 && camS <= arch.s1 + 3 && game.h < arch.bottom) {
      const under = game.terrain.toDeckWorld(camS, camX - game.terrain.centerX(camS), arch.bottom - 1.2).y;
      camY = Math.min(camY, Math.max(under, riderPos.y + 0.6));
    }

    let fx = camX + sx;
    let fy = camY + sy;
    let fz = camZ;
    this.camera.position.set(fx, fy, fz);

    // Look down the curved mountain horizon so sunlit sky, distant peaks AND 3-feature arches shine!
    // On a boss run-in and ramp the slope look stops at the lip: past it a gap jump's profile drops
    // away (120 m on a canyon), and looking into it tipped the camera down just before take-off
    const aheadS = gauge && bRamp && game.mode !== 'air' ? Math.min(game.s + lookAhead, bRamp.lipS) : game.s + lookAhead;
    const aheadCenterX = game.terrain.centerX(aheadS);
    // locked on a boss jump: look straight along the course heading from the rider's own lane
    const targetLookX = aheadCenterX + (game.u || 0) * (0.6 + 0.4 * lock) - riderPos.x;
    // Look down the slope; in flight, look along the flight path (deck drop plus the suit's own
    // climb or dive relative to it), so diving into the canyon tilts the view smoothly with you
    const deckDrop = game.terrain.baseY(aheadS) - game.terrain.baseY(game.s);
    const slopeDrop = isWingAir
      ? deckDrop + Math.max(-0.45, Math.min(0.3, (game.vy || 0) / Math.max(30, game.speed))) * lookAhead
      : deckDrop;
    let targetLookY = isBigAir
      ? slopeDrop * 0.22 + targetLookUp
      : slopeDrop * 0.42 + targetLookUp;

    // Boss air: the crane's pitch, as a look point lookAhead past the rider
    // (the ramp's weight carries over the lip and hands over to the air crane, never a gap)
    const rampNow = !ba && bRamp ? onRamp * onRamp * (3 - 2 * onRamp) : 0;
    this.rampW = Math.max(rampNow, (this.rampW || 0) - dt * (ba ? 1.5 : 4));
    const rampW = this.rampW;
    if ((w > 0.001 && ba && ba.boss) || rampW > 0.001) {
      const craneLook = this.offsetY - Math.tan(this.cranePitch) * (this.offsetZ + lookAhead);
      targetLookY += (craneLook - targetLookY) * Math.max(w, rampW);
    }
    this.lookOffX += (targetLookX - this.lookOffX) * Math.min(1, dt * 10);
    this.lookOffY += (targetLookY - this.lookOffY) * Math.min(1, dt * (isWingAir ? 3 : 8.5));

    const lx = riderPos.x + this.lookOffX;
    const ly = riderPos.y + this.lookOffY;
    const lz = riderPos.z - lookAhead;
    this.camera.lookAt(lx, ly, lz);

    // Dynamic carve banking + responsive Big-Air Dutch-angle tilt + sweeping Wingsuit roll!
    const rollK = v2Ground ? (game.vehicle === 'ski' ? 0.05 : game.vehicle === 'bike' ? 0.11 : 0.085) : 0.065;
    let targetRoll = -edge * rollK;
    if (isWingAir) {
      targetRoll = -(v2 ? game.wingBank || 0 : game.steerSmooth) * 0.16;
    } else if (isBigAir) {
      const airLift = Math.min(1, Math.max(0, (game.h || 0) - 1.0) / 8.5);
      const dutch = this.airDutchSign * (0.05 + airLift * 0.08);
      targetRoll = dutch - game.steerSmooth * 0.04;
    } else if (game.mode === 'rail') {
      targetRoll = -game.steerSmooth * 0.085;
    }
    targetRoll *= 1 - lock;
    this.roll += (targetRoll - this.roll) * Math.min(1, dt * 7.2);
    this.camera.rotation.z += this.roll * (1 - lock);

    // Speed + Boost Kick + Dive-to-Flare Slingshot + APEX Overdrive + Proximity Skim FOV Warp!
    const fovSpeedGain = v2Ground ? (game.vehicle === 'ski' ? 15 : game.vehicle === 'bike' ? 11 : 12.5) : 12.5;
    const targetFov =
      62 +
      speedRatio * fovSpeedGain +
      (isSkiTuck ? 4 : 0) +
      (isBigAir ? -3.0 : 0) +
      (game.boosting ? 6.5 : 0) +
      this.boostKick * 7.5 +
      this.flareKick * 10.5 +
      (game.apexActiveT > 0 ? 5.5 : 0) +
      (game.proximityActive ? 4.5 : 0) +
      this.bossReveal * 6 +
      w * 4;
    this.fov += (targetFov - this.fov) * Math.min(1, dt * (this.boostKick > 0.2 || this.flareKick > 0.2 ? 12.0 : 6.2));
    this.camera.fov = this.fov;
    this.camera.updateProjectionMatrix();
  }
}

