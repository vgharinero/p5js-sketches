# p5.js Sketches

[![CI](https://github.com/vgharinero/p5js-sketches/actions/workflows/ci.yml/badge.svg)](https://github.com/vgharinero/p5js-sketches/actions/workflows/ci.yml)

Browser games and algorithm visualizations built with [p5.js](https://p5js.org).
I first wrote them in 2019 while learning to program, and came back to them in 2026 to fix the bugs, finish the half-done ones and clean up the code.

**[▶ Play them in the browser](https://vgharinero.github.io/p5js-sketches/)**

[![A* pathfinding visualizer](sketches/a-star/preview.png)](sketches/a-star/)

## Sketches

| | Sketch | What's interesting about it |
|---|---|---|
| <img src="sketches/a-star/preview.png" width="160" alt=""> | **[A\* Pathfinding Visualizer](sketches/a-star/)** | A\*, Dijkstra and greedy best-first search on a binary heap, animated one node at a time. A maze generator, live re-routing while you draw walls, and unit tests checked against a BFS reference. |
| <img src="sketches/element-shooter/preview.png" width="160" alt=""> | **[Element Shooter](sketches/element-shooter/)** | A shooter built on a three-element type system, with a team of creatures that each have their own level and health. Animated pixel-art sprites, parallax background and synthesized sound. |
| <img src="sketches/platformer/preview.png" width="160" alt=""> | **[Platformer](sketches/platformer/)** | Tile collisions resolved one axis at a time, frame-rate independent physics, coyote time, jump buffering, variable jump height and a parallax camera. The level is an ASCII map. |
| <img src="sketches/pool/preview.png" width="160" alt=""> | **[Pool](sketches/pool/)** | Elastic collisions between equal-mass balls with sub-stepping, cushions, pockets and a pull-back cue with a power meter. |
| <img src="sketches/sky-hopper/preview.png" width="160" alt=""> | **[Sky Hopper](sketches/sky-hopper/)** | A one-button arcade game with layered, parallax scenery drawn in code, and a sky that follows your local time of day. |
| <img src="sketches/brick-breaker/preview.png" width="160" alt=""> | **[Brick Breaker](sketches/brick-breaker/)** | Circle-vs-rectangle collisions and a paddle that changes the bounce angle depending on where the ball hits it. |
| <img src="sketches/snake/preview.png" width="160" alt=""> | **[Snake](sketches/snake/)** | Buffered turns, so quick key presses never reverse the snake into itself, plus a best score saved in `localStorage`. |
| <img src="sketches/seven-segment-display/preview.png" width="160" alt=""> | **[7-Segment Display](sketches/seven-segment-display/)** | An LED-style display built from triangles and rectangles, with segment patterns for digits and hex letters, and a clock mode. |

## Guest sketches

New sketches written entirely by AI models, from the idea to the tests. Each model chose what to build.

| | Sketch | What's interesting about it |
|---|---|---|
| <img src="guests/pocket-mice/preview.png" width="160" alt=""> | **[Pocket Mice](guests/pocket-mice/)** · by Claude | Natural selection you can paint: inherited fur-colour genes, owls that spot mice by the real contrast between fur and ground, and home ranges that let lava and sand populations adapt separately. Per-pixel procedural terrain, and unit tests that check Mendelian ratios and that selection really happens. |
| <img src="guests/starwake/preview.png" width="160" alt=""> | **[Starwake](guests/starwake/)** · by Codex | Orbital billiards across six skies. A comet bends under gravity and bounces off planets to catch three stars in one shot. A single simulation drives the aiming guide and the flight, with tests for orbital motion, rebounds and a solution to every chart. |
| <img src="guests/slipstream/preview.png" width="160" alt=""> | **[Slipstream](guests/slipstream/)** · by Gemini | Real-time 2D Navier-Stokes wind tunnel: drag NACA 4-digit airfoils, tilt angle of attack, draw walls, and switch between smoke, vorticity, Bernoulli pressure and speed. Integrated lift/drag telemetry and unit tests for divergence, Venturi pressure drop and vortex shedding. |

## Running locally

Every sketch is plain HTML and JavaScript with p5.js loaded from a CDN. There is no build step.

```bash
git clone https://github.com/vgharinero/p5js-sketches.git
cd p5js-sketches
python3 -m http.server 8000
```

Then open <http://localhost:8000>. Any static file server works.

## Development

```bash
npm install
npm test        # unit tests for pathfinding, mazes, Pocket Mice, Starwake and Slipstream (node --test, no extra dependencies)
npm run lint    # ESLint
```

CI runs both on every push and pull request.

The sketches use p5.js *global mode*: each one is a few `<script>` files that share one global scope. The ESLint config ([`eslint.config.js`](eslint.config.js)) knows the p5 API ([`lint/p5-globals.json`](lint/p5-globals.json)) and the names each sketch's other files declare, so it catches typos and also variables that shadow p5 functions. Declaring `const LEFT = 2` would otherwise silently break `textAlign(LEFT)`.

## Project layout

```
index.html            the gallery page
sketches/<name>/      the original sketches, from 2019
guests/<name>/        the guest sketches, one per AI model
  index.html          page, controls hint, script tags
  scripts/*.js        the sketch, one class per file where it helps
  preview.png         screenshot used by the gallery and this README
  README.md           what it does and how it works
shared/               page styles, canvas scaling and a tiny Web Audio sound helper
tests/<name>.test.js  node:test unit tests, named after the sketch they test
lint/                 the p5.js API list ESLint uses to catch shadowed globals
```

## Credits

Sound is synthesized in code, and so is the art, except for Element Shooter, which uses original sprites generated with an image model. The fonts are [Fredoka](https://fonts.google.com/specimen/Fredoka) (Sky Hopper), [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P) (Element Shooter), [Fraunces](https://fonts.google.com/specimen/Fraunces) (Pocket Mice), [Space Grotesk](https://fonts.google.com/specimen/Space+Grotesk) and [IBM Plex Mono](https://fonts.google.com/specimen/IBM+Plex+Mono) (Slipstream), all under the SIL Open Font License.

## License

[MIT](LICENSE)
