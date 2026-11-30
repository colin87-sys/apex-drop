# APEX DROP: balancing the four vehicles and the APEX meter

Status: measured, prototyped behind `?balance=2` (off by default), waiting on the decisions in section 6.

## 1. How this was measured

`tools/balance/style-sim.mjs` drives the real headless game through full 2-minute races. Every race has 32 riders, finish-line mode with bots v2, handling v2 and air tricks v2. A scripted "skilled" rider steers into the things each vehicle is built for:

- Board: rails, pipes and butter pads.
- Skis: slalom gates.
- MTB: crates.
- Wingsuit: rings and sky events.

All vehicles hit kickers with a perfect pop and hold a spin plus grab. When nothing is close, the rider does its filler move: the board butters and spins, the skis carve or tuck, and the MTB wheelies. Nitro is used above 40%, and APEX when full. Scores are split by source and by the vehicle they were earned on. Full output, 8 seeds each, is in `results-v1.txt` (today) and `results-v2.txt` (prototype).

The plans compared:

| Plan | Vehicle choice |
|---|---|
| `cue` | Swap to the HUD's recommended vehicle |
| `zone` | The exclusive zone's vehicle, else the biome's best |
| `mono:X` | Vehicle X everywhere, wingsuit only over chasms |
| `+tuck` | Skis tuck instead of carving |
| `+holdski` | Hold APEX until you're on skis in the Super-G biome |
| `+noapex` | Never press APEX |

Caveat: this is a scripted rider, not a person. It never drops a combo on purpose, and its lines are better than most players'. The numbers are a skilled ceiling. They show what the systems reward, not what an average player sees.

## 2. What is true today, and which of your assumptions hold

**"Skis are OP: carve left-right to fill, then tuck and gun it."** Half right. Skis are the strongest vehicle, but neither carve flow nor tuck is the reason.

- Skiing everywhere is the **fastest way to finish the race** (114.8 s). That beats following the HUD cue (115.8 s) and riding the zone's vehicle (117.8 s).
- Tucking changes nothing: 114.6 s with tuck against 114.8 s with carving. Carve flow is worth about 0.6 s and 15k base points a race.
- The real cause is raw speed:
  - On snow the ski cruises **34% faster than the board** (63.7 against 47.5 m/s).
  - **Nitro ignores terrain.** Boosted top speed is a flat number per vehicle: ski 78, bike 76, board 65, wingsuit 84. Nitro is on about 83% of the time, so skis on dirt are as fast as the MTB.
- Skis also out-trick the board. On the same jump the ski spins a 720 and the board a 540, because the ski spins faster (630 against 510 deg/s). The board's grab bonus only just evens out the points.

**"The board is situational, so does it fill quickly enough?"** It's worse than situational. The board is the weakest vehicle at both goals:

- Board everywhere finishes 7 s behind skis everywhere. Without APEX it's 15 s behind, in **16th place**.
- It doesn't make that up in points. Its base points per second were the lowest of the ground vehicles (2,567 a second against the ski's 4,811).

**"MTB: crates paying double doesn't functionally do anything."** Partly right.

- Crates are real points. They're the MTB's second-biggest source (about 16k base a race, 34 crates).
- The MTB is the only vehicle that goes through smash lanes without Nitro.
- But the MTB doesn't need its own terrain to win. Off dirt it's carried by flat Nitro speed, like the skis.

**"Wingsuit thermal lift and skim points: what's the point?"** You're right, they're nearly worthless.

- Skim points (PROX HEAT) earned under 1,000 base points a race. The skim height band is above solid ground, and the wingsuit is mostly flown over chasms.
- Thermal lift is a height-and-speed rescue. A "free thermal" APEX perk would do very little.

**"Is the end game winning or points?"** Today it's only winning, for three reasons:

1. **APEX is nearly always on.** It fills about 9 times a race, first at 3 s. Riding earns 32 to 34 full meters a race. APEX burns for 9.5 s, so it's active about 73% of the race. Every vehicle gets ×2 score, unlimited Nitro, +14 m/s, smash-everything and forgiving landings, which wipes out the differences between vehicles.
2. **Combos never end, and the multiplier hits ×30.** The skilled rider banked zero combos all race (only wipeouts end one). Scores reach 5 to 20 million, while the medal thresholds are 25k to 120k.
3. **Style Drop Points max out in seconds.** `stylePts = min(60, score / 1500)` caps at 90,000 points, and every plan passed that within 2 to 9 s of the start. Placement (up to 100) decides everything.

**"Is the meter the APEX meter? One meter or two?"** It should be the APEX meter, and only that. One meter is right: two meters with vehicle swaps would be too much to read at speed. Today the meter fills from everything, on any vehicle, about 12 times too fast.

**"Would people wait for ski terrain and bomb it?"** Measured both ways:

- Today, holding APEX for the Super-G costs about 4 s, because the meter sits full while you wait.
- In the prototype (section 3) it changes nothing: 115.2 s holding against 115.1 s firing straight away. The perks are worth about the same on each vehicle's home terrain, and a home biome is never more than about 30 s away.

## 3. The prototype (`?balance=2`)

Everything is in `BALANCE_V2` in `src/sim/constants.js` and `src/sim/balance.js`. It applies to the player and the bots, through the shared pace formula and the bots' meter. With the toggle off, v1 is unchanged (determinism hash identical).

1. **Terrain belongs to its vehicle.** Synergy is keyed by biome instead of surface:
   - Alpine park: board 1.2, ski 1.0.
   - Canyon: as today.
   - Chasm: wingsuit 1.26, ski 1.1.
   - Super-G: ski 1.18, board 1.0.

   Each biome now has exactly one fastest vehicle, and it's the one the biome is built for.
2. **Nitro adds speed on top of terrain speed.** Instead of a flat top speed per vehicle, Nitro adds `boostTop − baseTop` (about 21 to 24 m/s) to your terrain cruise, so the wrong vehicle on Nitro stays slower. On dirt with Nitro, skis do 64 m/s and the MTB 88.
3. **Board speed and spin.** The board cruises at 48 (was 44) and boosts to 72 (was 65), and its spin rate is 630 (was 510). The ski's spin drops to 520. On the same jump, the board now spins the bigger trick.
4. **One APEX meter, filled about twice a race.** Fill is ×0.1 of today's rate, and ×0.5 of that on a vehicle that doesn't suit the biome. A skilled racer fills it twice, first at about 38 s. Riding off-terrain, the first fill comes at about 55 s.
5. **APEX takes on the flavour of your vehicle.** The core is unchanged: ×2 score, free Nitro, +14 m/s and forgiving landings. On top of that, **your current vehicle's signature moves pay ×3, and each one adds 0.6 s to the burn, up to +5 s.** The perk follows the vehicle you're on, so swapping mid-APEX still works.

   | Vehicle | APEX name | Signature moves |
   |---|---|---|
   | Board | FLOW STATE | Rails, air tricks, butters, pipe stars |
   | Skis | RHYTHM | Slalom gates, carve slingshots, perfect pops |
   | MTB | RAMPAGE | Crate smashes, pumps and whips, wheelies |
   | Wingsuit | HEAT | Rings, sky events, flares, skims |

6. **The bottom-left card explains itself.** When nothing is active it shows the vehicle's signature moves ("RAILS · TRICKS · BUTTERS") and whether you're filling APEX at full rate here ("APEX FILL", or "APEX ½" off-terrain). The APEX toast names the perk, and swapping during APEX toasts the new one.

## 4. Results: today against the prototype

8 seeds. Times are finish times in seconds, and APEX is fills per race.

| Plan | Today: place / time | Prototype: place / time | Today: APEX (first at) | Prototype: APEX (first at) |
|---|---|---|---|---|
| Follow HUD cue | 1.0 / 115.8 | 1.6 / **115.1** | 9.1 (3 s) | 2.0 (38 s) |
| Zone vehicle | 1.0 / 117.8 | 1.4 / **115.0** | 9.0 (6 s) | 2.0 (37 s) |
| Skis everywhere | 1.0 / **114.8** | 6.3 / 118.5 | 9.0 (3 s) | 2.0 (56 s) |
| Skis + tuck | 1.0 / 114.6 | 6.6 / 118.5 | 8.9 | 1.5 |
| Board everywhere | 2.3 / 122.1 | 10.1 / 122.7 | 9.0 | 1.9 |
| MTB everywhere | 1.0 / 115.2 | 12.4 / 124.9 | 9.0 | 1.4 |
| Cue, hold APEX for skis | 1.0 / 120.1 | 2.1 / 115.2 | 3.9 | 1.9 |
| Cue, no APEX | 2.6 / 122.0 | 2.9 / 116.2 | – | – |

- **Racing:** swapping to the right vehicle is now the fastest way down, about 3.4 s ahead of skiing everywhere. Each "one vehicle everywhere" plan loses on someone else's terrain. For example, through the canyon the MTB takes 29.2 s and skis take 31.0 s (today it's a tie, 28.7 against 28.9).
- **APEX** is now a moment rather than a permanent state. It's worth about 1 s a race in time (115.1 against 116.2 s without it) and about 2.5× the score.
- **Points per second on each vehicle** (base points, following the cue):

  | Vehicle | Today | Prototype |
  |---|---|---|
  | Board | 6,393 | **4,355** (now the clear points vehicle) |
  | MTB | 5,750 | 3,806 |
  | Skis | 6,043 | 3,240 (the speed vehicle) |
  | Wingsuit | 3,553 | 2,034 |

## 5. Known side effects and open items

- **Bots got relatively stronger.** The player's lead in a win dropped from about 5 s to about 0.5 s, because APEX was the player's main edge. The Rider Rating difficulty system (plans/bots-and-progression) should be re-calibrated with balance v2 on. Bots already use the same meter rate.
- **The wingsuit is still the lowest scorer.** It's mandatory over chasms, so this doesn't distort vehicle choice. Skims are still nearly worthless: the skim band should count height above the chasm floor or walls, or skim targets should be added in the corridor.
- **Carve flow and tuck** didn't need nerfs once speed was fixed. Leave them.
- The scripted rider can't judge feel. Playtest the board's new speed and spin first.

## 6. Decisions for you

| # | Question | Options | Recommendation |
|---|---|---|---|
| B1 | Ship the speed, meter and perk changes? | As prototyped / tune first / no | **Playtest on the preview with `?balance=2`, then make it the default** |
| B2 | Fix score inflation (×30 multiplier, combos that never end)? | Cap the multiplier at ×10 and grow it only from signature moves / leave it | **Cap at ×10** (measure after) |
| B3 | What should style be worth? | Rescale style Drop Points so 60 is a strong run, measured by the harness / rank style against the field / leave placement-only | **Rescale against a par score** after B2, so points are a real second goal next to winning |
