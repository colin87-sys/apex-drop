# APEX DROP: smarter bots and a reason to keep playing

Plan only. No game code changes in this PR. A later thread executes it.

Files in this folder:

- `PLAN.md`: this plan.
- `RESEARCH.md`: sources, each marked READ, THIN, FAILED or PRIOR.
- `roster.json`: starting values for bot tiers, the 10 named ladder rivals, their traits, outfits and rewards.
- `baseline-64.txt`, `baseline-32.txt`: output of `node tools/bots/race-baseline.mjs` (measurements of today's bots).

Tool added: `tools/bots/race-baseline.mjs` drives the real headless `ApexGame` with scripted player profiles. It becomes the base of the race harness in section 11.

---

## 0. Summary

**What the person said (2026-11-29):** in 64-player games with bots, the bots "not even riding with the right vehicles on the terrain so i speed past them and easily get to 1st"; there should be "some more distinctly intelligent bots in a few of the 64". And "once i hit 1st i dont really feel like theres any incentive for me to continue playing".

**Why, measured** (section 2): a scripted player that only follows the HUD vehicle cue and holds Nitro reaches 1st of 64 in **44 to 58 s** and leads by **2.0 to 2.3 km** after 4 minutes, on every seed. Bots ride a vehicle that doesn't suit the biome **42%** of the time in open freeride, and the vehicle doesn't even change their speed. Bots are capped below the player's Nitro speed. Once you are ahead of them nothing brings them back. And there is no finish line: a Mass Drop is endless, ends only when you lose three shields, and your race position isn't counted for XP, missions or rank.

**What this plan does:**

1. **Bot brain v2: bots play by the player's rules.** Same speed formula, same surface synergy, same Nitro and APEX economy, same contact rules. Vehicle choice uses the same recommendation logic the HUD gives you, with a skill-based lookahead and reaction time. Mistakes (sketchy landings, wipeouts, late swaps) happen deterministically and are visible. No hidden speed, no teleporting (section 5).
2. **Four tiers in a 64 field:** 4 named rivals, 10 contenders, 25 midpack, 24 filler. Filler can get it wrong, but visibly and briefly (section 5.1).
3. **A ladder of 10 named rivals** with distinct styles, each a specialist with a weakness (KAI the clean line, ZARA the front-runner who fades, NOVA who wins in the wingsuit, REX the contact racer, SIGGI the drafter...). Each race puts the 4 rivals around your ladder rank on the start grid (section 5.3, `roster.json`).
4. **Fair balancing:** a bounded "effort" offset in the style of Pure, which fades to zero over the final 20% of the race. Pack groups give you a sequence of people to pass. Nothing that looks like cheating (section 6).
5. **Difficulty follows you:** a local Rider Rating sets which rivals you meet and how hard they ride, aiming for a win rate of about 40 to 55% against the rival just above you. Auto by default, with Chill, Pro and Apex overrides (section 7).
6. **Races end, and winning means something** (section 8): Mass Drop gets a finish line (about 2 to 2.5 min). Results show place, time, gap, the rivals you beat, and Drop Points that combine placement and style.
7. **A loop after the win** (section 9): climb the rival ladder and take each rival's signature cosmetics; a nemesis who remembers you; three goals at a time; a Daily Drop on a shared seed; vehicle mastery and biome medal times; prestige ranks past rank 10; later, free seasons. All rewards are cosmetic. Nothing you can buy, nothing that changes speed (section 10).
8. **Proof** (section 11): a headless race harness with acceptance gates such as "a strong player at matched difficulty wins 35 to 65% over 20 seeds", "takes 1st no earlier than 55% of the way, median" and "no bot ever exceeds the player's speed cap", plus local-only telemetry and a phone playtest.

**Choices for the person** are in section 13. The main one: give Mass Drop a finish line (recommended), or keep it endless with checkpoint standings.

---

## 1. Constraints and seams

- **Determinism (PR #7, course redesign).** Every client builds the course from the room seed. Bots are simulated locally on each client (they are not networked), so they need replay determinism, not cross-client identity: no `Math.random`, `Date` or `performance.now` in `src/sim/`; bot randomness comes from `hash32(seed, botId, eventIndex)`; brain decisions run on fixed sim ticks (section 5.6).
- **CPU budget (PR #3, `plans/aaa-visual-overhaul/budgets.json`).** JS frame work p95 is 4 ms on desktop and 6 ms on mobile for everything. Bots get **0.25 ms per frame on mobile for 63 bots**, brain included. Today `_stepRivals` costs 0.026 ms per tick on this machine (measured in the baseline tool), so there is room, but no per-bot course scans every frame (section 5.6).
- **Draw calls (PR #3, WS9).** No new per-bot meshes. Named rivals reuse the remote-rider tiers. Name tags for at most 5 riders (4 rivals + nemesis) go into one atlas and one draw, owned by WS9 (section 12).
- **Handling (PR #6)** owns the player's speed economy (tuck, pedal, pump, slash, drift, grade term, no Nitro in the air). Bots must use **the same pure pace function** as the player, so when handling changes, bots change too (section 5.2). Bots don't need the gesture model.
- **Course (PR #7)** provides ghost lines (design-rider paths per segment), B-lines, swap gates, speed bands and `course.anchors`. Bot lines use ghost lines once they exist; until then they use today's fork lanes (section 5.4).
- **Outfits (PR #2, toy riders PR #5).** Colourways are pure data and are appended at the end of `COLOURWAYS`, so `encodeOutfit` stays valid. Rewards in this plan are mostly new colourways, trails, titles and tag frames, which need no new meshes.
- `docs/` is the live site. Feature PRs don't rebuild it unless the person asks.

**Non-goals:** networked bots, server-side matchmaking, monetisation, new vehicles, handling feel, course generation.

---

## 2. How it works today (measured)

### 2.1 Code (`src/sim/game.js`)

- `_initRivals` (line 1616): Mass Drop creates `packSize - 1` bots with `tier = idx / (n - 1)`, spread from -4 m to +520 m. `baseVehicle` comes from `['board', 'ski', 'bike', 'board', 'ski']`.
- `_stepRivals` (line 1705), per bot per tick:
  - **Vehicle:** in an exclusive zone or near a chasm the bot takes the zone's vehicle. Otherwise it rides `baseVehicle`, whatever the biome. No bot ever chooses a bike in canyon freeride except the 1 in 5 that start on one.
  - **Speed:** `baseTopSpeed × (0.88 + 0.44 × tier) + (biomeTier − 1) × 3 + sine wave`, plus a scripted "surge" on a timer, capped at `boostTopSpeed × (0.94 + 0.08 × tier)`. `SYNERGY` is never applied to bots, so a ski in the canyon is as fast as a bike. No Nitro gauge, no APEX, no slipstream for bots.
  - **Elastic:** leaders more than 420 m ahead of the player slow to 0.94×. Elite bots 0 to 75 m behind the player hold at least the player's speed (capped at `boostTopSpeed × 1.02`). Nothing else reacts to the player.
  - **Line:** a hashed random lane target every 2.8 s. Bots look at kickers and rails only to set their height; they never choose a fork lane, never hit obstacles and never wipe out unless the player takes them down.
- **Live mode:** `MultiplayerClient.syncIntoGame` merges remote humans into `game.rivals` and keeps bots as backfill. Bots are local to each client and react to the local player only.
- **End of run:** `gameOver` fires only when shields reach 0. There is no finish. `racePos` is shown in the HUD and on the results line, but `ProgressionStore.recordRun` ignores it: XP comes from score, distance, tricks, swaps, rings, crates, overtakes and live calls. Ranks stop at 10 (18,000 XP). Four liveries unlock by rank 6. All 320k outfit combinations are free from the start.

### 2.2 Numbers (`node tools/bots/race-baseline.mjs 64 5 240`)

Three scripted players, 5 seeds, 240 s, shields held so the run lasts (full output in `baseline-64.txt`):

| Profile | What it does | Reaches 1st at | Place at 60 s / 120 s / 240 s | Lead at 240 s | Player avg speed | Elite bot avg speed |
|---|---|---|---|---|---|---|
| cruiser | stays on the start board, no Nitro | never | 44 to 51 / 28 to 35 / 12 to 17 | 0.6 to 1.2 km behind | 66.6 m/s | 67 to 68 m/s |
| swapper | follows the HUD vehicle cue, no Nitro | 188 to 207 s | 22 to 24 / 14 to 18 / **1st** | 263 to 316 m | 74.3 | 70 to 71 |
| racer | cue + Nitro above 40% + APEX when full | **44 to 58 s** | **1st** / 1st / 1st | **2.0 to 2.3 km** | 86.1 | 71 to 73 |

Also measured (racer, seed 2026):

- Bots are on a vehicle the biome doesn't list as optimal **42%** of the time in open freeride (all tiers, all seeds).
- After the player takes 1st, bots re-pass the player **0 to 2 times** in the rest of the 4 minutes.
- The racer has Nitro on **83%** of ticks and APEX on **43%**. Perfect swaps, shards and live calls refill the gauge faster than it drains. Nitro is nearly always on, so it's not a decision, and bots have no equivalent.
- Even the cruiser, who does nothing, passes about 47 of 63 bots in 4 minutes.
- 32 riders give the same picture (`baseline-32.txt`).

### 2.3 Diagnosis

1. **The bots can't choose a vehicle**, and choosing wrong costs them nothing, so the field looks dumb and still isn't fast.
2. **Bots don't have the player's tools.** The player's ceiling (Nitro 65 to 84 m/s plus APEX +14, up to 90) is far above the elite bots' ceiling, and the player's economy keeps them there most of the time.
3. **The elastic is one-sided and short.** Only a 75 m band behind the player pulls bots along; once you are clear, the race is over.
4. **No mistakes, no personalities.** All 63 bots are the same conveyor with a different `tier`, so nobody is memorable and passing them isn't an event.
5. **No end and no stakes.** Without a finish line, "1st" is a state, not a result, and the meta layer doesn't reward it.

---

## 3. Design goals and acceptance targets

| Goal | Target (checked by the harness in section 11 unless noted) |
|---|---|
| Bots ride the right vehicle | Rivals and contenders on a non-optimal vehicle in freeride under 3% and 8% of the time. Filler under 30%, never more than 4 s in a row on a vehicle with synergy below 0.8 |
| Bots obey the player's rules | Every tick: bot speed ≤ the cap the player would have in the same state. Asserted, not sampled |
| A strong player can win but has to work | `racer` at matched Auto difficulty wins 35 to 65% over 20 seeds; median first time in 1st at ≥ 55% of race distance; median 3+ lead changes in the top 3 |
| Finishes are close | Median winning margin ≤ 4 s at matched difficulty |
| A casual player isn't humiliated | `cruiser` on Auto finishes in the top half after 5 races; first ever race is winnable |
| Rivals feel distinct | Blind check (section 11.4): playtesters name the rival from a 15 s clip at ≥ 70% |
| After a win there is a next thing | Results screen always shows a concrete next goal (next rival, medal, goal). Telemetry: share of sessions with a second race after a win ≥ 60% (local, section 11.3) |
| Budgets | 63 bots ≤ 0.25 ms per frame on the medium tier, ≤ 0.12 ms in node; no new draw calls beyond WS9's budget |

---

## 4. Architecture

New pure modules under `src/sim/`, no rendering imports:

```
src/sim/pace.js          paceTarget(state) : the one speed formula, shared by player and bots
src/sim/recommend.js     recommendVehicle(terrain, course, s, u, current, opts) : extracted from _updateRecommendation
src/sim/bots/brain.js    per-bot decisions at 10 Hz (vehicle, line, Nitro, effort, mistakes)
src/sim/bots/body.js     per-tick integration (s, u, h, speed, gauge), cheap, no course scans
src/sim/bots/roster.js   tiers, ladder rivals, trait generation (data from roster.json)
src/sim/bots/director.js race-level balancing: groups, effort offsets, fade-out, duel state
src/sim/rng.js           hash32 / mulberry32 helpers (shared with the course plan's rngFor)
src/meta/rating.js       Rider Rating and ladder state (localStorage, pure functions + store)
src/meta/rewards.js      reward catalogue and unlock state (cosmetics only)
```

`ApexGame._stepRivals` becomes a thin loop: `director.step` once, then `brain.step` for the bots whose turn it is, then `body.step` for all bots, then the existing collision, overtake and slipstream checks, which stay in `game.js`. Everything ships behind `?bots=2` (URL plus localStorage, the same pattern as `handling=2`) until the gates in section 11 pass.

---

## 5. Bot brain v2

### 5.1 Tiers in the field

| Tier | 64 field | 32 field | Solo (5) | Skill | Shown as |
|---|---|---|---|---|---|
| Rival (named, from the ladder) | 4 | 4 | 4 | from ladder and difficulty | Name tag, intro card on the grid, gap readout when within 150 m |
| Contender | 10 | 6 | 0 | 0.55 to 0.80 | Callsign tag within 60 m |
| Midpack | 25 | 11 | 0 | 0.30 to 0.55 | Callsign tag within 30 m |
| Filler | 24 | 10 | 0 | 0.05 to 0.30 | No tag |

Traits per bot (`roster.json`): `pace`, `swapIQ`, `nitroIQ`, `consistency`, `aggression`, `risk`. Non-rival bots draw them from their tier's ranges with `hash32(seed, botId, traitIndex)`, so a seed always gives the same field. Callsigns stay as today (`KAI-01` style) for non-rivals, minus the names now used by ladder rivals.

### 5.2 Speed: one formula for everyone

Extract the player's cruise and top-speed computation (`game.js` around line 539) into `paceTarget()`:

```
cruise = (veh.baseTopSpeed + tierSpeed) × SYNERGY[surface][veh] × lullMul × gradeTerm(PR #6)
top    = boosting or APEX ? veh.boostTopSpeed + tierSpeed + (APEX ? apexSpeedBoost : 0) : cruise
accel  = boosting ? boostAccel : veh.accel, × SYNERGY ; drag 8.5 ground / 3.5 air ; clamp [minSpeed, maxSpeed]
```

The player calls it with their state. Bots call it with theirs, then apply only **line efficiency** below it:

```
botTarget = top × lineEff        lineEff = 0.90 + 0.10 × pace + effortOffset (section 6), never > 1.0
```

So a bot at `pace = 1` with perfect choices rides exactly as fast as a perfect player on the same vehicle, and never faster. When the handling thread adds tuck, pedal and pump, they enter `paceTarget` as state flags. Bots set those flags from simple rules (ski bots tuck on straights, bike bots pedal below cruise, pump on landings at a rate set by `pace`).

**Nitro and APEX for bots.** Each bot has a gauge with the player's drain (`boostDrain` 0.28 /s) and passive regen. Income replaces the player's tricks, swaps and pickups with a rate:

```
income per second = baseIncome × (0.25 + 0.75 × nitroIQ) × featureDensity(s)
perfect swap (bot swapped before the zone with lookahead ≥ 30 m): +0.20, same as the player
```

`baseIncome` is calibrated in the harness so that a bot with `nitroIQ = 1` matches the `racer` profile's Nitro uptime within ±5% (today 83%; the number moves if PR #6 changes the economy, which is the point of calibrating against the harness rather than hard-coding). APEX fills from the same income at the player's ratio. Spending is a style choice (section 5.3): early spenders, late spenders, "spend when someone is within 30 m".

**Slipstream for bots:** the same 4 to 24 m, 2.8 m lateral rule the player has, so bots draft each other and the player. Drafting packs form naturally.

### 5.3 Named rivals and the ladder

Ten ladder rivals, `#10 PIP` up to `#1 VEGA`, each with a home vehicle, a signature outfit set (all 10 existing `OUTFIT_SETS`), a style and a weakness. Full values in `roster.json`. Short version:

| # | Rival | Home | Style | How you beat them |
|---|---|---|---|---|
| 10 | PIP, "Fresh Tracks" | board | Cautious, takes every B-line | Take the A-lines |
| 9 | BRUNO, "The Tank" | bike | Smash-lane bully, stays on the bike too long on snow | Pass him on snow |
| 8 | MIKA, "Metronome" | ski | Never errs, saves all Nitro for the final third | Build a gap early |
| 7 | JUNO, "Glitch" | board | Always the XL line, fast when clean, crashes often | Stay clean, wait |
| 6 | SIGGI, "Longship" | ski | Drafts you and slingshots late | Break the tow |
| 5 | REX, "Rockfall" | bike | Blocks and bumps (same rules as you), owns the canyon | Boost through contact, beat him before the canyon |
| 4 | NOVA, "Skylark" | wing | Gains 3 to 5 s in the wingsuit sections | Lead into the Rift |
| 3 | ZARA, "Redline" | ski | Leads early, fades, risky under pressure | Pressure her late |
| 2 | KAI, "Clean Line" | board | Perfect swaps, almost no mistakes | A clean run |
| 1 | VEGA, "The Apex" | any | Best vehicle everywhere, uses every system | Everything |

KAI, ZARA, REX and NOVA are the names already in `RIVAL_ROSTER` for solo mode, so solo keeps its four faces.

**Who rides in a race:** the rival just above you on the ladder (target), the one above that (stretch, or a VEGA cameo once you are top 3), the one just below (defend), and your nemesis (section 9.3) or the next rival up. A new player meets PIP, BRUNO, MIKA and JUNO.

**Rivals on the grid:** they start in the front group (section 6.1), one of them in the close group next to the player. A two-line intro card on the start countdown ("TARGET: SIGGI · drafts you and slingshots late") tells the player who to watch and how to beat them.

### 5.4 Vehicle choice

The person's main complaint. Extract `_updateRecommendation` into `recommendVehicle(terrain, course, s, u, current, { lookahead })` and use it for the HUD and the bots.

Per bot, at brain rate:

1. `look = lerp(0, 80 m, swapIQ)`; `react = lerp(1.2 s, 0.15 s, swapIQ)`.
2. `want = recommendVehicle(..., s + look, ...)`. If `want ≠ vehicle` and stays the same for `react` seconds, swap. A swap emits the same `vehicleSwap` event shape so the renderer can flash it.
3. A swap that happens before an exclusive zone or biome change counts as a perfect swap for the bot's gauge (+0.20).
4. **Freeride choice:** in open freeride the recommendation allows any optimal vehicle (`biome.optimalVehicles`). Bots with a home vehicle keep it when it is optimal (KAI stays on the board in sunset). When it isn't, they switch like everyone else.
5. **Intentional mistakes are limited and readable.** Filler and midpack bots may pick a non-optimal vehicle in freeride with probability `0.35 × (1 − swapIQ)`, rolled once per freeride segment, and they correct it within 4 s on any vehicle with synergy below 0.8. BRUNO's "stays on the bike on snow" is a scripted 3 to 5 s delay that the player can see and use.
6. Because `SYNERGY` now applies to bots, a wrong choice really is slower, and the player can see why they passed someone.
7. Minimum 1.5 s between swaps (no flicker). Wingsuit entry and exit use the player's rules near chasms.

### 5.5 Lines, features and mistakes

**Lines.** Before the course redesign lands, a bot picks a fork lane when the fork is 60 m ahead: the lane whose feature `optimal` matches its vehicle, with weight `risk` for kickers and pipes, and `1 − risk` for the safest lane. After PR #7, bots follow the segment's **ghost line** (s, u, y, vehicle samples) with a lateral offset per bot, and risk-averse bots take the B-line (about 10% slower in PR #7's design). This replaces the per-frame feature scan.

**Feature outcomes.** When a bot crosses a feature (kicker, rail, smash lane, rings, gate, landing), the brain rolls once with `hash32(seed, botId, featureId)`:

```
pMistake = base[featureType] × (1 − consistency) × (0.6 + 0.8 × riskTaken) × pressure
pressure = 1.0, or 1.3 when duelling (section 6.2) for bots with risk > 0.6
```

| Outcome | Effect (mirrors the player) | Starting base |
|---|---|---|
| Clean | Small gauge income (+0.03 to +0.08 by feature) | rest |
| Sketchy landing | −15% speed for 0.6 s, no gauge income | kicker 0.20, rail 0.10 |
| Wipeout | `downedT` 0.85 s (player's `wipeoutDuration`), speed to `minSpeed`, then normal accel; wipeout event so the renderer shows it within view | kicker 0.06, smash 0.03, obstacle 0.04 |
| Missed line | Takes the B-line or a slower lane for the next feature | 0.10 |

Bots now collide with obstacles in their lane the same way (cheap: one lookup in the segment's obstacle list at brain rate).

**Recovery.** After a mistake, `aggression` and `nitroIQ` decide how the bot recovers: aggressive bots spend Nitro immediately; calm bots rebuild at cruise. Recovery never adds speed above the caps.

**Biorhythm** (Game AI Pro): `pace` varies by ±3% on a slow per-bot wave (period 60 to 120 s from the hash), so bots aren't metronomes and gaps open and close on their own.

### 5.6 Cost and determinism

- **Brain at 10 Hz, staggered:** bot `i` thinks on ticks where `tick % 6 == i % 6`, so about 11 brains run per tick for 63 bots. Body integration runs every tick and is a handful of multiplies.
- **Far bots** (more than 400 m from the player and out of view) skip feature rolls and use the segment's average outcome (expected time loss from their mistake rate) applied as line efficiency. Their standings stay statistically right at a fraction of the cost.
- **No course scans per frame:** features and obstacles are looked up by segment index (course plan 7.2), or by a sorted feature list and a per-bot cursor until then.
- **Determinism:** all rolls use `hash32(seed, botId, featureId | decisionIndex)`; brains depend only on sim state; decisions happen on fixed ticks. Same seed and same player inputs give bit-identical bot state on the same engine. In live rooms each client still runs its own bots, as today.
- **Budget check:** harness asserts ≤ 0.12 ms per tick in node for 63 bots; the WS0 bench measures the medium tier (target ≤ 0.25 ms per frame).

---

## 6. Balancing that doesn't feel like cheating

### 6.1 Pack groups (from Pure)

The start grid and the director keep four groups, each with a target window relative to the player:

| Group | Who | Window (relative to the player) |
|---|---|---|
| Front | 3 rivals (target, stretch, nemesis) + 4 contenders | +500 m to 0 m |
| Close | 1 rival (defend) + 2 contenders | +60 m to −60 m |
| Middle | remaining contenders + midpack | +250 m to −250 m |
| Back | filler | 0 m to −500 m |

The windows only steer the effort offset (6.2). They never move a bot. The player overtakes the back and middle groups during the first half, then reaches the front group in the second half. Race length and start offsets are tuned in the harness so the `racer` profile reaches the front group at 50 to 70% distance.

### 6.2 Effort offset (bounded, fades out)

Per bot, the director sets `effortOffset` in **[−0.08, +0.03]**, added to `lineEff` (still capped at 1.0) and scaling Nitro income by `1 + 2 × effortOffset`:

- Proportional to the distance from the group window, saturating at 150 m outside it (Pure).
- **Fades linearly to 0 over the final 20% of the race.** The finish is decided by the riding, not by the balancer.
- Rivals get at most +0.03 (they are already near the cap); the offset mostly slows bots that are far ahead, rather than speeding up bots behind.
- **Duel state:** a rival within 30 m of the player (ahead or behind) enters a duel: effort to its maximum, Nitro spent by its style (SIGGI drafts and waits, ZARA spends, KAI holds a clean line, REX blocks for up to 2 s every 10 s and bumps under the player's rules). After an aborted pass the bot waits 3 s before trying again (Game AI Pro).
- **Start:** bots ride at full effort for the first 10 s, then blend to their offset over 5 s, so the drop-in is lively.

### 6.3 What we don't do

- No speed above the player's caps, no hidden grip or acceleration multipliers, no teleporting.
- No catch-up for the player either: no position-based pickups, no "leader gets weaker items". The player earns the lead.
- Solo mode's respawn of rivals 95 to 150 m ahead (line 1822) goes away when `bots=2` is on. Solo becomes a 5-rider race with the same rules.

### 6.4 The one visible "help"

When the player is far behind (more than 600 m, with no rival in range), the rival you are chasing doesn't slow down, but the HUD offers the shortcut: the next fork lane that suits your vehicle and a "SLIPSTREAM THE PACK" cue. Help comes from teaching, not from the AI.

---

## 7. Difficulty: Rider Rating and modes

**Rider Rating (RR)** in `src/meta/rating.js`, stored locally next to `apexdrop.prog.v1`:

- After each finished race, update RR from the result against each named rival (an Elo-style update per rival, K = 24, rival ratings fixed by ladder rank), plus a small term for finishing place in the whole field. Rivals' ratings: PIP 900 up to VEGA 2100, 133 apart.
- RR decides two things for the next race: **which rivals ride** (the ladder neighbours in section 5.3) and **a skill scale** applied to every bot in the field:

```
skillScale = clamp(0.80 + 0.20 × (RR − 900) / 1200, 0.80, 1.00)
botSkill   = traitValue × skillScale            (rivals: their ladder traits; others: tier ranges)
```

- Target: **40 to 55% win rate against the target rival** over the last 10 races. If the player wins 4 in a row, RR has risen enough that the next rival up is the target. If they lose 4 in a row, a rival below becomes the target and filler get easier.
- **First race ever:** RR starts at 800 (below PIP), so the first race should be won or nearly won (onboarding). The harness checks it (section 11).
- **Modes** (pause menu and lobby, default Auto): **Chill** (`skillScale` fixed at 0.75, rivals never duel-block), **Auto** (above), **Pro** (fixed 0.92), **Apex** (fixed 1.0, no effort offset at all). Fixed modes don't move RR or the ladder, so the ladder only counts honest Auto races. Apex mode gives a title, nothing else.
- **In-race adaptation** stays small: only the bounded effort offset in section 6.2. Difficulty moves between races, not inside them, so a player who rides well is never punished by the AI suddenly getting faster.

---

## 8. Races that end

### 8.1 Finish line (recommended, choice C1)

- The run stays a single point-to-point descent. A "lap" here is not a circuit: today the mountain already repeats its four biomes every 3,360 m (Snowpark, Canyon, Sky-Chasm, Sunset, then Snowpark again), with fresh features from the seed and +4.5 m/s cruise per cycle (`PHYSICS.tierSpeedBonus`). The plan calls one pass through all four biomes a **cycle**.
- Mass Drop gets a finish after a whole number of cycles, so every race visits every biome and ends at the bottom of a Sunset section (the stadium is a natural finish). Phase 1 (840 m biomes, 3,360 m cycle): **3 cycles, 10.1 km**, about 1:57 at the `racer` pace and 2:32 at the `cruiser` pace. After the course plan's phase 2 (cycle about 6,600 m): 2 cycles. If repeating biomes feels wrong, the alternative is **1 long cycle** (each biome visited once, about 1:45 after phase 2), at the cost of a shorter race until phase 2 lands.
- `RACE` block in `constants.js`: `cycles`, `finishS`, `finalStretchFrac: 0.2`. HUD: a progress bar with your dot and the rivals' dots, and "FINAL STRETCH" at 80%.
- At the finish the player crosses an arch (course anchor `finish`), rides a 6 s slow-motion run-out while the rest of the top 10 finish, then the results. Bots that haven't finished are placed by distance after the run-out (no waiting for filler).
- **Wipeouts in a race don't eliminate** (choice C2): shields still absorb hits and give their bonus, but at 0 shields a wipeout costs time (about 2 s) instead of ending the run. Endless mode keeps today's shield rule.
- **Endless** stays as its own mode ("ENDLESS DROP") with today's rules, and adds standings checkpoints at the end of every cycle so position still means something there.

### 8.2 Results that reward the race and the riding

- **Place and time**, gap to the rider ahead or behind, and a margin label: PHOTO FINISH (< 0.5 s), CLEAN WIN, DOMINANT (> 5 s).
- **Rivals:** each named rival you beat or lost to, with their style line ("You broke SIGGI's tow"). Ladder movement.
- **Drop Points (DP)** = placement points (64 field: 1st 100, 2nd 85, 3rd 75, 4th to 10th 60 to 30, then down to 1) + style points (`score / 1500`, capped at 60). So a player who takes 1st early still has style points to chase, and a great trick run can beat a dull win. DP drive the season track and XP (section 9).
- **The next thing:** the results screen always ends with one concrete next goal: "NEXT: beat ZARA (she leads early, fades late)", or a goal that is 80% done, or the nearest medal time.

---

## 9. The loop after a win

### 9.1 Session loop (what one more race gives you)

```
Drop in → race 4 named rivals + the pack → finish → results: place, rivals beaten, DP, goal progress
     → ladder or rating moves → one concrete next target → "RACE AGAIN" (same seed, 1 tap) or "NEXT DROP"
```

"RACE AGAIN" on the same seed is a rematch with the same rivals and a ghost of your last run (one extra rider, translucent, from recorded s/u/h/vehicle at 10 Hz, about 3 KB a race).

### 9.2 Goals (replaces today's three missions)

- Keep `MISSION_POOL` but move to **three goals at a time**, any one of which can be swapped once a day, and progress counts the moment it happens (fixes the Alto complaint).
- New goal types tied to racing: finish top 3; beat a named rival; win by more than 3 s; lead into the Rift; pass 3 riders in one slipstream; finish with no wipeouts; finish on the home vehicle of each biome.
- **Daily Drop:** one seed per day, `hash32(UTC date)`, the same for everyone, with three daily goals and a best time. A streak counter adds a cosmetic stamp at 3, 7 and 14 days (never lost progress, only paused). A shared leaderboard is a later server feature; the first version is local plus a share card.

### 9.3 Nemesis

- The ladder rival who beat you twice in a row becomes your **nemesis**: a red tag, an intro taunt line on the grid, and they ride in your next race even if they are below you.
- Beating your nemesis gives the existing `awardRevengeBonus` (today only used for humans in `multiplayer.js`) plus a "REVENGE" result badge, and clears the nemesis.
- Rivals remember: each rival keeps a head-to-head record with you (wins, losses, best margin), shown on their card.
- Humans keep the existing live nemesis behaviour.

### 9.4 Mastery

- **Vehicle mastery:** four tracks (board, ski, bike, wing), each with 20 levels. XP comes from riding that vehicle in its home biome: clean features, perfect swaps into it, time on it. Rewards per level: vehicle colourways, board and ski graphics, bike frame colours, wingsuit trails (all data or texture swaps on existing meshes).
- **Biome medals:** each biome section of a race records a split time. Medal times per biome come from the course plan's design speed (an "author" split), with Trackmania's ratios as starting values: gold = author × 1.06, silver × 1.2, bronze × 1.5. An Apex medal is author time or better. 4 biomes × 4 medals are a visible checklist.
- **Trick book:** every named trick per vehicle (spins, flips, grabs, grinds, the über trick) as a collection, with a stamp for each.

### 9.5 Ranks, rewards and seasons

- **Ranks:** keep the 10 ranks, and add **prestige** after APEX LEGEND (Legend I, II, III...) every 6,000 XP, with a tag-frame colour per prestige. XP now includes DP (placement) so racing well levels you up.
- **Ladder rewards:** beating a rival twice on Auto takes their spot and unlocks their signature reward (`roster.json`: a new colourway, a trail, a title or an emote). Their outfit set itself stays free for everyone, as today.
- **Seasons** (phase 5, optional): 6-week seasons with a free reward track paid for in DP, a soft RR reset (pulled 30% towards 1,300) and a season-rank badge that shows next season. Rewards are visible for the whole season up front.
- **New reward types**, all cosmetic and cheap to make: colourways (append-only `COLOURWAYS`), trails and particles (pooled in WS10's particle budget), titles and banners (HUD text), name-tag frames (atlas cells), finish-line emotes (existing emote system).

---

## 10. Fairness and no pay-to-win

- Every reward is cosmetic. Nothing changes speed, grip, Nitro, shields or bot behaviour.
- Nothing is for sale in this plan. If a paid track is ever added it must contain only cosmetics that are also earnable, shown up front, with no loot boxes (choice C6).
- Nothing that is free today becomes locked. All 10 outfit sets and 320k combinations stay free (choice C4).
- Fixed difficulty modes don't move the ladder, so the ladder can't be farmed on Chill.

---

## 11. Verification

### 11.1 Race harness (`tools/bots/race-sim.mjs`, extends `race-baseline.mjs`)

- Runs N seeds × player profiles × difficulty, 60 Hz, headless, with the finish line on.
- Profiles: `cruiser`, `swapper`, `racer` (today's three), plus `expert` (racer + scripted kicker pops and the PR #6 verbs once they exist) and `sloppy` (racer + 3 forced wipeouts).
- Reports per race: finish place, margin, time of first 1st, lead changes in the top 3, time in 1st, rival finishing order, bot wrong-vehicle share by tier, Nitro uptime by tier, mistakes by tier, brain cost per tick.
- `--calibrate` fits `baseIncome` (5.2) and group offsets (6.1) to the targets and prints the values to paste into constants.

### 11.2 Tests (`tests/bots.test.mjs`, `node --test`, every commit)

| # | Test |
|---|---|
| B1 | No bot ever exceeds `paceTarget` for its own state (checked every tick over 3 seeds × 180 s) |
| B2 | Wrong-vehicle share in freeride: rivals < 3%, contenders < 8%, filler < 30%; no bot > 4 s on synergy < 0.8 |
| B3 | Determinism: same seed and inputs give the same bot state hash at 120 s; changing the player's inputs changes only director offsets, not trait rolls |
| B4 | Beatable: `racer` on Auto at matched RR wins 35 to 65% over 20 seeds; on Apex ≤ 35%; on Chill ≥ 85%; `cruiser` never wins on Pro |
| B5 | Not trivial: on Auto, median first time in 1st ≥ 55% of race distance; median lead changes in the top 3 ≥ 3; median margin ≤ 4 s |
| B6 | Recovery: `sloppy` still wins ≥ 15% on Auto |
| B7 | First race: `swapper` at RR 800 finishes top 3 in ≥ 80% of seeds |
| B8 | Rating converges: a fixed-skill scripted player reaches a 35 to 60% win rate against the target rival within 10 races, from both RR 800 and RR 2000 |
| B9 | Cost: 63 bots ≤ 0.12 ms per tick (node, median of 5 runs) |
| B10 | Personalities: in 20 seeds, NOVA gains time in wingsuit sections and BRUNO loses time on snow (signs of per-biome split deltas) |
| B11 | Legacy: with `bots=1`, `_stepRivals` output hash is unchanged from today |

Existing Mass Drop tests in `tests/sim.test.mjs` (lines 683 to 806) keep passing with `bots=1` and get `bots=2` twins.

### 11.3 Telemetry (local only, `?telemetry=1`, no network)

Per race, appended to a ring buffer of the last 50 races in localStorage, exportable as JSON from the pause menu: mode, difficulty, RR before and after, finish place, margin, time of first 1st, time in 1st, lead changes, rivals and their results, wrong-vehicle seconds for the player, Nitro uptime, wipeouts, whether the player started another race within 60 s, and whether they quit a race after taking 1st. That last pair answers the person's question directly: "does winning lead to another race?"

### 11.4 Playtest (for the person, on a phone)

1. Five Auto races. Did the race feel decided in the last 30 seconds at least twice?
2. Did you ever see a bot on an obviously wrong vehicle for more than a few seconds?
3. Without looking at tags, can you tell NOVA, REX and SIGGI apart from how they ride? (We'll send 15 s clips from `?bots=2&rival=<id>` for a blind check.)
4. After a win, did the results screen give you something you wanted to do next?
5. Did any loss feel cheap? Which one, and why?

---

## 12. Seams with other threads

| Thread | We need | We give |
|---|---|---|
| Vehicle handling (PR #6) | `paceTarget` extracted as the single speed formula; tuck, pedal, pump, grade term exposed as state flags so bots can set them; their final Nitro economy | A harness that shows Nitro uptime (today 83%). Recommendation for them: aim for 40 to 60% so Nitro is a decision; bots will match whatever they pick |
| Course redesign (PR #7) | Ghost lines per segment, B-lines, swap gates, segment-indexed feature and obstacle lists, `course.anchors` (we add `finish`), design speed per segment for medal times | Bots that follow ghost lines (their 7.4), a finish line anchor request, and race length in biome cycles |
| AAA visual (PR #3, WS9 remote riders) | Rivals and nemesis drawn within the remote-rider tiers; one atlas draw for up to 5 name tags; wipeout and swap flashes for bots within view use the existing pooled effects | No new meshes. Rival outfits are existing sets and colourways |
| Outfits (PR #2, PR #5) | Append-only `COLOURWAYS`; new trails and tag frames are data | A reward catalogue (`roster.json` rewards, section 9.4) |

---

## 13. Choices for the person

| # | Choice | Recommendation |
|---|---|---|
| C1 | Give Mass Drop a finish line (3 biome cycles, about 2 to 2.5 min, or 1 long cycle after course phase 2) and keep Endless as its own mode, or keep Mass Drop endless with checkpoints at the end of each cycle | **Decided 2026-11-29: finish line, 3 biome cycles first.** Revisit 1 long cycle after playtesting |
| C2 | In a race, a wipeout at 0 shields costs time instead of ending the run | **Yes.** Endless keeps today's rule |
| C3 | Difficulty: Auto by default with Chill, Pro and Apex overrides | **Yes** |
| C4 | Keep every current outfit free; rewards are new colourways, trails, titles and tag frames | **Yes.** Locking free things feels bad |
| C5 | The 10 named rivals in `roster.json` (names, styles, outfits) | Approve, or rename any of them |
| C6 | Seasons: free track only, no paid track | **Free only** for now |
| C7 | Nitro uptime: ask the handling thread to cut it from 83% towards 40 to 60% | **Yes**, so Nitro becomes a decision for players and bots alike |

---

## 14. Work order

| Phase | Work | Files | Exit criteria |
|---|---|---|---|
| 0 | `paceTarget` and `recommendVehicle` extracted (no behaviour change); `bots` flag; `rng.js`; harness `race-sim.mjs` | `src/sim/pace.js`, `src/sim/recommend.js`, `src/sim/rng.js`, `src/sim/game.js`, `tools/bots/` | All tests pass; B11 legacy hash unchanged |
| 1 | Bot brain v2: tiers, traits, vehicle choice, Nitro economy, lines, mistakes, LOD | `src/sim/bots/*`, `src/sim/game.js` | B1, B2, B3, B9 pass; baseline shows wrong-vehicle share down from 42% |
| 2 | Finish line, race results, DP, XP includes placement (needs C1, C2) | `src/sim/game.js`, `src/sim/constants.js`, `src/ui/hud.js`, `src/meta/progression.js`, `src/main.js` | Results show place, margin, next goal; Endless unchanged |
| 3 | Director: groups, effort offset with fade-out, duels; named rivals with intro cards, tags and gap readout | `src/sim/bots/director.js`, `src/sim/bots/roster.js`, `src/ui/hud.js`, `src/render/rivals.js` (WS9 seam) | B4, B5, B6, B10 pass |
| 4 | Rider Rating, ladder, nemesis, difficulty modes | `src/meta/rating.js`, `src/ui/lobby.js`, `src/ui/hud.js` | B7, B8 pass; playtest 11.4 |
| 5 | Goals v2, Daily Drop, rematch ghost, mastery, medals, prestige, reward catalogue | `src/meta/progression.js`, `src/meta/rewards.js`, `src/meta/customization.js` (append colourways) | Goals and rewards tests; telemetry shows second-race rate |
| 6 | Optional: seasons, shared Daily Drop leaderboard (server) | `server/`, `server-node/` | Needs a separate go-ahead |

Phases 0 and 1 don't depend on any choice and can start straight away. Phase 2 waits for C2 (C1 is decided: 3 biome cycles).

---

## 15. Risks

- **Bots at the player's ceiling may still lose to a perfect player who exploits Nitro uptime.** The harness calibrates against the `racer` profile; if PR #6 changes the economy, re-run `--calibrate`. That's why `baseIncome` is a fitted constant and not a design number.
- **Live rooms mix humans and local bots.** Each client sees its own bots, so two humans can see different rivals. Acceptable (true today). Humans always count ahead of bots in standings logic.
- **Finish line versus "endless" identity.** The game's description says endless. Keeping Endless as a mode limits the risk.
- **Rubber-banding perception.** The offset is small, fades to zero at the end and never exceeds the caps, but players may still blame it after a close loss. The results screen explains the loss with the rival's style line ("ZARA held her Nitro for the final stretch").
- **Scope.** Phases 5 and 6 are large. Phases 0 to 4 fix both of the person's complaints on their own.
