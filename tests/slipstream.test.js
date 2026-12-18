const test = require('node:test')
const assert = require('node:assert/strict')

const Bodies = require('../guests/slipstream/scripts/bodies.js')
const Fluid = require('../guests/slipstream/scripts/fluid.js')

function runSteps(sim, steps, dt = 1 / 60)
{
    for (let i = 0; i < steps; i++)
    {
        sim.step(dt)
    }
}

test('NACA 4-digit parsing, symmetry, camber, and pitch orientation', () =>
{
    const parsed = Bodies.parseNaca('2412')
    assert.ok(Math.abs(parsed.m - 0.02) < 1e-9)
    assert.ok(Math.abs(parsed.p - 0.4) < 1e-9)
    assert.ok(Math.abs(parsed.t - 0.12) < 1e-9)

    // Symmetric NACA 0012 has equal upper and lower vertical extents around y = 0.
    const sym = Bodies.nacaLocalPoints('0012', 200, 32)
    let minY = Infinity
    let maxY = -Infinity
    for (const pt of sym)
    {
        if (pt.y < minY) minY = pt.y
        if (pt.y > maxY) maxY = pt.y
    }
    assert.ok(Math.abs(minY + maxY) < 1e-6, `symmetric airfoil should balance vertically: ${minY}, ${maxY}`)
    assert.ok(Math.abs(maxY - minY - 24) < 0.25, `12% of 200 chord should be ~24px thick, got ${maxY - minY}`)

    // Cambered NACA 2412 arches upward (-y in screen coordinates).
    const camber = Bodies.nacaCamberPoints('2412', 200, 20)
    const midCamber = camber[Math.floor(camber.length * 0.4)]
    assert.ok(midCamber.y < -3.5, `camber line should curve upward (-y), got ${midCamber.y}`)

    // Positive angle of attack pitches leading edge UP (-y) and trailing edge DOWN (+y).
    const wing = { type: 'airfoil', code: '2412', x: 300, y: 300, chord: 200, angle: 15, movable: true, rotatable: true }
    const poly = Bodies.bodyPolygon(wing)
    const leftMost = poly.reduce((a, b) => (a.x < b.x ? a : b))
    const rightMost = poly.reduce((a, b) => (a.x > b.x ? a : b))
    assert.ok(leftMost.y < 300, `leading edge should pitch up, got y=${leftMost.y}`)
    assert.ok(rightMost.y > 300, `trailing edge should pitch down, got y=${rightMost.y}`)

    // Hit testing matches interior and respects padding.
    assert.equal(Bodies.containsPoint(wing, 300, 300), true)
    assert.equal(Bodies.containsPoint(wing, 50, 50), false)
    const handle = Bodies.handlePosition(wing)
    assert.ok(handle.x > rightMost.x && handle.y > 300)
})

test('pressure projection makes an arbitrary velocity field divergence-free around obstacles', () =>
{
    const preset = Bodies.clonePreset('airfoil')
    const mask = Bodies.rasterizeBodies(preset.bodies)
    const sim = new Fluid.FluidSim()
    sim.reset({ windScale: 1, openOutlet: true, smokeRakes: 9, solid: mask })

    // Inject chaotic non-divergence-free impulses into fluid cells.
    sim.addImpulse(240, 260, 180, -140, 48, 0.5, 0)
    sim.addImpulse(360, 340, -150, 160, 48, 0, 0.5)

    const divBefore = sim.rmsDivergence()
    assert.ok(divBefore > 0.1, `expected significant initial divergence, got ${divBefore}`)

    sim.project(600)
    const divAfter = sim.rmsDivergence()
    assert.ok(divAfter < 1e-2, `expected divergence < 1e-2 after projection, got ${divAfter}`)
    assert.ok(divAfter < divBefore / 500, `divergence should drop by >500x (${divBefore} -> ${divAfter})`)
})

test('solid barrier is impenetrable to both velocity and dye', () =>
{
    const wallGrid = new Uint8Array(Bodies.GRID_W * Bodies.GRID_H)
    const wallI = 48
    for (let j = 0; j < Bodies.GRID_H; j++)
    {
        wallGrid[j * Bodies.GRID_W + wallI] = 1
        wallGrid[j * Bodies.GRID_W + wallI + 1] = 1
    }

    const sim = new Fluid.FluidSim()
    sim.reset({ windScale: 0, openOutlet: false, smokeRakes: 0, solid: wallGrid })

    // Push fluid and dye hard against the left side of the wall.
    sim.addImpulse((wallI - 6) * Bodies.CELL, 300, 260, 20, 40, 1.0, 1.0)
    runSteps(sim, 45)

    // No velocity may cross any wall face, and zero dye may leak to the right half.
    for (let j = 0; j < Bodies.GRID_H; j++)
    {
        assert.equal(sim.u[j * (Bodies.GRID_W + 1) + wallI], 0)
        assert.equal(sim.u[j * (Bodies.GRID_W + 1) + wallI + 1], 0)
        for (let i = wallI + 2; i < Bodies.GRID_W; i++)
        {
            const idx = j * Bodies.GRID_W + i
            assert.equal(sim.dyeA[idx], 0, `dyeA leaked across solid barrier at (${i}, ${j})`)
            assert.equal(sim.dyeB[idx], 0, `dyeB leaked across solid barrier at (${i}, ${j})`)
        }
    }
})

test('empty wind tunnel preserves uniform inflow velocity', () =>
{
    const sim = new Fluid.FluidSim()
    sim.reset({ windScale: 1.0, openOutlet: true, smokeRakes: 5 })
    runSteps(sim, 60)

    const sample = sim.sampleVelocity(480, 300)
    assert.ok(Math.abs(sample.vx - Fluid.BASE_WIND) < 1e-2, `expected vx ~ ${Fluid.BASE_WIND}, got ${sample.vx}`)
    assert.ok(Math.abs(sample.vy) < 1e-2, `expected vy ~ 0, got ${sample.vy}`)
})

test('Venturi nozzle accelerates flow in the throat and drops pressure (Bernoulli)', () =>
{
    const preset = Bodies.clonePreset('venturi')
    const mask = Bodies.rasterizeBodies(preset.bodies)
    const sim = new Fluid.FluidSim()
    sim.reset({ windScale: preset.wind, openOutlet: true, smokeRakes: preset.smokeRakes, solid: mask })
    runSteps(sim, 140)

    const upVel = sim.sampleVelocity(70, 300)
    const throatVel = sim.sampleVelocity(460, 300)
    const upSpeed = Math.hypot(upVel.vx, upVel.vy)
    const throatSpeed = Math.hypot(throatVel.vx, throatVel.vy)

    assert.ok(throatSpeed > upSpeed * 1.6, `expected throat speed > 1.6x upstream (${upSpeed.toFixed(1)} -> ${throatSpeed.toFixed(1)})`)

    const pUp = sim.samplePressure(70, 300)
    const pThroat = sim.samplePressure(460, 300)
    assert.ok(pThroat < pUp, `Bernoulli drop expected: pThroat (${pThroat.toFixed(1)}) < pUp (${pUp.toFixed(1)})`)
})

test('airfoil aerodynamics: symmetric zero-AoA symmetry, positive lift at AoA, and camber lift', () =>
{
    function measureWing(code, angle)
    {
        const wing = { type: 'airfoil', code, x: 310, y: 300, chord: 220, angle, movable: true, rotatable: true }
        const sim = new Fluid.FluidSim()
        sim.reset({ windScale: 1.0, openOutlet: true, smokeRakes: 0, solid: Bodies.rasterizeBodies([wing]) })
        runSteps(sim, 150)
        return sim.computeForces()
    }

    const symZero = measureWing('0012', 0)
    const symPos = measureWing('0012', 12)
    const symNeg = measureWing('0012', -12)
    const symSix = measureWing('0012', 6)
    const camberedSix = measureWing('2412', 6)
    const cambered4412Zero = measureWing('4412', 0)

    assert.ok(Math.abs(symZero.cl) < 0.05, `symmetric 0012 at 0 deg should have ~0 Cl, got ${symZero.cl}`)
    assert.ok(symPos.cl > 0.2, `0012 at +12 deg should have positive Cl, got ${symPos.cl}`)
    assert.ok(symPos.cd > 0.01, `0012 at +12 deg should have positive Cd, got ${symPos.cd}`)
    assert.ok(Math.abs(symPos.cl + symNeg.cl) < 0.08, `lift should invert symmetrically: +12=${symPos.cl}, -12=${symNeg.cl}`)
    assert.ok(camberedSix.cl > symSix.cl, `cambered 2412 at +6 deg (${camberedSix.cl}) should exceed symmetric 0012 (${symSix.cl})`)
    assert.ok(cambered4412Zero.cl > 0.03, `cambered 4412 at 0 deg should generate positive lift, got ${cambered4412Zero.cl}`)
})

test('cylinder sheds alternating von Karman vortices in its wake', () =>
{
    const preset = Bodies.clonePreset('vortex')
    const mask = Bodies.rasterizeBodies(preset.bodies)
    const sim = new Fluid.FluidSim()
    sim.reset({ windScale: 1.0, openOutlet: true, smokeRakes: 7, solid: mask })

    runSteps(sim, 160)

    let minVy = Infinity
    let maxVy = -Infinity
    let minCurl = Infinity
    let maxCurl = -Infinity

    const probeX = 430
    const probeY = 300
    const pi = Math.floor(probeX / Bodies.CELL)
    const pj = Math.floor(probeY / Bodies.CELL)

    for (let stepIdx = 0; stepIdx < 160; stepIdx++)
    {
        sim.step(1 / 60)
        const vel = sim.sampleVelocity(probeX, probeY)
        if (vel.vy < minVy) minVy = vel.vy
        if (vel.vy > maxVy) maxVy = vel.vy

        for (let dj = -4; dj <= 4; dj++)
        {
            const w = sim.curl[(pj + dj) * Bodies.GRID_W + pi]
            if (w < minCurl) minCurl = w
            if (w > maxCurl) maxCurl = w
        }
    }

    assert.ok(minVy < -6 && maxVy > 6, `expected oscillating wake vy, got [${minVy.toFixed(1)}, ${maxVy.toFixed(1)}]`)
    assert.ok(minCurl < -3 && maxCurl > 3, `expected alternating signed vorticity, got [${minCurl.toFixed(1)}, ${maxCurl.toFixed(1)}]`)
})

test('clamped MacCormack advection remains bounded and finite under strong stirring', () =>
{
    const sim = new Fluid.FluidSim()
    sim.reset({ windScale: 0, openOutlet: false, smokeRakes: 0 })
    sim.seedInkVortices()

    for (let k = 0; k < 120; k++)
    {
        if (k % 20 === 0)
        {
            sim.addImpulse(300 + k * 2, 260, 220, -180, 42, 0.9, 0.7)
        }
        sim.step(1 / 60)
    }

    for (let idx = 0; idx < sim.dyeA.length; idx++)
    {
        const a = sim.dyeA[idx]
        const b = sim.dyeB[idx]
        assert.ok(Number.isFinite(a) && a >= 0 && a <= 1, `dyeA out of bounds at ${idx}: ${a}`)
        assert.ok(Number.isFinite(b) && b >= 0 && b <= 1, `dyeB out of bounds at ${idx}: ${b}`)
        assert.ok(Number.isFinite(sim.p[idx]), `pressure NaN/Inf at ${idx}`)
    }
})
