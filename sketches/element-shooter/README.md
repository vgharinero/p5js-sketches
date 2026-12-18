# Element Shooter

**[▶ Play it](https://vgharinero.github.io/p5js-sketches/sketches/element-shooter/)**

![Element Shooter gameplay](preview.png)

A side-scrolling shooter built on a three-element type loop:

> **Ember** burns **Leaf** · **Leaf** drinks **Tide** · **Tide** douses **Ember**

Enemies of every element drift in from the right. Your shots do double damage to the element they beat, normal damage to their own element, and nothing at all to the element that resists them. So the game is about switching to the right creature at the right time.

## Controls

| Input | Action |
|---|---|
| <kbd>↑</kbd> <kbd>↓</kbd> <kbd>←</kbd> <kbd>→</kbd> / <kbd>WASD</kbd> | Move |
| Hold <kbd>Space</kbd> | Shoot |
| <kbd>X</kbd> or <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> | Switch creature |
| <kbd>Enter</kbd> | Start / restart |

## Details

- The three creatures work like a small team. Each has its own **level, experience and health**. When one is knocked out you switch to the next automatically, and the run ends when all three are down.
- Enemies that reach you or slip past hurt the active creature, and their element matters there too: a Tide enemy hits an Ember creature twice as hard.
- Enemies come in three tiers. Bigger ones get more common over time, and the spawn rate goes up.
- The heroes are **Thistle** (a leafy hedgehog), **Ripple** (an axolotl) and **Cinder** (a fox with a flaming tail). The enemies are one moth species at three life stages: caterpillar, chrysalis and moth, each in all three elements.
- The art is animated pixel-art sprite sheets: idle, attack and hurt animations for the heroes, movement loops for the enemies and projectiles, one-shot impact and level-up effects, and a moonlit meadow in three parallax layers. Background layers are tiled with every other copy mirrored, so the seams always match.
- The HUD follows the 2019 version: a name, level and HP box floats above your creature, and the pixel font is Press Start 2P. Sounds are synthesized with the Web Audio API ([`../../shared/sfx.js`](../../shared/sfx.js)).

## Files

| File | Contents |
|---|---|
| [`types.js`](scripts/types.js) | The element loop and `effectiveness()` |
| [`player.js`](scripts/player.js) | `Form` (a creature's level and health) and which hero frame to show |
| [`enemy.js`](scripts/enemy.js) | Enemy tiers, movement and drawing |
| [`bullet.js`](scripts/bullet.js) | Projectiles |
| [`sprites.js`](scripts/sprites.js) | Loading sprite sheets, drawing frames, one-shot animations |
| [`sprite-data.js`](scripts/sprite-data.js) | Frame counts and sizes of each sheet (generated) |
| [`effects.js`](scripts/effects.js) | Sparks, floating text, screen shake |
| [`main.js`](scripts/main.js) | Game loop, spawning, collisions, background, HUD |

## Sprites

The sheets in [`sprites/`](sprites/) are made from full-size generated sprite sheets by [`tools/build-sprites.py`](tools/build-sprites.py). The script cuts each row into frames, crops every frame to the box shared by the whole animation (so bobbing and lunging motion is kept), scales them down to twice their on-screen size, saves WebP strips and writes `sprite-data.js`. To rebuild them (needs Pillow):

```bash
python3 sketches/element-shooter/tools/build-sprites.py <folder with the source sheets> sketches/element-shooter/sprites
```

The 2019 version of this game positioned animated GIFs as DOM elements on top of the canvas and used third-party sprites. This version draws everything on the canvas with original sprites.
