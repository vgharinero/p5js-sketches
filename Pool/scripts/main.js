// Table geometry: the wooden rail, then the green felt the balls roll on.
const RAIL = { X: 50, Y: 50, width: 1100, height: 600 }
const FELT = { left: 85, top: 85, right: 1115, bottom: 615 }
const POCKET_RADIUS = 28
const POCKETS = [
    { X: 92, Y: 92 }, { X: 600, Y: 86 }, { X: 1108, Y: 92 },
    { X: 92, Y: 608 }, { X: 600, Y: 614 }, { X: 1108, Y: 608 },
]

const HEAD_SPOT = { X: 340, Y: 350 }
const FOOT_SPOT = { X: 820, Y: 350 }

const MAX_POWER = 22
const POWER_PER_PIXEL = 0.12
const SUBSTEPS = 16

let balls = []
let cueBall
let aiming = false
let shots = 0
let message = ''

function setup()
{
    createCanvas(1200, 700).parent('stage')
    textFont('monospace')
    rack()
}

function rack()
{
    balls = []
    cueBall = new Ball(0, HEAD_SPOT.X, HEAD_SPOT.Y)
    balls.push(cueBall)

    // A standard triangle: 8 in the middle, a solid and a stripe in the back corners.
    const order = [1, 9, 2, 10, 8, 3, 11, 4, 12, 5, 13, 6, 14, 15, 7]

    // A perfectly regular rack behaves like a Newton's cradle: the impulse runs down
    // one edge and only the corner ball moves. A tiny random jitter, like a real
    // rack's imperfections, makes the break scatter.
    let i = 0
    const spacing = BALL_RADIUS * 2 + 1
    for (let row = 0; row < 5; row++)
    {
        for (let k = 0; k <= row; k++)
        {
            const X = FOOT_SPOT.X + row * spacing * Math.sqrt(3) / 2 + random(-0.5, 0.5)
            const Y = FOOT_SPOT.Y + (k - row / 2) * spacing + random(-0.5, 0.5)
            balls.push(new Ball(order[i++], X, Y))
        }
    }
    shots = 0
    message = ''
}

function anyMoving()
{
    return balls.some(ball => ball.moving)
}

function draw()
{
    updatePhysics()

    background('#0f1115')
    drawTable()
    balls.forEach(ball => ball.show())

    if (aiming)
    {
        drawCue()
    }
    drawHud()
}

function updatePhysics()
{
    if (!anyMoving())
    {
        return
    }

    let hardestHit = 0
    const step = 1 / SUBSTEPS
    for (let s = 0; s < SUBSTEPS; s++)
    {
        const active = balls.filter(ball => !ball.potted)
        active.forEach(ball => ball.move(step))

        // Collisions are resolved one pair at a time. Shuffling the order each step
        // stops the solver from always pushing the impulse down the same line of balls.
        const pairs = []
        for (let i = 0; i < active.length; i++)
        {
            for (let j = i + 1; j < active.length; j++)
            {
                pairs.push([active[i], active[j]])
            }
        }
        shuffle(pairs, true)
        pairs.forEach(([a, b]) =>
        {
            hardestHit = Math.max(hardestHit, a.collideWith(b))
        })

        active.forEach(ball =>
        {
            if (inPocket(ball))
            {
                pot(ball)
            }
            else
            {
                ball.bounceOffCushions(FELT)
            }
        })
    }

    if (hardestHit > 0.3)
    {
        sfx.play({ type: 'triangle', from: 1800, to: 900, duration: 0.04, volume: Math.min(0.25, hardestHit * 0.03) })
    }

    // Once everything stops, put a potted cue ball back on the head spot.
    if (!anyMoving() && cueBall.potted)
    {
        respawnCueBall()
    }
}

function inPocket(ball)
{
    return POCKETS.some(pocket => dist(ball.X, ball.Y, pocket.X, pocket.Y) < POCKET_RADIUS)
}

function pot(ball)
{
    ball.potted = true
    ball.velX = 0
    ball.velY = 0
    sfx.play({ type: 'sine', from: 180, to: 80, duration: 0.2, volume: 0.3 })

    if (ball === cueBall)
    {
        message = 'Scratch! Cue ball goes back to the head spot.'
    }
    else if (balls.every(b => b === cueBall || b.potted))
    {
        message = 'Table cleared in ' + shots + ' shots! Press R to re-rack.'
    }
}

function respawnCueBall()
{
    cueBall.potted = false
    cueBall.X = HEAD_SPOT.X
    cueBall.Y = HEAD_SPOT.Y
    // Nudge it along until it is not sitting on another ball.
    while (balls.some(ball => ball !== cueBall && !ball.potted && dist(ball.X, ball.Y, cueBall.X, cueBall.Y) < BALL_RADIUS * 2))
    {
        cueBall.Y += 4
    }
}

function drawTable()
{
    noStroke()
    fill(75, 33, 10)
    rect(RAIL.X, RAIL.Y, RAIL.width, RAIL.height, 24)

    fill(54, 116, 21)
    rect(FELT.left, FELT.top, FELT.right - FELT.left, FELT.bottom - FELT.top, 6)

    // Head string and foot spot markings
    stroke(255, 25)
    strokeWeight(2)
    line(HEAD_SPOT.X, FELT.top, HEAD_SPOT.X, FELT.bottom)
    noStroke()
    fill(255, 40)
    circle(FOOT_SPOT.X, FOOT_SPOT.Y, 6)

    fill(10)
    POCKETS.forEach(pocket => circle(pocket.X, pocket.Y, POCKET_RADIUS * 2))
}

// Shot direction points from the mouse through the cue ball;
// power grows with the distance between them.
function shotFromMouse()
{
    const dx = cueBall.X - mouseX
    const dy = cueBall.Y - mouseY
    const distance = Math.hypot(dx, dy) || 1
    const power = Math.min(MAX_POWER, Math.max(0, distance - BALL_RADIUS) * POWER_PER_PIXEL)
    return { dirX: dx / distance, dirY: dy / distance, power }
}

function drawCue()
{
    const shot = shotFromMouse()

    // Aim guide, kept inside the felt
    drawingContext.save()
    drawingContext.beginPath()
    drawingContext.rect(FELT.left, FELT.top, FELT.right - FELT.left, FELT.bottom - FELT.top)
    drawingContext.clip()
    stroke(255, 90)
    strokeWeight(1.5)
    drawingContext.setLineDash([6, 8])
    line(cueBall.X, cueBall.Y, cueBall.X + shot.dirX * 1200, cueBall.Y + shot.dirY * 1200)
    drawingContext.setLineDash([])
    drawingContext.restore()

    // Cue stick, pulled back further for more power
    const gap = BALL_RADIUS + 6 + shot.power * 3
    const tipX = cueBall.X - shot.dirX * gap
    const tipY = cueBall.Y - shot.dirY * gap
    strokeCap(ROUND)
    stroke(205, 170, 120)
    strokeWeight(9)
    line(tipX, tipY, tipX - shot.dirX * 360, tipY - shot.dirY * 360)
    stroke(240)
    strokeWeight(9)
    line(tipX, tipY, tipX - shot.dirX * 8, tipY - shot.dirY * 8)
    strokeCap(SQUARE)

    // Power bar
    noStroke()
    fill(255, 40)
    rect(RAIL.X, height - 32, 200, 12, 6)
    fill(lerpColor(color('#46a758'), color('#e5484d'), shot.power / MAX_POWER))
    rect(RAIL.X, height - 32, 200 * shot.power / MAX_POWER, 12, 6)
}

function drawHud()
{
    noStroke()
    fill(230)
    textSize(16)
    textAlign(RIGHT, CENTER)
    const potted = balls.filter(ball => ball !== cueBall && ball.potted).length
    text('Shots ' + shots + '   Potted ' + potted + '/15', RAIL.X + RAIL.width, height - 26)
    if (message)
    {
        textAlign(CENTER, CENTER)
        text(message, width / 2, 25)
    }
}

function insideCanvas()
{
    return mouseX >= 0 && mouseX <= width && mouseY >= 0 && mouseY <= height
}

function mousePressed()
{
    if (insideCanvas() && !anyMoving() && !cueBall.potted)
    {
        aiming = true
        return false
    }
}

function mouseReleased()
{
    if (!aiming)
    {
        return
    }
    aiming = false
    const shot = shotFromMouse()
    if (shot.power < 0.5)
    {
        return
    }
    cueBall.velX = shot.dirX * shot.power
    cueBall.velY = shot.dirY * shot.power
    shots++
    message = ''
    sfx.play({ type: 'square', from: 900, to: 400, duration: 0.05, volume: 0.1 })
}

function keyPressed()
{
    if (key === 'r' || key === 'R')
    {
        rack()
    }
}
