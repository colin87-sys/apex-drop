# APEX DROP: air tricks that feel pro

This is the plan for how rotation in the air should work so it reads like a professional arcade sports game instead
of a free-floating toy. It is a plan only; nothing in `src/` changes in this PR.

> **Update (trick simplification, steps 1 to 3).** This air system is now the only one: the old free-rotation air
> and the `?air=` flag are gone. Two rules below changed on purpose, after comparing with the BFCM skate game:
> 1. **Every landing rides away.** There is no bail. A rotation short of finished is SKETCHY and keeps
>    `1 - 0.3 x sin^2(error)` of the speed (error capped at 90 degrees, half the cost on boss-length airs).
> 2. **Every push gets a trick that fits.** A unit that just misses at the usual pace turns up to 1.75x faster
>    (`rescueMax`). When not even that fits, the push is a grab instead (`style` phase). Only a push with under
>    0.3 s of air left does nothing. Boss jumps predict their real airtime at the lip.
>
> Where the text below says bail, wipeout or "refused", read it with these two rules. Gestures are unchanged.

| File | What it is |
|---|---|
| `PLAN.md` | This plan |
| `RESEARCH.md` | Sources (READ / THIN / FAILED / PRIOR) and what we take from each |
| `proto/hang-options.mjs` | Airtime, apex height and distance for today's jumps against apex-float options. Output in `proto/hang-options.txt` |
| `proto/airtime-table.mjs` | Airtime per launch and vehicle with the live sim numbers, today's free-rotation range, and the proposed caps. Output in `proto/airtime-table.txt` |

Related plans and how this one fits:

| Plan | PR | Seam |
|---|---|---|
| Vehicle handling v2 (`?handling=2`) | #6 | Owns input, the gesture recognizer, take-off re-anchor, pre-wind, MTB whip and air steering. **This plan replaces its "spin whenever `|steer| > 0.15`" air rule** and builds on its re-anchor, pre-wind and whip work (section 11) |
| Course redesign | #7 | Owns world-space air and landing **position** grading (sweet / deep / knuckle / flat). This plan owns landing **orientation** grading and combines the two (section 7) |
| Rider animation (`?anim=2`) | #10 | Owns clips, IK and LOD. This plan defines the trick phases the clips hook into and replaces the proposed 8-bit spin and flip net angles with a trick descriptor (sections 9, 10) |
| Bots v2 (`?bots=2`) | #8, #9 | Bots pick and land tricks through the same trick module (section 10) |
| Boss jumps | #11 | 2.7 to 4.7 s airs. Caps scale with airtime, so bosses unlock 1080s and doubles automatically (section 6) |

---

## 0. The short answer

**How do the arcade games do it?** None of them let you rotate freely. They do one of three things:

1. **Set it at takeoff.** Steep holds a trigger on the run-in and releases at the lip; "the longer you hold it, the more
   they'll spin". Shredders "pre-loads" a spin or flip the same way. SSX pre-winds by holding jump and a direction
   before the lip. Riders Republic has a separate "rotation preparation" input. This copies real riders, who get their
   rotation from the takeoff and "cannot change [it] once they are in the air" (Scientific American).
2. **Hold a direction, get a named trick.** SSX, Amped and 1080 Avalanche spin or flip while you hold the stick, but
   holding two directions produces a named off-axis trick (rodeo, cork, misty), and the name is built from the counts.
   You can't wander. A trick still rotating at touchdown crashes.
3. **Play a committed clip.** skate's flick tricks, Descenders' Superman / Tailwhip / Barspin and Tony Hawk's flip
   tricks are set animations triggered by a gesture. Once started they play out.

**Can you lock in a spin and then add a flip?** In SSX and Riders Republic, yes, but only as an upgrade into one
off-axis trick early in the air, and it is drawn as one rotation about a tilted axis, not a spin with a flip stacked
on. No game lets you reverse a rotation, stop one dead, or start a new one on the way down.

**What about landing?** Every game grades it. Riders Republic's Auto mode "will automatically adjust players' spins and
flips to complete full rotations cleanly" but pays no landing bonus; its Manual mode grades Bad, Medium and Perfect and
chains perfects. OlliOlli has a perfect window just before the wheels touch. Steep's "Trick Safety" (on by default)
refuses tricks you can't land. Descenders has an "In Air Correction" perk that straightens a bad angle.

**What is wrong with ours?** Rotation in APEX DROP is a position you push around with the thumb at a fixed rate, on two
independent axes, at any time, with an auto-level that drags you back to the nearest legal angle when you let go. It
can start, stop and reverse. That reads as fake because no rider, and no pro game, moves like that.

**The proposal in one line: the takeoff commits the trick, the hold sets how many, the release finishes it, and the
landing is graded.** Sections 4 to 8 give the rules and numbers; section 12 lists the decisions for you.

---

## 1. How air rotation works today (measured)

All line numbers are `origin/main`.

- **Free rate rotation on two axes** (`src/sim/game.js` 1094-1111). While `|steer| > 0.15`, `spinDeg += -steer x
  spinRate x dt`; while `|pitch| > 0.15`, `flipDeg += pitch x flipRate x dt`. Both run at once, from the first tick of the
  air to touchdown. Rates: board 510 / 460 deg/s, skis 630 / 570, bike 450 / 470.
- **It can reverse and stop.** Pushing the other way runs the angle back; letting go freezes it.
- **Spin and steering are the same input** (1071-1074 and 1100). Every sideways correction to line up a landing or a rail
  is also a spin. PR #6 fixed the take-off leak (re-anchor, B2) but not this.
- **Auto-level rewinds the trick** (1127-1136). Once you let go, are falling and are below 8.5 m, both angles snap toward
  the nearest 180 (spin) and 360 (flip) at 460 deg/s. Let go at 80 degrees and the rider visibly un-spins back to 0.
  Let go at 100 and it spins forward to 180. This is the single most "fake" moment.
- **Stomp teleports** (1077-1086): `flipDeg = 0` and spin rounded to the nearest 180 in one tick.
- **Points can be farmed by wiggling** (1102, 1288-1297): `accumSpinDeg += |dSpin|`, so left-right-left wiggles score as
  a big spin. `flipCount = trunc(accumFlipDeg / 315)`, so 315 degrees counts as a full flip.
- **Landing barely checks** (1211-1249): spin never crashes ("yaw/air-steering NEVER wipes you out"), flips crash past
  84 degrees, clean is flip within 44 and spin within 54. Any vehicle may land backwards, including the bike.
- **Drawn as Euler angles** (`src/render/rider.js` 1636-1644): `rotPivot.rotation.set(flip, spin, bank)` in XYZ order.
  The flip is applied about the world sideways axis after the spin, so a 90 degree spin plus a flip becomes a barrel
  roll, and mixed input tumbles on whatever axis the two angles happen to make. There's no cork shape, no tuck, no
  spotting of the landing.
- **Too much rotation for the airtime.** `proto/airtime-table.txt`: a board ollie (0.72 s) allows 366 degrees of spin
  and 330 of flip at the same time; a ski on a normal kicker 788 + 713. Real riders do a 180 off an ollie.
- **Other riders never rotate.** Bots and remote humans in the air get a wobble pose (`src/render/rivals.js` 622-628),
  and the snapshot has no trick data (`src/net/multiplayer.js` 304).
- **Wingsuit grab** spins 540 deg/s while held and decays on release (game.js 1021-1033).

---

## 2. Goals

1. Every air reads as one deliberate trick with a name, a start and a finish.
2. Rotation never reverses, never stops dead and never starts on the way down.
3. How much you can do is set by the jump: a small hop is a 180 or a shifty, a kicker is a 540 to 720, a boss is a 1080
   or a double.
4. The landing is a moment: the rider stops rotating, spots the landing, and the game grades it.
5. One thumb on a phone. No trick buttons.
6. Each vehicle has its own vocabulary (board, skis, bike, wingsuit).
7. Cheap to send over the network and easy for bots: a trick is a few numbers, not a stream of angles.

Acceptance targets (measured in tests and a phone playtest, section 13):

| Target | Measure |
|---|---|
| No reversal | Over a recorded 10-minute run, the angle along the committed axis is monotonic in every air |
| No late starts | No rotation begins after the commit window (section 4.2) |
| Readable result | 100% of airs with rotation end in a trick name built from whole units (180 spin, 360 flip) |
| Feels fair | In a 10-try drill per vehicle, players land what they meant to at least 8 of 10 times in Assisted mode |
| Landing beat | In PERFECT landings, rotation ends at least 0.1 s before touchdown |
| Net | A remote rider's rotation matches the local one within 3 degrees at every frame, from one 2-byte descriptor |

---

## 3. The model: commit, count, finish, land

Each ground-vehicle air runs one small state machine. It lives in a new pure module, `src/sim/airTrick.js`, stepped at
the fixed 60 Hz tick and fully deterministic.

```
TAKEOFF ──(gesture in the window)──► COMMITTED ──(holding)──► ROTATING ──(release / cap)──► FINISHING ──► SPOTTED ──► TOUCHDOWN
   │                                                    │                                                   graded
   └──(no gesture by the end of the window)──► STRAIGHT AIR (grabs, shifty, stomp)                           (section 7)
```

- **Takeoff.** The lip (or an ollie) starts the air. The sim predicts the airtime from the launch (section 6).
- **Committed.** The first trick gesture inside the commit window picks the **axis and direction** for the whole air:
  spin left or right, backflip, frontflip, or one off-axis trick. It can't change afterwards.
- **Rotating.** While the thumb stays held in that direction, the rider rotates at the vehicle's rate and the **count
  climbs**: 180, 360, 540 (spins) or 1, 2 (flips). The count is shown live (section 8). It stops climbing at the cap the
  airtime allows.
- **Finishing.** Letting go (or hitting the cap) finishes the **current unit** at the same rate, never backwards.
  Release at 400 degrees and the rider carries on to 540. This replaces auto-level.
- **Spotted.** The rotation is done. The rider opens up, holds still and looks at the landing. This beat is what makes a
  trick look landed, and it is what the PERFECT grade checks.
- **Touchdown.** Graded by orientation (this plan) and by position on the landing (PR #7).

Rotation is a single angle along one axis, `trickAngle`, with an angular velocity that ramps in and out:

- ramp in over 0.10 s (no instant full speed),
- constant rate while held,
- on release, continue at the same rate to the next unit boundary, easing out over the last 30 degrees,
- tuck and open-up (section 4.4) change the rate within limits, never its sign.

`spinDeg` and `flipDeg` are still derived from it every tick, so the HUD, landing checks and old code keep working.

---

## 4. Rules

### 4.1 What a trick can be

| Axis | Board | Skis | Bike | Notes |
|---|---|---|---|---|
| Spin (yaw) | frontside / backside 180 to 1440 | left / right 180 to 1620 | 360 and 720 only | Board and skis may land switch (180, 540, 900). The bike lands forwards only (decision D5) |
| Backflip | 1, 2 | 1, 2 | 1, 2 | Doubles need about 1.4 s or more of air (section 6) |
| Frontflip | 1 | 1 | 1 | Harder: smaller tolerance, more points |
| Off-axis | **Cork** (spin tilted 35 degrees: start a spin, slide the thumb down) and **Rodeo** (backside, tilted 55: start a spin, slide up). Double cork from 900 | **Cork** and **Misty** (forward-tilted), same slides. Double cork from 900 | none in v1 (decision D7) | One rotation about a tilted axis. Named from the spin count and the inversions it passes through |
| Straight air | Shifty, grabs | Shifty, grabs | Set tricks: whip, tabletop, no-hander, superman, can-can, tailwhip, barspin (section 4.6) | What you get with no rotation gesture |

### 4.2 Windows

| Window | Value | Rule |
|---|---|---|
| Commit window | From takeoff until 0.40 s, or 35% of predicted airtime if longer (0.40 s, not 0.30, because touch adds 50 to 80 ms of latency and the thumb is often still steering at the lip) | The first trick gesture in it commits. After it closes with no commit, the air is a straight air: grabs, shifty, set clips and stomp only |
| Pre-commit on the run-in | While the PR #6 preload is armed on the ground | Holding a direction while preloading commits the trick **at the lip**, with no reaction lag. This is our version of Steep's hold-and-release and SSX's pre-wind. PR #6's "wound-up" bonus (×1.25 rate) still applies when the carve matches |
| Upgrade window | The first 40% of the first unit (0 to 72 degrees of a spin, 0 to 144 of a flip) | Adding the perpendicular direction turns a spin into a cork/rodeo/misty, or a backflip into a rodeo flip. Only once, never after |
| Release | Any time while rotating | Finishes the current unit forwards. Count is locked |
| Spot gap | The last 0.12 s before predicted touchdown | Rotation should be finished by here for PERFECT. In Assisted mode the rate is fitted so it is (section 6) |
| Grab | Any time after the commit window, with a second finger held (PR #6 D2) | Grabs layer on top of rotation (intro / hold / outro clips from PR #10). A grab still held at touchdown is SKETCHY at best |
| Stomp | Down-flick while falling, once rotation is SPOTTED (or in a straight air) | No more teleport: stomp only adds the slam (vy -34, shockwave, speed). A stomp during rotation is ignored |

### 4.3 What you can't do

- Reverse a rotation. Holding the opposite direction opens the rider up (slows by up to 40%) but never runs it back.
- Stop a rotation dead. Releasing always finishes the unit you're in.
- Start rotating after the commit window, or add a second axis after the upgrade window.
- Earn spin by wiggling. Points come from completed units, not accumulated degrees.
- Steer sideways at full strength while rotating. While ROTATING, air lateral control drops to 35% of PR #6's value
  (13.5 m/s scaled by speed); full control returns once SPOTTED, so you can still line up the landing or a rail
  (decision D6).

### 4.4 Tuck and open-up (shaping, not inventing)

Real riders speed up by tucking and slow down by opening up. On the phone:

- Push the held thumb further out (past 1.5x the full-stick span) = **tuck**: rate ×1.15. The rider pulls in.
- Pull the thumb back toward centre without letting go, or hold the opposite direction = **open up**: rate ×0.6. The
  rider extends arms.
- Both are capped by the fit rule (section 6), so neither can start or reverse a rotation.

### 4.5 Assisted and Pro

Two landing modes, the way Riders Republic does it. Assisted is the default (decision D3).

| | Assisted (default) | Pro |
|---|---|---|
| Count cap | Capped to what the airtime allows; the count stops climbing and the readout glows MAX | No cap. You can over-commit and bail |
| Rate fit | Rate adjusted between ×0.85 and ×1.15 so the trick ends one spot gap before touchdown | Fixed rate; tuck and open-up are yours |
| Settle | Up to 25 degrees of leftover error corrected in the last 0.2 s (counts as CLEAN, never PERFECT) | Up to 8 degrees |
| Spin bail | Never; a badly under-rotated spin is SKETCHY | Past 90 degrees off |
| Flip bail | Only if a flip was committed with less than 60% of its unit possible (rare, the cap prevents it) | Past 60 degrees off |
| Score | ×1.0 | ×1.15, and PERFECT chains pay (section 7) |

### 4.6 Set tricks (committed clips)

Some tricks are not rotations of the whole rider, they are a body or bike movement with a fixed length. These are
committed clips, the way Descenders and skate do them:

- **Bike:** a second-finger hold plus one of four thumb directions picks one (up = no-hander, left / right = whip
  or tabletop, down = superman); a quick out-and-back flick is a tailwhip, a second one a barspin. No diagonals. PR
  #6's whip detection becomes the whip clip.
- **Board and skis:** shifty (side flick in a straight air), and the grabs.
- A set trick starts only if the predicted remaining air is at least the clip length plus 0.1 s. Otherwise the input is
  ignored (no half-played clip into the ground).
- One more can be **queued** while one plays (buffer 0.2 s). It starts when the first ends, if it still fits.

### 4.7 Wingsuit

The wingsuit isn't a trick-rotation vehicle. Today's 540 deg/s spin on a held grab becomes:

- **Barrel roll:** a side flick does one committed 360 roll in 0.55 s. One more can be queued. Rolling through a ring
  or a proximity line pays.
- The flare, dive and proximity system from PR #6 is unchanged.
- Swapping out of the wingsuit mid-air starts a ground-vehicle air with the commit window **closed** (a straight air),
  so a held dive can't turn into a frontflip.

---

## 5. Touch gestures

Built on PR #6's recognizer (`src/input/gestures.js`) and its take-off re-anchor, so a held carve or swipe-jump never
leaks into a trick.

| Gesture (finger 1, after re-anchor) | In the commit window | After it (straight air) | While rotating |
|---|---|---|---|
| Drag left / right past 22 px and hold | Commit spin that way | Shifty (side flick) | Hold = keep counting |
| Drag up past 22 px and hold | Commit backflip | nothing | Hold = keep counting |
| Drag down past 22 px and hold | Commit frontflip | Down-flick = stomp | Hold = keep counting |
| While spinning, slide the thumb up or down (no lift) | | | (upgrade window only) spin → rodeo / cork / misty |
| Push further out / pull back | | | Tuck / open up (4.4) |
| Lift | | | Finish the current unit |
| Finger 2 hold | | Grab | Grab on top |

- **Four directions only.** The drag direction is read from the first 22 px of travel in four 90-degree sectors, so a
  sloppy diagonal is still a clean spin or flip. Off-axis tricks come from sliding the held thumb after the spin has
  started, never from aiming a diagonal at the start, which is unreliable on a small phone (section 5.1).
- Keyboard: arrows commit the same way (two arrows = off-axis), Shift = tuck.
- Haptics (Android only, PR #6): a light tick per completed unit, a heavier one at SPOTTED.
- Coach cards (PR #6's first-three-rides system): "SWIPE & HOLD TO SPIN · LET GO TO LAND".

### 5.1 What mobile-first changes

A phone player has one thumb, a hand covering part of the screen, 50 to 80 ms of touch latency, and (on iPhone) no
haptics. That shapes the rules:

- **Time overhead per air is about 0.35 s**, not 0.12: roughly 0.2 s to see the lip and start a swipe (unless
  pre-committed), plus the 0.12 s spot gap. On today's 1.35 s board kicker that leaves about 1.0 s of actual rotation.
- **Each unit must last at least about 0.3 s** so a release can be timed by thumb (touch release timing wobbles by
  about 60 to 80 ms). Board 180 = 0.35 s, ski 180 = 0.29 s, flip = 0.63 to 0.78 s. Today's rates pass, so they stay.
- **Four swipe directions, no diagonals at the start.** Off-axis tricks come from sliding the held thumb once the spin
  is going, which is one continuous motion.
- **Hold, then let go** is the whole skill, the way Alto does backflips. No combos to remember, no trick list.
- **Feedback away from the thumb:** the count readout sits above the rider, an audio tick per completed unit (the only
  cue on iPhone; haptic tick as well on Android), and a board flash on SPOTTED.
- **Assisted is the default** because a thumb can't correct a landing angle the way a stick can.
- **Portrait framing:** more air should come from hang time, not height, so the rider and the landing both stay in the
  frame of a tall, narrow screen (section 6.1).
- **Grabs need a second finger** (PR #6 D2), which is two-handed. Fine in landscape; in portrait, a straight air with
  spare time does a default grab automatically after 0.3 s of no input (no points bonus, just style), so one-handed
  play still looks good.

---

## 6. How the jump sets the size

At takeoff the sim predicts the air from the launch: today `h` and `vy` with the known gravity; with PR #7's world-space
air, a ballistic sample against `groundY` along the line (cheap: about 30 samples once at takeoff, refreshed at the
commit and every 0.25 s). That gives the **air budget**:

```
usable = predictedAir - commitLatency(actual) - spotGap(0.12 s)
capUnits = floor(usable x rate x fitMax(1.15) / unitSize)
```

With today's launches (`proto/airtime-table.txt`, flat landing at lip height; PR #7's step-down landings only make airs
longer):

| Launch | Air (board / ski / bike) | Board spin cap | Ski spin cap | Bike spin cap | Flips (all) |
|---|---|---|---|---|---|
| Ollie | 0.72 / 0.70 / 0.65 s | 180 | 180 | none | none (flips need 1.15 s) |
| Roller | 1.03 / 0.95 / 0.92 s | 360 | 360 | none | 1 → none in the trial (see 16) |
| Hero roller | 1.18 / 1.10 / 1.05 s | 540 | 540 | 360 | 1 |
| Kicker | 1.35 / 1.25 / 1.22 s | 540 | 720 | 360 | 1 |
| Hero kicker | 1.48 / 1.38 / 1.33 s | 720 | 720 | 360 | 1 (ski 2) |
| Hero kicker, perfect pop | 1.77 / 1.65 / 1.60 s | 720 | 900 | 360 | 2 |
| Boss (PR #11: 2.7 to 4.7 s) | | 1440 (vehicle max) | 1620 (vehicle max) | 720 (vehicle max) | 2 (max) |

Every boss air already reaches each vehicle's maximum from section 4.1, so on a boss the choice is how big to go and
whether to add a grab in the spare air, not whether it fits. A rotation that finishes early just spots longer.

This table is today's airtime with a fast 0.12 s commit (keyboard or pre-commit). With a phone swipe after the lip
(about 0.35 s overhead in all) each cap drops by about one unit, which is why section 6.1 recommends more hang time.

So skis out-spin the board on the same kicker (630 vs 510 deg/s, as PR #6 wanted), the board needs a bigger jump for
the same number, and a perfect pop is worth one more unit. Off-axis tricks use the spin budget with a 10% slower rate
(corks look heavier).

Kicker shape also adds **lip carry**: a steep lip (PR #7 lip angle over 30 degrees) gives a small automatic backward
rotation (up to 20 degrees, decays back to level before the spot gap) that a backflip inherits for free and a frontflip
must overcome (frontflip rate ×0.9 off a steep lip). This is the "jump that curves sharply upward would induce backward
rotation" effect, and it makes the lip matter without stealing control.

### 6.1 Does the airtime need to change? Yes, on trick jumps

Today's airs are short for what this plan asks, mostly because gravity is 31 m/s² (3.2 times real gravity) to keep the
game snappy. Big real-world kickers give roughly 2 to 3 s of air (an estimate, not sourced in RESEARCH.md).

What today's airtime allows on a phone (1.35 s board kicker, about 1.0 s usable after the 0.35 s overhead):

- A 540 at most, released almost as soon as it starts. No time to choose.
- **A spin plus a grab barely fits.** A BFCM-style grab is intro 0.44 s + hold + outro 0.34 s, about 1 s on its own
  (PR #10), so it would have to start at the lip and end at touchdown with no visible hold. Spin-plus-grab is the core SSX / Riders Republic look.
- A backflip fits once, with nothing else.

**Recommendation: add apex float to trick launches only.** While `|vy| < 8 m/s` on an air that started from a kicker,
hero kicker, thermal ramp or boss, gravity is halved. That is hang time without height, which is what arcade games do
and what keeps the portrait frame working. Ollies, rollers, rail pops and drops keep today's physics, so racing stays
snappy. The long-air downforce (`game.js` 1090) only starts after 1.15 s and changes very little; leave it off on
floated airs. `proto/hang-options.txt` has the numbers:

| Launch | Today | With float (`|vy| < 8`, ×0.5) | Apex height | Distance (board 47.5 m/s) |
|---|---|---|---|---|
| Board kicker | 1.35 s | **1.83 s** | 7.5 → 8.5 m | 64 → 87 m |
| Board hero kicker | 1.48 s | **1.97 s** | 9.2 → 10.1 m | 70 → 93 m |
| Board hero, perfect pop | 1.77 s | **2.27 s** | 13.2 → 14.2 m | 84 → 108 m |
| Ski kicker | 1.27 s | **1.75 s** | 6.5 → 7.5 m | 81 → 111 m |
| Bike kicker | 1.22 s | **1.68 s** | 6.0 → 6.9 m | 78 → 109 m |

The air grows by about 0.5 s while the apex rises only about 1 m. What that buys, with the 0.35 s phone overhead:

| Jump | Board | Skis | Bike |
|---|---|---|---|
| Kicker (about 1.8 s) | 720, or 540 + grab, or backflip + grab | 900, or 720 + grab | 360 + set trick, or backflip |
| Hero kicker (about 2.0 to 2.3 s) | 900 or cork 720 + grab | 1080, cork 900, or double backflip | 720, or backflip + set trick |
| Boss (2.7 to 4.7 s, PR #11) | 1440 max | 1620 max | 720 max |

Why not the other options:

- **Lower gravity everywhere:** makes every ollie floaty, slows the race and breaks the numbers PR #6, #7 and #11 are
  built on.
- **Bigger launch speeds:** air time grows linearly but height grows with the square. A 1.8 s kicker that way peaks
  around 13 m and the landing drops out of a portrait frame.
- **Slow motion at the apex** (1080 Avalanche does this): can't slow time for one rider in a 64-player race.

Seams: PR #7 builds landings from trajectories, so kicker landings move about 20 to 30 m further out; it should take
the float into its trajectory solver. PR #11's boss table should use the same float. Bots (PR #9) and remote riders
fly the same deterministic physics, so nothing changes for sync.

---

## 7. Landing grades and what they pay

Two grades are combined at touchdown: **orientation** (this plan) and **position** (PR #7: sweet, deep, knuckle, flat).
The result is the worse of the two, and PERFECT needs both.

Orientation is the error between the board / skis / wheels and the landing slope after the settle, plus whether the
rotation was finished before the spot gap.

| Grade | Orientation | Position (PR #7) | Pays |
|---|---|---|---|
| **PERFECT** | Error 8 degrees or less, spotted at least 0.10 s, no grab held | `sweet` | Trick points ×1.25, +0.12 Nitro, per-vehicle landing speed (board +3.5, bike perfect pump, stomp), combo multiplier +1, "STOMPED" text, landing sound and camera punch. Consecutive perfects chain: +10% per link up to +50% (Riders Republic chains perfects) |
| **CLEAN** | 25 degrees or less (Assisted settle lands here) | `sweet` or `deep` | Trick points ×1.0, today's clean speed effects |
| **SKETCHY** | Spin 26 to 70, flip 21 to 45, grab held at touchdown, or still rotating at touchdown in Assisted | `knuckle`, or `flat` under 9 m | Trick points ×0.5, speed ×0.88, combo kept but its clock halved, wobble clip |
| **BAIL** | Pro: spin over 90 or flip over 60. Both modes: a flip over 84 (today's rule) | `flat` over 9 m (PR #7) | No trick points, combo lost, today's wipeout (0.85 s, shield rules), scripted tumble (PR #10 C3) |

Today's 44 / 84 degree checks become these tiers. Tolerances are tighter for frontflips (×0.8) and wider for the bike's
landing (×1.2) because the bike's suspension absorbs more.

Scoring changes (`src/sim/tricks.js`):

- Points from **completed units** (`spinUnits`, `flipUnits`, `offAxis`), not accumulated degrees.
- Names from the trick: `BS 540 MELON`, `CORK 720`, `RODEO 540`, `DOUBLE BACKFLIP`, `SWITCH 900`.
- Off-axis ×1.35 (as today), frontflip ×1.2 over a backflip, switch landing ×1.1.
- FreshTracker keys on the trick name, so repeating the same trick still goes stale.

---

## 8. Looking right

The rules fix the feel; this section fixes the look. Most of it is renderer work with hooks from PR #10.

- **Quaternions, not Euler angles.** The renderer builds the air orientation as `heading x axisRotation(trickAngle)`,
  where the axis is the rider's up (spin), the take-off sideways axis (flip), or up tilted by the cork angle
  (off-axis). One axis per trick, so it can never tumble. Lip carry and the settle are small extra rotations on top.
- **Body phases** (PR #10 clip slots): pop clip at takeoff; a **compact** pose while rotating (knees up, arms in, more
  so in a tuck); **open up** over the last 0.2 s (legs extend toward the landing, arms out); **head spot** (the head
  turns to the landing 0.25 s before touchdown, the BFCM skater reference); then land soft (CLEAN / PERFECT), land hard
  (big drops), sketchy wobble, or the bail tumble.
- **Speed curve**: ease in, constant, ease out. The ease-out into the spot is what makes a rotation look "stuck".
- **Camera**: keep it steady during rotation (don't follow the rider's roll), a small pull-back on big counts, a
  punch-in on PERFECT. PR #6 owns the camera; these are requests.
- **HUD**: a small count readout next to the rider while rotating (`360 ... 540 ... MAX`), and the trick name slams on
  landing with its grade. No meters.

---

## 9. Code changes (for the build phase)

| File | Change |
|---|---|
| new `src/sim/airTrick.js` | Pure state machine: `startAir(launch, vehicle, predictedAir)`, `step(dt, gesture, flags)`, `land(slopeAngle)`. State: `phase`, `axis`, `dir`, `offAxisTilt`, `trickAngle`, `omega`, `unitsTarget`, `unitsDone`, `capUnits`, `spotT`, `mode` (assisted / pro). Derives `spinDeg` and `flipDeg` |
| `src/sim/game.js` `_launchAir`, `_stepAir`, `_finishLanding`, `_awardAirTrick` | Behind `?air=2`: call the module instead of the free rate code (1094-1111), drop auto-level (1127-1136), stomp no longer rewrites angles (1077-1086), lateral control scaled while rotating, landing grade from section 7 |
| `src/sim/tricks.js` | `scoreAirTrick` takes units and trick type; `formatTrickName` replaces `formatSpinName` |
| `src/input/gestures.js` (PR #6) | Emits `trickDir` (8-sector), `trickHeld`, `trickReach` (for tuck / open up), `trickRelease`, `flick` |
| `src/render/rider.js` 1636-1644 | Quaternion air orientation; trick phase drives the pose (and the PR #10 clip layer under `?anim=2`) |
| `src/render/rivals.js` 622-628 | Remote and bot riders rotate from their trick descriptor (section 10) |
| `src/ui/hud.js` | Count readout, trick name with grade |
| `src/sim/constants.js` | `AIR_V2` table: windows, fit range, tolerances, rates (unchanged by default) |
| `tests/airTrick.test.mjs` | Section 13 |

Feature flag `?air=2`, needs `?handling=2` for the touch gestures (keyboard works on its own). `?air=1` keeps today's
behaviour so v1 replays and tests stay identical.

---

## 10. Bots and 64-player sync

Committing at takeoff makes both problems easier.

- **The trick is a descriptor, not a stream.** Everything about an air is decided by a few numbers: axis and direction,
  off-axis tilt, units, the tick it committed, the tick it was released, grab id, and the landing grade. Given the
  shared launch (`h`, `vy`, which remote clients already get), the whole rotation replays exactly.
- **Netcode** (seam with PR #10 section 10): instead of spin and flip angles as 8-bit fields at 15 Hz (at 630 deg/s
  that's 42 degrees between snapshots, which judders), send one 16-bit `trick` field: `axis+dir (3 bits) | offAxis (2) |
  units (4) | grab (3) | grade (2) | phase (2)`, plus the commit and release tick offsets as one byte each when they
  change. Old clients ignore it. Remote riders run the same `airTrick` module in replay mode and match within a few
  degrees.
- **Bots (PR #9 brain v2)** choose a trick at takeoff from their style profile (trick-greedy bots go for the cap, safe
  bots one unit under), push it through the same module with a scripted gesture, and their landing roll from the
  brain's probability table (`kicker: sketchy 0.2, wipe 0.06`) becomes the grade. So you'll see a bot over-commit a 720
  and wash out, instead of a box wobbling in the air. Cost: one small state struct per bot in the air, no physics.
- **LOD** (PR #10): T0 and T1 riders get the full quaternion plus clips; T2 baked archetypes rotate the instance matrix
  by the same quaternion; T3 impostors skip rotation.

---

## 11. Per-vehicle summary

| | Board | Skis | Bike | Wingsuit |
|---|---|---|---|---|
| Spin rate (unchanged) | 510 deg/s | 630 | 450 | none |
| Flip rate (unchanged) | 460 | 570 | 470 | none |
| Spin unit | 180 (switch OK) | 180 (switch OK) | 360 | none |
| Off-axis | cork, rodeo, double cork | cork, misty, double cork | none in v1 | none |
| Set tricks | shifty, 5 grabs | shifty, 5 grabs | whip, tabletop, no-hander, superman, can-can, tailwhip, barspin | barrel roll (queued), flare |
| Feel | Slow, floaty, big counts need big jumps | Fast, twisty, the spin vehicle | Few rotations, many set tricks, forgiving landing | Rolls and flight lines, no landing grade |
| From PR #6 kept | pre-wind ×1.25, preload pop | preload pop | whip (now a clip), perfect pump on PERFECT/CLEAN | dive / flare / bank |

---

## 12. Decisions for you

| # | Question | Options | Recommendation |
|---|---|---|---|
| D1 | How tricks are decided | (a) Commit at takeoff, hold to count, release to finish (this plan). (b) SSX-style held directions, but no reversing and off-axis drawn as one rotation. (c) Everything is a committed clip (Descenders / Tony Hawk) | **(a).** It fixes the free-floating look completely, works with one thumb, and is the easiest to sync. (b) is closer to today but keeps some wandering |
| D2 | Can you add a flip after a spin? | Never / once, early, as a cork or rodeo / any time | **Once, in the first 40% of the first unit, as one off-axis trick** |
| D3 | Landing mode | Assisted only / Assisted default with a Pro toggle (×1.15) / Pro only | **Assisted default, Pro toggle in settings** |
| D4 | Can a bad spin crash you? | Never / Pro only / both modes | **Pro only.** Assisted makes it SKETCHY, so today's "yaw never wipes you out" promise stays for most players |
| D5 | Can the bike land backwards? | Yes (today) / no, bike spins in 360s | **No.** It looks wrong and no bike game allows it |
| D6 | Sideways air control while rotating | Full / 35% / none | **35%**, full again once the trick is spotted |
| D7 | Off-axis for the bike | None / 360 flatspin on big airs | **None in v1**, revisit after playtest |
| D8 | Pre-commit on the run-in (hold a direction while preloading) | Yes / no | **Yes, as an extra.** The main path is swipe after takeoff, because on a phone the thumb is still steering into the lip |
| D9 | Change the airtime? | Keep it / add apex float to trick jumps only / slow every jump down (lower gravity) | **Apex float on kickers, hero kickers and bosses only** (section 6.1). Ollies, rollers and race lines stay snappy |
| D10 | Air target per jump tier | Section 6.1 targets / other | **Kicker about 1.8 s, hero kicker about 2.0 to 2.3 s**, boss unchanged |

---

## 13. Verification

Tests (`tests/airTrick.test.mjs`, the same harness as PR #6's `tests/handling.test.mjs`):

- **T1 Monotonic:** random gesture streams over 1,000 airs, the committed angle never decreases.
- **T2 Window:** a gesture after the commit window never starts rotation; a perpendicular input after the upgrade
  window never changes the axis.
- **T3 Cap:** on each launch in the airtime table, Assisted never commits beyond `capUnits` and always finishes before
  the spot gap.
- **T4 Release:** releasing at any angle lands on the next unit boundary, never the previous one.
- **T5 Wiggle:** alternating left-right input scores no spin.
- **T6 Grades:** constructed touchdowns hit each grade at the boundaries in section 7, in both modes.
- **T7 Replay:** a remote replay from the 16-bit descriptor matches the local angle within 3 degrees every frame.
- **T8 Determinism and v1:** same seed and inputs give the same hash; `?air=1` reproduces today's hash.
- **T9 Bots:** a 64-rider bench with bots doing tricks stays inside PR #10's LOD budgets.

Phone playtest (portrait and landscape, the person signs off like PR #10 C5):

- 10-try drill per vehicle: "180 off a roller", "540 off a kicker", "backflip", "cork 720 (skis)": land the intended
  trick 8 of 10 in Assisted.
- Accidental tricks: fewer than 1 per minute of free riding (rotation committed when the player only steered).
- A blind A/B with `?air=1` and `?air=2` recordings: which looks like a real game.

---

## 14. Work order

| Phase | What | Exit |
|---|---|---|
| 0 | `airTrick.js` with tests T1 to T6, T8; `?air=2` flag; keyboard input; quaternion renderer; scoring by units | Tests pass; v1 hash unchanged |
| 1 | Touch gestures on PR #6's recognizer; count HUD; Assisted / Pro; landing grades and rewards; stomp rules | Phone drill above |
| 2 | Per-vehicle sets: bike set-trick clips and queue, wingsuit rolls, off-axis tables, lip carry | Each vehicle's drill |
| 3 | PR #10 clip hooks (compact, open up, spot, land, wobble, bail); bots through the module; `trick` net field and replay | T7, T9 |
| 4 | Tuning pass on a phone; make `?air=2` the default with `?handling=2` once you sign off | Playtest targets |

Merge order: phase 0 can land any time. Phase 1 needs PR #6's recognizer merged. Section 7's position half needs PR #7's
world-space air; until then position counts as `sweet`.

---

## 15. Risks

- **Less freedom can feel like less fun.** Mitigation: the count climbs while you hold, so it still feels like you are
  doing it; Pro mode removes the caps; the playtest A/B decides.
- **Swipe direction errors on small phones.** Mitigation: four wide sectors, no diagonal starts, the 22 px read, and the
  accidental-trick metric.
- **Conflict with rail line-ups.** Reduced air steering while rotating could make rail transfers harder. Mitigation:
  full control once spotted; rail magnet (game.js 1159-1191) unchanged; check the board rail drill in phase 1.
- **Predicted airtime wrong on odd terrain** (PR #7 step-downs, chasm edges). Mitigation: refresh the prediction every
  0.25 s; Assisted re-fits the rate within ×0.85 to ×1.15; if it still can't fit, the landing is SKETCHY, never a
  surprise bail.

---

## 16. Trial build (`?air=2`)

A first playable version is on this branch so the rules can be felt on a phone before the rest is built.

**In the trial**

- `src/sim/airTrick.js`: commit window (0.4 s or 35% of the air), four swipe directions, a pass through neutral
  after takeoff, hold to count, airtime cap recomputed every tick, release finishes the current unit forwards,
  assisted rate fit (×0.85 to ×1.15), spot gap, off-axis upgrade (slide the thumb up or down within the first 72
  degrees or 0.3 s of a spin: board rodeo / cork, ski misty / cork), monotonic angle.
- Apex float on kicker and thermal launches (gravity ×0.5 while `|vy| < 8`, no long-air downforce).
- Landing grades PERFECT / CLEAN / SKETCHY / BAIL by orientation, perfect chain (+10% a link up to +50%), +1
  multiplier and +0.12 Nitro on PERFECT, sketchy speed ×0.88, names from units (`540 SPIN`, `CORK 720`,
  `DOUBLE BACKFLIP`).
- Stomp only once the trick is spotted or in a straight air, and it no longer rewrites the rotation. Air taps don't
  queue an ollie for the landing. Sideways air control is 35% while rotating.
- Touch: at takeoff (`controls.reanchorStick()`) a sideways flick (22 px+) made in the last 250 ms before the lip is kept as
  the trick (`prewind`); a resting or slowly carving thumb is re-centred once; only an upward jump swipe is followed
  for 90 ms so its tail can't commit a backflip. Found by a headless playtest with synthetic touch swipes on real
  kickers: the earlier 80 ms follow swallowed swipes that started at or just before the lip. The controller also
  tells the sim it re-centred (`recentred`), which counts as the pass through centre, so a swipe still moving
  through the lip is no longer refused as `no-neutral`.
- Chasm: on board, ski or bike the chasm launcher always fires (no ollie on its ramp; a jump at its lip is a perfect
  pop on your own gear, no longer an automatic wingsuit swap), and a finished or straight
  air that comes down through deck height over the chasm is graded and paid like a landing, then the wingsuit
  deploys (`chasmDeploy`) with no wipeout. A rotation still mid-unit is a bail into the old auto-chute wipeout.
  When a wingsuit the game deployed (chasm deploy or auto-chute) touches down, the rider's own gear comes back.
- Boost: on touch, whichever finger moves is the stick; a boost finger held through takeoff keeps boosting but
  isn't a grab (a new finger in the air grabs).
- Hold on touch means the thumb is on the glass. Thumbs relax back toward the anchor mid-spin; that drift used to
  read as letting go (about 45 px back from the furthest point stopped the count). Now a touch trick keeps counting
  while the steering thumb is down and isn't pushed clearly the other way (past the commit ring); lifting finishes
  it. Keys and sticks still hold by pushing. A resting boost finger that shifts a little can't take the stick while
  the thumb is pushed (that swap also dropped the hold). `touch-playtest.mjs . hold` covers both.
- Letting go keeps the player's count (`releaseCarry` is off, by request: "if they let go early, so be it"). The
  last unit after letting go stretches instead (`stretchFinish`): it eases down from full speed over `finishDecel`
  and may turn as slowly as `finishMin` (0.45) of the full rate, aiming to be spotted `finishLead` before touchdown.
  An early release on a big kicker still hangs a while, by design. `releaseCarry` on adds units instead.
- Touching down mid-spin finishes it forwards (switch landing) when 2/3 of the unit or less was left
  (`landCarryFrac`); just past a boundary it settles back. Never turned back against the spin.
- Long airs (boss jumps): the hard limits are 2520 board and ski, 1440 bike, 4 flips (ordinary kickers are capped by
  airtime first). Held into the limit, every unit left is paced across the air (`maxBound`), so it doesn't race to
  the limit and hang. The cap now follows the refreshed prediction, not the count allowed at commit. On the boss
  branch, touchdown was predicted with normal gravity (about 2.5 s for a 4.6 to 7 s air), which also capped the
  count early: `_predictAirTerrain` must use `bossAir.g` and re-predict after `_launchBoss` (handed to that branch).
- Jump is a deliberate up flick (air v2): at least 34 px up inside 150 ms and steeper than 1.2 : 1, besides the old
  36 px from the anchor. A thumb drifting up while it steers, and sideways or diagonal drags, no longer jump; in the
  air a sideways flick-and-drag spins and a diagonal one is an off-axis spin (down: cork, up: rodeo / misty).
  `tests/touchGestures.test.mjs`; `touch-playtest.mjs . gest`.
- Bike corks (MTB slopestyle names): a diagonal flick-and-drag on the bike upgrades the spin too. Down: CORK 360
  (leans about 80 degrees, not upside down), CORK 720 (past 110, one inversion). Up: FLAT 360, the bike laid flat
  (tilted the other way, 65 degrees, no inversion). Off-axis spins with no inversion score x1.3
  (`offAxisStyleMul`). Test A23.
- Touchdown blend (renderer): whatever rotation is left at touchdown (a landing a little short, the switch revert,
  the slope) turns into the ground pose over 0.24 s instead of snapping.
- Small airs are forgiving: flips need 1.15 s of predicted air (medium kickers and up), so a stray up or down push
  on an ollie, bump or roller does nothing and the rider lands level.
- Renderer: one quaternion about the rider's middle; compact pose while rotating and open-up pose once spotted (visible
  on the toy riders; the modular riders are rigid meshes). A live count under the rider (`360`, `540 MAX`) and the
  grade after landing; audio tick per unit, a spot chime, and a perfect sting.
- Tests: `tests/airTrick.test.mjs` (23). `plans/air-tricks/proto/touch-playtest.mjs` drives the real touch
  controller and sim on real kickers with a fake clock. The bots legacy hash test confirms `?air=1` is unchanged.

**Not in the trial yet:** tuck / open-up shaping, Pro mode, bike set-trick clips, wingsuit barrel rolls, lip carry,
PR #7's position grade, bots doing tricks and the net descriptor (remote riders and bots still show the old air
pose), pre-commit on the run-in.

**Deviation:** a grab still held at touchdown blocks PERFECT instead of forcing SKETCHY, because on `main` the second
finger is also Nitro on the ground (PR #6 changes that).

**Bike grabs during a spin or flip.** The whip, tailwhip and tabletop clips swing the bike frame away from the rider
(the tailwhip hold loops the frame between about 36° and 162° with the fork counter-rotating). Layered on a v2
rotation that turned the frame edge-on to the camera while the front wheel stayed face-on, so a wheel vanished
behind the rider. A bike that is rotating now only takes the rider-only grabs (superman for a left push, no-hander
otherwise), and a frame grab held from takeoff is swapped to one when the rotation starts (`pickGrab` `rotating`,
`isFrameGrab`; the animator restarts the clip when the grab id changes). Straight airs keep all five grabs. Test A24.
