const WIDTH = 400
const HEIGHT = 600
const GROUND_HEIGHT = 80

const BASE_SPEED = 150
const SPEED_PER_POINT = 4
const PILLAR_SPACING = 230

// Colours for each time of day. The 2019 version also switched between a day
// and a night background based on the clock; this keeps that idea.
const PALETTES = {
    dawn: { skyTop: '#f6a28c', skyBottom: '#fde2c0', pillar: '#8a7f8f', pillarLight: '#a99eac', pillarDark: '#6c6271', ground: '#7a9a6b', groundDark: '#5d7b52', text: '#ffffff' },
    day: { skyTop: '#5aa9e6', skyBottom: '#c4e6fb', pillar: '#9aa3ad', pillarLight: '#b8c0c8', pillarDark: '#76808b', ground: '#7fb069', groundDark: '#5e8f4b', text: '#ffffff' },
    dusk: { skyTop: '#4b3f72', skyBottom: '#f19c79', pillar: '#6d6577', pillarLight: '#877f91', pillarDark: '#524b5c', ground: '#5b7553', groundDark: '#44593e', text: '#ffffff' },
    night: { skyTop: '#0b1026', skyBottom: '#28335c', pillar: '#4a5068', pillarLight: '#5d6480', pillarDark: '#363b4f', ground: '#2f4a3a', groundDark: '#22382b', text: '#ffffff' },
}

let palette
let glider
let pillars = []
const clouds = []
const stars = []

let score = 0
let best = 0
let groundOffset = 0

// 'ready' | 'playing' | 'over'
let state = 'ready'
let overTime = 0

function setup()
{
    createCanvas(WIDTH, HEIGHT).parent('stage')
    textFont('sans-serif')

    palette = PALETTES[timeOfDay(new Date().getHours())]
    best = Number(localStorage.getItem('skyhopper.best')) || 0
    glider = new Plane(110, HEIGHT / 2 - 40)

    for (let i = 0; i < 6; i++)
    {
        clouds.push({ X: random(WIDTH), Y: random(40, HEIGHT / 2), size: random(40, 90), speed: random(0.15, 0.4) })
    }
    for (let i = 0; i < 60; i++)
    {
        stars.push({ X: random(WIDTH), Y: random(HEIGHT - GROUND_HEIGHT), size: random(1, 2.5) })
    }
}

function timeOfDay(hour)
{
    if (hour >= 5 && hour < 8)
    {
        return 'dawn'
    }
    if (hour >= 8 && hour < 18)
    {
        return 'day'
    }
    if (hour >= 18 && hour < 21)
    {
        return 'dusk'
    }
    return 'night'
}

function currentSpeed()
{
    return BASE_SPEED + score * SPEED_PER_POINT
}

function draw()
{
    const dt = Math.min(deltaTime / 1000, 1 / 30)
    const speed = state === 'over' ? 0 : currentSpeed()

    if (state === 'playing')
    {
        update(dt, speed)
    }
    else if (state === 'ready')
    {
        glider.hover(millis() / 1000)
    }

    drawSky(dt, speed)
    pillars.forEach(pillar => pillar.show(palette))
    drawGround(dt, speed)
    glider.show(speed, dt)
    drawHud()
}

function update(dt, speed)
{
    glider.update(dt)

    // Spawn a new pillar when the last one has moved far enough in.
    const last = pillars[pillars.length - 1]
    if (!last || last.X < WIDTH - PILLAR_SPACING)
    {
        pillars.push(new Pillar(WIDTH + 20, HEIGHT - GROUND_HEIGHT))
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

    const crashed = pillars.some(pillar => pillar.hits(glider)) || glider.Y + HITBOX_RADIUS > HEIGHT - GROUND_HEIGHT
    if (crashed)
    {
        gameOver()
    }
}

function gameOver()
{
    state = 'over'
    overTime = millis()
    sfx.noise({ duration: 0.25, volume: 0.25 })
    sfx.play({ type: 'sawtooth', from: 300, to: 60, duration: 0.5, volume: 0.1 })
    if (score > best)
    {
        best = score
        localStorage.setItem('skyhopper.best', best)
    }
}

function drawSky(dt, speed)
{
    const gradient = drawingContext.createLinearGradient(0, 0, 0, HEIGHT)
    gradient.addColorStop(0, palette.skyTop)
    gradient.addColorStop(1, palette.skyBottom)
    drawingContext.fillStyle = gradient
    drawingContext.fillRect(0, 0, WIDTH, HEIGHT)

    noStroke()
    if (palette === PALETTES.night)
    {
        stars.forEach(star =>
        {
            fill(255, 150 + 100 * Math.sin(millis() / 400 + star.X))
            circle(star.X, star.Y, star.size)
        })
    }

    fill(255, palette === PALETTES.night ? 25 : 140)
    clouds.forEach(cloud =>
    {
        cloud.X -= speed * cloud.speed * dt
        if (cloud.X < -cloud.size * 2)
        {
            cloud.X = WIDTH + cloud.size
            cloud.Y = random(40, HEIGHT / 2)
        }
        ellipse(cloud.X, cloud.Y, cloud.size * 1.6, cloud.size * 0.7)
        ellipse(cloud.X + cloud.size * 0.4, cloud.Y - cloud.size * 0.2, cloud.size, cloud.size * 0.7)
    })
}

function drawGround(dt, speed)
{
    const top = HEIGHT - GROUND_HEIGHT
    groundOffset = (groundOffset + speed * dt) % 40

    noStroke()
    fill(palette.ground)
    rect(0, top, WIDTH, GROUND_HEIGHT)
    fill(palette.groundDark)
    for (let X = -groundOffset; X < WIDTH; X += 40)
    {
        triangle(X, top + 14, X + 20, top + 4, X + 40, top + 14)
    }
    rect(0, top + 14, WIDTH, 4)
}

function drawHud()
{
    noStroke()
    textAlign(CENTER, CENTER)
    textStyle(BOLD)

    if (state !== 'ready')
    {
        drawText(score, WIDTH / 2, 70, 52)
    }

    if (state === 'ready')
    {
        drawText('Sky Hopper', WIDTH / 2, 150, 44)
        textStyle(NORMAL)
        drawText('Space, click or tap to flap', WIDTH / 2, HEIGHT - GROUND_HEIGHT - 130, 18)
        if (best > 0)
        {
            drawText('Best ' + best, WIDTH / 2, HEIGHT - GROUND_HEIGHT - 100, 16)
        }
    }
    else if (state === 'over')
    {
        fill(0, 120)
        rect(60, 200, WIDTH - 120, 170, 14)
        drawText('Crashed!', WIDTH / 2, 240, 34)
        textStyle(NORMAL)
        drawText('Score ' + score + '   ·   Best ' + best, WIDTH / 2, 290, 18)
        drawText('Flap to try again', WIDTH / 2, 330, 16)
    }
    textStyle(NORMAL)
}

// White text with a dark outline so it reads on any sky.
function drawText(value, X, Y, size)
{
    textSize(size)
    stroke(0, 90)
    strokeWeight(size / 8)
    fill(palette.text)
    text(value, X, Y)
    noStroke()
}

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
