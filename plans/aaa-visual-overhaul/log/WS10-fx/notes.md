# WS10-fx notes (effects): toy build 1

Direction: stylised toy world. Effects are chunky clay puffs, flat bright stars and diamonds,
clean flat ribbons and flat streaks. No soft smoke, no grain, no bloom haze, no depth reads.

## Approach
Replaced the legacy adapter (TrailTracks + ParticleSystem, tagged legacyFx) with next/fx/:

| File | Draws | What |
|---|---|---|
| `puffs.js` | 1 | InstancedMesh of camera-facing quads cut to a disc, with a sphere normal rebuilt from the disc coordinate. Registry 'lambert' material (makeMaterial), so the global toon ramp, the coloured shade and the aerial fog apply. Opaque and depth-writing, so the final pass inks them. Pops in, swells, shrinks to nothing (no alpha). 2 tris per live puff, cap 400 |
| `bits.js` | 1 | InstancedMesh of a flat 4-point star (8 tris); a per-instance attribute moves the inner vertices: sharp star or upright diamond. Registry 'basic' (unlit, fogged). Sparkles, rail sparks, boost/APEX embers, burst confetti, dirt pebbles, snow chips. Cap 420 |
| `ribbons.js` | 1 | Wingsuit jet trails: one interleaved dynamic buffer, 14 trails x 32 quads (local pair + 6 remote wingsuits). Only each trail's head quad is rewritten per frame (one small update range); taper, fade, camera-facing and ageing run in the vertex shader from per-vertex birth times. Accent band with a cream core stripe. Hidden when no trail is live |
| `streaks.js` | 1 | Speed lines: 12 thin diamonds in camera space on an ellipse just inside the screen edge, pointing in, sliding out. Count 0 (no draw) below ~125 km/h |
| `trench.js` | 1 | Carve trench / tyre rut: the legacy stamping (terrain-conforming quads, sub-stepped, 1-2 lanes per vehicle) with a MULTIPLY blend and a flat lavender (snow) / brown (dirt) tint, so the band darkens whatever the terrain shader lit there instead of being painted on. Hidden when empty |
| `system.js` | - | Emission rules (local + remote riders), burst(), ambient sparkles, tier caps |
| `palette.js` | - | Per-surface colours from the toy palette (cream/lavender snow, ochre/rust dust, pale ice) |
| `index.js` | - | createFx: same interface as before + warmup() for staged shots |

Max 5 fx draws, typically 2-4. Instanced counts are compacted every frame (mesh.count = live),
and zero-count meshes issue no GL draw (three skips primcount 0), so idle effects cost nothing.

Look per effect:
- Carve spray / powder: cream puffs (lit) with a lavender crescent (toon shade). The disc normal
  is bent toward the sun and up so a puff reads as a lit ball with a shaded rim even against the
  light (the first pass with plain sphere normals read as dark lavender blobs in backlight).
  Ski throws from both edges; hard carve adds puff rate and snow-chip diamonds.
- Canyon dust roost: larger, longer-lived ochre/sand/rust puffs that hang (low gravity), plus
  rust pebble diamonds. Ice: pale blue-white puffs plus glitter stars.
- Landing / event bursts: a horizontal ring of puffs expanding outward (surface colours), plus
  confetti stars in the event colour when the colour is vivid (gold, cyan, pink) or chips when
  it is neutral. Particles inherit 80% of the rider's velocity so the ring stays readable
  instead of being left behind at 45 m/s.
- Jet trails: accent colour of the local rider's colourway (`getColourway(outfit.colourway).accent`),
  gold while proximity-flying, cyan fallback. Remote trails use the rider colour, thinner and
  with 55% of the life so the local pair stays the hero.
- Speed lines: a few flat cream streaks at the screen sides at speed, more on boost/APEX.
- Ambient sparkles (sparse, 18-40 by tier): snow glints twinkling on the ground ahead, canyon
  dust motes drifting up, ice glitter in the air.
- Near-camera: puffs shrink away inside 2-7 m, bits inside 0.8-2.5 m, ribbons narrow and fade
  inside 1.2-6 m, so nothing fills the lens.

Remote riders (section 6 cap): one zero-allocation pass over game.rivals picks the nearest
grounded riders within 75 m of the local rider for spray (high 12, medium 8, low 5) and the
nearest airborne wingsuits within 130 m for trails (6/6/3, stable slot per rider). Riders behind
the camera, downed, or beyond range emit nothing. All in the same buffers: 0 extra draws.

Tiers: rate x1 / 0.85 / 0.7, sparkles 40 / 30 / 18. Low gets no ink (WS2) but the puffs still read
as round toon balls.

## Shared-file changes (minimal, noted)
- `backend.js`: `gfx.fx = fx`; `adoptRider` passes the rider to fx (trail accent);
  `shotWarmup(game, rider)` replays ~0.9 s of riding through fx.warmup (rider and rivals moved
  back along s, restored after), so staged stills show spray/trails in flight. Shots never call
  emitContinuous/update, so without this the effects would never appear in a shot.
- No other shared or legacy file touched. `?gfx=legacy` H1-resort and G-canyon-a renders are
  byte-identical before/after (md5 of the PNGs).

## Budget (npm run budget, high/medium/low x H1,H2,H3,G-alpine-a,G-canyon-a,G-chasm-b: PASSED)
- gated calls high 34-65 / 200, medium 31-62 / 140, low 27-58 / 100.
- gated tris high 284-310k, medium 284-310k, low 284-309k / 350k (low unchanged in practice:
  fx is ~1.0-1.6k tris; the ~300k is legacy course/riders and terrain, not fx).
- fx category: 4 main draws, 0 shadow, 1.0-1.6k tris in every shot (legacyFx was 4 draws, 2.1k).
- legacy calls removed: 4 per shot (all of legacyFx; legacy total 198 -> 194 on H1, etc.).
  The gated count rises by 3 because fx draws are now gated (not subtracted as legacy).
- programs: -7 per shot (79 -> 72 on H1 high): 5 fx programs instead of the legacy set.
- tests/ws10-fx.test.mjs: patch points exist; 63 riders x 3 vehicles x 3 tiers for 2 s stay
  inside the pool caps and under 40k fx triangles; out-of-range riders emit nothing; trench
  stamps and clears.

## Renders checked
/tmp/WS10-fx-toy/r3-high, r4-medium, r4-low (6 shots each) and /tmp/WS10-fx-toy/burst
(landing ring 60/180 ms after the event, snow and canyon).
- 15 m: local spray, ring and trench read clearly; trails start at the wingtips.
- 60 m: remote spray reads as small cream/ochre puffs at the riders' feet; remote trails as
  thin coloured lines.
- 130 m: remote riders beyond 75 m (spray) / 130 m (trails) emit nothing by design.

## Open issues / next
- Puffs are flat billboards: where one crosses the snow its bottom is cut flat by the ground
  (reads as sitting on the snow, but a soft clip would be nicer; would need a depth read, which
  is off-limits on low). Pull-toward-camera of half a radius already hides most of it.
- Canyon pack (G-canyon-a) is busy with 8-12 dusty riders; tune remote dust rate/size with the
  critic. Local dust near the bottom edge can still be large on a hard right steer.
- Trench is laid on top (multiply decal + polygon offset), not pressed into the WS3 terrain
  shader. A true in-shader trench needs a track-space mask texture WS3 samples; propose to WS3.
  Remote riders get no trench (cost/clutter).
- Wingtip offsets (+-1.15 m, +1.35 m) are fitted by eye to the current toy wingsuit rider;
  remote offsets (+-1.2 m, +0.6 m) to the legacy rivals. Re-fit when WS9 lands its riders, or
  read wingtip anchors from the rider rig if it exposes them.
- Remote positions are computed from sim (s, u, h); if WS9 smooths rider positions, fx should
  read WS9's positions instead so spray stays at the feet.
- No WS10 isolation strips yet (pieceShots: 4-frame strips at 60 ms): the scratch burst capture
  is a start; make it a tools/visual piece shot next round.
- Game mode does not precompile programs (only shots call whenReady); fx meshes stay visible
  with count 0 so a precompile would catch them, but the first spray in a real run may hitch
  once. WS11 item.
