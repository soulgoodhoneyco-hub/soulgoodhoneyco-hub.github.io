# The Honey Guardian (3D)

A browser 3D platformer in the spirit of Astro's Playroom, with the brand's own Mecha Guardian and Corrupted Honey Sorcerer. All levels, models, sound and code are original.

- Run from the repository root with any static server and open `/game/3d/`. `?test=1` exposes the game state for scripted checks.
- `js/chars.js` cast, `js/world.js` scenery, `js/main.js` rules, `js/audio.js` sound. Facts and sources come from `../js/content/`.
- `img/lab_*.webp` are the flat jar labels, cropped from the Guardian character sheet and not altered.
- `vendor/three.min.js` is three.js 0.188.0 (MIT), bundled and minified with esbuild.
