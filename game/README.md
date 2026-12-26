# The Honey Guardian

A free, static browser game served at `/game/`. No build step, backend, account or paid service.

- Run locally from the repository root: `python3 -m http.server 8000`, then open `http://localhost:8000/game/`.
- `js/levels/` one side-scrolling mission per file (positions, jobs, foes), loaded when played. The engine is `js/core/side-scene.js`. `js/content/` cards, sources and the level list.
- `js/map/` the illustrated adventure map (SVG and CSS animation). `js/core/` start-up, living hive and the mission engine. `js/ui/` menus and cards. `js/art/` all drawing.
- Progress is saved in the browser under `sgh-honeybee`.
- `vendor/` holds Phaser 3.90.0 (MIT, see `vendor/PHASER-LICENSE.md`), served locally because of the page's security policy.
- Every knowledge card lists source IDs; keep card text to 30 to 60 words and add a source for any new fact.
- The hero and villain are the brand's own Mecha Guardian and Corrupted Honey Sorcerer (`img/`, cut from the character sheets). Creatures and facts come from real honeybee threats; see sources S35 and S36.
