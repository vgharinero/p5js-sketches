const WIDTH = 400
const HEIGHT = 600
const GROUND_HEIGHT = 80
const GROUND_Y = HEIGHT - GROUND_HEIGHT

const BASE_SPEED = 150
const SPEED_PER_POINT = 4
const TITLE_SPEED = 50
const PILLAR_SPACING = 230

const CORAL = '#ff7b72'

let palette
let scenery
let glider
let pillars = []

let score = 0
let best = 0
let newBest = false

// 'ready' | 'playing' | 'over'
let state = 'ready'
let overTime = 0
let shake = 0
let flash = 0

function setup()
{
    createCanvas(WIDTH, HEIGHT).parent('stage')

    // Rounded display font once it has loaded; system sans-serif until then.
    textFont('sans-serif')
    // Both weights are loaded up front: canvas text doesn't trigger font loading by itself.
    Promise.all([document.fonts.load('400 20px Fredoka'), document.fonts.load('700 20px Fredoka')]).then(([regular, bold]) =>
    {
        if (regular.length && bold.length)
        {
            textFont('Fredoka')
        }
    })

    palette = PALETTES[timeOfDay(new Date().getHours())]
    scenery = new Scenery(palette, GROUND_Y)
    best = Number(localStorage.getItem('skyhopper.best')) || 0
    glider = new Plane(110, HEIGHT / 2 - 50)
}

function currentSpeed()
{
    if (state === 'ready')
    {
        return TITLE_SPEED
    }
    return state === 'over' ? 0 : BASE_SPEED + score * SPEED_PER_POINT
}

function draw()
{
    const dt = Math.min(deltaTime / 1000, 1 / 30)
    const speed = currentSpeed()

    if (state === 'playing')
    {
        update(dt, speed)
    }
    else if (state === 'ready')
    {
        glider.hover(millis() / 1000)
    }
    scenery.update(dt, speed)
    glider.updateEffects(speed, dt)
    shake = Math.max(0, shake - dt * 40)
    flash = Math.max(0, flash - dt * 4)

    push()
    translate(random(-shake, shake), random(-shake, shake))
    scenery.drawBack()
    pillars.forEach(pillar => pillar.show(palette))
    scenery.drawFront()
    glider.show(palette)
    pop()

    scenery.drawVignette()
    if (flash > 0)
    {
        noStroke()
        fill(255, 255, 255, 200 * flash)
        rect(0, 0, WIDTH, HEIGHT)
    }
    drawHud()
}

function update(dt, speed)
{
    glider.update(dt)

    // Spawn a new pillar when the last one has moved far enough in.
    const last = pillars[pillars.length - 1]
    if (!last || last.X < WIDTH - PILLAR_SPACING)
    {
        pillars.push(new Pillar(WIDTH + 20, GROUND_Y))
    }

    pillars.forEach(pillar =>
    {
        pillar.update(speed, dt)
        if (!pillar.passed && pillar.X + PILLAR_WIDTH < glider.X)
        {
            pillar.passed = true
            score++
            sfx.play({ type: 'triangle', from: 880, to: 1320, duration: 0.12, volume: 0.12 })
        }
    })
    pillars = pillars.filter(pillar => !pillar.offscreen)

    const crashed = pillars.some(pillar => pillar.hits(glider)) || glider.Y + HITBOX_RADIUS > GROUND_Y
    if (crashed)
    {
        gameOver()
    }
}

function gameOver()
{
    state = 'over'
    overTime = millis()
    shake = 7
    flash = 1
    sfx.noise({ duration: 0.25, volume: 0.25 })
    sfx.play({ type: 'sawtooth', from: 300, to: 60, duration: 0.5, volume: 0.1 })
    newBest = score > best
    if (newBest)
    {
        best = score
        localStorage.setItem('skyhopper.best', best)
    }
}

// ---------- HUD ----------

// Text with a crisp drop shadow, which reads on every sky.
function shadowedText(value, X, Y, size, color_ = 255)
{
    textSize(size)
    drawingContext.shadowColor = 'rgba(0, 0, 0, 0.28)'
    drawingContext.shadowOffsetY = Math.max(2, size / 18)
    drawingContext.shadowBlur = 0
    fill(color_)
    text(value, X, Y)
    drawingContext.shadowColor = 'transparent'
}

// Big "logo" text: white with a thick outline in the palette's ink colour and a drop shadow.
function outlinedText(value, X, Y, size)
{
    textSize(size)
    drawingContext.lineJoin = 'round'
    drawingContext.shadowColor = 'rgba(0, 0, 0, 0.3)'
    drawingContext.shadowOffsetY = size / 12
    stroke(palette.ink)
    strokeWeight(size / 6)
    fill(palette.ink)
    text(value, X, Y)
    drawingContext.shadowColor = 'transparent'
    noStroke()
    fill(255)
    text(value, X, Y)
}

function drawHud()
{
    noStroke()
    textAlign(CENTER, CENTER)
    textStyle(BOLD)

    if (state === 'playing')
    {
        outlinedText(score, WIDTH / 2, 72, 60)
    }
    else if (state === 'ready')
    {
        drawTitle()
    }
    else
    {
        drawGameOver()
    }
    textStyle(NORMAL)
}

function drawTitle()
{
    const bob = Math.sin(millis() / 700) * 3
    outlinedText('Sky Hopper', WIDTH / 2, 150 + bob, 54)

    textStyle(NORMAL)
    textSize(17)
    drawingContext.lineJoin = 'round'
    stroke(withAlpha(palette.ink, 200))
    strokeWeight(5)
    fill(255)
    text('how far can a paper plane go?', WIDTH / 2, 204 + bob)
    noStroke()

    // Pill-shaped prompt that gently pulses
    const pulse = 1 + Math.sin(millis() / 300) * 0.03
    push()
    translate(WIDTH / 2, GROUND_Y - 120)
    scale(pulse)
    drawingContext.shadowColor = 'rgba(0, 0, 0, 0.2)'
    drawingContext.shadowOffsetY = 4
    fill(CORAL)
    rect(-112, -22, 224, 44, 22)
    drawingContext.shadowColor = 'transparent'
    fill(255)
    textStyle(BOLD)
    textSize(18)
    text('Tap, click or Space', 0, 1)
    pop()

    if (best > 0)
    {
        textStyle(BOLD)
        shadowedText('Best  ' + best, WIDTH / 2, GROUND_Y - 72, 16, 'rgba(255, 255, 255, 0.9)')
    }
}

function drawGameOver()
{
    // The card slides up and fades in.
    const t = Math.min(1, (millis() - overTime) / 350)
    const ease = 1 - (1 - t) ** 3
    const cardW = 290
    const cardH = 236

    push()
    translate(WIDTH / 2, HEIGHT / 2 - 20 + (1 - ease) * 40)
    drawingContext.globalAlpha = ease

    drawingContext.shadowColor = 'rgba(0, 0, 0, 0.3)'
    drawingContext.shadowBlur = 30
    drawingContext.shadowOffsetY = 10
    fill(255, 255, 255, 240)
    rect(-cardW / 2, -cardH / 2, cardW, cardH, 24)
    drawingContext.shadowColor = 'transparent'

    textAlign(CENTER, CENTER)
    textStyle(BOLD)
    fill(palette.ink)
    textSize(30)
    text('Crashed!', 0, -cardH / 2 + 38)

    // Score and best side by side
    const columns = [['SCORE', score, -64], ['BEST', best, 64]]
    columns.forEach(([label, value, X]) =>
    {
        fill(withAlpha(palette.ink, 140))
        textSize(12)
        text(label, X, -22)
        fill(palette.ink)
        textSize(44)
        text(value, X, 16)
    })
    stroke(withAlpha(palette.ink, 40))
    strokeWeight(2)
    line(0, -30, 0, 36)
    noStroke()

    if (newBest)
    {
        fill(CORAL)
        rect(-48, -cardH / 2 + 62, 96, 22, 11)
        fill(255)
        textSize(12)
        text('NEW BEST', 0, -cardH / 2 + 73)
    }

    if (millis() - overTime > 500)
    {
        fill(CORAL)
        rect(-100, cardH / 2 - 62, 200, 42, 21)
        fill(255)
        textSize(17)
        text('Fly again', 0, cardH / 2 - 40)
    }
    pop()
}

// ---------- Input ----------

function flap()
{
    if (state === 'ready')
    {
        state = 'playing'
    }
    else if (state === 'over')
    {
        // Short pause so a frantic tap right after crashing doesn't skip the score.
        if (millis() - overTime < 500)
        {
            return
        }
        score = 0
        pillars = []
        glider.reset()
        state = 'playing'
    }
    glider.flap()
    sfx.play({ type: 'sine', from: 420, to: 620, duration: 0.08, volume: 0.08 })
}

function keyPressed()
{
    if (key === ' ' || keyCode === UP_ARROW)
    {
        flap()
        return false
    }
}

function mousePressed()
{
    if (mouseX >= 0 && mouseX <= width && mouseY >= 0 && mouseY <= height)
    {
        flap()
        return false
    }
}
