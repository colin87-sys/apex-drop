# TORII RUN: the template for every boss jump (lessons, 2026-11-30)

TORII RUN (boss n = 4, lap 1, the Summit) is the first jump taken all the way to "looks and
feels right". The person reviewed each step. This file says what we learned and what the other
jumps should copy. Where it differs from PLAN.md, this file wins. The audit should fold it back
into PLAN.md.

Test build: https://colin87-sys.github.io/apex-drop/boss/ (game) and
https://colin87-sys.github.io/apex-drop/boss/preview/?boss=1&lap=race&s=4250&cam=rider&tier=LEGEND
(preview).

## 1. What changed from the plan, and why

| Plan said | What we do now | Why |
|---|---|---|
| Flat float launch at full lip speed | **Steep kick**: `BOSS_KICK[n] = { fwd, apex }` in `src/sim/boss.js`. Air speed = `fwd` × lip speed (restored on landing), apexes × `apex`. TORII: fwd 0.6, apex 3 | Our approach grade (−0.18) ate the launch angle: 12° relative was about 2° absolute. Riders skimmed over the landmark and never looked down on it. Descenders kickers throw you up at 35 to 45° |
| Run-ins 250 to 330 m | Windups shortened (`BOSS_WINDUP_S = [3.0, 3.25, 3.5]` s) | The person found the run-ins too long |
| Hero dead centre, 3.5 m under ROOKIE | It depends. TORII uses a **height gauge** (below) | From the run-in a centred pagoda hid behind the lip. From above it read as a ladder |
| Landmarks procedural | **GLB landmarks** made in headless Blender, loaded by `loadLandmark(name)` from `public/assets/landmarks/<name>.glb`, with a procedural placeholder until the GLB loads | The person's ChatGPT pagoda beat my procedural one on looks. The Blender-edited mix won on both looks and readability |
| Backdrop peaks as sky-ring shapes | A real GLB backdrop (Fuji), self-lit, plus **valley opening** (`src/render/vista.js`) | The horizon mountain rings hid Fuji's lower slopes |
| LEGEND reward = points + boost | LEGEND also **lands on the landmark**: TORII's perch deck (below) | The person: "legend actually lands on top of that giant torii and gets a nice boost and bonus" |

## 2. The recipe, step by step

1. **Kick.** Give the jump a `BOSS_KICK` entry. Start at fwd 0.6, apex 3, then check the real
   game with `ramp.cjs`-style runs (fly the jump at ratio 0.97 / 1.04 / 1.12 on each vehicle).
   ROOKIE, PRO and LEGEND must each land in their own zone (`tests/boss.test.mjs`).
2. **Camera.** The steep kick uses the low, ahead-looking boss camera (`camera.js`:
   `bossSteep`), so you see the landmark's side, not its roof.
3. **Hero placement.** Pick one of these:
   - *Centre hero* (plan 4.6): top 3.5 m under ROOKIE. Fine when the hero is low and wide (a
     train, a stage roof).
   - *Height gauge* (TORII): a tall hero beside the line, sized so each tier's arc passes a
     different storey (`_tierArc`, levels [0.49, 0.7, 0.88]). The storey you pass flashes gold.
     Your tier is readable from the landmark itself. Best for tall heroes (a pagoda, a tower, a
     statue).
4. **Run-in readability.** From the top of the run-in the hero must show above the lip. Check
   from `cam=rider` at windupS and at mid-ramp. Gatehouses and arches over the run-in hid the
   hero, and the camera clipped into roofs. Keep big overhead pieces off the run-in, and keep
   them clear of every flight path (the camera flies about 9 m behind you).
5. **Landmark on the landing (LEGEND payoff).** Give LEGEND something to land on, not only a
   painted zone. TORII: `BOSS_PERCH` and `bossPerchX` / `bossPerchTop` in `boss.js`, and
   `_bossPerch` in `game.js`.
   - The structure's deck starts on the LEGEND arc. The arc in x doesn't depend on speed,
     because the solve fixes apex and touchdown, so every LEGEND flight crosses the same point.
   - You land on it (+2,500, squash, shake, hitstop, gold burst) and ride across a 22 m deck.
     It has to be about 0.5 s long to feel like a landing: a 3 m beam was a one-frame tap.
   - You pop off the far edge, then drop at full gravity.
   - PRO and ROOKIE are on the ground by then and ride under it.
   - Make the deck read from the air: a glowing near edge and gold edges.
6. **Backdrop and valley.** If the arena has a far landmark (the volcano), call
   `_volcanoHorizon` style placement and set `g.userData.valley = [s0, s1, s2, s3]`. The horizon
   ranges sink smoothly over the run-in and rise after the landing (`vista.open`, read by
   `sky.js`).
7. **Dressing.**
   - A themed tunnel through the run-in (torii every 6 m).
   - Lanterns along the deck.
   - Trees kept clear of the hero's side.
   - Each piece is on the right side for its real reference: the person's own photo put the
     pagoda on the right, with Fuji behind.

## 3. Making GLB landmarks (what works here)

- `pip install bpy` gives headless Blender 5.3 (Python 3.13). Its Draco and meshopt libraries are
  missing, and `npx -y @gltf-transform/cli` is blocked, so:
  - decimate in Blender
  - export **without normals**
  - on load: `computeVertexNormals`, flat shading, `userData.shared`
- Scripts: `art/landmarks/pagoda-edit.py` (recolour into a few flat materials, taper, join,
  remove doubles, dissolve, decimate) and `art/landmarks/fuji-build.py` (fully procedural,
  MODE backdrop or eruption).
- Budgets that worked: pagoda 19k tris / 0.42 MB; Fuji backdrop 65 KB; eruption 84 KB.
- Self-light backdrops (emissive = colour × 0.75): backlit by the sunset they went flat.
- Viewers: `tools/pagoda-turntable/` and `tools/landmark-view/` (normalise the bbox excluding
  plumes and particles).
- Contests: when the person sends a ChatGPT GLB, build ours too and run a blind panel of three
  (art, tech, play). Take the winner as the base, merge the best parts in Blender, and say who
  won and why.
- `public/assets/landmarks/fuji-eruption.glb` exists already for ERUPTION (lap 3); not wired in.

## 4. Code layout (for concurrent work)

- One module per landmark: `src/render/boss/landmarks/<landmark>.js`. Each is called with
  `this` = the BossScenery, so `this._hero`, `this._tierArc`, `this._volcanoHorizon`,
  `this.mats` and so on all work.
- Kits: `src/render/boss/japan.js` (torii, pagoda, cherry, lantern). Add one kit file per arena
  (for example `frost.js`, `rim.js`) rather than growing `bossScenery.js`.
- Sim per jump: `BOSS_KICK[n]` (kick, perch). Keep the shared code (`_launchBoss`, `_landBoss`,
  camera) generic. A second perch-style mechanic should reuse `bossPerchX` / `bossPerchTop`,
  not fork them.
- The shared files several threads will touch: `src/sim/boss.js` (one line per jump in
  `BOSS_KICK`), `src/render/camera.js`, `tests/boss.test.mjs`. Keep edits there small and
  additive.

## 5. Verify like this

- `npm test` (207 pass on 2606baa).
- Preview shots with `cam=rider` at windupS, mid-ramp, lip+30 (air) and the landing, for
  ROOKIE and LEGEND.
- Real game: fly the jump on ski, board and bike at ratios 0.97, 1.04 and 1.12 (pop). Check the
  tier, the landing x and the perch.
- Under swiftshader, slow the game down for screenshots: `__apexDrop.setFixedDt(1/60)`.
- Test build: build to `docs/boss` on main (game and preview). The person approved pushing that
  build to main. Everything else goes through the branch and PR.

## 6. Open for the other jumps

- **Restyle the yellow-chevron ramp.** It looks the same on every jump. Each arena should theme
  its kicker, the way TORII's pagoda-roof lip does.
- **Give LEGEND a landmark landing everywhere** (the person liked this most).
  - Already in the plan: THE GIANT'S BOARD (land on Big Frost's board).
  - Candidates: BREACH (the shark's back or an ice floe), FREIGHT GAP (the train roof), THE DROP
    (the stage roof deck), BROADSIDE (the galleon's deck), ERUPTION (the crater rim).
- **Use the eruption Fuji GLB for ERUPTION**, with the plume leaning away from the flight.
- **The valley opening** works for any jump with a backdrop peak.
