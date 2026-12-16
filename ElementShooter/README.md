# Element Shooter

**[▶ Play it](https://vgharinero.github.io/p5js-sketches/ElementShooter/)**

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
- Everything is drawn with p5 shapes: the creatures, the enemies (a thorny bramble, a jellyfish and a smouldering flame, one per element), the projectiles and the floating islands in the background. Glows are pre-rendered radial gradients drawn with additive blending, which is far cheaper than canvas shadow blur. Sounds are synthesized with the Web Audio API ([`../shared/sfx.js`](../shared/sfx.js)).

## Files

| File | Contents |
|---|---|
| [`types.js`](scripts/types.js) | The element loop and `effectiveness()` |
| [`player.js`](scripts/player.js) | `Form` (a creature's level and health) and the creature drawing |
| [`enemy.js`](scripts/enemy.js) | Enemy tiers, movement and drawing |
| [`bullet.js`](scripts/bullet.js) | Projectiles |
| [`effects.js`](scripts/effects.js) | Glows, gradient shading, particles, floating text, screen shake |
| [`main.js`](scripts/main.js) | Game loop, spawning, collisions, background, HUD |

The 2019 version of this game positioned animated GIFs as DOM elements on top of the canvas and used third-party sprites. This version renders everything on the canvas with original art.
