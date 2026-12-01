# Boss jump build briefs

Written by the plan audit on 2026-11-30. Read `../AUDIT.md` first (15 minutes). It explains why
these briefs differ from the first plan.

| Brief | Jumps | Starts when |
|---|---|---|
| `00-shared-prep.md` | None. Shared sim, render and test changes | Now. One thread |
| `frost-park.md` | 1 LIFT GAP, 5 BREACH, 9 THE GIANT'S BOARD | After shared prep is merged |
| `the-rim.md` | 2 CANYON GAP, 6 FREIGHT GAP, 10 BROADSIDE | After shared prep is merged |
| `the-summit.md` | 8 THE DROP, 12 ERUPTION | After shared prep is merged |
| `GLB-PROMPTS.md` | Prompts for the person to get competing GLB models from ChatGPT | When the person is back |

Not covered: TORII RUN (jump 4), which stays with the boss jump thread, and the Rift's wingsuit
jumps (3, 7, 11), which need sim work that does not exist yet.

The three arena briefs can run at the same time, one thread each. The rules below apply to all
three.

## 1. Files

**You own** (edit freely):

- Your landmark modules in `src/render/boss/landmarks/` (listed in your brief).
- Your kit file: `src/render/boss/frost.js`, `rim.js` or `summit.js`.
- Your GLBs in `public/assets/landmarks/` and their build scripts in `art/landmarks/`.
- Your test file: `tests/boss-frost.test.mjs`, `boss-rim.test.mjs` or `boss-summit.test.mjs`.
- Your lines in `BOSS_KICK` and `BOSS_GAPS` in `src/sim/boss.js`. One line per jump, nothing
  else in that file.

**You do not edit**: `game.js`, `planner.js`, `layout.js`, `camera.js`, `bossScenery.js`,
`japan.js`, `torii.js`, `tests/boss.test.mjs`, `main.js`, `hud.js`. If your jump needs a change
there, message the coordinator with the exact change and why. Do not work around it locally.

**Branch.** Your own branch, cut from `claude/project-thread-97ja4y` after shared prep is in.
Pull request into `claude/project-thread-97ja4y`, as a draft. Merge that branch into yours when
it moves.

**Test build.** Do not rebuild `docs/boss` and do not push to `main`. The person's approval for
that build was given to the boss jump thread only. Put your screenshots in project files
(section 6).

## 2. The recipe for one jump

This is `../TORII-TEMPLATE.md` section 2 with the audit's corrections. Do the steps in order.
Do the arena's smallest jump first.

1. **Kick.** Add your jump's `BOSS_KICK` line with the starting values in your brief. Run
   `node tools/boss/fly.mjs --jumps N`. Every tier must land in its own zone on board, skis and
   bike, and the apex must be the same on all three. To try other values without editing the
   file: `--kick '{"N":{"fwd":0.65,"apex":2.6}}'`.
   - Keep the LEGEND launch between 35 and 42 degrees and the ROOKIE launch above 30.
   - Keep LEGEND air time on the fastest vehicle between 3.8 and 5.5 s.
   - Later jumps must not have a lower LEGEND apex than earlier ones (table in `AUDIT.md` 3.2).
2. **Hero placement.** Your brief says centre hero or height gauge for each jump.
   - *Centre hero*: `this._hero(b)` gives `x` and `top` (3.5 m under the ROOKIE arc). After the
     kick, `top` is 13 to 23 m above the lip's level. Size the landmark to that height. Do not
     bring the hero down to lip height.
   - *Height gauge*: copy the fit in `torii.js` (the loop over `xx` that picks the spot and
     height where the three tier arcs pass three marked levels). Use your landmark's own level
     fractions. Flash the level the rider passes (`g.userData.fireX` and `anim`).
3. **Run-in readability.** From `cam=rider` at `windupS` and at mid-ramp, the hero must show
   above the lip. Nothing overhead on the run-in. Nothing within 10 m of any tier's arc,
   including the 9 m behind the rider where the camera flies.
   - Rule of thumb: from the top of the run-in the camera sees over the lip down to about 12 m
     below the lip's level for every 100 m past the lip. From the ramp itself it sees only what
     stands above the lip's level.
   - So a landmark near the lip must rise above the lip's level, and a landmark in the landing
     (100 m and more below the lip) only shows from the top of the run-in, and only if it is
     very tall.
4. **Themed kicker and run-in.** Export a `dress` object from your landmark module (shared prep
   P4) to replace the timber tower, the taped funnel, the name arch or the boardwalk with your
   arena's version. Keep the kicker's riding surface, width (20 m) and lip height as the sim
   has them. Do not change the tier paint.
5. **LEGEND lands on the landmark.** Add a `perch` to your `BOSS_KICK` line and build the
   structure where `bossPerchX` and `bossPerchTop` say it is. Rules (`AUDIT.md` 3.4):
   - The deck's top runs from the LEGEND arc's height at its near edge (`dx` before the zone
     centre) to `endH` above the landing at its far edge. Keep `endH` at 4 to 6 m. The rider
     leaves the deck moving along it, so the drop to the snow is short.
   - Default shape: a low deck parallel to the landing. `dx` about -4 (5 m up), `endH` 5,
     18 to 24 m long.
   - The deck must take at least 0.5 s to cross, or it reads as a one-frame tap.
   - Make it read from the air: a glowing near edge, bright edges, a dark top.
   - The deck spans the landing's width, because the catch only looks at `x`. If your landmark
     is narrower, ask for a width check in `_bossPerch` (coordinator) and say so in your notes.
   - PRO and ROOKIE riders pass under it. Follow a PRO rider in the preview and check that the
     camera does not clip the low end. If it does, raise `endH`.
   - The final touchdown must be on the built landing (the test from shared prep P2).
6. **Backdrop and valley.** If the arena's hero is on the horizon for this lap, place it per
   jump like `_volcanoHorizon` does, self-lit (emissive = colour times 0.75), and set
   `g.userData.valley = [s0, s1, s2, s3]` so the horizon ranges sink over the run-in.
7. **Show moment.** Cosmetic, no collision, fired for the player's own rider (`fireX` or the
   default at 22% of the flight). Mark every animated piece `userData.dynamic = true`.
8. **Dressing.** Keep trees and props off the hero's side and out of the flight corridor.

## 3. Models (GLB, headless Blender)

- `pip install bpy` gives headless Blender 5.3 on Python 3.13 (checked in this container on
  2026-11-30: `bpy 5.3.0` is on the index).
- One build script per model in `art/landmarks/<name>-build.py`, fully procedural where you
  can (see `fuji-build.py`), or an edit script for a model the person supplies (see
  `pagoda-edit.py`).
- Draco and meshopt are not available. Decimate in Blender, export **without normals**, a few
  flat materials, no textures. `loadLandmark(name)` computes normals and sets flat shading.
- Always build a procedural placeholder first and swap the GLB in when it loads, as `torii.js`
  does. The jump must work if the GLB fails to load.
- View models in `tools/landmark-view/` before putting them in the game.
- When the person sends a competing GLB: build ours too, run a blind panel of three (art, tech,
  play), take the winner as the base, merge the best parts in Blender, and say who won and why.

## 4. Budgets (measured per jump with `BossScenery.stats`)

| Item | High | Medium | Low |
|---|---|---|---|
| Static meshes after the bake | 40 | 30 | 20 |
| Instanced meshes (kits, crowd, chairs) | 8 | 6 | 3 |
| Dynamic meshes (show moment, moving set piece) | 30 | 20 | 10 |
| Shadow casters | The kicker and the hero | The hero | None |
| Triangles, GLBs included | 60,000 | 30,000 | 12,000 |
| Hero GLB | 20,000 triangles, 0.5 MB | Same file | Placeholder shape only |
| Crowd or other instances | 1,500 | 600 | 200 |
| Transparent or additive meshes (smoke, flame, lasers) | 20 | 12 | 6 |
| New GLB download per arena | 1.5 MB total | | |

Report the numbers for each jump in your pull request. The quality tier is the game's existing
one. If you cannot find how a module reads it, ask the coordinator instead of guessing.

## 5. Verify

For every jump, before you call it done:

1. `npm test` passes. Your arena's test file has, per jump: the tiers land in their zones on
   three vehicles (already covered by the shared test, so only add what is specific), the perch
   catches LEGEND and not PRO, and the final touchdown is on the landing.
2. `node tools/boss/fly.mjs --jumps N` output pasted into the pull request.
3. Preview shots with `cam=rider` at four points (top of the run-in, mid-ramp, lip plus 30 m,
   the landing) for ROOKIE and LEGEND:
   `npm run preview:dev`, then `?boss=1&lap=race&s=<s>&cam=rider&tier=LEGEND`. Under swiftshader, slow the
   game for screenshots with `__apexDrop.setFixedDt(1 / 60)`.
4. Real game: fly it on skis, board and bike at ratios 0.97, 1.04 and 1.12 with a pop. Check
   the tier, the landing x and the perch.
5. `BossScenery.stats` numbers inside section 4.

## 6. What to hand over

- Screenshots and a contact sheet per jump in `/mnt/project-files/boss-jumps/<arena>/`.
- A short note in your pull request for each jump: what you built, the kick you ended on and
  why, what you changed from the brief and why, and what you want the person to look at.
- If you want a competing model from the person, say which prompt in `GLB-PROMPTS.md` to use
  (or add one). The person is away for hours at a time, so never wait for a model: ship ours and
  swap later.
- Things you decided for the person go in a list at the top of the pull request, so they can
  overrule them.

## 7. Things that are not in scope

Chicken line, hero camera cut, boss pose, Crown, Boss Book, bots on boss jumps, the finish in
the air, bullet time, the room-wide LEGEND tag, Neon variants, wingsuit versions. They are
"later" in `../PLAN.md` section 13. Do not build them, and do not build things that block them.
