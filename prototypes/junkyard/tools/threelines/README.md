# THREE LINES (map `threelines`): offline tools

Plan: `/mnt/project-files/three-lines/PLAN.md`. Three real Shredders lines from one hub: Peak Park top line, Maple Acres Lower
Area middle lane, Petrov Village top to Row B. Every feature is the real placement at its recorded transform; each line is moved
as one rigid block (a quarter turn, whole terrain cells sideways, one height shift).

The packs are not committed. Point `TL_PACKS` at a folder holding `peakpark_top/`, `maple/maple_lower_datapack/` and
`petrov/petrov_datapack/` (unzipped from the project files: `three-lines/peakpark_top/`, `maple-lower/maple_lower_datapack.zip`,
`petrov-line/petrov_datapack.zip`). Python 3 with numpy, Pillow and scipy. Run in this order, all writing to one out folder:

```sh
python3 -I tools/threelines/layout.py   <out>   # PLAN 3.3: all 64 turn combinations, separations, the 3.5 acceptance -> layout.json
python3 -I tools/threelines/census.py   <out>   # PLAN 5.2: every placement within 40 m of each line, candidates per gap -> census.json, census.md
python3 -I tools/threelines/compose.py  <out>   # PLAN 3.4/3.5: the composite heightfield (cores exact, feather, harmonic filler, hub) -> composite.npz/json
python3 -I tools/threelines/overview.py <out>   # the overview picture -> overview.png
python3 -I tools/threelines/spec.py     <out>   # one feature spec from the three packs, moved by the blocks; mesh identity checks -> threelines_spec.json, threelines_geom.npz, mesh_check.json
```

| File | What |
|---|---|
| `packs.py` | the three pack readers: terrain crop (raw uint16), guide path, height formula |
| `blocks.py` | the rigid block move (quarter turn clockwise = Unity +yaw, whole cells, one height shift) and its 4 x 4 |
| `layout.py` | the fan search and the layout acceptance |
| `census.py` | the 40 m neighbour census |
| `compose.py` | the composite heightfield |
| `overview.py` | the overview picture |
| `meshio.py` | OBJ reader, affine fit, vertical ray cast |
| `spec.py` | the merged feature spec (records, parts, meshes) and the PLAN 9.2 mesh check |

## Decisions recorded here

- Turns: Peak Park 180 degrees, Maple Acres 0, Petrov 90 clockwise (PLAN 3.3). The full 64-way search (`layout.json`) also finds this
  arrangement acceptable; one other arrangement (Peak 270, Maple 0, Petrov 180, or any rotation of it) keeps the lines a little further
  apart at 40 m (70.6 m against 60.7 m at the closest pair). The plan's arrangement is kept.
- Starts: on a ring of 12 m around the hub centre (the pad's rim), in the direction each turned line first heads.
- Height scale: one scale for the composite, 1200 / 32766 (Unity kMaxHeight; the Frozen Wood fence poles prove it). The Peak Park and Petrov
  packs state 1200 / 32767. Their stored integers are copied unchanged, so the ground under their features reads 1.6 to 3.5 cm higher at
  Peak Park (y 577 to 1068) and 0.2 to 0.9 cm higher at Petrov than those packs' own metre numbers. Maple Acres matches exactly.
- Diagonal: Unity's terrain collider splits every cell along (i, j)-(i+1, j+1). A quarter turn makes that the other diagonal, so the
  composite carries a per-cell diagonal mask (Petrov's block reads diagonal `b`, the other two `a`).
- ParkKickFeature08: the COL mesh shares the visual's local transform (a quarter turn about x, scale 0.0254 and an offset of 0 or -0.5 root
  units that differs by placement). The visual's matrix is fitted to its baked world copy (0.13 mm) and the COL uses it.
