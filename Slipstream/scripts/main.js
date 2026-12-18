// Slipstream: interactive 2D incompressible Navier-Stokes wind tunnel.
// The physics and geometry live in fluid.js and bodies.js; this file runs the
// loop, pointer/touch interaction, telemetry smoothing, and toolbar controls.

const STEP = 1 / 60
const TELEMETRY_LIMIT = 96

let sim
let renderer
let wallGrid
let preset
let bodies = []
let viewMode = 'smoke'
let toolMode = 'interact'
let paused = false
let windScale = 1.0

let pointerId = null
let dragMode = null          // 'move' | 'rotate' | 'stir' | 'wall'
let dragBodyIndex = -1
let dragOffsetX = 0
let dragOffsetY = 0
let lastPointerX = 0
let lastPointerY = 0
let wallPaintValue = 1
let stirChannel = 0

let hoverBody = -1
let hoverHandle = -1
let hintAlpha = 1.0
let interacted = false

let smoothTelemetry = {
    cl: 0,
    cd: 0,
    throatRatio: 1,
    pressureDrop: 0,
    peakCurl: 0,
    peakSpeed: 0,
}
let telemetryHistory = []
let frameCounter = 0

const perfStats = {
    frames: 0,
    totalMs: 0,
    avgMs: 0,
    maxMs: 0,
    lastMs: 0,
}

function setup()
{
    pixelDensity(1)
    const canvas = createCanvas(Bodies.WORLD_W, Bodies.WORLD_H).parent('stage')
    canvas.elt.setAttribute('aria-label', 'Slipstream 2D wind tunnel simulation')

    sim = new Fluid.FluidSim({
        nx: Bodies.GRID_W,
        ny: Bodies.GRID_H,
        cellSize: Bodies.CELL,
    })
    renderer = new SlipstreamRenderer(Bodies.GRID_W, Bodies.GRID_H, Bodies.CELL)
    wallGrid = new Uint8Array(Bodies.GRID_W * Bodies.GRID_H)

    window.__slipstreamPerf = perfStats
    wireToolbar()
    wireCanvasInput(canvas.elt)
    loadPreset('airfoil')
}

function draw()
{
    const t0 = performance.now()

    if (!paused)
    {
        sim.step(STEP)
        frameCounter++
    }

    const forces = sim.computeForces()
    updateTelemetry(forces)

    if (interacted && hintAlpha > 0)
    {
        hintAlpha = Math.max(0, hintAlpha - 0.03)
    }

    renderer.render(drawingContext, {
        sim,
        preset,
        bodies,
        wallGrid,
        viewMode,
        forces,
        smoothTelemetry,
        history: telemetryHistory,
        hoverBody: toolMode === 'interact' ? hoverBody : -1,
        activeBody: dragMode === 'move' ? dragBodyIndex : -1,
        hoverHandle: toolMode === 'interact' ? hoverHandle : -1,
        activeHandle: dragMode === 'rotate' ? dragBodyIndex : -1,
        hintAlpha,
    })

    updateCursor()

    const elapsed = performance.now() - t0
    perfStats.frames++
    perfStats.totalMs += elapsed
    perfStats.lastMs = elapsed
    perfStats.avgMs = perfStats.totalMs / perfStats.frames
    if (perfStats.frames > 5 && elapsed > perfStats.maxMs)
    {
        perfStats.maxMs = elapsed
    }
}

function loadPreset(id)
{
    preset = Bodies.clonePreset(id)
    bodies = preset.bodies
    wallGrid.fill(0)
    windScale = preset.wind

    const windSlider = document.getElementById('wind')
    const windLabel = document.getElementById('wind-value')
    if (windSlider)
    {
        windSlider.value = String(windScale)
    }
    if (windLabel)
    {
        windLabel.textContent = `${Math.round(windScale * 100)}%`
    }

    const mask = Bodies.rasterizeBodies(bodies, wallGrid)
    sim.reset({
        windScale,
        openOutlet: preset.openOutlet,
        smokeRakes: preset.smokeRakes,
        solid: mask,
    })

    if (preset.id === 'ink')
    {
        sim.seedInkVortices()
        for (let k = 0; k < 28; k++)
        {
            sim.step(STEP)
        }
    }
    else
    {
        for (let k = 0; k < 125; k++)
        {
            sim.step(STEP)
        }
    }

    telemetryHistory = []
    const forces = sim.computeForces()
    smoothTelemetry = {
        cl: forces.cl,
        cd: forces.cd,
        throatRatio: 1,
        pressureDrop: 0,
        peakCurl: 0,
        peakSpeed: 0,
    }
    updateTelemetry(forces, true)

    dragMode = null
    dragBodyIndex = -1
    hoverBody = -1
    hoverHandle = -1
    interacted = false
    hintAlpha = 1.0
    frameCounter = 0
}

function syncSolidMask()
{
    const mask = Bodies.rasterizeBodies(bodies, wallGrid)
    sim.setSolidMask(mask)
}

function updateTelemetry(forces, immediate = false)
{
    const blend = immediate ? 1 : 0.14
    smoothTelemetry.cl += (forces.cl - smoothTelemetry.cl) * blend
    smoothTelemetry.cd += (forces.cd - smoothTelemetry.cd) * blend

    let sampleA = smoothTelemetry.cl
    let sampleB = smoothTelemetry.cd

    if (preset.id === 'venturi')
    {
        const inflow = Math.max(1, sim.inflowSpeed())
        const upVel = sim.sampleVelocity(70, Bodies.WORLD_H * 0.5)
        const thVel = sim.sampleVelocity(460, Bodies.WORLD_H * 0.5)
        const ratio = Math.hypot(thVel.vx, thVel.vy) / inflow
        const upP = sim.samplePressure(70, Bodies.WORLD_H * 0.5)
        const thP = sim.samplePressure(460, Bodies.WORLD_H * 0.5)
        const q0 = Math.max(1, 0.5 * inflow * inflow)
        const drop = (upP - thP) / q0

        smoothTelemetry.throatRatio += (ratio - smoothTelemetry.throatRatio) * blend
        smoothTelemetry.pressureDrop += (drop - smoothTelemetry.pressureDrop) * blend
        sampleA = smoothTelemetry.throatRatio
        sampleB = smoothTelemetry.pressureDrop
        void upVel
    }
    else if (preset.id === 'ink')
    {
        let peakCurl = 0
        let peakSpeed = 0
        const nx = sim.nx
        const ny = sim.ny
        const stride = nx + 1
        for (let j = 2; j < ny - 2; j += 2)
        {
            const row = j * nx
            const uRow = j * stride
            for (let i = 2; i < nx - 2; i += 2)
            {
                const idx = row + i
                if (sim.solid[idx] !== 0)
                {
                    continue
                }
                const cVal = Math.abs(sim.curl[idx])
                if (cVal > peakCurl) peakCurl = cVal
                const spd = Math.hypot(sim.u[uRow + i], sim.v[idx])
                if (spd > peakSpeed) peakSpeed = spd
            }
        }
        smoothTelemetry.peakCurl += (peakCurl - smoothTelemetry.peakCurl) * blend
        smoothTelemetry.peakSpeed += (peakSpeed - smoothTelemetry.peakSpeed) * blend
        sampleA = smoothTelemetry.peakSpeed
        sampleB = smoothTelemetry.peakCurl
    }

    if (!paused && (immediate || frameCounter % 3 === 0))
    {
        telemetryHistory.push({ a: sampleA, b: sampleB })
        if (telemetryHistory.length > TELEMETRY_LIMIT)
        {
            telemetryHistory.shift()
        }
    }
}

function canvasCoords(evt, canvasEl)
{
    const bounds = canvasEl.getBoundingClientRect()
    const scaleX = Bodies.WORLD_W / Math.max(1, bounds.width)
    const scaleY = Bodies.WORLD_H / Math.max(1, bounds.height)
    return {
        x: Math.max(0, Math.min(Bodies.WORLD_W, (evt.clientX - bounds.left) * scaleX)),
        y: Math.max(0, Math.min(Bodies.WORLD_H, (evt.clientY - bounds.top) * scaleY)),
    }
}

function findHitTarget(px, py)
{
    // 1. Check pitch rotation handles first (generous 24px touch radius).
    for (let i = bodies.length - 1; i >= 0; i--)
    {
        const handle = Bodies.handlePosition(bodies[i])
        if (!handle)
        {
            continue
        }
        const dx = px - handle.x
        const dy = py - handle.y
        if (dx * dx + dy * dy <= 24 * 24)
        {
            return { kind: 'rotate', index: i }
        }
    }
    // 2. Check movable bodies (10px edge padding for thin airfoils).
    for (let i = bodies.length - 1; i >= 0; i--)
    {
        if (bodies[i].movable === false)
        {
            continue
        }
        if (Bodies.containsPoint(bodies[i], px, py, 10))
        {
            return { kind: 'move', index: i }
        }
    }
    return null
}

function paintWallSegment(x0, y0, x1, y1, val)
{
    const nx = Bodies.GRID_W
    const ny = Bodies.GRID_H
    const cell = Bodies.CELL
    const distPx = Math.hypot(x1 - x0, y1 - y0)
    const steps = Math.max(1, Math.ceil(distPx / (cell * 0.45)))
    let changed = false

    for (let s = 0; s <= steps; s++)
    {
        const t = s / steps
        const wx = x0 + (x1 - x0) * t
        const wy = y0 + (y1 - y0) * t
        const ci = Math.floor(wx / cell)
        const cj = Math.floor(wy / cell)

        for (let dj = -1; dj <= 1; dj++)
        {
            const jj = cj + dj
            if (jj < 1 || jj >= ny - 1)
            {
                continue
            }
            for (let di = -1; di <= 1; di++)
            {
                const ii = ci + di
                if (ii < 2 || ii >= nx - 2)
                {
                    continue
                }
                const idx = jj * nx + ii
                if (wallGrid[idx] !== val)
                {
                    wallGrid[idx] = val
                    changed = true
                }
            }
        }
    }

    if (changed)
    {
        syncSolidMask()
    }
}

function wireCanvasInput(canvasEl)
{
    canvasEl.addEventListener('pointerdown', evt =>
    {
        if (pointerId !== null)
        {
            return
        }
        pointerId = evt.pointerId
        canvasEl.setPointerCapture(pointerId)
        interacted = true

        const pos = canvasCoords(evt, canvasEl)
        lastPointerX = pos.x
        lastPointerY = pos.y

        if (toolMode === 'wall')
        {
            const ci = Math.max(0, Math.min(Bodies.GRID_W - 1, Math.floor(pos.x / Bodies.CELL)))
            const cj = Math.max(0, Math.min(Bodies.GRID_H - 1, Math.floor(pos.y / Bodies.CELL)))
            wallPaintValue = wallGrid[cj * Bodies.GRID_W + ci] ? 0 : 1
            dragMode = 'wall'
            paintWallSegment(pos.x, pos.y, pos.x, pos.y, wallPaintValue)
            return
        }

        const hit = findHitTarget(pos.x, pos.y)
        if (hit)
        {
            dragMode = hit.kind
            dragBodyIndex = hit.index
            const body = bodies[hit.index]
            dragOffsetX = pos.x - body.x
            dragOffsetY = pos.y - body.y
        }
        else
        {
            dragMode = 'stir'
            stirChannel = (stirChannel + 1) % 2
        }
    })

    canvasEl.addEventListener('pointermove', evt =>
    {
        const pos = canvasCoords(evt, canvasEl)

        if (pointerId === null)
        {
            if (toolMode === 'interact')
            {
                const hit = findHitTarget(pos.x, pos.y)
                hoverHandle = hit && hit.kind === 'rotate' ? hit.index : -1
                hoverBody = hit && hit.kind === 'move' ? hit.index : -1
            }
            else
            {
                hoverHandle = -1
                hoverBody = -1
            }
            return
        }

        if (evt.pointerId !== pointerId)
        {
            return
        }

        if (dragMode === 'wall')
        {
            paintWallSegment(lastPointerX, lastPointerY, pos.x, pos.y, wallPaintValue)
        }
        else if (dragMode === 'move' && dragBodyIndex >= 0)
        {
            const body = bodies[dragBodyIndex]
            body.x = Math.max(60, Math.min(Bodies.WORLD_W - 80, pos.x - dragOffsetX))
            body.y = Math.max(45, Math.min(Bodies.WORLD_H - 45, pos.y - dragOffsetY))
            syncSolidMask()
        }
        else if (dragMode === 'rotate' && dragBodyIndex >= 0)
        {
            const body = bodies[dragBodyIndex]
            const deg = Math.atan2(pos.y - body.y, pos.x - body.x) * 180 / Math.PI
            body.angle = Math.max(-45, Math.min(45, deg))
            syncSolidMask()
        }
        else if (dragMode === 'stir')
        {
            const dx = pos.x - lastPointerX
            const dy = pos.y - lastPointerY
            const vx = Math.max(-240, Math.min(240, dx * 4.5))
            const vy = Math.max(-240, Math.min(240, dy * 4.5))
            const amountA = stirChannel === 0 ? 0.55 : 0.08
            const amountB = stirChannel === 1 ? 0.55 : 0.08
            sim.addImpulse(pos.x, pos.y, vx, vy, 34, amountA, amountB)
        }

        lastPointerX = pos.x
        lastPointerY = pos.y
    })

    function endDrag(evt)
    {
        if (evt.pointerId !== pointerId)
        {
            return
        }
        if (canvasEl.hasPointerCapture(pointerId))
        {
            canvasEl.releasePointerCapture(pointerId)
        }
        pointerId = null
        dragMode = null
        dragBodyIndex = -1
    }

    canvasEl.addEventListener('pointerup', endDrag)
    canvasEl.addEventListener('pointercancel', endDrag)
    canvasEl.addEventListener('pointerleave', () =>
    {
        if (pointerId === null)
        {
            hoverBody = -1
            hoverHandle = -1
        }
    })

    canvasEl.addEventListener('wheel', evt =>
    {
        const pos = canvasCoords(evt, canvasEl)
        const hit = findHitTarget(pos.x, pos.y)
        if (!hit)
        {
            return
        }
        const body = bodies[hit.index]
        if (!body.rotatable)
        {
            return
        }
        evt.preventDefault()
        interacted = true
        const delta = evt.deltaY > 0 ? 2 : -2
        body.angle = Math.max(-45, Math.min(45, (body.angle || 0) + delta))
        syncSolidMask()
    }, { passive: false })
}

// Only write style.cursor when it changes so fit-canvas.js isn't retriggered.
function updateCursor()
{
    const canvasEl = document.querySelector('#stage canvas')
    if (!canvasEl)
    {
        return
    }
    let nextCursor = 'crosshair'
    if (toolMode === 'wall')
    {
        nextCursor = 'cell'
    }
    else if (dragMode === 'move' || dragMode === 'rotate')
    {
        nextCursor = 'grabbing'
    }
    else if (hoverHandle >= 0 || hoverBody >= 0)
    {
        nextCursor = 'grab'
    }

    if (canvasEl.style.cursor !== nextCursor)
    {
        canvasEl.style.cursor = nextCursor
    }
}

function setViewMode(nextMode)
{
    viewMode = nextMode
    document.querySelectorAll('[data-view]').forEach(btn =>
    {
        btn.classList.toggle('active', btn.dataset.view === nextMode)
    })
}

function setToolMode(nextTool)
{
    toolMode = nextTool
    document.querySelectorAll('[data-tool]').forEach(btn =>
    {
        btn.classList.toggle('active', btn.dataset.tool === nextTool)
    })
}

function togglePause()
{
    paused = !paused
    const btn = document.getElementById('pause')
    if (btn)
    {
        btn.textContent = paused ? 'Resume' : 'Pause'
        btn.classList.toggle('active', paused)
    }
}

function wireToolbar()
{
    const presetSelect = document.getElementById('preset')
    if (presetSelect)
    {
        presetSelect.innerHTML = ''
        for (const item of Bodies.PRESETS)
        {
            const option = document.createElement('option')
            option.value = item.id
            option.textContent = item.name
            presetSelect.appendChild(option)
        }
        presetSelect.addEventListener('change', () => loadPreset(presetSelect.value))
    }

    document.querySelectorAll('[data-view]').forEach(btn =>
    {
        btn.addEventListener('click', () => setViewMode(btn.dataset.view))
    })
    setViewMode(viewMode)

    document.querySelectorAll('[data-tool]').forEach(btn =>
    {
        btn.addEventListener('click', () => setToolMode(btn.dataset.tool))
    })
    setToolMode(toolMode)

    const clearBtn = document.getElementById('clear-walls')
    if (clearBtn)
    {
        clearBtn.addEventListener('click', () =>
        {
            wallGrid.fill(0)
            syncSolidMask()
        })
    }

    const windSlider = document.getElementById('wind')
    const windLabel = document.getElementById('wind-value')
    if (windSlider)
    {
        windSlider.addEventListener('input', () =>
        {
            windScale = Number(windSlider.value)
            sim.windScale = windScale
            if (windScale > 0.01 && !sim.openOutlet && preset.id !== 'ink')
            {
                sim.openOutlet = true
            }
            sim.applyBoundaries()
            if (windLabel)
            {
                windLabel.textContent = `${Math.round(windScale * 100)}%`
            }
        })
    }

    const pauseBtn = document.getElementById('pause')
    if (pauseBtn)
    {
        pauseBtn.addEventListener('click', togglePause)
    }

    const resetBtn = document.getElementById('reset')
    if (resetBtn)
    {
        resetBtn.addEventListener('click', () => loadPreset(preset.id))
    }
}

function keyPressed()
{
    if (document.activeElement && ['INPUT', 'SELECT'].includes(document.activeElement.tagName))
    {
        return
    }
    if (key === ' ')
    {
        togglePause()
        return false
    }
    const lower = key.toLowerCase()
    if (lower === 'r')
    {
        loadPreset(preset.id)
    }
    else if (lower === 'w')
    {
        setToolMode(toolMode === 'wall' ? 'interact' : 'wall')
    }
    else if (key === '1')
    {
        setViewMode('smoke')
    }
    else if (key === '2')
    {
        setViewMode('vorticity')
    }
    else if (key === '3')
    {
        setViewMode('pressure')
    }
    else if (key === '4')
    {
        setViewMode('speed')
    }
}
