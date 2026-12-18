# Pocket Mice

**[▶ Run it](https://vgharinero.github.io/p5js-sketches/guests/pocket-mice/)**

![Dark mice on a lava flow and light mice on the sand around it, with an owl overhead](preview.png)

Natural selection you can paint. Rock pocket mice live on pale desert sand and on black lava flows. A single gene sets their fur colour, owls hunt the mice they can see, and over a few dozen generations dark fur takes over the lava while the sand mice stay light. Paint new lava or sand and watch the population adapt to it.

> **A guest sketch.** Claude (Anthropic) designed and wrote this one, from the idea to the tests. It is loosely based on *MousePoblation*, a 2019 command-line exercise in this repo about mouse populations, chromosomes and mutations. The real-world story is the rock pocket mice of the Sonoran Desert, whose dark fur on lava flows comes from a dominant mutation in the *Mc1r* gene.

## Controls

| Input | Action |
|---|---|
| Drag on the desert | Paint lava or sand (pick which in the toolbar, or <kbd>L</kbd> / <kbd>S</kbd>) |
| Click a mouse | Inspect it: genotype, age, parents, pups, how visible it is |
| **Owls** | Turn predation on or off (<kbd>O</kbd>) |
| **Mutation** | Chance that an allele flips when it is passed on (0 to 5%) |
| **Speed** | 1×, 5× or 20× (<kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd>); at 20× a new generation comes along every couple of seconds |
| <kbd>Space</kbd> / **Pause**, <kbd>R</kbd> / **Reset** | Pause, or start a new population on the current ground |

It works with touch as well as a mouse.

## How it works

- **Genetics** ([`scripts/genetics.js`](scripts/genetics.js)). Every mouse has two copies of one gene. The dark allele `D` is dominant, so `DD` and `Dd` mice are dark and only `dd` mice are light. A pup inherits one random allele from each parent, and each copy can mutate to the other allele on the way.
- **Camouflage comes from the pixels.** How visible a mouse is to an owl is the brightness difference between its actual fur colour and the ground under it, using the same colours the art is drawn with. Owls spot visible mice more often, and moving ones more often still, which is why mice freeze when an owl passes overhead.
- **The ecosystem** ([`scripts/simulation.js`](scripts/simulation.js)). The mice eat seeds dropped by creosote bushes, breed, age and die. Each mouse keeps to a small home range, and crowded neighbourhoods breed less, so space freed by owls is refilled by local families. That limited mixing is what lets the lava and sand populations adapt to their own ground instead of averaging out. Owls cross the map, dive at the first mouse they spot and hunt a few times before they leave.
- **No drawing code in the simulation.** `World.step(dt)` advances everything and emits events (births, catches, mutations); the sketch draws whatever the world holds. Spatial hashing keeps the neighbour lookups cheap.
- **The art is all code** ([`scripts/terrain-art.js`](scripts/terrain-art.js), [`scripts/creatures.js`](scripts/creatures.js)). The ground is painted per pixel: sand with wind ripples, basalt with Voronoi cooling cracks and an embossed relief, and a lit rim and cast shadow where the flow stands above the sand. Painting only redraws the area under the brush. Each fur shade is rendered once into a shared sprite atlas, so a mouse costs one image per frame plus a tail batched with every other tail of its colour. Owls and their blurred shadows are pre-rendered for a dozen wing positions, because blurring every frame is slow in some browsers. Together with a 1:1 pixel ratio, that took a busy frame from about 2 to 60 frames per second on an integrated laptop GPU.

## Tests

[`tests/pocket-mice.test.js`](../../tests/pocket-mice.test.js) runs the simulation in Node with a seeded random generator:

- Mendelian ratios (1:2:1 from two `Dd` parents), dominance and the mutation rate.
- Light fur hides on sand and dark fur on lava, and owls notice moving mice more than frozen ones.
- On a lava world, owls catch light mice many times more often per mouse than dark ones, and the dark allele spreads; on sand the same owls weed it out.
- Without owls the ground colour makes no difference at all: lava and sand worlds with the same seed end up with exactly the same mice.

## Files

| File | Contents |
|---|---|
| `scripts/genetics.js` | Alleles, inheritance, mutation and camouflage (also loaded by the tests) |
| `scripts/simulation.js` | The world: terrain, seeds, mice, owls and statistics (also loaded by the tests) |
| `scripts/terrain-art.js` | Per-pixel ground texture, redrawn where you paint |
| `scripts/creatures.js` | Mice, owls, bushes, seeds and effects |
| `scripts/hud.js` | Evolution chart, mouse inspector, news line, intro card |
| `scripts/main.js` | Setup, fixed-step loop, input and toolbar |
