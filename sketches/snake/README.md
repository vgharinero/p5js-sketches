# Snake

**[▶ Play it](https://vgharinero.github.io/p5js-sketches/sketches/snake/)**

<img src="preview.png" width="400" alt="Snake gameplay">

## Controls

<kbd>←</kbd> <kbd>↑</kbd> <kbd>↓</kbd> <kbd>→</kbd> or <kbd>WASD</kbd> to steer · <kbd>Space</kbd> to start · <kbd>P</kbd> to pause.

## Details

- **Buffered turns**: up to two turns are queued per tick, so a quick "up, left" both register, and a turn can never reverse the snake into itself.
- Food spawns on a random free cell, never on the snake.
- The edges wrap around. The snake speeds up as it grows, and your best score is saved in `localStorage`.

Fixed from the 2019 version: food could never appear in the last row or column, and pressing the opposite direction meant instant death.
