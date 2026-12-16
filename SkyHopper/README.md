# Sky Hopper

**[▶ Play it](https://vgharinero.github.io/p5js-sketches/SkyHopper/)**

<img src="preview.png" width="300" alt="A paper plane flying between pillars at dusk">

A one-button arcade game: flap to keep a paper plane in the air and fly through the gaps between stone pillars.

## Controls

<kbd>Space</kbd>, <kbd>↑</kbd>, click or tap to flap.

## Details

- Everything is drawn in code: the plane, the pillars (with noise-placed cracks), the clouds, the stars and the scrolling ground. Sounds are synthesized with Web Audio.
- **The sky follows your local time of day**, with dawn, day, dusk and night palettes. The original 2019 version also swapped between day and night backgrounds based on the clock, and this keeps that idea.
- The game speeds up as your score rises, and your best score is saved in `localStorage`.
- Physics are in pixels per second, so the game plays the same at any frame rate. Collisions are circle vs rectangle.

The 2019 version was a clone that used another game's sprites and sounds. This version replaces them with original visuals and a new theme.
