const BREAKER_WIDTH = 140
const BREAKER_HEIGHT = 18

const BALL_SIZE = 20
const BALL_SPEED = 6
const SPEED_PER_BRICK = 0.04

const BRICK_COLS = 10
const BRICK_ROWS = 5
const BRICK_WIDTH = 70
const BRICK_HEIGHT = 32
const ROW_COLORS = ['#e5484d', '#f76b15', '#ffc53d', '#46a758', '#3e63dd']

const START_LIVES = 3

let breaker
let ball
let bricks = []

let score = 0
let lives = START_LIVES
let level = 1

// 'ready' | 'playing' | 'won' | 'over'
let state = 'ready'

function setup()
{
    createCanvas(800, 800).parent('stage')
    textFont('monospace')

    breaker = new Breaker(BREAKER_WIDTH, BREAKER_HEIGHT, (width - BREAKER_WIDTH) / 2, height - 60)
    ball = new Ball(BALL_SIZE, BALL_SPEED)
    buildBricks()
}

function buildBricks()
{
    bricks = []
    const left = (width - BRICK_COLS * BRICK_WIDTH) / 2
    for (let row = 0; row < BRICK_ROWS; row++)
    {
        for (let col = 0; col < BRICK_COLS; col++)
        {
            bricks.push(new Brick(BRICK_WIDTH, BRICK_HEIGHT, left + col * BRICK_WIDTH, 80 + row * BRICK_HEIGHT, ROW_COLORS[row]))
        }
    }
}

function draw()
{
    background(0)

    if (state === 'playing' || state === 'ready')
    {
        breaker.update()
    }

    if (!ball.launched)
    {
        ball.stickTo(breaker)
    }
    else if (state === 'playing')
    {
        updateBall()
    }

    bricks.forEach(brick => brick.show())
    breaker.show()
    if (state !== 'won')
    {
        ball.show()
    }
    drawHud()
}

function updateBall()
{
    if (!ball.update())
    {
        lives--
        sfx.play({ type: 'sawtooth', from: 200, to: 50, duration: 0.4 })
        ball.reset()
        ball.speed = BALL_SPEED + (level - 1)
        state = lives > 0 ? 'ready' : 'over'
        return
    }

    ball.breakerCollision(breaker)

    // At most one brick per frame, so the ball cannot bounce twice and pass straight through.
    const hit = bricks.find(brick => brick.ballCollision(ball))
    if (hit)
    {
        score += 10 * level
        ball.speedUp(SPEED_PER_BRICK)
        sfx.play({ type: 'triangle', from: 500 + Math.random() * 300, duration: 0.07 })

        if (bricks.every(brick => brick.broken))
        {
            state = 'won'
            sfx.play({ type: 'triangle', from: 400, to: 1200, duration: 0.5 })
        }
    }
}

function drawHud()
{
    noStroke()
    fill(255)
    textSize(18)
    textAlign(LEFT, TOP)
    text('Score ' + score, 16, 20)
    textAlign(CENTER, TOP)
    text('Level ' + level, width / 2, 20)
    textAlign(RIGHT, TOP)
    text('Lives ' + '●'.repeat(Math.max(lives, 0)), width - 16, 20)

    const messages = {
        ready: lives === START_LIVES && score === 0 ? 'SPACE or click to launch' : '',
        won: 'Level cleared! SPACE for the next one',
        over: 'Game over · SPACE to play again',
    }
    if (messages[state])
    {
        textSize(26)
        textAlign(CENTER, CENTER)
        text(messages[state], width / 2, height / 2 + 60)
    }
}

function advance()
{
    if (state === 'ready')
    {
        ball.launch()
        state = 'playing'
    }
    else if (state === 'won')
    {
        level++
        buildBricks()
        ball.reset()
        ball.speed = BALL_SPEED + (level - 1)
        state = 'ready'
    }
    else if (state === 'over')
    {
        score = 0
        lives = START_LIVES
        level = 1
        buildBricks()
        ball.reset()
        state = 'ready'
    }
}

function keyPressed()
{
    if (key === ' ')
    {
        advance()
    }
    return false
}

function mousePressed()
{
    if (mouseX >= 0 && mouseX <= width && mouseY >= 0 && mouseY <= height)
    {
        advance()
    }
}
