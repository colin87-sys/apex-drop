# WS2-light open gaps (for the WS11 integration pass)

The loop ended on **diminishing** returns after 6 rounds. Every verdict was LOSE ("target clearly better").

- **Best:** round 4, commit `f47d8c2`, weighted 4.80. The branch `aaa/ws2-light` and `aaa/best/ws2-light` both point at this commit.
- **Last:** round 6, commit `9589f8b`, weighted 4.70. It was not kept.
- Weighted scores by round: r1 3.86, r2 3.64, r3 4.36, r4 4.80, r5 4.45, r6 4.70 (also in `summary.json`).

`notes.md` in this folder was kept from the round-6 head. It describes work from rounds 5 and 6 that is **not** in the branch code: the rider fixed-step shade and dots, the dark-cloth lift, the `puffLight` scalloped puffs and the wider rim band. Those are the first things to try again on top of `f47d8c2`; see "Next" in notes.md.

Below, defects come from the round-4 critic (best) and the round-6 critic (last). Ids are `r4-*` and `r6-*`, and the full text is in `round-04.json` and `round-06.json`. Owners are assigned from the PLAN.md ownership map and the round notes (for example, the r3-1/r4-1 kicker blobs were confirmed as WS4 deck decals with a greykit render).

## Owned by WS2-light (lighting, shadows, post, grade)

- **Rider cel and rim (r4-4, r6-4; major in both rounds).** No hard cel terminator and no coloured key-side rim reads on any rider. The canyon bike rider still shows a uniform cyan outline. Round 6 had a fixed-step shade and a full biome rim colour (not in f47d8c2), and the critic still said "lit flat". It needs a stronger step and a thicker rim, and the ink weight should vary with distance.
- **Big forms lit flat (r4-6, r6-6; major).** The `form` hook (round 4) helped the canyon ground, but the alpine right mountain is still one blue-violet value and the lower half of the alpine hero is empty lilac snow. Part of this belongs to others: the flat blue mountain is WS1's sky far range, and the empty snow needs WS3 surface detail and WS5 props.
- **Halftone shadow wash on snow (r6-12; major).** Saturated blue halftone shadows with hard straight edges on alpine snow read as water or a decal. Shared with WS3, which owns the terrain dots (tDots): lower the shadow saturation on snow and fade the dot density at shadow edges.
- **Light drama and god rays (r6-7; major).** No sun shafts in alpine or canyon, the sun has no bloom, and the key reads flat and frontal. PLAN gives WS2 optional high-tier shafts for chasm and sunset. The notes left god rays to WS1 because of the post draw budget. WS11 has to decide who owns this.
- **Canyon rider cast shadow (r3-11, still open in r4).** The shadow is a scribbled violet loop offset from the bike, caused by the spoked wheels at key elevation 26. Try a higher hero-only key for the near cascade, or stop the thin wheel meshes from casting.
- **Ring emissive bloom (r6-9, r5-13).** Rings have no glow or bloom. The emissive inner tube is WS4's; WS2's bloom threshold has to let it bloom.

## Owned by other work streams

### WS4-course
- **Sunset kicker deck (r4-1, r6-1; blocker).** In round 4 the black blobs, band and lilac dotted holes on the deck read as a corrupt shadow. They are WS4 deck decals. In round 6 the kicker reads as a flat yellow overpass with a dark underpass. It needs a bevelled lip, a separate side wall with a chevron decal, and no decal stacking on the deck. The hero framing is also part of this; see "Shot framing".
- **Chasm gameplay clutter (r4-2, r6-2; blocker).** Giant rings or lime chevrons sit close to the camera. Fade or cull lane markers within about 15 m. Laser trails also add clutter; see WS10.
- **Paint splats (r4-5, r6-5; major).** Huge flat neon pools fill the lower 40% of the sunset and alpine gameplay frames. Cut their area by about 70%, keep them at feature bases, and add spatter edges.
- **Floating sky hoop (r4-7, r6-9).** A cyan diamond or triangle in a gold hoop floats in the alpine sky with no anchor. Anchor it or remove it.
- **Oversized gems (r4-8, r6-13).** Flat octahedra with no glow compete with the rider. Scale them down and add glow and a sparkle.
- **Crates (r4-9, r6-10).** They lean, float or clip into the slope and have no bevel or contact shadow.
- **Same gantry everywhere (r6-11).** The same purple gantry and signs appear in every biome, and in the canyon hero the beam cuts across the rider's head.
- **Ring look (r6-9).** Rings have no emissive inner neon line. This is shared with WS2's bloom.
- **Ice hero marker discs (r4-13).** Flat discs and pads float above and below the rider.

### WS9-riders (and the nameplate UI)
- **Nameplate clutter (r4-12, r6-3; blocker in r6).** Plates overlap each other (TORQ-17 over -34), get clipped (ZED-08, DRIFT-44), sit over the gantry signs, and ECHO-16 is cut by the sun. Plates need screen-space declutter, a distance cut-off and a cap of about 3.
- **NPC riders (r4-4, r6-4, r6-17).** NPCs are thin stick figures, and canyon NPCs ride snowboards on dirt.

### WS10-fx
- **Dust and spray (r4-3 major, r6-14 minor).** In round 4 the canyon dust is strings of inked balls. Round 6's `puffLight` hook (WS2 side, not in f47d8c2) improved this to cartoon puffs, but they still read as a line of separate balls. Merge them into one plume anchored at the rear wheel.
- **Laser trails (r4-2, r6-2).** Opponent trails bury the chasm centre. Cap them near the player.

### WS3-terrain / WS7-chasm
- **Ice cell grid (r4-11, r6-8; major).** An even hex-cell grid on the chasm walls and the ice-hero centre block reads as turtle shell. The crystals are flat prisms, and the centre peak is a flat white triangle.
- **Canyon far mesas and river (r4-15, r6-16; minor).** Stretched vertical stripes on the mesa faces, and the river is a flat cyan ribbon (WS3 vista/water, WS6 tuning).

### WS1-sky / WS3 vista
- **Smudge on the sunset cone mountain (r4-14, r6-15; minor).** A dark red blot sits on the right orange cone.
- **God rays and sun bloom (r6-7).** See the WS2 entry; ownership is open.

### WS5-alpine / WS6-canyon / WS8-sunset (biome kits)
- **Bare alpine and canyon foregrounds (r6-6).** No pines, lodge or lift (WS5); no boulders or shrubs (WS6).
- **Sunset set dressing (r4-10, r5-8).** The flank walls are bare orange slabs, with no floodlights, crowd, flags or start arch (WS8, with WS4 for the wall material).

### Shot framing (WS0 shots.json / WS11)
- **Sunset hero (r6-1).** Rebuild the shot around a curved kicker lip in the foreground with a big rider against the sky. Right now the rider is a small dark figure on a cloud above an overpass.
- **Ice hero (r4-13).** The rider is tiny inside the ring; frame the rider larger.
