# The Soul Good Quest

A 2D side-scrolling browser game for Soul Good Honey. Plain JavaScript on a canvas, no build step (three.js, kept in `vendor/`, only draws the title-screen Guardian), no network calls beyond its own files, apart from visit counting (the site’s `js/analytics.js` and Cloudflare Web Analytics).

- `js/stages.js`: the six stages, their missions and small label-colour touches. The first five stages each stand for one honey; the sixth is the Sorcerer’s temple. Distances are in world units; the Guardian is about 126 tall.
- End cards offer the stage's honey with an order link to WhatsApp. Names, sizes and prices are read from the website's `js/products.js`. Orders carry `Ref: game`, or `Ref: game-instagram` and so on when the source is known.
- `js/world.js`, `js/bosses.js`: the rules. They have no drawing code, so they also run in Node for automated play.
- `js/draw.js`, `js/art.js`: the picture. `js/audio.js`: synthesised sound and music. `js/input.js`: keys, touch and controllers.
- `js/guide.js`: the how-to-play practice shown once before the first world (and from the **?** button on the map). One button lights up at a time; only it works until the move is done.
- `js/cards.js`, `js/sources.js`: the honeybee facts shown after each stage, with their sources.
- `img/`: pre-rendered artwork, packed with `atlas.json`. Each stage loads its own scenery when opened.

Progress is kept only in the player's browser (`localStorage`, `sgh-guardian-2d`). `data-open="all"` on `<html>` opens every stage, for previews.

## Living scenery

- `js/bg.js` paints the sky, hills, mist, cloud shadows and sunbeams with WebGL2. Without WebGL2 the game falls back to still layers.
- `js/light.js` marches rays through the shapes on screen for sun shadows, sunlit edges, shafts in the sky and coloured light from glowing things. It switches off on slow devices and from the pause menu.
- `js/life.js` holds the grass, flowers, butterflies and birds. Each plant is a small spring moved by wind, footsteps and landings.
- The Guardian can pull himself up onto a block when he touches its side near the top (`moveX` in `js/world.js`).

The title screen shows a live 3D Guardian (`js/hero3d/`, three.js in `vendor/` under its MIT licence, model and textures in `img/3d/`). It loads after the title is ready and is skipped on devices without WebGL2 or with data saver on. The label pictures in `img/3d/` hold the front panel only. `js/art.js` also adds a sunlit rim to characters and moss to the ground as pictures load.

Depth and colour touches in `js/draw.js` (soft foreground plants, drifting pollen and fireflies, a light on the Guardian) and `js/light.js` (bloom, richer colour). The honey in the jar pictures is taken from the website jar photos in `assets/img/jars/`; labels and lids are unchanged.

## The cinematic picture

`js/film.js` takes the finished 2D drawing (`#view`, hidden while this is on) and lights it on the graphics chip, painting on `#far`: bump lighting, wet and glossy surfaces, light from the sky, light through leaves, contact shade, softened marched shadows, water with reflections, mist, sun shafts, glow, speed blur, the ACES film curve and a colour grade for each stage (`LOOK`). The rules, controls and artwork are untouched. It is a lit 2D picture, not 3D rendering.

Quality steps are in `main.js` (`steps`): cinematic, a lighter cinematic (where phones begin), the ordinary picture, then smaller ones. A slow device steps down within a couple of seconds and remembers it. Devices without WebGL2 or a graphics chip use the ordinary picture. The pause menu has the same choice by hand.

## Free 3D models used in the scenery
The huts, farmhouse, lookout, ruins and stone bridge in the `*_deep.webp` layers are rendered from [nature-countryside-low-poly-3d-models](https://github.com/kayquer/nature-countryside-low-poly-3d-models) (CC0). They were rendered once, with added stone and wood grain; the game only loads the finished pictures.
