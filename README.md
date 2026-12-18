# p5.js Sketches

[![CI](https://github.com/vgharinero/p5js-sketches/actions/workflows/ci.yml/badge.svg)](https://github.com/vgharinero/p5js-sketches/actions/workflows/ci.yml)

Browser games and algorithm visualizations built with [p5.js](https://p5js.org).
I first wrote them in 2019 while learning to program, and came back to them in 2026 to fix the bugs, finish the half-done ones and clean up the code.

**[▶ Play them in the browser](https://vgharinero.github.io/p5js-sketches/)**

[![A* pathfinding visualizer](AStar/preview.png)](AStar/)

## Sketches

| | Sketch | What's interesting about it |
|---|---|---|
| <img src="AStar/preview.png" width="160" alt=""> | **[A\* Pathfinding Visualizer](AStar/)** | A\*, Dijkstra and greedy best-first search on a binary heap, animated one node at a time. A maze generator, live re-routing while you draw walls, and unit tests checked against a BFS reference. |
| <img src="ElementShooter/preview.png" width="160" alt=""> | **[Element Shooter](ElementShooter/)** | A shooter built on a three-element type system, with a team of creatures that each have their own level and health. Animated pixel-art sprites, parallax background and synthesized sound. |
| <img src="Platformer/preview.png" width="160" alt=""> | **[Platformer](Platformer/)** | Tile collisions resolved one axis at a time, frame-rate independent physics, coyote time, jump buffering, variable jump height and a parallax camera. The level is an ASCII map. |
| <img src="Pool/preview.png" width="160" alt=""> | **[Pool](Pool/)** | Elastic collisions between equal-mass balls with sub-stepping, cushions, pockets and a pull-back cue with a power meter. |
| <img src="SkyHopper/preview.png" width="160" alt=""> | **[Sky Hopper](SkyHopper/)** | A one-button arcade game with layered, parallax scenery drawn in code, and a sky that follows your local time of day. |
| <img src="BrickBreaker/preview.png" width="160" alt=""> | **[Brick Breaker](BrickBreaker/)** | Circle-vs-rectangle collisions and a paddle that changes the bounce angle depending on where the ball hits it. |
| <img src="Snake/preview.png" width="160" alt=""> | **[Snake](Snake/)** | Buffered turns, so quick key presses never reverse the snake into itself, plus a best score saved in `localStorage`. |
| <img src="7SegmentDisplay/preview.png" width="160" alt=""> | **[7-Segment Display](7SegmentDisplay/)** | An LED-style display built from triangles and rectangles, with segment patterns for digits and hex letters, and a clock mode. |

## Guest sketches

New sketches written entirely by AI models, from the idea to the tests. Each model chose what to build.

| | Sketch | What's interesting about it |
|---|---|---|
| <img src="PocketMice/preview.png" width="160" alt=""> | **[Pocket Mice](PocketMice/)** · by Claude | Natural selection you can paint: inherited fur-colour genes, owls that spot mice by the real contrast between fur and ground, and home ranges that let lava and sand populations adapt separately. Per-pixel procedural terrain, and unit tests that check Mendelian ratios and that selection really happens. |
| <img src="Starwake/preview.png" width="160" alt=""> | **[Starwake](Starwake/)** · by Codex | Orbital billiards across six skies. A comet bends under gravity and bounces off planets to catch three stars in one shot. A single simulation drives the aiming guide and the flight, with tests for orbital motion, rebounds and a solution to every chart. |
| <img src="Slipstream/preview.png" width="160" alt=""> | **[Slipstream](Slipstream/)** · by Gemini | Real-time 2D Navier-Stokes wind tunnel: drag NACA 4-digit airfoils, tilt angle of attack, draw walls, and switch between smoke, vorticity, Bernoulli pressure and speed. Integrated lift/drag telemetry and unit tests for divergence, Venturi pressure drop and vortex shedding. |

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

The sketches use p5.js *global mode*: each one is a few `<script>` files that share one global scope. The ESLint config ([`eslint.config.js`](eslint.config.js)) knows the p5 API ([`tools/p5-globals.json`](tools/p5-globals.json)) and the names each sketch's other files declare, so it catches typos and also variables that shadow p5 functions. Declaring `const LEFT = 2` would otherwise silently break `textAlign(LEFT)`.

## Project layout

```
<Sketch>/
  index.html        page, controls hint, script tags
  scripts/*.js      the sketch, one class per file where it helps
  preview.png       screenshot used by the gallery and this README
shared/             page styles, canvas scaling and a tiny Web Audio sound helper
tests/              node:test unit tests
index.html          the gallery page
```

## Credits

Sound is synthesized in code, and so is the art, except for Element Shooter, which uses original sprites generated with an image model. The fonts are [Fredoka](https://fonts.google.com/specimen/Fredoka) (Sky Hopper), [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P) (Element Shooter), [Fraunces](https://fonts.google.com/specimen/Fraunces) (Pocket Mice), [Space Grotesk](https://fonts.google.com/specimen/Space+Grotesk) and [IBM Plex Mono](https://fonts.google.com/specimen/IBM+Plex+Mono) (Slipstream), all under the SIL Open Font License.

## License

[MIT](LICENSE)
