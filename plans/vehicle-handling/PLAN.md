# Distinct Vehicle Handling — Plan (v2 handling)

Status: implemented behind a test toggle (see "Implementation status" below). The live default is still v1.
Scope: snowboard, skis and MTB must each feel distinct, mainly through touch gestures. The wingsuit gets small refinements.
Hard constraints: mobile first (portrait and landscape), 60 Hz fixed-step sim stays deterministic, and 64-player multiplayer keeps working with no protocol break.

Companion file: `plans/vehicle-handling/proto/carve-model.mjs` is a runnable prototype of the new steering model. Every v2 number in section 5.3 comes from it (`node plans/vehicle-handling/proto/carve-model.mjs`).

Related plan: the course/biome redesign thread (branch `claude/project-thread-dy7a68`, `plans/course-redesign/`) owns world-space air, landing grading by slope and kicker geometry. This plan owns input, the ground steering model, the speed economy, air rotation input, and per-vehicle camera, audio and haptics. Section 11 lists the seams between the two.

## Implementation status

Turn it on with `?handling=2` (remembered on the device); `?handling=1` switches back. Default is v1, and the v1 sim is byte-identical to `main` (12 scripted 90 s runs compared, final state identical). v1 also gets no vibration and no audio change.

Built (v2 only):
- Edge → heading carve model for board, ski and MTB (section 5), with surface multipliers and the slope-aware speed economy.
- Ski tuck (hold thumb down), board butter pivot spins, board wind-up spins, MTB timed pump (down-flick at touchdown) and moto whip, rail tap = switch-up without a pop, quick taps no longer flash Nitro (160 ms), the stick re-centres at takeoff, no Nitro in the air for ground vehicles.
- Per-vehicle camera (lead, roll, FOV, MTB chatter, tuck framing), audio (ski hiss, board scrape, MTB ratchet, edge clicks, tuck whoosh), rider lean from the edge, Android haptics, first-ride coach lines.
- Wingsuit flight rework (added after the plan, at the owner's request): body attitude is rate-limited, the flight path follows it with lag, diving banks speed and climbing spends it, a sustained unpowered climb ends in a clear stall (nose drops until speed recovers), rockets pay for a sustained climb, and the suit banks before it turns. Constants live in `WING_V2`.

Skipped for now (owner's call, high risk or likely annoying):
- Press-hold-release preload ollie (4.2).
- Fast cross-flick moves: board slash, MTB drift, ski edge pulse (4.3).
- MTB second-finger pedal taps (6.3).

Tests: `tests/handling.test.mjs` (carve signatures measured in the real sim, tuck, pump, whip, air rules, wingsuit dive/climb/stall/boost/bank, determinism, pace parity with v1).

---

## 0. Summary of decisions

1. **One shared gesture skeleton, plus one signature verb per vehicle.** Swapping mid-run never breaks muscle memory. Thumb drag steers, tap pops, thumb up/down flips in the air, and a second finger held is Nitro on the ground. Each vehicle adds verbs that only it has:
   - **Snowboard, "draw arcs":** slow, committed edge-to-edge carves that carry. Press-hold-release ollie (preload). A fast cross-flick is a SLASH. Thumb down plus sideways is a butter pivot.
   - **Skis, "tap the rhythm":** the fastest edges and the tightest tracking. A quick flick gives a full-edge pulse, so tapping out a rhythm builds Carve Flow and keeps the combo alive. Thumb down is TUCK (more speed, wider turns). Fastest air spins.
   - **MTB, "pedal and pump":** second-finger taps pedal (cadence). A thumb-down flick on touchdown is a timed PUMP. Thumb held down is a manual. Bars steer tighter at low speed. The bike washes out on snow and ice. A fast cross-flick is a brake DRIFT. Swinging the thumb out and back in the air is a WHIP.
   - **Wingsuit:** unchanged core. Bank-before-turn lag added, and second finger held is rocket thrust.
2. **Replace today's lateral-velocity servo with an edge→heading carve model**, tuned per vehicle (section 5). Today all three ground vehicles reach full sideways speed in 0.12–0.18 s and stop drifting within ~1.2–1.5 m. They differ only by a 23 vs 30 m/s cap and 30–60 ms of lag, which is the measured root cause of "they all handle the same" (section 2.3).
3. **Fix five touch bugs and dead mechanics first** (section 3). They are cheap, and some of them (no preload, auto-spin, no rail switch-ups on touch) flatten the vehicles as much as the physics does.
4. **Per-vehicle camera, audio and haptics** reinforce the feel (section 7). On iPhone, assume **no haptics**: Safari has no Vibration API, and the known workaround is unreliable (section 7.3). Audio and camera carry the feedback on iOS.
5. **Everything ships behind `handling=2`** (URL param plus localStorage) until it passes the phone protocol in section 10, including a blind "which vehicle is this?" test.
6. **Netcode impact is nil at the protocol level.** Multiplayer is client-authoritative 15 Hz state sync, not input lockstep. `vu` stays meaningful (`speed·sin(heading)` plus an impulse term), so remote rider lean keeps working.

Decisions the product owner may want to veto (each is one constant or one mapping to revert):
- **D1. Skis lose TAIL PRESS (manual) and get TUCK on thumb-down.** Ski combos are bridged by carve rhythm instead. Recommended.
- **D2. No Nitro while airborne for board, skis or bike.** The second finger held in the air means GRAB only. This matches SSX (2012). The wingsuit keeps air thrust. Recommended.
- **D3. Board lane changes get slower and carry more** (0.57 s vs 0.45 s today). Skis stay about as quick (0.38 vs 0.35). This is the intended identity, and it is tunable.
- **D4. MTB pedalling is second-finger tapping.** Second finger held is still Nitro.

---

## 1. Research findings that drive the design

Sources are listed at the end. What each one tells us:

| Finding | Source | Consequence for Apex Drop |
|---|---|---|
| In Riders Republic, starting skis and snowboard "offer the exact same set of stats"; the difference "is ultimately more visual". A reviewer says both feel "understandably similar". | GamePur; Tom's Guide | The user's complaint is the genre default. We have to go further than RR, not copy it. |
| RR: snow sports can switch stance, bikes can't. Bikes pedal and have a sprint (left bumper in non-Steep presets). Settings exist for landing assist and rail auto-snap. | GamePur; GGRecon; Tom's Guide | Bike = pedal/sprint verb. Keep our forgiving landings and board rail magnetism. |
| RR "Trickster" puts tricks on the right stick with an auto-follow camera. "Racer" puts tricks on buttons. | GGRecon | Tricks-on-a-drag is the right mobile analogue (we already do this). |
| SSX (2012): tuck gives roughly +25 km/h but makes turning harder. You can't boost in the air. A ground board-press keeps "Tricky" alive. Left stick does "slow, banking drifts" and a "quick yank" gives sharp cuts. A right-stick flick is a bunny hop. | Speed Demos Archive SSX wiki; GamesRadar hands-on | Ski TUCK numbers (section 6.2). No air Nitro (D2). Fast cross-flick = SLASH / DRIFT. |
| SSX 3 / Tricky: landing tricks fills the adrenaline meter. Grab points grow the longer you hold. Repeating tricks loses points. | GameSpot; Wikipedia | Already in our design (APEX, tweak, FreshTracker). Keep. |
| Steep: skiing "heavier and clunkier than snowboarding"; wingsuit "strangely weightless and twitchy"; "clunky, imprecise controls". | PC Gamer review | Anti-goals. Skis must be the most precise vehicle, never the clunky one. The wingsuit needs some inertia (bank lag), not twitch. |
| Descenders mobile: ended up as "essentially just 2 joysticks". Left = steering and leaning. Right = slide, pump/counter-pump, bunny hop. Accelerate/brake zones on the right. In the air, flicking the right stick does tricks. They rejected 8 on-screen trick buttons as "cluttered". | Game Developer deep dive (2022) | No new on-screen buttons. Flicks and holds on the existing floating stick plus a second finger. Pump as a flick. |
| Grand Mountain Adventure (mobile): "tap left and right to build speed", skiing in semicircles. Swipe up on both pole areas to jump. Hold both for a backflip, swipe down for a frontflip, swipe sideways for spins. Twin-tips ski backwards. | Gamezebo; PocketGamer | Rhythmic left/right taps are a proven mobile ski verb. This is the ski edge-pulse flick and Carve Flow. |
| Touchgrind BMX 2: two fingers on bars and frame; the front finger drags to steer; flicks speed up flips and tailwhips; two fingers down set landing position. | Stuff; Appspy; PocketGamer | A second finger as a bike body part is natural. Pedal taps and whip by swinging the thumb out and back. |
| Shredders: "slaloming to build and manage momentum"; "a longer board means you spin slower". | PC Gamer (indie snowboarding) | The board carries momentum through arcs, and the board spins slower than skis (keep 510 vs 630 deg/s). |
| Web haptics: Safari does not implement `navigator.vibrate`. The iOS `<input type="checkbox" switch>` trick fires a haptic only on user-initiated `click` (not during `touchmove`), and its library says it works only on iOS 17.4–26.4 because Apple patched it in 26.5 (unverified claim). Chromium on Android supports `navigator.vibrate` after user interaction. | ios-haptics README; web-haptic-engine docs; Software Mansion blog | Haptics are Android-only progressive enhancement. iPhone feel must come from audio and camera. |

---

## 2. How handling works today (verified against code)

### 2.1 Touch input (`src/input/controls.js`)
- **Finger 1, anywhere, floating stick** (`pointerdown` 165–174, `pointermove` 186–235):
  - Horizontal: 5 px deadzone, full steer at 54 px, curve `|x|^0.92`, and the anchor follows drags past 54 px (191–203).
  - Vertical: 10 px deadzone, full pitch at 46 px. Down is negative pitch, up is positive (210–226).
  - Swipe up past **36 px** latches `jumpPressed` (the comment says 44, the code uses 36). Swipe down past 50 px latches `stompPressed` (228–234).
  - Lift with under 16 px total movement is a tap, which latches **both** `jumpPressed` and `grabPressed` (252–258).
- **Finger 2, anywhere:** on down it sets `secondTouchBoost = true` immediately, which drives **both** `boost` and `grab` in `sample()` (325–335). Release within 220 ms and 24 px latches jump plus grab (237–249).
- **On-screen buttons** (`src/ui/hud.js` 719–743): JUMP (press latches jump plus grab, hold = `touchJumpHeld` and `touchGrab`) and NITRO (hold).
- The same mapping applies to every vehicle. `sample()` has no notion of vehicle.

### 2.2 Simulation (`src/sim/game.js`, `src/sim/constants.js`)
- 60 Hz fixed step: `main.js` 866–876 calls `controls.sample()` once per tick. The sim has no `Math.random`, `Date.now` or `performance.now`.
- **Forward speed** (550–561) seeks `targetCruise = (baseTopSpeed + tier) × SYNERGY[surface][vehicle] × lull`, at `veh.accel`. It doesn't depend on steering or terrain grade. `ds = speed·dt` regardless of lateral motion.
- **Ground steering** (648–664): `vu += (steer·carveSpeed − vu)·min(1, dt·carveResponse)`, then `u += vu·dt`. This is a first-order lateral-velocity servo. Values: board 23 / 12, ski 30 / 18, bike 23 / 14, wing 29 / 11. There is no heading state, no edge state, no speed cost for turning.
- **Manual** (617–645) on `pitch < −0.35`, which is about 23 px of thumb-down on touch. It is identical for all three ground vehicles apart from labels and a carve multiplier.
- **Signatures today:** ski Carve Slingshot (3 alternating `|steer| > 0.65` within 1.4 s, 672–704). Bike gets +7 m/s and PUMP BOOST on **every** clean landing with no input (1257–1272). The board gets a rail magnet and rail spin bonus. The bike gets smash chains.
- **Air** (1071–1136): lateral servo to `steer·13.5` for everyone. Spin whenever `|steer| > 0.15` (rates 510 / 630 / 450). Flip whenever `|pitch| > 0.15` (460 / 570 / 470). Auto-level at 460 deg/s. Stomp on the down latch.
- **Preload exists but is dead:** `crouchCharge` builds only while `jumpHeld` (706–712). Every jump input also latches `jumpPressed`, and that pops the ollie **on the same tick** (`popBufferT` is set at 454 and consumed at 827). The bonus actually received is about `0.04 × 3.4 = 0.14 m/s`.

### 2.3 Measured: why ground vehicles feel alike
Produced by `proto/carve-model.mjs` (v1 functions mirror `_stepGround`) and cross-checked by driving `ApexGame` directly:

| Vehicle (today) | Lane change 8.6 m | Coast after release | Edge swap (heading reverses) | Max sideways speed | Travel angle at home cruise |
|---|---|---|---|---|---|
| Board | 0.45 s | 1.53 m | 0.05 s | 23 m/s | 25.8° (snow 47.5 m/s) |
| Skis | 0.35 s | 1.17 m | 0.02 s | 30 m/s | 25.2° (snow 63.7 m/s) |
| MTB | 0.43 s | 1.26 m | 0.03 s | 23 m/s | 19.6° (dirt 64.5 m/s) |

All three are a near-instant "slide sideways" with no carry, no commitment and no cost. Board and bike have the same `carveSpeed`. Nothing about turning differs except by tens of milliseconds, which a thumb cannot feel.

### 2.4 Feedback layers today
- **Camera** (`src/render/camera.js` 85–207): ground framing, roll (`−steerSmooth × 0.065`) and FOV (62 + speed·12.5 + boost…) are identical for board, skis and bike. Only wingsuit-air and big-air differ.
- **Audio** (`src/audio/synthAudio.js` 143–205): board and skis share one snow carve filter. The bike has a lower dirt filter. The wingsuit has its own.
- **Rider pose** (`src/render/rider.js` 1590–1611): carve roll is 0.46 on skis vs 0.36 otherwise. Yaw is `−steer × 0.22` for all.
- **Haptics:** none (no `vibrate` anywhere in `src/`).

### 2.5 Multiplayer (`src/net/multiplayer.js`, `server/src/index.js`)
- Client-authoritative state at 15 Hz: `s, u, h, vu, speed, vehicle, boosting, downedT, score…` (401–437). The server stores the numbers and rebroadcasts snapshots.
- Remote riders are interpolated. Their lean comes from `vu` (`src/render/rivals.js` 566, 659).
- No input replication and no shared physics. Changing local handling cannot desync anyone, as long as `vu` keeps meaning "lateral m/s".

---

## 3. Phase 0: fix touch bugs that flatten the vehicles (do first)

| # | Problem (verified) | Fix |
|---|---|---|
| B1 | A swipe-up jump keeps pitch at +1, so every swipe-jump starts a backflip unless the thumb returns. Holding a manual (thumb down) at takeoff starts a frontflip. | Re-anchor the stick at takeoff (B2). |
| B2 | A carve held through takeoff spins the rider (`|steer| > 0.15` → spin), so you can't hold a line into a straight air. Air steer and spin share one axis. | On the sim `airStart` event, `main.js` calls a new `controls.reanchorStick()` that sets `anchorX/anchorY` to the current finger position (touch only; keys unchanged). Also re-anchor on `vehicleSwap`/`perfectSwap` while airborne, because swapping out of the wingsuit mid-air enters ground-vehicle air without an `airStart` and a held dive would otherwise become a frontflip. The sim also ignores spin and flip input while `airT < 2·TICK` so the one-tick leak can't rotate. **Not for the wingsuit**, whose pitch must persist. |
| B3 | On touch, a tap on a rail latches jump plus grab, so `_stepRail` does a switch-up **and** pops off the rail in the same tick (885–902). Mobile can't chain switch-ups. | Split intents (section 4.3): `tapPressed` ≠ `jumpPressed`. On a rail, a tap = switch-up only. Pop needs a swipe-up or the JUMP button. |
| B4 | The second finger turns Nitro on instantly. Every second-finger tap flashes boost, kicks the camera (`addShake(0.26)` on boost start, camera.js 91–94) and drains fuel. In the air, grab and Nitro are welded together. | Nitro engages only after the second finger is held 160 ms. In the air the second finger is GRAB only (D2). |
| B5 | Preload is dead (2.2). The JUMP button and Space pop on press. | Press-hold-release preload for touch and the JUMP button (section 4.4). Keyboard Space keeps pop-on-press, plus a new hold-release charge behind the same flag. |
| B6 (minor) | A tap in the air sets `popBufferT` (0.22 s), so a tap just before touchdown fires an unintended ollie on landing. | Air taps don't set the pop buffer (the buffer stays for swipe-up and JUMP). |

Acceptance: tests in section 9.2 (T1–T5). With `handling=1`, behaviour is byte-for-byte unchanged (determinism hash test T0).

---

## 4. Gesture system v2

### 4.1 Shared skeleton (same on every vehicle)
| Input | Ground | Air | Rail / wall |
|---|---|---|---|
| Finger 1 horizontal drag | steer (interpreted per vehicle, section 5) | spin / whip (re-anchored at takeoff) | lean (visual) |
| Finger 1 vertical drag | down = vehicle "press" verb (butter / tuck / manual) | up = backflip, down = frontflip | none |
| Finger 1 tap (lift < 140 ms, < 16 px) | quick pop (ollie) | nothing | switch-up |
| Finger 1 swipe up (> 36 px) | pop | none (re-anchored) | pop off |
| Finger 1 swipe down (> 50 px, air) | none | stomp (bike near ground: pump, 6.3) | none |
| Finger 2 hold ≥ 160 ms | NITRO | GRAB (wing: rocket thrust) | none |
| Finger 2 tap | vehicle tap verb (table 4.2) | none | switch-up |
| JUMP button | hold-release preload pop | grab while held | pop off |
| NITRO button | Nitro | Nitro for the wingsuit only (D2) | none |

### 4.2 Signature verbs
| Verb | Board | Skis | MTB | Wing |
|---|---|---|---|---|
| Thumb down (hold) | NOSE BUTTER (manual, as today) + horizontal = **butter pivot** (ground 180/360) | **TUCK** (D1) | WHEELIE / MANUAL (as today) | dive (as today) |
| Fast cross-flick | **SLASH** (sharp cut, −6% speed, spray, style pts) | **EDGE PULSE** (full edge for 0.22 s; builds Carve Flow; no scrub) | **DRIFT** (rear-brake skid, −8% speed, sharp cut) | none |
| Press-hold-release | **preload ollie** + pre-wind spin | preload pop (smaller bonus) | **bunnyhop preload** | flare launch (as today) |
| Finger 2 tap | pop (as today) | pole push (only below 80% cruise) | **PEDAL stroke** | flare |
| Air, thumb out-and-back | spin | fast spin | **WHIP / TABLETOP** | roll |
| Landing flick down | none | none | **timed PUMP** | none |

### 4.3 Gesture recognizer (new pure module)
Create `src/input/gestures.js`, a pure class `GestureRecognizer` with no DOM:
- `onPointer({type: 'down'|'move'|'up'|'cancel', id, x, y, t})` and `snapshot(vehicleId)` → semantic intents.
- `controls.js` keeps DOM binding only and forwards events. This makes the recognizer unit-testable in Node with synthetic streams (section 9.2).
- Snapshot fields (all latches clear after the tick that reads them, as today):

```
steer, pitch              // floats, as today
tapPressed                // F1 tap or F2 tap where the vehicle verb is "pop"
jumpPressed               // swipe-up, JUMP release, Space (keyboard)
grabPressed, grab         // F2 air hold, J/X/K keys, JUMP held in air
boost                     // F2 held >= 160 ms on ground, NITRO button, Shift
preloadHeld               // true while a preload is armed and held
preloadReleased           // latch on release of an armed preload
flickDir                  // -1 | 0 | +1, fast cross-flick latch
pedalTap                  // count of F2 taps this tick (bike), usually 0/1
downFlick                 // latch: F1 moved down > 30 px within 120 ms and returned
stompPressed, apexPressed, smartSwap, cycleVehicle, swapVehicle  // unchanged
```

Timing thresholds use `performance.now()` inside the recognizer only. The sim receives booleans and counts per tick, so it stays deterministic: any duration the sim needs (preload charge, pedal cadence) is counted in ticks inside the sim.

### 4.4 Recognition rules (starting values)
- **Preload (arm):** a new F1 touch that stays within 12 px for ≥ 140 ms arms preload; a crouch indicator shows. Horizontal movement after arming is allowed (pre-wind) and steers normally. **Release** (lift) → `preloadReleased`. **Disarm** if total travel > 80 px, if held > 1.5 s, or if steering crosses centre (an edge change means you're riding, not loading). A disarmed touch's lift does nothing. A plain tap (< 140 ms) is still an instant small pop, so nothing gets slower for tappers.
- **Fast cross-flick:** horizontal velocity > 1.4 px/ms over ≥ 40 px, crossing the stick centre, within 120 ms. Emit `flickDir = sign(dx)`. Rate limit 1 per 0.35 s. Must not fire on ordinary lane changes: tune against the recorded gesture log until accidental flicks are < 1/min in normal riding (section 10).
- **Down-flick:** dy > 30 px within 120 ms. Emitted alongside the normal pitch signal (the sim decides: bike near touchdown = pump; otherwise ignored on the ground).
- **F2 tap vs hold:** tap = up within 220 ms and 24 px (as today). Hold = Nitro (ground) or grab (air) after 160 ms. Bike F2 taps also count as pedal strokes.

### 4.5 First-use coaching
On the first three times the player rides each vehicle (localStorage counter), show a 2.5 s coach card above the dock with one line. Examples: board "HOLD & RELEASE TO OLLIE · FLICK ACROSS TO SLASH"; skis "FLICK LEFT-RIGHT FOR RHYTHM · THUMB DOWN TO TUCK"; bike "TAP 2ND FINGER TO PEDAL · FLICK DOWN AS YOU LAND TO PUMP". Update the live hint (`hud.js` 246–251) and the README controls table.

---

## 5. Ground steering model v2 (edge → heading)

### 5.1 Model (per tick, pure)
State added to `ApexGame`: `edge` (−1..1, lean/edge angle), `heading` (rad, travel angle off the fall line) and `vuImpulse` (m/s, decays).

```
x       = steer input (+ ski edge-pulse override, + slash/drift override)
rate    = (|x| < |edge| and not crossing sides) ? releaseRate : engageRate
edge   += clamp(x - edge, -rate*dt, rate*dt)
psiMax  = H.psiMax * tuckMul * bikeLowSpeedMul(speed)
target  = edge * psiMax
yawMax  = H.grip * surface.gripMul / max(speed, 20)      // rad/s
heading+= clamp((target - heading) * (1 - exp(-H.k*surface.kMul*dt)), -yawMax*dt, yawMax*dt)
vuImpulse *= exp(-5*dt)
vu      = speed * sin(heading) + vuImpulse
u      += vu * dt
ds      = speed * cos(heading) * dt        // turning now costs forward pace (see 5.4)
```

- Walls: at `|u| > halfWidth − 1.2`, clamp `u`, set `heading *= 0.5` and `vuImpulse = 0` (berm redirect). This replaces `vu *= −0.2`.
- **Every `this.vu` write in game.js** (lines 479, 656, 662, 875, 984, 1073, 1860, 2055) needs a decision. External pushes (rival bump 1860, `applyNetworkShove` 2055) write `vuImpulse` instead. The ground servo (656) and wall bounce (662) are replaced by the model. Rail entry (875) also sets `heading = 0`. The wipeout slide (479) and the two air servos (wingsuit 984, ground-vehicle air 1073) stay as they are, because `vu` is still the live lateral velocity in those modes.
- `carveIntensity = |edge|` (renderer, audio and boost charge keep working). `steerSmooth` stays for the camera until 7.1 switches it to `edge`.
- Air keeps its own lateral servo (`steer × 13.5`, 1071–1074). On landing, `heading` is set from `atan2(vu, speed)` and `edge` from 0, so there's no snap.
- Rail and pipe set `heading = 0`, `edge = 0`.
- Manual / butter: edge input × `manualCarveMul` as today.

### 5.2 Starting values (add `HANDLING` to `src/sim/constants.js`, keyed by vehicle)
| Param | Board | Skis | MTB | Meaning |
|---|---|---|---|---|
| `engageRate` (1/s) | 4 | 7 | 7 | how fast you roll onto an edge or cross to the other edge |
| `releaseRate` (1/s) | 30 | 20 | 30 | how fast you flatten when you let go |
| `k` (1/s) | 10 | 40 | 18 | how hard heading chases the edge (low = carry, high = precise) |
| `grip` (m/s²) | 200 | 260 | 260 | lateral grip, caps yaw rate at `grip/speed` |
| `psiMax` (rad) | 0.62 (35.5°) | 0.48 (27.5°) | 0.55 (31.5°) at ≥ 55 m/s, rising linearly to 0.80 at ≤ 35 m/s | max travel angle |

Surface multipliers (`HANDLING_SURFACE[surface][vehicle] = {kMul, engageMul, gripMul}`). Off-surface vehicles feel lazy instead of only slower:

| | Board | Skis | MTB |
|---|---|---|---|
| snow | 1, 1, 1 | 1, 1, 1 | 0.5, 0.5, 0.6 |
| dirt | 0.7, 0.7, 0.75 | 0.6, 0.6, 0.7 | 1, 1, 1 |
| ice | 0.8, 1, 0.9 | 1, 1, 1 | 0.5, 0.5, 0.55 |

The wingsuit keeps its air servo. Its ground roll-out (`mode === 'ground'` while on the wingsuit) uses the board row.

Retire `carveSpeed`/`carveResponse` for ground use when `handling=2` (keep them for `handling=1` and the wingsuit air servo).

### 5.3 Signature metrics (prototype output, the acceptance targets)
| | Lane change 8.6 m | Coast after release | Edge swap | Max sideways | Fwd pace in full turn |
|---|---|---|---|---|---|
| **Board** snow 47.5 m/s | **0.57 s** (today 0.45) | **2.98 m** (1.53) | **0.33 s** (0.05) | 27.6 m/s | 0.84 |
| **Skis** snow 63.7 m/s | **0.38 s** (0.35) | **1.60 m** (1.17) | **0.15 s** (0.02) | 29.4 m/s | 0.89 |
| **MTB** dirt 64.5 m/s | **0.55 s** (0.43) | **2.48 m** (1.26) | **0.18 s** (0.03) | 33.7 m/s | 0.86 |
| Skis, tucked 70 m/s | 0.53 s | 1.49 m | 0.18 s | 19.9 m/s | 0.96 |
| MTB at 35 m/s | 0.47 s | 1.69 m | 0.18 s | 25.1 m/s | 0.72 |
| MTB on snow 41 m/s | 0.75 s | 2.42 m | 0.38 s | 21.4 m/s | 0.88 |
| Board on dirt 32.6 m/s | 0.92 s | 2.67 m | 0.48 s | 18.9 m/s | 0.85 |
| Skis on dirt 40 m/s | 0.58 s | 0.96 m | 0.27 s | 18.5 m/s | 0.90 |

Read it as: **the board** commits, carries and surfs (slowest edge swap, most coast). **Skis** are a scalpel (fastest everything, least coast) and tucking trades agility for speed. **The MTB** grips hard on dirt, pivots tight when slow, and turns to mush on snow and ice.

### 5.4 Pace parity
Because `ds = speed·cos(heading)·dt`, turning costs forward progress. Prototype (`stepCarve` with the 5.2 values, 20–30 s scripted runs):
- Lane-hopping every 2.8 s: 98.3% / 99.0% / 98.9% of straight-line pace (board / ski / bike).
- Gentle 0.5 Hz weave at 60% stick: 96.9% / 97.9% / 97.4%.
- Frantic 0.8 Hz full-lock rhythm: 92.9% / 92.3% / 90.6%.

Rule: normal riding stays within 5% of v1 pace, so no cruise compensation is needed. Frantic weaving is meant to cost pace, because it rewards clean lines. Test T8 enforces this.

---

## 6. Per-vehicle mechanics (sim)

### 6.1 Snowboard
- **Preload ollie:** while `preloadHeld` on the ground, `crouchCharge += dt / 0.55` (full in 0.55 s). On `preloadReleased`: `vy = ollieVy + crouchCharge × 3.4` (same 3.4 constant as today, now reachable). A tap pop uses `ollieVy`. Kicker perfect pop rules are unchanged (`crouchCharge > 0.35` already counts as perfect at the lip).
- **Pre-wind:** if `|edge| ≥ 0.6` at takeoff and the first air spin input (after re-anchor) is in the **same** direction as the edge within 0.3 s, `spinRate × 1.25` for that air ("WOUND-UP" tag). Opposite direction is a normal spin.
- **SLASH** (on `flickDir`, ground, speed > 30): set `edge = flickDir` instantly (bypass `engageRate`), `heading *= 0.35`, `speed *= 0.94`, emit `slash` (spray particles, audio), add 120 combo pts at most once per 1.0 s, and refresh `comboClock` to at least 1.2 s. It is the board's sharp-cut and speed-control tool.
- **Butter pivot:** while manualing on the board, horizontal input rotates `butterYaw` at 300 deg/s × steer (lateral carve ×0.4 while pivoting). Every 180° scores "BUTTER 180/360" (+200 per 180, fresh/stale rules apply). On exit, snap to the nearest 180 and reuse the `fakieT` revert. `rider.js` reads `game.butterYaw` instead of the sine wobble at line 1604.
- Keep: rail magnet, `railSpinMul`, grab bonus, kickerMul 1.12, spin 510 / flip 460.

### 6.2 Skis
- **EDGE PULSE** (on `flickDir`): set the steer input to `flickDir` at full for 0.22 s even after the finger has returned (`edgePulseT`). No speed scrub. Each pulse counts as a hard carve for Carve Flow. This turns the existing slingshot (3 alternations within 1.4 s) into a tap-the-rhythm verb.
- **Carve Flow bridges combos:** each alternation adds +0.8 s to `comboClock` (capped at `comboWindow`). This replaces the ski's lost manual (D1).
- **TUCK** (thumb down, `pitch < −0.35` held ≥ 0.15 s, ground): `tuckMul` on `psiMax` 0.6, `k × 0.5`, `grip × 0.55`, cruise target × 1.10, accel × 1.3. That is about +6.4 m/s on snow (63.7 → 70.0), in line with SSX's ~+25 km/h. Carve Flow can't build while tucked. HUD tag "TUCK". Instant release. Tuck doesn't freeze the combo clock.
- **Pole push** (F2 tap, ground, `speed < 0.8 × targetCruise`): +1.5 m/s, cooldown 0.35 s. Only useful when slow (after a wipeout or a sketchy landing).
- Air: spin 630, flip 570 as today. Preload pop bonus is 2.4 (vs 3.4), because skis pop lower and spin faster.
- Remove the ski entry from `MANUAL_LABELS` (D1). Update the `MANUAL_2S` Live Call so it isn't offered while the rider is on skis, or let a 1.5 s tuck satisfy it on skis (pick one; recommendation: exclude skis from that call).

### 6.3 MTB
- **Pedal:** the sim keeps the tick indices of the last 4 `pedalTap`s. Cadence `f = 3 / (t_last − t_first)`. If `1.5 ≤ f ≤ 5 Hz` on the ground and not boosting: cruise target × `(1 + 0.07 × min(1, (f − 1.5)/1.5))` and accel × 1.6. Tapping faster than 5 Hz gives no extra. Pedalling decays 0.6 s after the last tap. This is the RR-style sprint, made physical. Each tap emits `pedal` (audio tick, haptic).
- **Timed PUMP:** at bike touchdown (clean), if a `downFlick` happened in the window [−0.12 s, +0.10 s] around touchdown → "PERFECT PUMP": +9 m/s (vs today's unconditional +7), points ×1.5. A clean landing with no flick: +3 m/s and the plain PUMP label. In the air below 3 m on the bike, the swipe-down stomp latch is converted to a pump intent (no slam). Above 3 m, stomp works as today.
- **Bunnyhop preload:** like the board, with charge × 3.0. `ollieVy` 10.6 stays (the bike is the lowest popper without preload).
- **DRIFT** (on `flickDir`, ground, speed > 25): like SLASH, but `speed *= 0.92` and `heading *= 0.25`. On dirt, emit a dust roost. On snow, the drift lasts 0.4 s and can't be chained (wash-out feel).
- **Bars at low speed:** `psiMax` rises to 0.80 at ≤ 35 m/s (5.2).
- **WHIP / TABLETOP:** in the air, if `|spinDeg|` peaks between 45° and 135° and is under 25° at touchdown → +400 × `grabBonus` "MOTO WHIP" (counts as a trick for multiplier). The re-anchor (B2) makes this a deliberate thumb swing out and back.
- Keep: `smashNatural`, smash chain, wheelie manual on thumb-down.

### 6.4 Wingsuit (light touch)
- **Bank-before-turn:** add `bank` (−1..1) with `engageRate` 6 /s. Lateral target = `bank × carveSpeed` instead of `steer × carveSpeed`. Camera and rider roll use `bank`. That adds about 0.15 s of commitment, which fixes the "twitchy" risk without losing responsiveness.
- F2 held = rocket thrust (today's boost behaviour). Everything else is unchanged.

### 6.5 Speed economy, all vehicles
- **Grade term** (agreed with the course thread): cruise target and accel × `(1 + clamp(−(grade − meanGrade) × kGrade, −0.10, +0.10))`. Read `terrain.grade(s)` if present, else `terrain.baseYSlope(s)` with `meanGrade = −0.26`. Start with `kGrade = 0.6` and tune so the course thread's build-up runs see about ±10%.
- **No Nitro in the air** for board, skis and bike (D2): `wantBoost &&= mode !== 'air' || vehicle === 'wing'`.
- Board/bike scrub tools (slash, drift), the ski speed tool (tuck) and the bike speed tool (pedal) are the player's speed controls for the course thread's speed-banded kickers.

---

## 7. Feedback: camera, audio, haptics, visuals

### 7.1 Camera (`src/render/camera.js`, render-only)
Make the framing table per vehicle (`CAMERA_TUNING[vehicle]`). Numbers are deltas from today's values:

| | Board | Skis | MTB |
|---|---|---|---|
| Ground roll | `−edge × 0.085` (today `−steerSmooth × 0.065`) | `−edge × 0.05` (stable) | `−edge × 0.11` (leans hard) |
| Lateral lead | `−edge × 1.3` | `−edge × 0.9` | `−edge × 1.15` |
| Height / distance | 2.45 / 6.4 (same) | tuck: −0.35 / −0.4 | 2.15 / 6.0 (lower, closer) |
| FOV speed gain | 12.5 (same) | 15, tuck +4 | 11 |
| Signature | slash: 0.12 shake + 0.15 s roll whip toward the slash | edge pulse: 0.03 roll tick per edge | dirt chatter: 0.015–0.03 m camera jitter at 12–18 Hz, scaled by speed; landing shake × 1.4; perfect pump: −2 FOV punch over 0.2 s |

Add a "Reduce camera shake" toggle in pause settings (comfort/accessibility). It disables chatter and scales all shake × 0.3.

### 7.2 Audio (`src/audio/synthAudio.js`)
- **Board:** low-mid scrape (bandpass 300–900 Hz) that swells with `|edge|`; a short "chk" transient on every edge change; spray burst on slash; butter scrape while pivoting.
- **Skis:** split the shared snow branch. Higher hiss (1.2–3 kHz); a crisp edge click per edge swap (pitched up with Carve Flow count); tuck adds a wind roar (+gain, lowpass opens with speed).
- **MTB:** freewheel ratchet ticks while not pedalling (rate ∝ speed, about 8–30 Hz); a chain "whirr" envelope on each pedal tap; tyre skid noise on drift; suspension thunk on landing (louder on a perfect pump).
- **Wingsuit:** unchanged.

### 7.3 Haptics (new `src/fx/haptics.js`)
- Use `navigator.vibrate` where it exists (Android Chromium) only after the first user gesture. Rate limit: one pulse per 50 ms. Toggle in pause settings, default on. No continuous buzzing.
- **iOS: no haptics by default.** Safari has no Vibration API. The `<input switch>` workaround fires only on click events, not during drags, and its own library reports Apple patched it in iOS 26.5. Optional spike: try it for discrete events triggered by a tap (pop, slash) on an iPhone running the current iOS. Ship it only if it works there and costs no input latency. Otherwise iPhone feedback is audio plus camera only.

| Event | Pattern (ms) |
|---|---|
| Board edge change | 8 |
| Board slash | 22 |
| Ski edge change | 6 |
| Ski Carve Flow tick / slingshot | 10 / [10,30,10,30,25] |
| Ski tuck on | 10 |
| Bike pedal tap | 7 |
| Bike perfect pump | [15,25,30] |
| Bike drift | 18 |
| Pop / preload release | 12 / 16 |
| Land clean / sketchy | 18 / [30,40,30] |
| Wing proximity heat up / flare | 12 / 30 |
| Wipeout | [40,40,80] |

### 7.4 Rider visuals (`src/render/rider.js`)
- Ground pose reads `game.edge`, not `steerSmooth`.
- **Board:** heel/toe lean (roll `−edge × 0.5`), counter-rotation of shoulders, crouch while preloading.
- **Skis:** angulation (hips in, upper body level: body roll `−edge × 0.25`, skis roll `−edge × 0.6`), deep tuck pose.
- **Bike:** bike roll `−edge × 0.55`, rider counter-lean, bars yaw `edge × 0.35`, standing pedal bob on each tap.
- Remote riders keep using `vu` (no change needed). It is still sideways speed, so their lean stays correct.

---

## 8. Netcode and determinism

- **Protocol:** no change. `state` still sends `vu`, which is now `speed·sin(heading) + vuImpulse`, so it is still lateral m/s. Remote lean (`rivals.js` 566, 659) and dead-reckoning keep working.
- **Determinism rules for the implementation:**
  1. All new sim state (`edge`, `heading`, `vuImpulse`, `crouchCharge`, pedal tick indices, `edgePulseT`, `butterYaw`, `tucking`) lives on `ApexGame` and is reset in `reset()`.
  2. No `Math.random`, `Date.now` or `performance.now` in `src/sim/`. Gesture timing stays in the recognizer, and the sim only sees per-tick booleans and counts.
  3. Durations in the sim are counted in ticks or `this.time`, which advances by `TICK`.
  4. `Math.exp`, `Math.sin`, `Math.cos` and `Math.atan2` may differ in the last bit between JS engines. That's fine here: no physics state is shared between clients, and replays on the same engine are exact.
- **Fairness:** during the A/B period, players on `handling=1` and `handling=2` can share a room. That's harmless technically, but pace differs by 1–3% (5.4). Remove v1 after rollout.
- **Bots** (`_stepRivals`) don't use player handling. No change.

---

## 9. Tests and telemetry

Run `npm ci` first. Without it, `tests/customization.test.mjs` fails with "Cannot find package 'three'". On a fresh clone today: 32 of 33 tests pass, and the one failure is that missing install.

### 9.1 New sim tests (`tests/handling.test.mjs`)
Drive `ApexGame` with scripted inputs on a flat test seed (pick a seed and an `s` range with no features; add a `game.course.clearForTest()` helper if needed) with `handling=2`. Assert these ranges (prototype ±15%, measured in the real sim):

| | Lane change 8.6 m | Coast | Edge swap |
|---|---|---|---|
| Board (snow) | 0.48–0.66 s | 2.4–3.6 m | 0.28–0.40 s |
| Skis (snow) | 0.32–0.45 s | 1.2–2.0 m | 0.12–0.19 s |
| MTB (dirt) | 0.47–0.63 s | 1.9–3.0 m | 0.15–0.22 s |

Plus a **distinctness assertion**: every pair of ground vehicles differs by ≥ 25% in at least two of the three metrics.

### 9.2 Behaviour tests
- **T0 Determinism:** record 60 s of a scripted input stream. Run it twice → `s, u, h, speed, score, edge, heading` are exactly equal. Also: with `handling=1`, the state hash after the stream equals the hash recorded from current `main` (proves the flag fully preserves v1).
- **T1 Re-anchor (B1/B2):** recognizer stream: hold right 54 px through `airStart`, then call `reanchorStick()` → next snapshot steer = 0. Sim: launch with steer 1 held → spin stays at 0 for the whole air.
- **T2 Rail tap (B3):** on a rail, `tapPressed` → switch-up count +1 and `mode === 'rail'` next tick. `jumpPressed` → pops.
- **T3 F2 tap vs hold (B4):** tap at 120 ms → no `boost` in any snapshot. Hold 300 ms → `boost` from 160 ms on (ground), `grab` (air).
- **T4 Preload (B5):** hold-still 0.5 s, release → launch `vy ≥ ollieVy + 2.5` (board). Tap → `vy ≈ ollieVy`. A drag that crosses centre then lifts → no pop.
- **T5 Air tap (B6):** tap 0.1 s before touchdown → no ollie on landing.
- **T6 Ski tuck:** 3 s tucked vs 3 s neutral → speed ≥ 8% higher and lane change ≥ 30% slower.
- **T7 Bike pedal:** 3 Hz taps for 3 s from 40 m/s → faster than no taps; 10 Hz → no faster than 5 Hz.
- **T8 Pace parity:** lane-hop script for 30 s → forward distance ≥ 95% of the straight run per vehicle.
- **T9 Bike pump:** `downFlick` 0.05 s before touchdown → +9; no flick → +3.
- **T10 Slash / drift / edge pulse:** board flick → `speed × 0.94 ± 0.01` and heading magnitude drops ≥ 50% within 2 ticks; ski flick → no speed loss and Carve Flow +1.
- **T11 Network:** `applyNetworkShove` still moves `u` by ≥ 1.5 m within 0.5 s. `syncIntoGame` still sends a finite `vu`.
- Update the existing tests that encode v1 behaviour: the ski `TAIL PRESS` label (sim.test.mjs 175–177) and the MTB pump expectations (432+). Keep both v1 assertions under a `handling=1` describe block until v1 is removed.

### 9.3 Debug overlay and telemetry (local only, no network)
- `?debug=handling` overlay: `edge`, `heading°`, `speed`, `vu`, a lane-change stopwatch, the last 8 recognizer events with timestamps, preload/flick/pedal state, and FPS.
- A ring buffer of the last 60 s of per-tick snapshots. The "Export" button copies JSON to the clipboard. `tools/replay.mjs` replays an export through `ApexGame` in Node, which turns every phone bug report into a regression test.
- Per-run local stats (shown on the results screen in debug only): % time turning, slashes/drifts/pulses per minute, accidental flicks (a flick followed by an opposite flick within 0.4 s), preload arms vs pops, pedal cadence histogram, wipeouts by cause.
- No analytics are sent anywhere. Privacy and scope stay unchanged.

---

## 10. Verifying feel on a phone

Devices:
- **Primary:** iPhone 15 (60 Hz display), current iOS, Safari.
- **Also test:** one 120 Hz device if available (iPhone 15 Pro / Pro Max or a 120 Hz Android) for touch sampling differences.
- **Lower-end:** a mid-range Android (for example Galaxy A-series or Pixel 6a class) and an older iPhone (iPhone 11/12 class).

Setup:
1. `npm run dev` already binds `0.0.0.0:4173`, so a phone on the same Wi-Fi can open `http://<laptop-ip>:4173/?handling=2&debug=handling`.
2. Also test haptics and audio on the HTTPS GitHub Pages build after the flagged merge, because that's what players get. The LAN dev server is plain HTTP.
3. Test in both portrait (390×844 layout exists in `style.css` 2243+) and landscape.

Protocol (record results in `plans/vehicle-handling/PLAYTEST.md`):
1. **Baseline first:** run every step on `handling=1`, then on `handling=2`.
2. **Blind vehicle test:** add `?blind=1`, which renders the same neutral rig and vehicle model for all ground vehicles, hides vehicle names, icons and swap UI, and picks a random ground vehicle for each 20 s ride on the same seed. The tester names the vehicle by feel. Target ≥ 80% correct over ≥ 30 rides per tester (chance is 33%). Expect v1 near chance. This is the headline success metric.
3. **Gesture reliability** (from debug stats, 5 min of free riding per vehicle): accidental flicks < 1/min; accidental preload pops < 1 per 2 min; intended preload pops ≥ 90% success on a 10-try drill; ski rhythm (3 alternating pulses) ≥ 80% success; bike perfect pump ≥ 50% after 5 min of practice.
4. **Lane-gate drill:** 10 alternating gates 8.6 m apart. Completion ≥ 90% on every vehicle at home surface.
5. **Latency:** 240 fps slow-motion video of thumb and screen, touch-move to visible lean. Must be no worse than v1 + 1 frame (edge engage adds intended lag on the board; measure lean onset, not full lean).
6. **Performance:** no FPS regression vs v1 in the debug overlay on the lower-end Android over a 3 min run (the new sim maths is a few multiplies per tick; the audio additions are the risk, so watch WebAudio node count).
7. **Comfort:** 10 min session with camera shake on and off. No complaints of nausea with "Reduce camera shake" on.

Tuning loop: change only `HANDLING` / `HANDLING_SURFACE` / `CAMERA_TUNING` constants. Re-run `proto/carve-model.mjs` and `tests/handling.test.mjs` after each change. Log each change with its blind-test score in PLAYTEST.md.

---

## 11. Seams with the course-redesign thread
- They own world-space air (`h = y − groundY`), landing grading by slope and sweet spot, kicker launch solved from entry speed, and `terrain.grade(s)`.
- This plan doesn't change `GRAVITY` (31), `fallGravityMul` (1.15), the long-air extra downforce, kicker `launchVy`, the 44°/84° landing rotation checks, or the wingsuit glide constants (except bank lag).
- This plan keeps `_finishLanding`'s per-vehicle speed effects callable (board +3.5, bike pump, stomp +10), and asks them to keep a per-vehicle pop flavour (`kickerMul`).
- Numbers shared with them: home cruise 47.5 / 63.7 / 64.5 m/s (unchanged), ski tuck about 70 m/s, bike perfect pump +9 m/s, lane change 0.57 / 0.38 / 0.55 s, air lateral 13.5 m/s (unchanged), ollie vy unchanged plus preload up to +3.4 (board), +2.4 (skis), +3.0 (bike).

---

## 12. Phases, files and exit criteria

| Phase | Work | Files | Exit criteria |
|---|---|---|---|
| 0 | `handling` flag; B1–B6 fixes; recognizer extraction; T0–T5 | `src/input/controls.js`, new `src/input/gestures.js`, `src/main.js` (re-anchor on `airStart`), `src/sim/game.js` (rail tap, air tap, F2 semantics), `tests/` | All tests pass; v1 hash unchanged with `handling=1` |
| 1 | Carve model v2 + `HANDLING` tables + `vuImpulse` migration | `src/sim/constants.js`, `src/sim/game.js` | 9.1 ranges and distinctness pass; T8, T11 pass |
| 2 | Vehicle verbs: board preload/pre-wind/slash/butter pivot; ski pulse/tuck/pole push/combo bridge; bike pedal/pump/drift/whip/bars; wing bank | `src/sim/game.js`, `src/sim/tricks.js`, `src/sim/constants.js` | T4, T6, T7, T9, T10 pass |
| 3 | Feedback: camera table, audio, haptics module, rider pose, coach cards, README/hint text, pause toggles | `src/render/camera.js`, `src/audio/synthAudio.js`, new `src/fx/haptics.js`, `src/render/rider.js`, `src/ui/hud.js`, `src/main.js`, `README.md` | Manual check on desktop; no FPS regression |
| 4 | Debug overlay, export, replay, `?blind=1` | `src/ui/hud.js` (overlay), `src/main.js`, new `tools/replay.mjs` | Replay of an exported run reproduces the final state exactly |
| 5 | Phone protocol (section 10) and tuning | constants only | Blind test ≥ 80%; gesture reliability targets met |
| 6 | Make v2 the default, then remove v1 after a week with no regressions | flag removal | Tests updated; README final |

Don't `npm run build` into `docs/` in feature PRs unless the person asks, because `docs/` is the live site.

---

## 13. Risks
1. **Preload false positives** (thumb resting then steering). Mitigations: disarm rules (4.4), a visible crouch indicator, and telemetry. Fallback: preload only on the JUMP button.
2. **The board feels sluggish** compared with v1. `engageRate` and `k` are the two knobs: board `engageRate` 5 / `k` 12 gives about a 0.50 s lane change while staying the most "carry" vehicle. Tune with the blind test, not by feel alone.
3. **Too many verbs.** Each vehicle adds at most four, all on gestures players already make (flick, hold, tap, thumb-down). Coach cards and README cover them, and none are required to finish a run.
4. **iOS haptics are absent.** Accepted, so audio and camera must carry the signature.
5. **Second-finger reach in portrait** means two thumbs. That's acceptable (Nitro, pedal and grab are optional), but verify comfort in step 10.7.
6. **Coordination with the course thread** (world-space air lands at the same time). Merge order: Phase 0–1 here can land first. They're independent of world-space air.

---

## Sources
- GamePur, "Should you choose skis or snowboards in Riders Republic?" https://www.gamepur.com/guides/should-you-choose-skis-or-snowboards-in-riders-republic
- Tom's Guide, Riders Republic review. https://www.tomsguide.com/reviews/riders-republic
- GGRecon, Riders Republic controls: Racer or Trickster. https://ggrecon.com/guides/riders-republic-controls-racer-trickster
- Speed Demos Archive, SSX (2012). https://kb.speeddemosarchive.com/SSX_(2012)
- GamesRadar, SSX hands-on (2011). https://gamesradar.com/ssx-anally-retentive-series-purists-hands-on
- GameSpot, SSX 3 preview. https://www.gamespot.com/articles/ssx3-big-air-big-scores-big-combos/1100-6074830/
- Wikipedia (via Wikiwand), SSX Tricky. https://www.wikiwand.com/en/articles/SSX_Tricky
- PC Gamer, Steep review. https://www.pcgamer.com/steep-review/
- Tom's Hardware, Steep hands-on at PAX. https://www.tomshardware.com/news/steep-hands-on-ubisoft-pax,32654.html
- Game Developer, "Deep Dive: Creating the touch controls for Descenders on mobile" (2022). https://www.gamedeveloper.com/game-platforms/deep-dive-creating-the-touch-controls-for-descenders-on-mobile
- Gamezebo, Grand Mountain Adventure beginner's guide. https://www.gamezebo.com/walkthroughs/grand-mountain-adventure-beginners-guide-tips-cheats-and-strategies/
- PocketGamer, Grand Mountain Adventure tips. https://www.pocketgamer.com/grand-mountain-adventure/grand-mountain-adventure-tips-for-this-beautiful-s
- TapSmart, Grand Mountain Adventure 2 review. https://www.tapsmart.com/apps/books/review-gma2/
- PC Gamer, "Forget SSX, indie snowboarders are carving the freshest mountain lines". https://www.pcgamer.com/forget-ssx-indie-snowboarders-are-carving-the-freshest-mountain-lines
- Stuff, Touchgrind BMX 2 review. https://www.stuff.tv/app-reviews/touchgrind-bmx-2/review
- Appspy, Touchgrind BMX 2 launch. https://www.appspy.com/news/it-only-takes-two-fingers-to-pull-off-tricks-like-a-pro-in-touchgrind-bmx-2-out-now-on-ios
- PocketGamer, Touchgrind BMX 2 tips. https://www.pocketgamer.com/touchgrind-bmx-2/touchgrind-bmx-2-tips-to-help-you-on-the-peddles
- ios-haptics README (v3.1.1). https://unpkg.com/ios-haptics@3.1.1/README.md
- web-haptic-engine platform support. https://sumitsahoo.github.io/web-haptic-engine/docs/guide/platform-support.html
- Software Mansion, "Haptic feedback on the web". https://swmansion.com/blog/haptic-feedback-on-the-web-why-the-web-deliberately-refuses-to-be-as-tactile-as-native-apps

Sources disagree on two haptics details: the minimum iOS version for the switch trick (17.4 vs 17.5) and Firefox Vibration support. The plan doesn't depend on either.
