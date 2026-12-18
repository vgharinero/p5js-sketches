# Brick Breaker

**[▶ Play it](https://vgharinero.github.io/p5js-sketches/sketches/brick-breaker/)**

<img src="preview.png" width="400" alt="Brick Breaker gameplay">

Clear the wall of bricks without dropping the ball.

## Controls

<kbd>←</kbd> <kbd>→</kbd> or the mouse to move the paddle · <kbd>Space</kbd> or click to launch.

## Details

- **Aim with the paddle**: the bounce angle depends on where the ball hits it, up to 60° at the edges.
- **Circle-vs-rectangle collisions** for the paddle and the bricks. For bricks, the side with the shallower overlap is the one the ball came from, so the ball bounces the right way off corners. At most one brick breaks per frame, so the ball can't tunnel through a row.
- Score, three lives and endless levels. The ball gets a little faster with every brick and every level.
