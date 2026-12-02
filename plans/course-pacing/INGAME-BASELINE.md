# In-game baseline (real browser build, before any change)

Chromium + Playwright against `vite` dev server on main @17a7216, phone-landscape viewport 844x390.
The real page's `__apexDrop.game` was stepped at 1/60 s with the page's own `controls.sample()`
plus a line-following steer (same as the plan's ride.mjs), home vehicle per biome, no pops/boost.
One minute of riding (about 3.6-3.9 km, alpine -> canyon -> chasm start). Script: scripts/ingame-probe.cjs.

| Measure | Live flags | ?air=2&handling=2&balance=2&boss=1 |
|---|---|---|
| Ramp time, designed jump L/XL | 0.25-0.33 s | 0.28 s |
| Ramp time, mini kickers | 0.02-0.17 s (med 0.12 alpine) | 0.02-0.17 s |
| Boss lip | n/a | 0.72-0.82 s |
| Rail grind | 0.37-0.77 s, median 0.57 (alpine) | 0.23-0.60 s, median 0.53 |
| Ground time between landing/rail end and next launch | median 0.68 s alpine, 0.20 s canyon | median 0.95 s alpine, 1.8 s canyon |
| Air (non-boss) | median 0.6-0.75 s, up to 1.1 s; peak heights up to 6.5 m | median 0.63 s; big hits 3-3.7 s |
| Landing grades | 7 sweet, 10 knuckle, 5 none | 17 clean, 2 flat |

Agrees with the plan's sim numbers (PLAN section 3): ramps ~0.3 s or less, rails ~0.5 s, about half a second of ground between features.
