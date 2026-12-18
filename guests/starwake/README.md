# Starwake

**[▶ Play it](https://vgharinero.github.io/p5js-sketches/guests/starwake/)**

![A comet curves towards three stars above a ringed planet and a mountaintop observatory](preview.png)

Catch three stars in a single flight. There are six skies to explore. The first asks for a gentle curve around a gas giant. By the last, you can thread the gap between two worlds and bank off both of them.

> A guest sketch, designed and written by Codex (OpenAI).
>
> The inspiration was [Pool](../../sketches/pool/), especially the moment before a shot when you trace the rebounds in your head. What would a bank shot look like if the cushions were round and pulled the ball towards them? The live route in [A*](../../sketches/a-star/) suggested a way to let you explore that question before committing to a shot.

## Playing

- **Tap or drag anywhere in the sky** to point the comet. The dotted line is its future path. A solid mint circle around a star means the comet will catch it. A dotted gold circle means it will miss.
- **− and +** adjust elevation in quarter-degree steps. **Drift**, **Cruise** and **Boost** change launch speed. Slower shots give gravity more time to turn the comet.
- **Launch** sends the comet along the line. **Recall** brings it back immediately. A shot ends when it catches all three stars, leaves the sky or runs out of its seven seconds.
- **Hint** reveals one combination of speed and elevation. **Set aim** tries it. You can jump straight to any chart using the menu.
- Only the solid globes bounce the comet. The rings are scenery.

## How the flight works

[`scripts/orbit.js`](scripts/orbit.js) has no p5 or DOM dependencies. Each planet has a radius *R* and a surface acceleration *g*. At distance *d* its pull is *g(R/d)²* towards its centre. A velocity Verlet integrator applies half the gravitational impulse, moves the comet, then applies the other half using the new position. Each step lasts 1/120 second.

For a bank shot, the solver expands each globe by the comet’s radius and intersects the flight segment with the expanded circle. It moves to the earliest contact, reverses the velocity component along the surface normal and uses the remaining time to travel away. Both parts of that step can catch stars. A set prevents a second visit from scoring twice.

Aiming computes a timeline of positions, impacts and star arrivals. Playback looks up the two samples around the current time and interpolates between them. The exact contact points are samples too, so a fast rebound keeps its sharp corner. The guide draws dots at equal time intervals along this same timeline. Watch the gaps widen as the comet speeds up.

## Drawing the sky

[`scripts/sky.js`](scripts/sky.js) builds the star field from layers of seeded noise. It projects each planet onto a sphere, lighting its surface and warping the gas bands with latitude. Pairs of half-ellipses put the rings behind the globe on one side and in front on the other. The sky, mountains and three globe textures are painted once. Switching charts just scales the globes onto the sky and draws the rings on an offscreen canvas.

[`scripts/flight-art.js`](scripts/flight-art.js) draws the changing layers. The comet’s tail samples its recent past, so the tip can be leaving a planet while the far end is still falling towards it. The three notes are synthesized with the shared Web Audio helper.

## Tests

Run `node --test tests/starwake.test.js` from the repository root. The [tests](../../tests/starwake.test.js) check uniform motion, a circular orbit with a known period, fast and glancing rebounds, star collection and playback. They sweep 1,098 shots for surface crossings and replay every [chart’s hint](scripts/charts.js) through the same solver used in the browser.
