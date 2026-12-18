const CELL_SIZE = 40
const COLS = 20
const ROWS = 20

const BASE_SPEED = 7
const SPEED_PER_FOOD = 0.25

let snake
let food
let score = 0
let best = 0

// 'ready' | 'playing' | 'paused' | 'over'
let state = 'ready'

function setup()
{
    createCanvas(COLS * CELL_SIZE, ROWS * CELL_SIZE).parent('stage')
    textFont('monospace')

    best = Number(localStorage.getItem('snake.best')) || 0
    snake = new Snake(COLS, ROWS)
    food = generateFood()
    frameRate(BASE_SPEED)
}

function draw()
{
    background(0)

    if (state === 'playing')
    {
        tick()
    }

    noStroke()
    fill('red')
    rect(food.X * CELL_SIZE, food.Y * CELL_SIZE, CELL_SIZE, CELL_SIZE)

    snake.show(CELL_SIZE)
    drawHud()
}

function tick()
{
    snake.update()

    if (snake.dead)
    {
        state = 'over'
        sfx.play({ type: 'sawtooth', from: 300, to: 60, duration: 0.4 })
        if (score > best)
        {
            best = score
            localStorage.setItem('snake.best', best)
        }
        return
    }

    if (snake.head.X === food.X && snake.head.Y === food.Y)
    {
        snake.eat()
        score++
        sfx.play({ from: 600, to: 900, duration: 0.08 })
        frameRate(BASE_SPEED + score * SPEED_PER_FOOD)
        food = generateFood()
    }
}

function drawHud()
{
    fill(255)
    textSize(18)
    textAlign(LEFT, TOP)
    text('Score ' + score + '   Best ' + best, 12, 10)

    const messages = {
        ready: 'Press SPACE to start',
        paused: 'Paused',
        over: 'Game over · SPACE to retry',
    }
    if (messages[state])
    {
        fill(0, 170)
        rect(0, height / 2 - 40, width, 80)
        fill(255)
        textSize(28)
        textAlign(CENTER, CENTER)
        text(messages[state], width / 2, height / 2)
    }
}

function generateFood()
{
    const free = []
    for (let X = 0; X < COLS; X++)
    {
        for (let Y = 0; Y < ROWS; Y++)
        {
            if (!snake.occupies({ X, Y }))
            {
                free.push({ X, Y })
            }
        }
    }
    return random(free)
}

function restart()
{
    snake.reset()
    score = 0
    food = generateFood()
    frameRate(BASE_SPEED)
    state = 'playing'
}

const KEY_DIRECTIONS = {
    ArrowUp: Direction.UP, w: Direction.UP, W: Direction.UP,
    ArrowDown: Direction.DOWN, s: Direction.DOWN, S: Direction.DOWN,
    ArrowLeft: Direction.LEFT, a: Direction.LEFT, A: Direction.LEFT,
    ArrowRight: Direction.RIGHT, d: Direction.RIGHT, D: Direction.RIGHT,
}

function keyPressed()
{
    if (key in KEY_DIRECTIONS)
    {
        if (state === 'ready')
        {
            state = 'playing'
        }
        snake.turn(KEY_DIRECTIONS[key])
    }
    else if (key === ' ' && (state === 'ready' || state === 'over'))
    {
        if (state === 'over')
        {
            restart()
        }
        state = 'playing'
    }
    else if ((key === 'p' || key === 'P') && (state === 'playing' || state === 'paused'))
    {
        state = state === 'playing' ? 'paused' : 'playing'
    }
    // Stop arrow keys and space from scrolling the page.
    return false
}
