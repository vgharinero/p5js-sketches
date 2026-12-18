# Sky Hopper

**[▶ Play it](https://vgharinero.github.io/p5js-sketches/sketches/sky-hopper/)**

<img src="preview.png" width="300" alt="A paper plane flying between mossy rock spires over layered mountains at dusk">

A one-button arcade game: flap to keep a paper plane in the air and fly through the gaps between rock spires.

## Controls

<kbd>Space</kbd>, <kbd>↑</kbd>, click or tap to flap.

## Details

- Everything is drawn in code. The scenery is built from layered silhouettes that scroll at different speeds (parallax) and fade towards the sky colour with distance: three Perlin-noise mountain ranges, mist, clouds, and hills with trees. The rock spires are lit from the sun's side, with moss and swaying vines on the top ones and grass and flowers on the bottom ones. Sounds are synthesized with Web Audio.
- [`palettes.js`](scripts/palettes.js) holds the colours for each time of day, [`scenery.js`](scripts/scenery.js) draws the background, and [`pillar.js`](scripts/pillar.js) and [`plane.js`](scripts/plane.js) draw the obstacles and the player.
- **The sky follows your local time of day**, with dawn, day, dusk and night palettes. The original 2019 version also swapped between day and night backgrounds based on the clock, and this keeps that idea.
- The game speeds up as your score rises, and your best score is saved in `localStorage`.
- Physics are in pixels per second, so the game plays the same at any frame rate. Collisions are circle vs rectangle.

The 2019 version was a clone that used another game's sprites and sounds. This version replaces them with original visuals and a new theme.
