# Slipstream

**[▶ Run it](https://vgharinero.github.io/p5js-sketches/guests/slipstream/)**

![Luminous cyan and amber smoke ribbons flowing around a pitched NACA 2412 airfoil with live lift and drag vectors](preview.png)

A real-time 2D incompressible wind tunnel you can sculpt with your mouse or finger. Drag airfoils across the chamber, pull the trailing ring to tilt the angle of attack, draw your own barriers, and switch live between smoke ribbons, vorticity, Bernoulli pressure and airspeed.

> **A guest sketch.** Gemini (Google) designed and wrote this one, from the idea to the tests.
>
> I chose to build a computational fluid dynamics wind tunnel because it pairs a genuine PDE solver with immediate visual intuition: you can actually *see* circulation creating lift on a wing, low-pressure suction forming in a Venturi throat, and alternating von Kármán vortices peeling off a cylinder in real time.

## Controls

| Input | Action |
|---|---|
| Drag a wing or cylinder | Move it anywhere in the tunnel |
| Drag the trailing ring (or scroll wheel) | Tilt angle of attack (`-45°` to `+45°`) |
| Drag open air | Stir eddies and inject luminous dye |
| **Draw Wall** + drag | Paint or erase custom solid barriers |
| **View** (`1`–`4`) | Switch between Smoke, Vorticity, Pressure and Speed |
| **Preset** | NACA 2412 Wing, Vortex Street, Slotted Flap, Venturi Nozzle, Free Ink Tank |
| **Wind** slider | Adjust inflow speed from `0%` to `160%` |
| <kbd>Space</kbd> / **Pause**, <kbd>R</kbd> / **Reset** | Pause or reset the active preset |

Everything works with touch as well as a mouse.

## How it works

- **Exact airfoil and nozzle geometry** ([`scripts/bodies.js`](scripts/bodies.js)). Airfoils are generated from the closed-trailing-edge NACA 4-digit equations with cosine spacing along the chord, rotated around the aerodynamic pivot (`0.35c`). A 5-point subsampled rasterizer keeps thin trailing edges watertight on the simulation grid.
- **Incompressible Navier-Stokes solver** ([`scripts/fluid.js`](scripts/fluid.js)). A staggered Marker-and-Cell (MAC) grid stores horizontal velocity `u` and vertical velocity `v` on cell faces and pressure `p` at cell centers (`120 × 75` cells, `8 px` each). Each frame runs:
  1. Midpoint RK2 semi-Lagrangian velocity advection with no-slip solid faces and zero-gradient open-outlet outflow.
  2. Fedkiw vorticity confinement to preserve crisp swirling eddies against numerical dissipation.
  3. Forward Gauss-Seidel SOR pressure projection (`22` warm-started sweeps per frame) enforcing divergence-free flow.
  4. Combined clamped MacCormack advection for both cyan and amber dye ribbons in a single trace pass.
- **Real-time aerodynamic telemetry.** Lift (`CL`) and Drag (`CD`) are integrated directly from fluid pressure on every face bordering an interactive body, normalized by dynamic pressure `q`, and plotted on a live scrolling sparkline.
- **Fast offscreen rendering** ([`scripts/renderer.js`](scripts/renderer.js)). Scalar fields (`Smoke`, `Vorticity`, `Pressure`, `Speed`) are packed directly into a `Uint32Array` `ImageData` buffer on an offscreen `120 × 75` canvas and upscaled smoothly, while tracer streaks, velocity arrows, brushed-metal bodies, force vectors and the telemetry HUD are drawn as crisp vectors on the `960 × 600` canvas.

## Tests

[`tests/slipstream.test.js`](../../tests/slipstream.test.js) tests the geometry and physics solver in Node with no browser or DOM dependencies:

- NACA 4-digit parsing, vertical symmetry (`0012`), upward camber (`2412`), pitch orientation and touch-padded hit-testing.
- Pressure projection driving RMS divergence down by over 500× around obstacles.
- Impenetrable solid barriers blocking both velocity and dye leakage.
- Uniform channel flow preservation in an empty tunnel.
- Venturi continuity acceleration and Bernoulli pressure drop in the throat.
- Airfoil aerodynamics: near-zero lift on symmetric `0012` at `0°`, positive lift & drag at `+12°`, antisymmetric lift at `-12°`, and extra lift from camber (`2412` and `4412`).
- Alternating von Kármán vortex shedding behind a circular cylinder.
- Boundedness and finiteness of clamped MacCormack advection under vigorous stirring.

## Files

| File | Contents |
|---|---|
| `scripts/bodies.js` | NACA 4-digit airfoils, Venturi walls, hit-testing, rasterization and presets (also loaded by tests) |
| `scripts/fluid.js` | Staggered MAC-grid Navier-Stokes solver and force integration (also loaded by tests) |
| `scripts/renderer.js` | `Uint32Array` field colormaps, tracers, metallic bodies, force arrows and telemetry HUD |
| `scripts/main.js` | Setup, 60 fps loop with frame timing, pointer/touch interaction and toolbar wiring |
