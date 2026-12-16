const VIEW_WIDTH = 800
const VIEW_HEIGHT = 560

let level
let player
let cameraX = 0
let coinsTaken = 0
let deaths = 0
let won = false
let startTime = 0
let finishTime = 0

function setup()
{
    createCanvas(VIEW_WIDTH, VIEW_HEIGHT).parent('stage')
    textFont('monospace')
    level = parseLevel(LEVEL)
    player = new Player(level.start)
    restart()
}

function restart()
{
    level.coins.forEach(coin => coin.taken = false)
    coinsTaken = 0
    deaths = 0
    won = false
    startTime = millis()
    respawn()
}

function respawn()
{
    player.reset(level.start)
    cameraX = 0
}

function inputDirection()
{
    let direction = 0
    if (keyIsDown(LEFT_ARROW) || keyIsDown(65)) // A
    {
        direction -= 1
    }
    if (keyIsDown(RIGHT_ARROW) || keyIsDown(68)) // D
    {
        direction += 1
    }
    return direction
}

function draw()
{
    // Clamp the time step so a slow frame cannot push the player through a wall.
    const dt = Math.min(deltaTime / 1000, 1 / 30)
    if (!won)
    {
        player.update(dt, level, inputDirection())
        checkPickups()
    }

    // The camera follows the player smoothly and stays inside the level.
    const targetX = constrain(player.X - VIEW_WIDTH * 0.4, 0, level.width - VIEW_WIDTH)
    cameraX += (targetX - cameraX) * Math.min(1, dt * 8)

    drawBackground()
    push()
    translate(-Math.round(cameraX), 0)
    drawLevel()
    player.show()
    pop()
    drawHud()
}

function checkPickups()
{
    level.coins.forEach(coin =>
    {
        if (!coin.taken && player.overlaps({ X: coin.X - 10, Y: coin.Y - 10, width: 20, height: 20 }))
        {
            coin.taken = true
            coinsTaken++
            sfx.play({ type: 'square', from: 990, to: 1320, duration: 0.08, volume: 0.07 })
        }
    })

    const onSpikes = level.spikes.some(spike => player.overlaps({ X: spike.X + 6, Y: spike.Y + 18, width: TILE - 12, height: TILE - 18 }))
    if (onSpikes || player.Y > level.height + 100)
    {
        deaths++
        sfx.play({ type: 'sawtooth', from: 400, to: 80, duration: 0.3 })
        respawn()
    }

    if (level.flag && player.overlaps({ X: level.flag.X + 10, Y: level.flag.Y - TILE, width: 20, height: TILE * 2 }))
    {
        won = true
        finishTime = millis()
        sfx.play({ type: 'triangle', from: 500, to: 1500, duration: 0.6 })
    }
}

function drawBackground()
{
    background('#1b2440')
    // Two layers of hills that scroll slower than the level, for depth.
    noStroke()
    fill('#232f52')
    for (let i = -1; i < 8; i++)
    {
        ellipse(i * 260 - (cameraX * 0.2) % 260, VIEW_HEIGHT - 120, 420, 260)
    }
    fill('#2b3a63')
    for (let i = -1; i < 10; i++)
    {
        ellipse(i * 180 - (cameraX * 0.45) % 180, VIEW_HEIGHT - 80, 260, 180)
    }
}

function drawLevel()
{
    const firstCol = Math.max(0, Math.floor(cameraX / TILE))
    const lastCol = Math.min(level.cols - 1, Math.ceil((cameraX + VIEW_WIDTH) / TILE))

    noStroke()
    for (let y = 0; y < level.rows; y++)
    {
        for (let x = firstCol; x <= lastCol; x++)
        {
            const tile = level.solid[y][x]
            if (tile === '#')
            {
                fill('#6b4a2f')
                rect(x * TILE, y * TILE, TILE, TILE)
                if (y === 0 || level.solid[y - 1][x] === null)
                {
                    fill('#46a758')
                    rect(x * TILE, y * TILE, TILE, 10)
                }
            }
            else if (tile === '=')
            {
                fill('#8b93a7')
                rect(x * TILE, y * TILE, TILE, TILE / 2, 3)
                fill('#a9b0c2')
                rect(x * TILE, y * TILE, TILE, 5, 3)
            }
        }
    }

    fill('#d5d9e0')
    level.spikes.forEach(spike =>
    {
        for (let i = 0; i < 3; i++)
        {
            const X = spike.X + i * (TILE / 3)
            triangle(X, spike.Y + TILE, X + TILE / 6, spike.Y + 16, X + TILE / 3, spike.Y + TILE)
        }
    })

    level.coins.forEach(coin =>
    {
        if (coin.taken)
        {
            return
        }
        const spin = Math.abs(Math.sin(millis() / 300 + coin.X))
        fill('#ffc53d')
        ellipse(coin.X, coin.Y + Math.sin(millis() / 250 + coin.X) * 3, 18 * spin + 3, 18)
    })

    if (level.flag)
    {
        const { X, Y } = level.flag
        fill('#d5d9e0')
        rect(X + 18, Y - TILE, 4, TILE * 2)
        fill(won ? '#ffc53d' : '#3ccf7a')
        triangle(X + 22, Y - TILE, X + 22, Y - TILE + 24, X + 46, Y - TILE + 12)
    }
}

function drawHud()
{
    noStroke()
    fill(255)
    textSize(16)
    textAlign(LEFT, TOP)
    text('Coins ' + coinsTaken + '/' + level.coins.length + '   Deaths ' + deaths, 14, 12)

    if (won)
    {
        const seconds = ((finishTime - startTime) / 1000).toFixed(1)
        fill(0, 160)
        rect(0, VIEW_HEIGHT / 2 - 50, VIEW_WIDTH, 100)
        fill(255)
        textAlign(CENTER, CENTER)
        textSize(28)
        text('You made it in ' + seconds + 's!', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 12)
        textSize(16)
        text('Coins ' + coinsTaken + '/' + level.coins.length + ' · press R to play again', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 22)
    }
}

function isJumpKey()
{
    return keyCode === UP_ARROW || key === ' ' || key === 'w' || key === 'W'
}

function keyPressed()
{
    if (isJumpKey())
    {
        player.pressJump()
        return false
    }
    if (key === 'r' || key === 'R')
    {
        restart()
    }
    if (keyCode === LEFT_ARROW || keyCode === RIGHT_ARROW || keyCode === DOWN_ARROW)
    {
        return false
    }
}

function keyReleased()
{
    if (isJumpKey())
    {
        player.releaseJump()
    }
}
