# The Honey Guardian (3D)

A browser 3D platformer in the spirit of Astro's Playroom, with the brand's own Mecha Guardian and Corrupted Honey Sorcerer. All levels, models, sound and code are original.

- Run from the repository root with any static server and open `/game/3d/`. `?test=1` exposes the game state for scripted checks.
- The world is one compact cave (about 90 by 125 metres): free eight bees, the shield over the arena breaks, then a three-part fight (ground, air, charge).
- `js/land.js` the cave: route, ground, pool, shell, skylights. `js/look.js` surfaces, colours, water, honey, tufts and scattered plants. `js/set.js` places everything. `js/life.js` butterflies, birds, petals, lanterns and light shafts. `js/chars.js` the cast, `js/main.js` rules, flight, fight and camera, `js/audio.js` sound. Facts and sources come from `../js/content/`.
- Keys: WASD or arrows run, Space jump and hold to rise, F (or double Space) fly mode, Q down, Shift dash, J punch, K blast. Touch buttons and gamepads do the same.
- `assets/pack.bin` and `pack.json` hold all models; `assets/*.webp` and `env.hdr` the surfaces.
- The Guardian and the Sorcerer were sculpted from the brand's character sheets with TripoSG (MIT licence, run locally) and painted with that same artwork. The label artwork on the jars is the character sheet's own.
- Trees, plants, rocks, ground, stone and sky are photo scans from Poly Haven (CC0, no credit required, https://polyhaven.com).
- `vendor/three.min.js` is three.js 0.188.0 (MIT), bundled and minified with esbuild.
