# JIB PLAN: make rails something you play, and let the player see the line

Date: 2026-12-03. Branch `claude/project-thread-dgq5iz` (draft PR #42). Plan only: no game code was changed.
Flags used for every measurement: `?anim=2&air=2&handling=2&balance=2&boss=1`, 844x390 landscape.

Owner feedback this answers: "rails feel rather restrictive, like you're kinda just waiting for it to end. Also the POV means I can't see when the next rail is to even plan anything. I think we need to think of a way to make jibbing more interactive and fun. But also to see what we're doing."

## 0. The idea in one paragraph

A jib line becomes a short rhythm with three things to do, all with gestures the game already has:

1. **Lean** (drag the steering thumb left, right or down) picks how you slide. Hold a stance 0.35 s and it banks. Each different stance in a line pays; repeats pay little.
2. **Pop** (tap, or flick up) in the gold zone at the end of each segment. A perfect pop pays score, boost and speed. No input still hops you across, but pays nothing.
3. **Pick** (lean left or right as you pop) takes the pro rail where a line splits. Neutral stays on the main line.

The camera rises, pulls back and steps to the outside of the line, so the rail ahead and the next segment are beside the rider, not behind them. A small HUD "line strip" shows the segments, gaps, pop zones and splits of the coming line from 2.5 s out.

Everything sits behind a new flag `?jib=2` (like `air=2`, `handling=2`) so the test build can A/B it.

## 1. Today's state (measured)

### 1.1 What input does on a rail today

Source: `src/sim/game.js` `_enterRail` (line 1250), `_stepRail` (1272), the air magnet (2221), `src/input/controls.js`.

| Input | On a rail today |
|---|---|
| Steer (drag left/right) | Nothing in the sim. `this.u` is pulled to the rail line at `dt * 20`. Only the camera rolls a little. |
| Pitch (drag up/down) | Nothing. |
| Tap (either thumb), keys J/X/K | "Switch-up": cycles the grind name down a fixed list. The first 3 per segment pay 400 x railBonus and +1 multiplier each. No timing, no choice. |
| Flick up, Space | Pops off. In the last `0.15 x speed` metres it is flagged a perfect pop (x1.35 hop), but nothing on screen shows that window and the HUD gives no credit for it. |
| Second thumb held | Nitro (works on rails). |
| Nothing at all | Speed +2.5 m/s per second (floor 38), 18 pts/m, boost and APEX trickle. At the end the segment hops you automatically (`exitVy`) and the magnet (`snapWidth` 4.8 m board, 3.8 others) lands you on the next segment. A whole 3-segment line needs zero input after you line up. |

So the best play is "tap three times, wait". That is the "waiting for it to end" feeling. Rail time is fixed by the course: the rider cannot shorten, lengthen or redirect it in any way that pays.

All four vehicles grind (the mode is shared). Names: board 5 (`50-50 GRIND, BOARDSLIDE, NOSEPRESS, TAILPRESS, BLUNTSLIDE`, each with its own anim=2 clip), ski 4 names / 1 clip, bike 4 names / 1 clip, wing 2 names / 1 clip. `railBonus`: board 1.5, ski 1.05, bike 0.85, wing 0.5.

### 1.2 Camera and visibility, measured

Method: `plans/course-pacing` probe extended (`/mnt/project-files/course-pacing/scripts/jib-probe.cjs`, report with `jib-probe-report.cjs`, baseline data `jib-probe-baseline.json`). It steps the real game at 60 Hz with the line-following steer of `p2.cjs`, runs the real `ChaseCamera.update` every tick and projects the rider and every upcoming rail to the 844x390 screen. "Behind the rider" means the point falls inside the rider's screen box (helmet top 2.35 m, half-width 0.85 m for cape and arms) and is farther away than the rider. 200 s of riding, 15 rail segments in 12 lines (board 8, ski 6, bike 1), rail speed 56-89 m/s (median 66).

| Measure | Today |
|---|---|
| Rail camera (`camera.js` line 186) | 6.0 m back, 2.25 m up, straight behind, FOV 66-76 |
| Rider size on a rail | 26% of screen height, 9% of width; helmet at 46% of screen height, board at 72% (dead centre) |
| Rider on the ground | board at 78%, helmet at 58% |
| Visible rail ahead of the board, on a rail | 0.14% of the screen (median). It is a strip 36 px tall and 8 px wide, and its top is above the rider's helmet in 0% of ticks: all of it is behind the rider |
| Next segment of the same line, while grinding | behind the rider in 71% of ticks (100% when it is 0.5-1.0 s away) |
| The feature after the line (under 3 s away), while grinding | clear in 0% of ticks |
| Start of a line, on a lined-up approach, last 1.5 s | clear in 28-33% of ticks, behind the rider in 67-72% |
| Rail tube thickness on screen | 0.7 px at 2-3 s, 1.0 px at 1.5-2 s, 2.1 px at 0.5-1 s, 4.9 px in the last 0.5 s |
| Time the rail start is both clear and at least 2 px thick before you reach it | median 0.13 s (rule 9 asks for 2 s) |
| What does read at 2 s | only the "FLOW RAIL" arch over a line's first segment (6.4 m tall, about 14 px at 2 s) |
| Camera in the pop gap | switches to big-air framing (`targetUp` 1.2) for the 0.35-0.5 s hop and back: it bobs on every segment |

Why it happens: the camera offset is world-vertical (2.25 m up, 6 m behind) and the course drops at about 26%. Any point further down the rider's own line sits about 15 degrees below the camera's horizontal. The rider's body spans 5 to 21 degrees below it. So the whole fall line ahead is behind the rider at every distance. A rail is exactly the case where your line is fixed to that fall line.

Second cause: the game runs rails at about 60 m/s, six times Shredders' 10 m/s. Two seconds ahead is 120 m, where a 0.5 m tube is one pixel. Geometry alone cannot meet rule 9 at this speed: it needs tall markers and a HUD read-out.

Third: the toast pills (right, 50-65% of screen height) and the combo panel (left, 26-45%) sit on the horizon band where upcoming features appear.

### 1.3 Before screenshots

In `/mnt/project-files/course-pacing/jib-before/`:

- `01-approach-0.45s-before-jib-line.png`: rail start behind the helmet 0.45 s out.
- `02-mid-grind-segment-1.png`: the whole rail ahead and the next segment hidden; the big blue shape is the rail behind the board.
- `03-pop-gap-between-segments.png`: the landing segment is under the rider.
- `04-last-segment-end.png`: nothing shows the rail ending or what is next.
- `shredders-rail-camera-sheet.png`: 12 frames sampled from the owner's Shredders video around three rail hits, for comparison.

Camera mock (a probe-side patch over the live camera, not game code, untuned) in `/mnt/project-files/course-pacing/jib-mock/`: `M1-approach`, `M2-mid-grind`, `M3-pop-gap`. With 3.6 m up, 8.2 m back, 1.8 m to the outside and the aim on the line 0.75 s ahead, the same probe measured: next segment behind the rider 17% of ticks (was 71%), feature after the line clear 90% (was 0%), rider 17% of screen height (was 26%).

## 2. What other games do

No web research was run for this plan (this session had no subagent tool to hand it to Sonnet). The Shredders rows are from the owner's video (frames sampled, see the sheet); the rest is from memory and should be read as that.

| Game | On the rail | Camera on rails | What we take |
|---|---|---|---|
| Shredders (measured) | The stick rotates the board on the rail (50-50, boardslide, nose/tail slide); spins on and off are named and stacked in a list beside the rider ("SW FS 180 / 50-50 SLIDE / NOSE SLIDE"). No balance meter. Rails ridden at 24-53 km/h | Rider about 15% of screen height on the approach and 25-30% on the rail, always off-centre; the camera sits to one side so the rail runs diagonally and its far end and the next feature are in view | Stance from the stick; named on/off spins; the off-axis camera; a trick stack near the rider |
| SSX Tricky / SSX 2012 | Auto-balance. You do tricks on the rail (hand plants, spins) and hop rail to rail; rails are the fast route and fill the boost meter | Pulls up and back on rails; long rails are framed down their length | No balance fail state in a racer; rails give speed; transfers |
| Tony Hawk | Balance meter, grind chosen by direction + button, switch-ups by a second input, diminishing points for repeats | Low chase, works because skate speed is 1/5 of ours | Direction picks the grind; repeats decay |
| Skate / Session | Grind follows your approach angle and stick position; pop-out timing matters | Low side-on "filmer" camera | Side-on reads better than straight behind |
| Riders Republic / Steep | Auto-lock grind, trick by stick, spin-out bonus | Chase camera lifts on park features | Auto-lock + bonus for style, nothing lost by doing nothing |
| Descenders | No grinds; the camera rises before every jump so you see the landing | High on approach | Raise the camera before the feature, not on it |
| Alto / Grand Mountain Adventure / rhythm games | One-tap grind hops; a note highway shows what is coming | Side or top view | A simple strip that shows the next beats |

## 3. The design

### 3.1 Principles

- Doing nothing still rides the whole line and costs nothing (rule 1, and it keeps `tests/course-pacing.test.mjs` "a clean line chains without steering" true). Skill adds score, boost and speed.
- No new buttons. One thumb drags, either thumb taps.
- Same grammar as the ground and the air: drag = style, hold = bank it (air v2 "hold to count"), tap or flick up = pop.
- No balance meter and no rail fail state in the first three phases (see decision D2).

### 3.2 Controls on a rail (`jib=2`)

| Gesture | Ground today (v2) | Rail, new |
|---|---|---|
| Drag left / right | carve | **Lean: slide stance** left / right. At the pop it also picks a split or a spin (3.5, 3.6) |
| Drag down and hold | butter / manual / wheelie | **Press** stance |
| Thumb at rest or lifted | ride straight | base stance |
| Tap (either thumb), flick up, Space | pop (ollie) | **Pop**. In the gold zone: graded. Elsewhere: **hop off** (3.2a) |
| Second thumb held | nitro | nitro (unchanged) |
| Keys J / X / K, on-screen grab button | grab | cycle to the next unused stance (keyboard fallback) |

The change from today: a touch tap on a rail pops instead of cycling the name (decision D1). The sim already has both intents: `tapPressed` and `grabPressed`.

### 3.2a Hop off anytime (owner, 3 Dec: "they need to be able to hop off early so they don't stay locked into the rail")

Nobody is ever locked onto a rail. Two ways off, both in phase 1:

- **Tap outside the pop zone = ollie off.** A normal ollie (`ollieVy`, no pop grade, no bonus) that leaves the rail. The line is broken (no CLEAN/PERFECT LINE bonus; grind points so far are kept). The rail magnet (`snapWidth`) and the next segment's snap are off for `JIB.bailMagnetOffT = 0.6 s`, so the rider lands on snow instead of being pulled back on. The buffered-pop rule in 3.3 only applies inside the last 0.22 s before the zone; earlier taps hop off.
- **Hard drag sideways = side hop off.** Steer at full deflection (|steer| >= `JIB.bailSteer` 0.85) held for `JIB.bailHoldT` 0.12 s hops off toward that side: ollie height x 0.6 plus lateral speed `JIB.bailSideV` 7 m/s, magnet off as above. Phase 2 stances use lighter leans (|steer| 0.35-0.8) so the two don't collide; a stance lean never bails.
- Landing after a hop-off is a normal ground landing (no wipeout; air v2 never wipes on landings). Speed is kept.
- Bots never bail on purpose. The camera blends back to the ground camera over 0.3 s after a hop-off.
- Tests: a tap at mid-segment leaves the rail within 1 tick, lands on snow, does not re-attach to the same or the next segment within 0.6 s, no wipeout, line bonus not paid; a held full side drag leaves toward that side; a 0.5 steer never leaves the rail.
- In-game check: hop off mid-segment with a tap and with a side drag, both on the first and the middle segment, in every biome that has rails; 0 wipeouts; rider ends up riding snow beside the line.

### 3.3 Pop zones (the beat)

- The last `JIB.popZoneT = 0.30 s` of every segment (at the current speed, never under 12 m) is the pop zone. The rail tube is gold there, with a gold hoop at the end (3.10).
- Grade by time left to the end when the pop arrives: last 0.15 s = **PERFECT** (the existing `nearEnd` window), the 0.15 s before it = **GOOD**. A pop up to `JIB.lateT = 0.08 s` after the end (while the auto hop is rising) counts as GOOD.
- A pop buffered just before the zone (within `PHYSICS.popBuffer` 0.22 s) waits and fires at the zone's first tick as GOOD, so an early thumb is not punished with a mid-rail hop.
- The hop itself does not change between segments: PERFECT, GOOD and AUTO all leave with the segment's `exitVy` (link hop or step-down), so every designed gap still lands. Only the last segment of a line uses the pop height: PERFECT `ollieVy x 1.35`, GOOD `x 1.15`, AUTO `PACING.railExitVy`. More air off the end is what makes a spin-out reachable.

| Grade | Score (x railBonus) | Multiplier | Boost | Speed | Call-out |
|---|---|---|---|---|---|
| PERFECT | 450 | +1 | +0.10 | +3 m/s | "PERFECT POP" + gold flash, haptic tick |
| GOOD | 200 | 0 | +0.05 | +1.5 m/s | "POP" |
| AUTO (no input) | 0 | 0 | 0 | 0 | none |

- Line bonus when the last segment of a `chainId` ends: every pop GOOD or better = **CLEAN LINE** 400 x segments; every pop PERFECT = **PERFECT LINE** 800 x segments, APEX +0.05, speed +4 m/s. Singles count as a line of one.
- This is where rail time becomes partly the player's: a perfect line leaves 10-13 m/s faster than a passive one, and nitro on a rail now has a point.

### 3.4 Stances (lean to style)

- Stance from the stick each tick: `steer <= -0.4` left slide, `steer >= 0.4` right slide, `pitch <= -0.45` press (press wins over a slide), otherwise base. Leave a stance at 0.3 (hysteresis).
- A new stance must be held `JIB.bankT = 0.35 s` to bank. A ring fills around the trick name while it is held; a short "tick" at the bank. Sweeping through a stance does nothing.
- Pay per banked stance: first time in this line `SCORING.switchUp` (400) x railBonus and +1 multiplier, run through the existing `FreshTracker` (so a stance not used recently in the run shows FRESH and pays x1.35); a repeat in the same line pays 25% and no multiplier. This replaces `switchUpMax`.
- Per-metre pay by stance: base x1.0, slide x1.25, press x1.5 (of `SCORING.railPerMeter` 18 x railBonus).
- The stance carries across a pop gap (you land in it). The entry stance is base unless you land with spin (3.6).
- What it asks of the player: a 1 s segment fits two banked stances, a 3-segment line about six, there are four to choose from, and the stick side at the pop also steers the split. So you plan an order and finish each segment on the side you want to leave from.

### 3.5 Splits: the pro segment (pick your exit)

- The planner adds a **pro segment** beside one link of some jib lines (target: one in every 2 lines of 3 segments, never on a line's first segment, never in the last jib before a boss run-in).
- Geometry: starts at the same `s` as the main link, 3.6 m to one side (toward the middle of the run when the line is out wide), and curves back so it ends on the main line. New shape `merge` in `rails.js`. It is 0.2-0.3 s longer than the main link, 0.3 m higher, magenta, with a 3-shard line over it.
- Taking it: the stick is past 0.4 toward its side at the pop, or within 0.15 s after. Then the magnet homes only on the pro segment. With a neutral stick the magnet ignores pro segments, so nobody lands on one by accident.
- Pay: **TRANSFER** 500 x railBonus and +1 multiplier on landing it; its metres pay x1.5; it counts as a segment for the line bonus.
- Risk: its catch width is 2.4 m (main 4.8 m board / 3.8 m others). Miss it and you land on the snow between the rails at full speed: no wipeout, but the line is broken (no line bonus).
- A split shows on the line strip as a fork, and in the world as a magenta beacon pair.

### 3.6 Spins on, spins out, hops

- **Spin-out** (exists for the board: `railSpinOut` 350 at 140 degrees or more): extend to skis; name it by amount ("180 OUT", "360 OUT"). The perfect-pop air off the last segment is what makes a 360 fit.
- **Spin-on**: landing on a rail with 150 degrees or more of spin names it ("180 ON") and pays `SCORING.per180` per half turn through the normal air award. The board lands in the matching slide (odd quarter turns) or switch (TAILPRESS replaces NOSEPRESS while switch).
- **Lean-and-pop** at a gap with no split: the held side commits a 180 toward that side for that hop (air v2's "stick must pass through neutral" rule is waived for pops off a rail), only if the predicted air fits the half turn with air v2's `spotGap`; otherwise nothing is committed. It must never produce a sketchy landing by itself.
- **Hop** (a pop outside the zone): `ollieVy x 0.8`, lands back on the same rail. Pays nothing by itself; with a lean it is a "180 HOP" switch-up. Re-entering the same rail does not pay the 250 entry again. Phase 4.

### 3.7 Per vehicle

| | Base | Lean left | Lean right | Press (down) | Notes |
|---|---|---|---|---|---|
| Board | 50-50 GRIND | BOARDSLIDE | BLUNTSLIDE | NOSEPRESS (TAILPRESS when switch) | All five clips exist (`board_rail_*`). Full set: splits, spin-on, spin-out |
| Ski | SHIFTY SLIDE | SWITCH GRIND | PRETZEL GRIND | NOSE BUTTER | One clip (`ski_rail_slide`): add a root yaw of +/-70 degrees and a 12 degree forward lean on top of it. Splits, spin-out |
| Bike | PEG GRIND | FEEBLE GRIND | SMITH GRIND | SPROCKET SLIDE | One clip (`bike_rail_peg`): add +/-16 degrees of roll, and 10 degrees nose-down for the press. Splits, no spin-on or spin-out |
| Wing | WING SKIM | RAIL BUZZ | RAIL BUZZ | none | Pop zones and line bonus only. No splits (the magnet ignores pro segments on the wing) |

Bikes do grind today (`PEG GRIND`, `railBonus` 0.85) and keep doing so.

### 3.8 Scoring check (board, a 3-segment line of about 170 m)

| | Passive rider | Old best ("tap x3 per segment") | New skilled line |
|---|---|---|---|
| Entry | 250 x 3 | 250 x 3 | 250 + 100 x 2 |
| Metres | 4,590 | 4,590 | about 5,500 (stance factors) |
| Switch-ups / stances | 0 | 5,400 | 4 new x 600 + 2 repeats x 150 = 2,700 |
| Pops | 0 | 0 | 3 x 675 = 2,025 |
| Line bonus | 0 | 0 | 2,400 (PERFECT LINE) |
| Total before multiplier | about 5,300 | about 10,700 | about 13,100 |
| Multiplier steps | +3 | +12 | +8 |

Targets for the engineer to hold by measurement: passive line = 35-50% of a skilled line; a skilled 3-segment line = 0.8-1.2 x a clean L-table trick; total rail income per lap within +/-15% of today's "old best" figure, so `tests/bots.test.mjs` fairness and the boss-lip APEX check (`tests/boss.test.mjs`, within 15%) hold. Entry on link segments drops from 250 to 100 and their +1 multiplier goes away (the pop carries it now).

### 3.9 Camera

One new blend in `ChaseCamera`: `lineBlend` (0 to 1, in at 3.5/s, out at 2.2/s).

It is 1 when any of these is true:

- `game.mode === 'rail'`;
- in the air off a rail (`airFromRail`) while the line continues (the last rail has `hopTo` and `game.s < hopTo + 8`): no more big-air dip in pop gaps;
- on the approach: a rail starts within 1.6 s and its start is within 4 m of the rider's `u` (the rider is lined up for it).

Targets at `lineBlend = 1` (start values from the mock; tune to the pass ranges in section 7):

| Value | Today on a rail | New |
|---|---|---|
| Back | 6.0 m | 8.2 m (+ `speedRatio x 1.0`) |
| Up | 2.25 m | 3.6 m, and slope-aware: `up = clamp(1.6 + back x (0.07 - grade), 3.2, 5.0)` with `grade` = the deck's slope over the next 40 m (negative downhill) |
| Side | 0 | 1.8 m to the outside of the run (`sign(u)`, +1 when `abs(u) < 2`), chosen when the blend starts and held for the whole line |
| Aim | 30 m ahead on the track centre mix | the point on the jib line 0.9 s ahead (on the next segment once the current one ends, on the pro segment once it is picked), 0.4 m above the rail |
| FOV | speed-based | +3 degrees |
| Roll | `-steerSmooth x 0.085` | `-steerSmooth x 0.03` (the stick is a stance now, not a carve) |

Also:

- The big-air branch is skipped while `lineBlend > 0.5`.
- `_minClearanceY` still applies. The side offset is reduced toward 0 if the camera would leave the run (`abs(camU) > TRACK.halfWidth - 1`).
- The existing look smoothing (`dt x 10`, `dt x 8.5`) stays, so the swing in is about 0.3 s.
- Every boss, flight and wingsuit path is untouched: `lineBlend` is forced to 0 when `game.fl`, `bossBlend > 0`, `bossReveal > 0.2` or the vehicle is the wing.

A milder version of the same lift for the approach to kickers (rule 9 for jumps) is worth doing later, but is not in this plan.

### 3.10 Telegraphs

At 60 m/s the rail itself cannot be read 2 s out, so the read-out is layered by distance.

| When | Telegraph | Detail |
|---|---|---|
| 2.5 s out and all through the line | **Line strip** (HUD) | Top centre, directly under the biome banner, 240 x 20 px at 844x390. Segments are bars drawn to length (1 px = 1.5 m), gaps are gaps, the last 0.30 s of each bar is gold, a split is a second magenta bar above, a step-down is a chevron, and the first feature after the line is an icon at the right end (kicker, box, pipe, calm). A rider dot moves along it; bars passed turn green (perfect), white (good) or grey (auto). It hides 1 s after the line |
| 2 s out | **Line arch** (exists) + **segment beacons** | Every segment start gets a pair of 4.5 m light posts with a chevron head (14 px at 2 s, 28 px at 1 s). Cyan main, magenta pro. The arch stays on the line's first segment |
| 1 s out | **Pop hoop** + **gold tube** | A gold half-hoop 3.2 m tall at every segment end; the tube's last pop-zone metres use a gold emissive material that pulses while the rider is on that segment |
| Under 0.5 s | **Gap chevrons** | The existing lead-in strip (`railLeadStrip`), also laid through each pop gap, pointing at the next segment (and one angled at the pro segment) |
| On the rail | **Trick stack** | Stance name with its bank ring, pop grade and line bonus go to the label above the rider (`apx-trick-count`), not to toast pills. Toast pills for rail events are off while `lineBlend > 0.5`, which clears the horizon on the right |

Colour by lane already exists per feature (`feat.color`); the strip and beacons use cyan for the line you are on, magenta for pro, gold for pop. The other lane is not drawn on the strip.

## 4. Exact code changes

New flag: `jib` (1 or 2). `src/main.js` reads `?jib=2` next to the other flags and passes `opts.jib`; `ApexGame` stores `this.jib = opts.jib === 2 ? 2 : 1`. Everything below is behind `this.jib === 2` (sim) or `game.jib === 2` (render, HUD). With `jib=1` nothing changes.

### `src/sim/constants.js`

- Add `export const JIB = { popZoneT: 0.30, popZoneMinM: 12, perfectT: 0.15, lateT: 0.08, bankT: 0.35, leanOn: 0.4, leanOff: 0.3, pressOn: -0.45, slideMul: 1.25, pressMul: 1.5, repeatMul: 0.25, linkEntry: 100, speedPerfect: 3, speedGood: 1.5, lineSpeed: 4, proOffset: 3.6, proSnap: 2.4, proMul: 1.5, intentT: 0.15, hopMul: 0.8 }`.
- `SCORING`: add `railPopPerfect: 450`, `railPopGood: 200`, `lineClean: 400`, `linePerfect: 800`, `railTransfer: 500`, `spinOn: 0` (paid through `per180`). Keep `switchUpMax` for `jib=1`.

### `src/sim/tricks.js`

- Add `GRIND_STANCES = { board: { base, left, right, press, pressSwitch }, ski: {...}, bike: {...}, wing: { base, left, right } }` with the names in 3.7. `GRIND_NAMES` stays for `jib=1`.

### `src/sim/rails.js`

- Add shape `merge` to `RAIL_SHAPES`: `railU = feat.u + (feat.merge || 0) * (1 - smooth(t))` (starts `merge` metres off the line, ends on it). `railH` default.
- Export `popZoneStart(feat, speed)` = `feat.sEnd - Math.max(JIB.popZoneMinM, JIB.popZoneT * speed)` clamped to the segment's second half, so sim, bots, renderer and HUD agree.

### `src/sim/game.js`

- State (constructor and the reset near line 3829): `railStance`, `railStanceT`, `railBanked` (Set, per line), `railLine` `{ chainId, segs, pops: [], broken }`, `railIntent` (-1, 0, 1), `railIntentT`, `railPopGrade`.
- Line 583 block: with `jib === 2` a tap is a pop on a rail too: `if (input.tapPressed && (!v2 || mode === 'ground' || mode === 'pipe' || (this.jib === 2 && mode === 'rail'))) jumpPressed = true;`.
- `_enterRail(feat)`: keep the lock-on. With `jib === 2`: start or continue `railLine` (same `chainId` continues; a different one, or a single, starts a new line and clears `railBanked`); entry pays 250 on a line's first segment and `JIB.linkEntry` with no multiplier on links; re-entering the rail you just hopped off pays nothing; stance carries over (or is set from landed spin, 3.6); if `feat.pro`, pay `railTransfer`. Emit `railStart` with `{ name, feature, line: { idx, n }, pro }`.
- `_stepRail(dt, ds, steer, input)` (pitch must be passed in from the dispatch at line 780): with `jib === 2`
  - stance from `steer` / `pitch` with hysteresis; `railStanceT` counts; at `JIB.bankT` call new `_bankStance()` (pay, FreshTracker, emit `railSwitch` with `{ name, count, fresh, repeat }`);
  - per-metre points use the stance factor and `feat.pro ? JIB.proMul : 1`;
  - pop: if `popBufferT > 0` and `s >= popZoneStart` grade it (PERFECT when `(sEnd - s) / speed <= JIB.perfectT`) and call new `_railPop(grade)`; if `popBufferT > 0` and the zone starts within `PHYSICS.popBuffer` seconds, hold the buffer; otherwise (phase 4) a hop;
  - at `s >= feat.sEnd`: `_railPop('auto')`.
  - the `grabPressed` cycle stays as the keyboard fallback: it sets the next unbanked stance as if held for `bankT`.
- New `_railPop(grade)`: record the grade in `railLine.pops`; pay per 3.3; set `railIntent = Math.abs(steer) >= JIB.leanOn ? Math.sign(steer) : 0` and `railIntentT = JIB.intentT`; launch with `feat.exitVy` when the segment has `hopTo` (link or step-down), otherwise by grade; `_launchAir(vy, grade === 'perfect', label, true)`; emit `railPop` `{ grade, feature, last }` and the existing `railEnd`. If it is the line's last segment, call `_finishRailLine()`.
- New `_finishRailLine()`: line bonus per 3.3, emit `railLine` `{ grade: 'perfect' | 'clean' | null, segs }`.
- Air step, first 0.08 s after an AUTO exit: a pop input upgrades it to GOOD (pay the difference, set the intent).
- Air magnet (line 2221): with `jib === 2`
  - `if (feat.pro && (this.vehicle === 'wing' || Math.sign(railU - this.u) !== this.railIntent)) continue;`
  - when `railIntent !== 0` and a pro segment on that side is in range, skip the main link for this hop;
  - pro `snapWidth` = `JIB.proSnap`;
  - while `railIntentT > 0`, a late lean sets `railIntent`;
  - landing on snow with `railLine` open and the line's next segment already passed: `railLine.broken = true`, close it without a bonus.
- Spin-on: in the magnet's `_enterRail` path, read `accumSpinDeg` before the award; 150 degrees or more names the entry and sets the stance / switch flag.
- `isRailSpinOut` (line 2896): also true for `ski` when `jib === 2`; the label uses the landed amount.
- Lean-and-pop spin (3.6): in `_launchAir` when `fromRail && this.jib === 2 && railIntent !== 0` and no pro segment is the target, pre-commit a spin through `airTrick` only if the predicted air fits one unit.
- `getHudState` (near line 4028): add `jib: { line, segIdx, stance, bankK, zoneK, lastGrade }` for the HUD.
- New pure helper `jibAhead(course, s, u, speed)` in a new file `src/sim/jibLine.js` (shared by HUD, camera, bots, preview): returns the next line the rider is on or lined up for within 2.5 s: `{ chainId, segs: [{ s, sEnd, popS, pro, stepDown, uStart }], next: { type, s } }`.

### `src/sim/planner.js` and `src/sim/grammar.js`

- `PACING.jib`: add `proChance: 0.5`, `proExtraT: [0.2, 0.3]`.
- `jibChain(...)`: after the segments are built, for a line with `n === 3` (and not `rest.flow`, not inside a boss meter run), with `proChance`, pick link `i` in `1..n-1` and push one extra feature: `type: 'rail'`, `shape: 'merge'`, `merge: side * JIB.proOffset`, `u` = that link's exit `u` adjusted so `railU(f, 1)` equals the main link's `railU(link, 1)`, `s` = the link's `s`, `length` = link length + `proExtraT x vp` capped so `sEnd` stays 1.5 m short of the next segment's start (or the line's `lineEnd`), `height` = link height + 0.3, `pro: true`, same `chainId`, `chainIdx: i`, `proOf: link.id`, `exitVy` / `hopTo` copied from the main link when it has them. Side: toward the middle when `abs(u) > 5`, otherwise random; flip it if `abs(u + merge) > 11.5`.
- Shards: 3 over the pro segment through the existing shard placement helper.
- The course streamer and `tests/course-pacing.test.mjs` filters that walk a chain by `chainIdx` must skip `pro` features.

### `src/render/camera.js`

- In `update`, after the mode branches (line 191): compute `lineBlend` (3.9) using `jibAhead`; blend `targetBack`, `targetUp`, the new `targetSide`, `lookAhead` and the look target; skip the `isBigAir` branch while `lineBlend > 0.5`.
- `targetOffX = -xSlope * targetBack * 0.62 + lateralLead + lineBlend * side * 1.8`.
- Look target: replace `aheadCenterX + game.u * 0.6` and the slope-drop `targetLookY` with the world point of the line 0.9 s ahead, weighted by `lineBlend`.
- Constructor / `snap`: reset `lineBlend`, `lineSide`.

### `src/render/world.js` (legacy renderer, what the owner plays) and `src/render/next/course/features.js` `buildRail`

- Beacons at every segment start (two posts + chevron head; shared geometry and one cyan and one magenta material in `this.geos` / shared mats).
- Pop hoop at every segment end; the tube built in two pieces: cyan to `popZoneStart` at pace speed, gold after it (`railGoldMat`, emissive). Pulse the gold material of the active segment from `world.update(game)`.
- Gap chevrons: the existing `railLeadStrip` laid at each `hopTo` gap; drop the `chainIdx > 0` skip when `jib === 2`.
- Pro segment: magenta tube material, shards above.
- Budget: at most 6 extra meshes per segment, instanced or shared geometry; keep `tests/perf.test.mjs` and `low-tier.test.mjs` green (skip hoops and gap chevrons on the low tier).

### `src/render/anim/riderAnimator.js`, `src/render/rider.js`

- `set.rail[...]` lookups get the new names (board: exact clips; ski and bike: default clip plus the procedural yaw / roll / pitch in 3.7, blended at 10/s).
- `railSwitch` no longer replays `railEnter` on every bank (it did for the tap); play a 0.12 s additive "snap" instead.
- `railPop` with grade perfect: the existing pop clip plus a small extra crouch-extend.

### `src/ui/hud.js`, `style.css`

- New `apx-jib-strip` element under `.apx-top-center`, drawn on a 240 x 20 canvas (2x backing) from `jibAhead` and `getHudState().jib`. Hidden when there is no line within 2.5 s.
- Combo panel label ("RAIL & GRAB +35%") shows the stance while on a rail.

### `src/main.js`

- `handleEvents`: `railStart` / `railSwitch` no longer call `hud.showToast` when `jib === 2`; they, `railPop` and `railLine` drive `setTrickReadout` (stack of up to 3 lines above the rider) with haptics (`src/fx/haptics.js`: light tick on bank, medium on PERFECT) and audio (`audio.playPop(true)` on PERFECT, a rising note per perfect in a line).
- One-time coach toast the first time a line strip appears: "LEAN TO STYLE · TAP GOLD TO POP".

### `src/input/controls.js`

- No gesture changes. Only the comments at lines 354 and 368 ("switch-up on a rail") are updated. `tests/touchGestures.test.mjs` should not need changes.

### `src/preview/racingLine.js`, `src/preview/markers.js`

- The design rider ignores `pro` features (filter at line 114); markers draw pro segments in magenta and pop zones in gold.

## 5. Bots

- The 63 rivals are moved by `src/sim/bots/brain.js` (and the in-sim loop at `game.js` 3404): they follow the rail line and hop gaps kinematically, and their income comes from the `KICKS` table.
- `KICKS.rail`: add `speed: 1.5` and raise `boost` 0.14 to 0.16, applied per segment scaled by the bot's skill (a bot at skill 1.0 "perfect pops" 70% of segments, at 0.5 30%), so a rail line is worth the same to a bot as to a decent player. Check with `tests/bots.test.mjs`.
- Both rail-follow loops (`brain.js` line 614 and 621, `game.js` 3406) skip `feat.pro` unless `r.proLine === feat.id`; a bot with skill of 0.8 or more takes a pro segment with 35% chance (set `r.proLine` when it passes the split, steer `r.u` to the pro line). This also shows the player that the magenta rail is rideable.
- Bot stance for animation: pick a stance per segment from a seeded hash of `r.id` and the segment id, so rivals do not all 50-50.

## 6. Tests

New `tests/jib.test.mjs` (node, deterministic, built like `tests/sim.test.mjs` with a hand-made course):

1. `jib=1`: a scripted rail ride gives the same score and events as today (golden).
2. Passive ride of a 3-segment line with `jib=2`: every segment entered in order, no input, no wipeout, exit speed at least entry speed.
3. Pop grades: a pop at 0.10 s to the end is PERFECT, at 0.25 s GOOD, at 0.05 s after the end GOOD, at 0.5 s to the end is not graded. A pop buffered 0.15 s before the zone fires as GOOD at the zone start.
4. All-perfect line: emits `railLine` perfect, exit speed at least passive exit speed + 9 m/s, never over `PHYSICS.maxSpeed`.
5. Stances: holding left 0.4 s banks one switch-up; 0.2 s banks none; the same stance again in the line pays 25%; four different stances pay four full switch-ups; a tap no longer emits `railSwitch`; `grabPressed` still cycles.
6. Split: with a neutral stick the rider lands on the main link in 100 of 100 seeds; with the stick toward the pro side at the pop the rider lands on the pro segment and then on the line's next segment without steering; a lean the wrong way lands on the main link.
7. Pro miss: starting 3 m off, the rider lands on snow, no wipeout, no line bonus.
8. Lean-and-pop never produces a `landSketchy` or a wipeout across 200 seeded hops.
9. Scoring bands of 3.8: passive / skilled ratio 0.35-0.50.
10. Same-rail re-entry pays no entry points.

Extend:

- `tests/course-pacing.test.mjs`: pro segments end on the main line (`railU(pro, 1)` within 0.01 m of the link's exit), start `JIB.proOffset` away, stay inside +/-11.5 m, never overlap the next segment; share of 3-segment lines with a split 35-65%; existing chain tests skip `pro`.
- `tests/bots.test.mjs`: fairness bands unchanged with the new `KICKS.rail`.
- New camera test (like `tests/flight-cam.test.mjs`, pure math with a stub terrain): at `lineBlend = 1` on a 26% slope, the line points 0.3 s to 2.0 s ahead project outside the rider box; the rider's board projects at 68-80% of screen height; the camera never goes under `_minClearanceY`; `lineBlend` is 0 during flight and boss air.
- `tests/touchGestures.test.mjs`: a tap on a rail yields `tapPressed`, and the sim (jib=2) turns it into a pop.

## 7. In-game verification checklist (pass ranges)

Run `NODE_PATH=$(npm root -g) node /mnt/project-files/course-pacing/scripts/jib-probe.cjs "http://127.0.0.1:4173/?anim=2&air=2&handling=2&balance=2&boss=1&jib=2" 200 OUTDIR` then `node jib-probe-report.cjs OUTDIR`. (The probe's `&proto=1` switch is the camera mock; do not use it once the real camera is in.)

| Check | Today | Pass |
|---|---|---|
| On a rail: next segment behind the rider | 71% of ticks | 10% or less |
| On a rail: feature after the line (under 3 s) clear | 0% | 85% or more |
| Lined-up approach, 0.2-1.5 s out: rail start clear | 28-33% | 90% or more |
| Rail ahead rises above the helmet | 0% | 95% or more of grind ticks |
| Rider height on a rail | 26% of screen | 15-20% |
| Board position on a rail | 72% down, centre | 68-80% down; 40-46% or 54-60% across |
| Camera height change across a pop gap | drops about 1 m and returns | under 0.25 m |
| Line strip on screen before the line's first segment | none | 2.3 s or more, 100% of lines |
| Segment beacon height on screen at 2.0 s | none (arch 14 px on first segment only) | 12 px or more, every segment |
| Passive ride of 30 lines | all segments caught | all segments caught, 0 wipeouts |
| Scripted "perfect" bot (pops at 0.08 s to the end, changes stance every 0.45 s) | n/a | PERFECT LINE on 90% or more of lines; exit speed +9 to +14 m/s over passive |
| Rail share of the clock (probe p2 time share) | 10-24% band in `course-pacing.test` | still inside the band |
| Frame time on the low tier with beacons, hoops and strip | baseline | within +0.3 ms |

By hand on a phone (owner):

1. First jib line, thumbs off: you ride the whole line; the strip shows grey bars.
2. Tap in the gold: "PERFECT POP" appears above the rider within one frame of the pop; three in a row gives PERFECT LINE and a visible speed kick.
3. Drag left, hold: the board turns to a boardslide and the ring fills in about a third of a second.
4. At a magenta split, lean toward it and tap in the gold: you land on the magenta rail and come back onto the line.
5. At every moment on a rail you can point at the next segment on the screen.
6. Nothing about a kicker, the boss run-in or the flight looks different.

## 8. Risks

| Risk | Mitigation |
|---|---|
| Tap = pop breaks the habit "tap = switch-up" | Coach toast; taps outside the zone are harmless until phase 4 (buffered or ignored); decision D1 |
| Perfect window too tight at 60-90 m/s with touch latency | Window is time-based (0.15 s), plus a 0.08 s late grace and the pre-zone buffer. Tune on device with `?inputdebug=1` |
| Extra speed from perfect lines breaks designed jump bands after a jib (the chained jib sits before the next table) | Speed gain is capped per line (+13 m/s) and is the same order as a clean landing kick (3.5) x 3; verify with `tests/course.test.mjs` "band top + 8" cases; if a table after a jib overshoots, bank the line speed as boost instead |
| Higher, offset camera loses the sense of speed | FOV +3 and the existing speed FOV stay; back is only +2.2 m. Compare `M2` with `02`. If it feels slow, drop `up` to 3.2 and keep the side offset (the side offset does most of the work) |
| Side offset swings the view on entry and exit | One side per line, chosen at blend start; 0.3 s ease; no flip mid-line |
| Camera offset clips fences or the fork wall on outside lines | Clamp to the run width; fall back to the inside when `abs(u) > 10` |
| Pro segments confuse bots or the previewer | Both skip `pro` by default; tests in section 6 |
| Stance thresholds fight the camera roll / carve-out on exit | Stick state is not carried into ground carving for 0.1 s after a rail (apply it next to `_syncHeadingFromVu`, which already runs when a rail ends) |
| HUD strip adds clutter on a 390 px tall screen | 20 px tall, replaces 2-3 toast pills during the line: net less on screen |
| Ski and bike stances look weak with one clip each | Procedural offsets first; real clips are a follow-up art task, not a blocker |

## 9. Build order (smallest fun win first)

**Phase 1: see it and pop it (1 PR, the smallest change that answers both complaints).**
`jib` flag; hop off anytime (3.2a); camera `lineBlend` (3.9); pop zones with grades, speed and line bonus (3.3); tap = pop on rails; gold tube end + hoop; trick readout for pop grades; no pop-gap camera dip. Tests 1-4, camera test, probe checks for the camera rows. Rails stop being a wait (there is a beat to hit) and you can see the line.

**Phase 2: lean to style + the line strip.**
Stances with bank ring (3.4), per-vehicle names and poses (3.7), rail events moved off the toast pills, HUD line strip, segment beacons, gap chevrons, spin-on / spin-out naming, bot `KICKS.rail`. Tests 5, 9, 10.

**Phase 3: splits.**
`merge` shape, planner pro segments, intent magnet, magenta art, strip fork, bots taking pro lines, preview. Tests 6, 7 and the course-pacing additions.

**Phase 4: extras, each optional.**
Hop and 180 hop on the rail; lean-and-pop auto 180 (test 8); press "overcook" push-your-luck (decision D2); the same camera lift on kicker approaches; real ski and bike rail clips.

## 10. Owner decisions

Owner, 3 Dec: "the plan sounds okay", so the recommendations below are accepted (D1 a, D2 a, D3 a, D4 leave speed), plus hop off anytime (3.2a).


| # | Decision | Options | Recommendation |
|---|---|---|---|
| D1 | What a tap does on a rail | (a) Tap = pop, lean = style (this plan). (b) Keep tap = switch-up, pop only by flick up | **(a)**. It matches the ground (tap = ollie), leaves the tap for the one timed input, and makes style a held, visible choice instead of a blind tap |
| D2 | A balance meter / falling off rails | (a) None: nothing lost by doing nothing. (b) Light version later: holding press past about 1.1 s slips you off (no wipeout, line broken) | **(a) now**, try (b) in phase 4. Segments are 0.7-1.2 s at 60 m/s and the thumb is already busy; a wobble meter would be read as punishment in a racer |
| D3 | How far the camera moves | (a) Up + back + 1.8 m to the side (mock M1-M3). (b) Up + back only, staying centred (needs about 4.8 m up, a steeper look-down) | **(a)**. It clears the line with a lower camera and looks like Shredders' rail framing. Look at `jib-mock/M2` against `jib-before/02` |
| D4 | Rail speed | Rails run at about 60 m/s (Shredders: about 10). Slower rails would make them readable without markers but change PR #42's pacing | **Leave speed alone**; fix readability with the camera, beacons and the strip. Revisit only if phase 1 still feels too fast to time |

## Build notes (phase 1)

Built: `jib` flag (`?jib=2`, remembered as `apexdrop_jib`; `?jib=1` off; `VITE_JIB_DEFAULT=2` makes a test build default it on), hop off anytime (3.2a), pop zones with grades, speed and line bonus (3.3), tap = pop on a rail, the rail camera `lineBlend` (3.9, no pop-gap dip), the gold pop-zone tube and gold hoop (legacy renderer `world.js`), pop grades and line bonus in the readout above the rider. Tests: `tests/jib.test.mjs` (tests 1-4 and the 3.2a hop-off tests; test 1 compares a scripted jib=1 ride with a golden recorded from the code before this change, `tests/golden/jib1-rail.json`) and `tests/jib-cam.test.mjs` (camera test). Phases 2-4 are not built: rail toasts (`railStart`, `railSwitch`) are unchanged, no line strip, beacons, stances, splits, bots.

Where the plan was changed, and why:

| Plan | Built | Why |
|---|---|---|
| A pop within `PHYSICS.popBuffer` (0.22 s) before the zone waits for it | `JIB.popHoldT` 0.10 s | 0.30 s zone + 0.22 s hold covered 0.52 s, so on a 0.7 s segment a tap could hop off only in its first 0.18 s, and the plan's own test 3 ("a pop at 0.5 s to the end is not graded") contradicted it. Test 3's buffered case presses 0.08 s before the zone |
| Tap hop-off is a straight ollie | ollie plus 5 m/s sideways (`JIB.bailTapV`), toward the stick, or toward the middle of the run with the stick at rest | A straight ollie comes down on the rail line, through the rail. The rider lands about 2.2 m beside the line |
| Side hop: 7 m/s sideways | 7 m/s, held 0.3 s against the air steering (`JIB.bailVuT`), same for the tap hop | Air steering pulls `vu` to the stick within about 0.15 s, so a one-off kick moved the rider under 1 m |
| Magnet off for 0.6 s | No rail catches the rider for 0.6 s, and the line just left never does (to its last segment) | With 0.6 s only, the magnet or the ground lock-on put the rider back on the next segment |
| Side hop: full drag held 0.12 s | Also needs the stick to have been under 0.85 once on that rail | A full drag held while lining up would otherwise bail 0.12 s after lock-on |
| Pop speed +3 / +1.5 / line +4 | Same, capped at 13 m/s per line, and held as top speed to the line's end | With balance v2 rails pull speed to the pace with ground drag (8.5 m/s²), so each +3 was gone before the next pop |
| Test 2: passive exit speed at least entry speed | at least entry speed minus 1.5 m/s | The rail settles the run-in speed to the pace (jib=1 does the same) |
| "Last segment of a line" | a segment with no `hopTo` (singles, the step-down box; a step-down kicker's segment keeps its `exitVy`) | |
| Late pop (0.08 s after the end) | a tap or jump in that window, in the air | v2 taps do nothing in the air otherwise |
| Camera: side 1.8, up `1.6 + back x (0.07 - grade)` in 3.2-5.0, aim 0.4 m over the line | side 2.6, up `2.4 + back x (0.07 - grade)` in 3.2-6.0, aim 5 m over the line, approach blend from 2.3 s (plan 1.6) | With the plan values (camera test, 12 lines): 28% of the line 0.3-2 s ahead was behind the rider, the board sat at 63% of screen height, and the line's start was clear only 70% of ticks 1-1.5 s out. A higher camera also keeps the fall line beyond the line above the helmet on 26% slopes. Tunables are in `LINE_CAM` (`src/render/camera.js`) |
| Camera through a pop gap | follows the line's height (rail exit to next start), also when the pop leaves before the end | |
| "Rail ahead rises above the helmet" | measured as the share of the rail ahead (rider to segment end) outside the rider's screen box | The side camera puts the rail beside the rider rather than over the helmet |

Not done or not verified:

- The gold tube is drawn for the biome's pace speed; the sim's zone uses the current speed (rails run 56-90 m/s, pace 56-70), so at high speed the real zone starts a little before the gold.
- The gold material is shared: every visible gold piece pulses while grinding, not only the active segment's.
- `?gfx=next` (`src/render/next/course/features.js`) has no gold or hoop yet. Frame time on the low tier was not measured (the legacy renderer has no tier; hoops are one shared geometry, the gold is one extra tube per segment).
- Canyon (bike) had no multi-segment line on the probe route, so hop-offs were checked on board and ski only.

In-game check (`?anim=2&handling=2&balance=2&boss=1&jib=2`, 300 s per run, probe `jib-probe2.cjs` / `jib-probe2-report.cjs` and shots `jib-shots.cjs` in `/mnt/project-files/course-pacing/scripts/`, screenshots in `jib-after/`):

| Check | Pass | Passive run | Perfect-popper run |
|---|---|---|---|
| On a rail: next segment behind the rider | 10% or less | 0% | 0% |
| On a rail: feature after the line (under 3 s) clear | 85% or more | 100% | 76% (24% behind terrain, 0% behind the rider) |
| Line start clear 0.2-1.5 s out | 90% or more | 73-86% | 85-97% |
| Rail ahead outside the rider box (median share of points) | (replaces "above the helmet") | 92% | 92% |
| Rider height on a rail | 15-20% | 15% | 15% |
| Board on a rail | 68-80% down; 40-46 or 54-60% across | 70%; 44-56% (by side) | 70%; 43% |
| Camera height change across a pop gap (minus the line's own height change) | under 0.25 m | 0.00 m (8 gaps) | median 0.01 m, one gap 0.49 m (of 5) |
| Pops / lines | PERFECT LINE on 90% or more | 24 AUTO, no bonus | 19/19 PERFECT pops, 13/14 PERFECT LINE |
| Exit speed over passive (sim, same lines, `tests/jib.test.mjs` riders) | +9 to +14 | | 3 segments +13 (11 lines); 2 segments median +10 (17 lines, min +7); singles +7 |
| Wipeouts | 0 | 0 (one in an earlier passive run, cause not logged; 0 in 5 later runs) | 0 |

Hop off (7 tap + 7 side drag, first and second segments, Alpine board and Sunset ski): every one left the rail on the tick, none was caught by a rail within 0.6 s or re-attached to the line, 0 wipeouts. Tap hops landed 2.2 m from the line (one on the last segment landed past its end), side hops 2.7-3.1 m. Canyon had no multi-segment line on the route.
