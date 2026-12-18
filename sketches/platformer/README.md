# Platformer

**[▶ Play it](https://vgharinero.github.io/p5js-sketches/sketches/platformer/)**

![Platformer gameplay](preview.png)

Run and jump across one level to the flag, collecting coins and avoiding spikes and pits.

## Controls

| Input | Action |
|---|---|
| <kbd>←</kbd> <kbd>→</kbd> / <kbd>A</kbd> <kbd>D</kbd> | Run |
| <kbd>↑</kbd> / <kbd>W</kbd> / <kbd>Space</kbd> | Jump (hold for a higher jump) |
| <kbd>R</kbd> | Restart |

## How it works

- **The level is a text map** in [`scripts/level.js`](scripts/level.js): `#` ground, `=` platform, `o` coin, `^` spikes, `P` start, `F` flag. Edit the strings to make a new level.
- **Collisions** ([`scripts/player.js`](scripts/player.js)): the player moves along X, gets pushed out of any solid tile, then does the same along Y. Resolving one axis at a time keeps corners from snagging.
- **Speeds are in pixels per second** and get multiplied by the frame time, so the game plays the same at 30, 60 or 144 fps. The time step is clamped so a slow frame can't push the player through a wall.
- **Game-feel details**: acceleration instead of instant top speed, *coyote time* (you can still jump just after running off a ledge), *jump buffering* (a jump pressed just before landing still counts) and *variable jump height* (letting go early cuts the jump short).
- A smoothed camera with two parallax hill layers.

## The 2019 version

There were two half-finished attempts that never came together. One loaded a JSON tile map and scrolled the blocks; the other had gravity and jumping but frame-rate dependent physics. This version merges the two ideas into one game.
