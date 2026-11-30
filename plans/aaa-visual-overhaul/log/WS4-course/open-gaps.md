# WS4-course open gaps (for the integration pass)

The critic loop ended after round 5 on diminishing returns (best so far rose by less than 0.3
over rounds 4 and 5). Every round was LOSE ("target clearly better").

| Round | Commit  | Weighted |
|-------|---------|----------|
| 1     | d0e819c | 2.68     |
| 2     | 0a4806d | 4.86     |
| 3     | 965e614 | **5.27** (best) |
| 4     | 90c4bc5 | 5.10     |
| 5     | 18dab58 | 5.09 (last) |

**Branch state.** `aaa/ws4-course` and `aaa/best/ws4-course` now point at the best commit,
965e614 (round 3). The round 4 and 5 commits (34ce775 merge, 90c4bc5, 18dab58) are no longer on
the branch. They are kept on `aaa/archive/ws4-course-r5` (18dab58). `notes.md` in this folder is
the round 5 version and describes round 4 and 5 work that is **not** in the code at 965e614.

**Worth taking from the archive.** Rounds 4 and 5 scored a little lower overall, but the critic
marked several round 3 defects fixed or improved there: the fork gantry was removed (r3-3,
fixed), the near chevron thermals were culled (r3-5, fixed), the sky target was hung from a crane
arm (r3-12, fixed), the jagged sign chevrons went with the gantry (r3-13, fixed), the zigzag and
plank seams improved, the rail posts got varied tags, the canyon crates were varied, and the
smash crates now show in the H2 crop. WS11 can cherry-pick them one at a time and re-shoot.

Defects below come from the round 3 critic (best, `round-03.json`) and the round 5 critic
(last, `round-05.json`), grouped by owner. Where one defect shows up in both rounds, it is listed
once with both ids. When I write "likely" about an owner, I took it from PLAN.md section 7 or
from `notes.md` and did not confirm it in code.

## WS4-course (this piece: `src/render/next/course/`)

- **r3-2 / r5-1 (blocker) Kicker missing from its own hero crop.** The kicker crop shows
  mountains, the rider's back, a slab and at most a small yellow wedge at the bottom edge. The
  target has a huge yellow ramp with black dripping stencil chevrons, a snow lip and heavy ink
  filling the lower two thirds. Geometry limit (notes.md): the sim kicker is 43-65 m from the
  H1 camera and sits just below the crop. The only object that could reach the crop would be a
  roughly 40 m off-course landmark, which was rejected as a fake feature. Needs a staging change
  (see WS0/WS11 below) or a harder-reading real kicker. At 965e614 the fork gantry sign also
  stands in for the kicker (r3-3, below).
- **r3-1 / r5-4 (blocker at r3, major at r5) Crates crop.** At 965e614 the crop is empty
  orange dirt, and the crates are a red sliver at the top edge. In round 5 (archive) the smash
  lead-in crates fill the top third, but they are cut off at the top, with no top face, bevel or
  ink silhouette, so they read as signboards on legs. Target: three chunky bevelled crates, a
  chevron front, a bolt splatter side, a hazard base, thick ink. Limit (notes.md): the crop is
  ground 3-10 m ahead of a 2.3 m eye.
- **r3-3 (major) Fork lane gantry.** At 965e614 the start gantry with three billboard signs
  fills the top half of alpine and sunset gameplay and reads like a UI menu. Fixed in round 4
  (archive), where it was removed.
- **r3-6 / r5-10 (major) course_midground (sunset).** There is no full gate arch. At 965e614 an
  orange slab clips the right fifth of the frame. In round 5 only a checker post is cut off at
  the right edge with a banner on top, and three lime rings tangle together. Fix: frame the
  full orange and cream striped arch with a purple splat and chevrons at mid distance, and space
  out the rings. The warm sunset grade is WS2/WS8 (below).
- **r3-7 / r5-9 (major) Rail crop.** The lower 60 % of the frame is blank lilac snow. At 965e614
  the rail has tiny supports and no tagged posts. In round 5 (archive) the posts are tagged but
  hang from the rail on stubby plates and never meet the snow. Fix: plant the posts in snow
  mounds, cast one crisp halftone rail shadow, and add sparse cyan and yellow spray.
- **r3-9 / r5-8 (major) Star wall.** At 965e614 there is a plain checker side box with no
  plank grain or zigzag. In round 5 the zigzag reads, but the top lip is a purple drip band with
  no snow, and the wall reads as a long low fence, not a tall wedge. Fix: add a snow cap mesh on
  the lip and steepen the profile. For the blue-halftone ground, see WS3/WS2.
- **r3-8 / r5-6 (major) No hard key band or coloured rim on features.** The kicker, rail, star
  wall, crates and ring are flat fills. The round 4-5 cyan trims read as painted strips, not
  light. Fix: a stepped N-dot-L key band and a fresnel rim in the course shade hook, tinted per
  biome. This is shared with WS2, whose global rim turns grazing crate faces pale blue
  (notes.md).
- **r3-10 (major) Canyon flank crates read as one tiled wall.** Improved in rounds 4-5
  (archive): sets, sizes, stacks and gaps. Round 5 still says they are mirrored on both flanks.
  Shared with WS6.
- **r3-5 (major) Huge lime chevron thermals in front of the chasm camera.** Fixed in round 4
  (archive): smaller, and culled within 20 m.
- **r5-2 (blocker, shared) Chasm ring unreadable.** About 30 debris chips, full-screen speed
  lines, eight tags and other wingsuiters bury the ring. WS4 part: give the next ring a glow or
  halo (notes.md: about +1 draw). The debris, speed lines and tags belong to WS10 and WS9
  (below).
- **r3-12 / r5-13 (minor) Sky target.** At 965e614 it floats in the alpine sky. Round 4 hung it
  from a crane arm, but round 5 says it is still the biggest, brightest thing in the centre of
  the frame. Fix: shrink it further or move it off the centre line.
- **r3-13 (minor) Jagged gantry sign chevrons.** These are at 965e614 only. They went away with
  the gantry in round 4.
- **r3-14 / r5-12 (minor) Black specks in the chasm sky.** Round 4 shrank the far gems and round
  5 culled them beyond 38 m, but specks remain. The source may also be WS10 debris (below).

## WS3-terrain (likely)

- **r5-3 (major) Ground paint pools in lane colours.** Pools cover 40-50 % of the alpine and
  sunset snow: cyan under the rail, magenta in front of the star wall. WS4 removed its own
  lane-colour splats in round 5. notes.md traces the remaining pools to `terrain/index.js`
  `_splats` (r 5.2, lane colours, at ft.s-13). Fix: shrink them to about a quarter of the size
  and density, and keep feature hues away from matching features.
- **r5-4 (part) Canyon ground.** Plain orange dirt with a purple shadow band fills two thirds of
  the crates crop. Needs tyre ruts and texture.
- **r5-8 / r3-9 (part) Ground under the star wall.** A saturated blue halftone sheet with pale
  ovals, where the target has white snow with a soft blue shadow. This may also be WS2's
  halftone scale.
- **r5-7 (major) Chasm background pyramid.** A plain white flat-faced pyramid with no ink, and a
  beige placeholder-looking blob behind it, dominate the ring crop and chasm gameplay. These
  belong to the far vista (WS3), and WS7 is likely the one to tune them.
- **r5-14 (minor) Alpine mountains.** Smooth cones with no rock ink. This is shared with WS5 for
  pines and the chairlift.

## WS9-riders and HUD name tags (likely)

- **r3-4 / r5-5 (major) Rider pile and stacked name tags.** "TORQ-17" sits over "E-34", and
  "DRIFT-44" and "ZED-08" are clipped. The cluster sits on the vanishing point where the kicker
  and star wall are. This has been flagged every round since r1-9. Fix: a screen-space
  de-overlap pass, only the nearest 3-4 rivals shown, fading beyond about 40 m, and a wider AI
  start grid.
- **r5-2 (part) Chasm tags and riders** cover the next ring's screen bounds. **r5-12 (part)** The
  "EC..-16" tag is cut by the sun disc, so tags should draw above the sun.

## WS10-fx (likely)

- **r3-11 / r5-11 (minor) Snow puffs and canyon dust.** The snow puffs are ink-outlined spheres
  that read as eyeballs or snowballs. The canyon dust is opaque orange bubbles along the lane
  edges and the bottom third. Fix: soft, broken-outline spray sprites at lower opacity and
  count.
- **r5-2 (part) Chasm debris and speed lines.** Cut the debris to a handful and keep the speed
  lines at the screen edges.

## WS2-light / WS8-sunset (likely)

- **r5-10 / r3-6 (part) Sunset palette.** The midground crop is cold violet and mauve, where the
  target has a hot orange-magenta sky and a warm slope grade.
- **r5-6 / r3-8 (part)** The key band and rim need to agree with WS2's global rim and halftone.

## WS0 / WS11 staging (likely)

- **H1 kicker crop and H2 crates crop framing.** The hero cameras and crop rectangles in
  `shots.json` frame ground or sky where the sim places these features (H1: kicker 43-65 m away
  and below the crop; H2: the crop is 3-10 m of ground). Either move the staging camera or crop
  closer to the real kicker and crate run, or accept these two crops as structurally unwinnable
  and weigh them that way.
