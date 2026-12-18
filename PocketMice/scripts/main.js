// Pocket Mice: natural selection you can paint.
// The simulation lives in simulation.js; this file runs it, draws it and wires up the controls.

const WIDTH = 960
const HEIGHT = 600
const STEP = 1 / 60              // simulation time step, in seconds
const MAX_STEPS_PER_FRAME = 40
const BRUSH_RADIUS = 34
const SPEEDS = [1, 5, 20]

let world
let terrain
let bushSprites = []
let speed = 1
let paused = false
let started = false
let brushTarget = 1              // 1 paints lava, 0 paints sand
let painting = false
let lastPaint = null
let selected = null
let accumulator = 0
let clock = 0
let pointerInside = false        // is a mouse pointer (or a finger) over the canvas?
let dirty = null                 // terrain area painted since the last frame

function setup()
{
    const canvas = createCanvas(WIDTH, HEIGHT).parent('stage')
    pixelDensity(1)
    canvas.elt.addEventListener('pointerenter', () => (pointerInside = true))
    canvas.elt.addEventListener('pointerleave', () => (pointerInside = false))
    world = new Simulation.World()
    terrain = new TerrainArt(world)
    bushSprites = world.bushes.map(makeBushSprite)
    wireToolbar()
    document.fonts.load(`600 40px ${TITLE_FONT}`)
}

function draw()
{
    const dt = Math.min(deltaTime / 1000, 0.1)
    clock += dt

    if (started && !paused)
    {
        accumulator += dt * speed
        let steps = 0
        while (accumulator >= STEP && steps < MAX_STEPS_PER_FRAME)
        {
            world.step(STEP)
            accumulator -= STEP
            steps++
        }
        // Drop time we could not keep up with instead of spiralling.
        accumulator = Math.min(accumulator, STEP)
        handleEvents(world.drainEvents())
        effects.update(dt)
    }

    if (dirty)
    {
        terrain.redraw(dirty)
        dirty = null
    }
    terrain.draw()
    drawSeeds(world.seeds)
    world.bushes.forEach((bush, i) => image(bushSprites[i], bush.x - bushSprites[i].width / 2, bush.y - bushSprites[i].height / 2))

    const hovered = started && pointerInside ? mouseAt(mouseX, mouseY) : null
    for (const target of [selected, hovered])
    {
        if (target && target.alive)
        {
            drawMarker(target, target === selected)
        }
    }
    drawMice(world.mice, world.time)
    effects.draw()
    world.owls.forEach(drawOwlShadow)
    world.owls.forEach(drawOwl)

    if (started)
    {
        drawChart(world)
        news.draw()
        if (selected)
        {
            drawInspector(world, selected, world.time)
        }
        if (paused)
        {
            drawPausedBadge()
        }
        setCursor(hovered ? 'pointer' : 'none')
        if (pointerInside && !hovered && !overInspector(mouseX, mouseY))
        {
            drawBrush(mouseX, mouseY, BRUSH_RADIUS, brushTarget)
        }
    }
    else
    {
        drawIntro(clock)
    }
}

// Only touch the style when it changes: every write wakes up fit-canvas.js.
function setCursor(cursor)
{
    const canvas = document.querySelector('#stage canvas')
    if (canvas.style.cursor !== cursor)
    {
        canvas.style.cursor = cursor
    }
}

function drawMarker(mouse, isSelected)
{
    push()
    noFill()
    stroke(isSelected ? 'rgba(255, 226, 150, 0.95)' : 'rgba(255, 245, 225, 0.6)')
    strokeWeight(isSelected ? 2 : 1.5)
    circle(mouse.x, mouse.y, isSelected ? 30 + Math.sin(clock * 4) * 2 : 26)
    pop()
}

function drawPausedBadge()
{
    card(width / 2 - 52, 14, 104, 30)
    bodyFont(13, 700)
    say('Paused', width / 2, 34, INK, 'center')
}

// ---------- Events from the simulation ----------

function handleEvents(events)
{
    for (const event of events)
    {
        if (event.type === 'caught')
        {
            const { mouse } = event
            effects.strike(mouse.x, mouse.y)
            const ground = world.lavaAt(mouse.x, mouse.y) > 0.5 ? 'lava' : 'sand'
            news.add(`An owl caught a ${mouse.dark ? 'dark' : 'light'} mouse on ${ground}`, MUTED_INK)
            if (speed === 1)
            {
                sfx.noise({ duration: 0.12, volume: 0.06 })
            }
        }
        else if (event.type === 'birth' && event.mutated)
        {
            const pup = event.mouse
            const mother = world.byId.get(pup.motherId)
            const father = world.byId.get(pup.fatherId)
            const parentsLight = mother && !mother.dark && (!father || !father.dark)
            if (pup.dark && parentsLight)
            {
                effects.mutation(pup.x, pup.y)
                news.add('Mutation: a dark pup was born to light parents', SAND_LINE)
            }
        }
        else if (event.type === 'owl' && speed === 1)
        {
            hoot()
        }
    }
}

function hoot()
{
    sfx.play({ type: 'sine', from: 380, to: 340, duration: 0.28, volume: 0.05 })
    setTimeout(() => sfx.play({ type: 'sine', from: 360, to: 320, duration: 0.4, volume: 0.04 }), 330)
}

// ---------- Input ----------

function overCanvas()
{
    return mouseX >= 0 && mouseY >= 0 && mouseX <= width && mouseY <= height
}

function overInspector(x, y)
{
    return selected && x > width - 262 && y < 182
}

// The living mouse closest to (x, y), if one is under the pointer.
function mouseAt(x, y)
{
    let best = null
    let bestDistance = 14
    for (const mouse of world.mice)
    {
        const d = Math.hypot(mouse.x - x, mouse.y - y)
        if (d < bestDistance)
        {
            best = mouse
            bestDistance = d
        }
    }
    return best
}

function mousePressed()
{
    if (!overCanvas())
    {
        return
    }
    if (!started)
    {
        started = true
        return false
    }
    if (overInspector(mouseX, mouseY))
    {
        selected = null
        return false
    }
    const hit = mouseAt(mouseX, mouseY)
    if (hit)
    {
        selected = hit
        return false
    }
    painting = true
    lastPaint = { x: mouseX, y: mouseY }
    paintAt(mouseX, mouseY)
    return false
}

function mouseDragged()
{
    if (!painting)
    {
        return
    }
    // Fill in the stroke between frames so fast drags leave no gaps.
    const spacing = BRUSH_RADIUS * 0.35
    const distance = Math.hypot(mouseX - lastPaint.x, mouseY - lastPaint.y)
    const steps = Math.max(1, Math.ceil(distance / spacing))
    for (let i = 1; i <= steps; i++)
    {
        paintAt(lastPaint.x + (mouseX - lastPaint.x) * i / steps, lastPaint.y + (mouseY - lastPaint.y) * i / steps)
    }
    lastPaint = { x: mouseX, y: mouseY }
    return false
}

function mouseReleased()
{
    painting = false
}

// The world changes at once; the ground art catches up once per frame.
function paintAt(x, y)
{
    const rect = world.paint(x, y, BRUSH_RADIUS, brushTarget, 0.4)
    dirty = dirty
        ? {
            x: Math.min(dirty.x, rect.x),
            y: Math.min(dirty.y, rect.y),
            right: Math.max(dirty.right, rect.right),
            bottom: Math.max(dirty.bottom, rect.bottom),
        }
        : rect
}

function keyPressed()
{
    const actions = {
        ' ': togglePause,
        l: () => setBrush(1),
        s: () => setBrush(0),
        o: toggleOwls,
        r: reset,
        1: () => setSpeed(SPEEDS[0]),
        2: () => setSpeed(SPEEDS[1]),
        3: () => setSpeed(SPEEDS[2]),
        Escape: () => (selected = null),
    }
    const action = actions[key.length === 1 ? key.toLowerCase() : key]
    if (action)
    {
        started = true
        action()
        return false
    }
}

// ---------- Toolbar ----------

function wireToolbar()
{
    document.querySelectorAll('[data-brush]').forEach(button =>
    {
        button.addEventListener('click', () => setBrush(button.dataset.brush === 'lava' ? 1 : 0))
    })
    document.querySelectorAll('[data-speed]').forEach(button =>
    {
        button.addEventListener('click', () => setSpeed(Number(button.dataset.speed)))
    })
    document.getElementById('owls').addEventListener('click', toggleOwls)
    document.getElementById('pause').addEventListener('click', togglePause)
    document.getElementById('reset').addEventListener('click', reset)

    const mutation = document.getElementById('mutation')
    const update = () =>
    {
        world.mutationRate = Number(mutation.value) / 100
        document.getElementById('mutation-value').textContent = mutation.value + '%'
    }
    mutation.addEventListener('input', update)
    update()
    syncToolbar()
}

function syncToolbar()
{
    document.querySelectorAll('[data-brush]').forEach(button =>
    {
        button.classList.toggle('active', (button.dataset.brush === 'lava') === (brushTarget === 1))
    })
    document.querySelectorAll('[data-speed]').forEach(button =>
    {
        button.classList.toggle('active', Number(button.dataset.speed) === speed)
    })
    const owls = document.getElementById('owls')
    owls.classList.toggle('active', world.owlsEnabled)
    owls.textContent = world.owlsEnabled ? 'Owls on' : 'Owls off'
    document.getElementById('pause').textContent = paused ? 'Play' : 'Pause'
}

function setBrush(target)
{
    brushTarget = target
    syncToolbar()
}

function setSpeed(value)
{
    speed = value
    started = true
    syncToolbar()
}

function toggleOwls()
{
    world.setOwls(!world.owlsEnabled)
    syncToolbar()
}

function togglePause()
{
    paused = !paused
    started = true
    syncToolbar()
}

function reset()
{
    world.reset(50)
    selected = null
    accumulator = 0
    effects.clear()
    news.clear()
    syncToolbar()
}
