# Ride test: every feature and option

Every usable feature in the park was ridden: 378 of them, counting line features and alternatives, kickers, rails, walls,
quarters, spines, boxes and bonk targets. Each was ridden on its own approach from the line a player would leave.

| Tool | What it does | Time |
| --- | --- | --- |
| `node --test tests/rideall.test.mjs` | Rides every feature at the line's speed on the approach centre. Fails on any problem that is not on its known list. | ~30 s |
| `node tools/ride-all.mjs [--out dir]` | Runs the full matrix, about 4,200 rides: three speeds, on the line and 1.5 m to either side, and a tap in the gold zone, at the lip or a beat early. Writes `ride-all.md` and `ride-all.json`. | ~75 s |
| `npm run build && node tools/ride-touch.mjs [--lead s]` | Uses the built game in headless Chromium. On every kicker and rail it sends a real touch tap through the DevTools protocol, so the game's own gesture recogniser handles it. The autopilot steers. | ~4 min |

Speeds: each ride starts at the line's speed where the rider leaves the line, or at x0.75 or x1.25 of it. On the way
in, the speed rule pulls the speeds back together. The average arrival speeds are 53, 55 and 60 km/h, so the slow
and fast rides test only a narrow spread.

Every ride records:

- whether the rider reached the feature and launched from it
- air time, and where it landed and on what (snow, a rail, a box, its own run-up)
- the landing slope
- the rail's entry, exit and how the rider left it
- speed in and out
- anything that launched or grabbed the rider first
- crashes and respawns
- the time to the next hit after steering back to the line

## Fixed in the layout

All moves are small, and the flow, dense and conflict tests still pass.

- **Side kickers that landed flat** (1.2 s or more of air onto less than 12 degrees) or crashed:
  - BFF4, FLM5, FLM6, BCM3, BCM4, FKA5 (now M), LSA17, LSA10, LSA11, LSC3, LSC4, LSB3 and LSB4 now land on the face.
  - FKA2 no longer gets grabbed by BTA18 and BTB2 on the way in.
  - BTA17 and its lamp BTA20 moved 4 m clear of building BTD4.
- **PLB1, the bonk panel**, could not be hit from anywhere: the main line's PLR1 end hop passed 1.2 m from it, and a
  bonk needs 0.9 m. It is now in line with the rail (-4.5, 950), and the main and provingLeft lines bonk it.

## Still open in the layout (each needs a design call)

These are listed in `KNOWN` in `tests/rideall.test.mjs` with reasons:

- **Flat landings** on BFF1, BFB6, BFM1 to BFM3, BTA15, TPK2, LSA18, LSC5, LSB1, LSB2, YDQ2, PLA12. The bonk targets
  CRA14, BTB-1 and BTA20 need a pop, and the popped air lands flat. No move within 20 m along or 8 m across fixes these
  without breaking a neighbour, because they are pairs one behind another. BFF1 lands in BFF2's run-in. In the Array,
  LSC5 lands on the ramps behind it.
- **Over 5 s to the next hit:** WRM4, TRK2, YDR2 and YDD2, PLA17 (already pending in flow.test), LSA6. A further 23
  features take 4 to 5 s; this is reported only.
- **Slow exits:** CTK7a and its hoop, PLK5, CTR7.
- **Crashes:**
  - YDQ2's approach passes container YDD3c.
  - The rail BTR5 on the BTD5 roof is reached only by the roof gap, and the way there passes BTD3 and BTD4.
  - BTB2's return drops onto building BTD6.
  - Steering back from GDA1 and GDA2 cuts across containers D2 and D3.
- **Tight fields:** 1.5 m off the line, another feature takes the rider first on 85 features. The worst are BFB6,
  PLA1, LSB2, CTK7a and K2.

## For the simulation (not changed here: rider.js and its constants)

1. **A pop on a kicker's run-up launches from the run-up** and comes down on the same kicker ("ramp hop"). The player
   then rolls off the lip with no pop.
   - In the simulation: a tap 0.3 s before the lip did this on 99 of 197 kickers. A PERFECT POP in the first part of
     the gold zone did it on 18 (BFS1, YDK1, YDK2, CTK1, TRK1, LSK1 and others).
   - With real touches 0.25 s before the lip it happened on 22 kickers.
   - Suggested fix: buffer a ground pop near a kicker until the lip, or take the lip's vertical speed.
2. **The tap is read when the finger lifts.** A tap whose finger lifts at the lip (touch 80 ms before) is read in the
   air as a shifty on about a third of the kickers. Together with item 1, the window for a clean PERFECT POP is narrow.
   Suggested fix: pop on touch-down near a lip, or allow a ~0.1 s grace after it.
3. **A rail's gold zone can be shorter than a tap** at speed. The finger goes down in the zone, the rail ends, and the
   tap becomes a shifty in the air (about 20 rails, for example BFB4, BCB4, CTR4, PLR1).
4. **Getting on a rail needs 1.5 m accuracy** (`GRIND.HOP_ON_SIDE`). Riding 1.5 m off the line misses 55 of 118 rails
   on at least one side.
5. **Quarters and banks send the rider back at 6 m/s** (`RIDE.SPEED_MIN`): BTQ1, BTQ2, BTB1 to BTB3, CTQ1, TPQ1, PLA15,
   PLA20.
6. **Some kickers throw the rider before the gold zone ends:** WRD0, WRB2, FLB1, BTA2, PLU1, PLA22 (the knot's
   convexity lifts off early), so the ideal tap never happens on the ground.
