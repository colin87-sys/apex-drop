# Toy rider pieces (Blender)

Toy riders are built in Blender (headless `bpy` 4.2) from code, skinned to one shared rig, and
exported as small `.glb` files in `public/assets/toy/`. The game loads them with `?toy=1`.

## Run

```sh
tools/models/blender/setup.sh            # once: bpy into a venv (default ~/.apex-bpy)
PY=~/.apex-bpy/bin/python                # in the cloud session: /tmp/claude-0/bpyenv/bin/python
$PY tools/models/blender/toy/base.py               # base helmet / hoodie / baggy pants / boots
$PY tools/models/blender/toy/chars/shark.py        # one character: 4 glbs
$PY tools/models/blender/toy/chars/shark.py head   # just one slot (head|top|bottom|feet)
```

After changing `src/render/toy/rig.js` or `palette.js`, run `node tools/models/blender/toy/export_rig.mjs`.

## Compare against a concept sheet

Needs the dev server (`npx vite --port 4173 --strictPort --host 127.0.0.1`) and `NODE_PATH=$(npm root -g)`.

```sh
python3 -I tools/models/toy/sheet_compare.py SHEET.png OUT.png --parts toy_head_shark,toy_top_hoodie,toy_bottom_cargo,toy_feet_boots
python3 -I tools/models/toy/sheet_compare.py shark_boots.png OUT.png --parts toy_feet_shark --boot
```

It renders the parts in the sheet's four views (front, side, back, three-quarter), scales our figure to
the sheet's, and writes `OUT.png` (sheet / ours / silhouette overlay: red = sheet only, blue = ours
only) plus `OUT_sil64.png` (both silhouettes at 64 px tall), and prints per-view silhouette IoU.
Module sheets show one piece worn on the plain grey base rider, so pass the base files for the other
three slots (`toy_head_base`, `toy_top_hoodie`, `toy_bottom_cargo`, `toy_feet_boots`). Boot sheets show
one boot: use `--boot` and pass only the feet file.

## Files

- `lib.py`: Blender primitives in GAME coordinates, palette UVs, skin weights, AO bake, `finalize()`.
- `kit.py`: shared toy building blocks (helmet shell, visor, screen, ear cups + headband, hoodie body,
  sleeves, gloves, pelvis, baggy legs, sneaker boots), graphics bands (`conform_band` with `zigzag`,
  `chevron`, `flames` edges) and surface treatments (`fur_clumps`, `quilt_rings`, `quilt_along`).
- `base.py`: the base rider. `chars/<name>.py`: one character each.

## Conventions

- GAME space: Y up, the rider faces -Z, +X is the rider's right. `J` holds landmarks
  (`J['head']` helmet centre, `J['neck']`, `J['shoulderL']`, `J['elbowL']`, `J['wristL']`, `J['hipL']`,
  `J['kneeL']`, `J['ankleL']`, ...). `kit.HC`/`kit.HR` are the helmet centre/radii; `helmet_point(az, el, grow)`
  gives a point on the shell (az 0 = front, + = rider's right; el up).
- Every object takes `part=` (palette row name, see `src/render/toy/palette.js` `TOY_PARTS`), `shade=`
  (-2..2) and `rig=` (`head`, `torso`, `arm`, `hand`, `pelvis`, `leg`, `foot`, or a bone name). A
  `paint=lambda centre, normal: (part, shade) | None` recolours faces (after decimation, per face).
- Each piece carries its own palette (`finalize(..., palette={'primary': '#hex', ...})`), so part names
  are just slots inside that piece: use `primary`/`secondary`/`tertiary`/`trim`/`dark`/`white`/
  `detail1-3`/`metal`/`sole` freely. `visor` is the dark glossy glass. `glow`/`glow2` emit (bloom) and
  skip AO. Up to 16 parts per piece.
- Triangle budgets per piece are enforced by `finalize()` with even decimation (`lib.BUDGET`: head 4200,
  top 4600, bottom 3200, feet 2600). Keep small details as separate small objects (< 300 tris are not
  decimated), and keep big smooth shapes simple.
- Output names: `toy_head_<name>.glb`, `toy_top_<name>.glb`, `toy_bottom_<name>.glb`, `toy_feet_<name>.glb`.
- Helmets: `finish_head(objs, 'toy_head_<name>', palette, eyes=..., eye_colour=...)` adds the eye screen
  (uv 0..1 over the visor). Eye styles: `pill` (sheet default), `tall`, `slant`, `pixel`, `dot`, `happy`,
  `angry`, `heart`, `star`, `wink`, `bars`, ... (`src/render/toy/eyes.js`). A non-egg head (e.g. a TV box)
  builds its own screen patch with `superellipse_patch(..., uv=True)` named `screen_src` and passes it as
  `finalize(..., screen=obj)`.
