# Pool

**[▶ Play it](https://vgharinero.github.io/p5js-sketches/sketches/pool/)**

![Pool table after the break](preview.png)

A free-play pool table with a full 15-ball rack.

## Controls

Press and hold anywhere to aim. The cue points from your mouse through the cue ball, and the further away the mouse is, the harder the shot (watch the power bar). Release to shoot. <kbd>R</kbd> re-racks.

## How it works

- **Ball-ball collisions** ([`scripts/ball.js`](scripts/ball.js)) are elastic, between equal masses: the balls are pushed apart so they don't overlap, then they swap their velocity components along the line between their centres.
- **Sub-stepping**: each frame runs 16 small physics steps, so fast balls can't pass through each other.
- **The break**: a perfectly regular rack acts like a Newton's cradle, where the impulse runs down one edge and only a corner ball moves. A tiny random jitter in the rack (like a real one's imperfections) and a shuffled collision order each step fix that.
- Cushions bounce balls back with some energy lost, friction slows them down, and pockets are checked before cushions so balls near a pocket drop in. A potted cue ball goes back to the head spot.

## The 2019 version

It had only the cue ball, and its drag-to-shoot input mixed screen coordinates with canvas coordinates.
