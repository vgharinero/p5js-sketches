const WIDTH = 960
const HEIGHT = 540
const PADDING = 60
const FIRE_COOLDOWN = 0.2
const PLAYER_SIZE = 56

let forms = []
let active = 0
const player = { X: 120, Y: HEIGHT / 2, hurt: 0 }

let enemies = []
let bullets = []

let score = 0
let elapsed = 0
let spawnTimer = 0
let fireTimer = 0

// 'title' | 'playing' | 'over'
let state = 'title'

function setup()
{
    createCanvas(WIDTH, HEIGHT).parent('stage')
    // Use the pixel font once it has loaded; stay on monospace if it can't be fetched.
    textFont('monospace')
    document.fonts.load('12px "Press Start 2P"').then(fonts =>
    {
        if (fonts.length)
        {
            textFont('Press Start 2P')
        }
    })
    newGame()
    state = 'title'
}

function newGame()
{
    // Same starting health split as the 2019 version: water tanky, grass fragile.
    forms = [new Form(Type.LEAF, 100), new Form(Type.TIDE, 150), new Form(Type.EMBER, 125)]
    active = 0
    player.X = 120
    player.Y = HEIGHT / 2
    enemies = []
    bullets = []
    score = 0
    elapsed = 0
    spawnTimer = 1
    effects.clear()
    state = 'playing'
}

function draw()
{
    const dt = Math.min(deltaTime / 1000, 1 / 30)

    if (state === 'playing')
    {
        update(dt)
    }
    effects.update(dt)

    push()
    effects.applyShake()
    drawBackground()
    enemies.forEach(enemy => enemy.show())
    bullets.forEach(bullet => bullet.show())
    if (state !== 'title')
    {
        const blink = (millis() % 3000) < 120
        if (player.hurt <= 0 || Math.floor(millis() / 60) % 2 === 0)
        {
            drawCreature(forms[active].type, player.X, player.Y, PLAYER_SIZE, 1, blink)
        }
    }
    effects.show()
    pop()

    if (state === 'title')
    {
        drawTitle()
    }
    else
    {
        drawHud()
    }
    if (state === 'over')
    {
        drawGameOver()
    }
}

// ---------- Game logic ----------

function update(dt)
{
    elapsed += dt
    player.hurt = Math.max(0, player.hurt - dt)

    movePlayer(dt)

    fireTimer -= dt
    if (keyIsDown(32) && fireTimer <= 0) // Space
    {
        shoot()
    }

    // Spawn faster and bigger enemies as time goes on.
    spawnTimer -= dt
    if (spawnTimer <= 0)
    {
        spawnEnemy()
        spawnTimer = Math.max(0.45, 1.6 - elapsed * 0.012)
    }

    bullets.forEach(bullet => bullet.update(dt))
    enemies.forEach(enemy => enemy.update(dt))
    handleBulletHits()
    handleEnemyContact()

    bullets = bullets.filter(bullet => !bullet.destroyed)
    enemies = enemies.filter(enemy => !enemy.dead)
}

function movePlayer(dt)
{
    let dx = 0
    let dy = 0
    if (keyIsDown(UP_ARROW) || keyIsDown(87)) dy -= 1 // W
    if (keyIsDown(DOWN_ARROW) || keyIsDown(83)) dy += 1 // S
    if (keyIsDown(LEFT_ARROW) || keyIsDown(65)) dx -= 1 // A
    if (keyIsDown(RIGHT_ARROW) || keyIsDown(68)) dx += 1 // D
    const length = Math.hypot(dx, dy) || 1
    player.X = constrain(player.X + dx / length * PLAYER_SPEED * dt, PADDING, WIDTH * 0.4)
    player.Y = constrain(player.Y + dy / length * PLAYER_SPEED * dt, PADDING, HEIGHT - PADDING - 40)
}

function shoot()
{
    const type = forms[active].type
    bullets.push(new Bullet(type, player.X + PLAYER_SIZE * 0.45, player.Y))
    fireTimer = FIRE_COOLDOWN
    const pitch = [520, 380, 260][type]
    sfx.play({ type: type === Type.EMBER ? 'sawtooth' : 'square', from: pitch * 1.5, to: pitch, duration: 0.07, volume: 0.05 })
}

function spawnEnemy()
{
    const roll = random()
    const progress = Math.min(1, elapsed / 120)
    const tier = roll < 0.12 * progress ? 2 : roll < 0.15 + 0.35 * progress ? 1 : 0
    const type = floor(random(3))
    enemies.push(new Enemy(type, tier, WIDTH + 60, random(PADDING + 20, HEIGHT - PADDING - 60)))
}

function handleBulletHits()
{
    bullets.forEach(bullet =>
    {
        const target = enemies.find(enemy => !enemy.dead && bullet.collides(enemy))
        if (!target)
        {
            return
        }
        bullet.destroyed = true

        const multiplier = target.hit(bullet.type)
        const info = TYPE_INFO[bullet.type]
        if (multiplier === 0)
        {
            effects.float(target.X, target.Y - target.size * 0.6, 'RESIST', '#9aa3ad')
            effects.burst(bullet.X, bullet.Y, '#9aa3ad', 5, 60)
            sfx.play({ type: 'sine', from: 200, to: 150, duration: 0.06, volume: 0.06 })
            return
        }

        effects.burst(bullet.X, bullet.Y, info.light, multiplier === 2 ? 14 : 7)
        if (multiplier === 2)
        {
            effects.float(target.X, target.Y - target.size * 0.6, 'x2', info.light)
        }
        sfx.noise({ duration: 0.06, volume: 0.1 })

        if (target.dead)
        {
            defeat(target)
        }
    })
}

function defeat(enemy)
{
    score += enemy.points
    effects.burst(enemy.X, enemy.Y, TYPE_INFO[enemy.type].color, 24, 220)
    sfx.play({ type: 'square', from: 700, to: 200, duration: 0.15, volume: 0.06 })

    const form = forms[active]
    if (form.gainExperience(enemy.points))
    {
        effects.float(player.X, player.Y - 50, 'LEVEL ' + form.level, '#ffd166')
        effects.burst(player.X, player.Y, '#ffd166', 30, 200)
        sfx.play({ type: 'triangle', from: 600, to: 1400, duration: 0.4, volume: 0.1 })
    }
}

function handleEnemyContact()
{
    enemies.forEach(enemy =>
    {
        const touching = dist(enemy.X, enemy.Y, player.X, player.Y) < enemy.size * 0.4 + PLAYER_SIZE * 0.4
        if (touching || enemy.escaped)
        {
            enemy.dead = true
            hurtPlayer(enemy)
        }
    })
}

// An enemy that gets through hurts the active form; its element matters here too.
function hurtPlayer(enemy)
{
    const form = forms[active]
    const multiplier = [0.5, 1, 2][effectiveness(enemy.type, form.type)]
    const damage = Math.round(enemy.attack * multiplier)
    form.hp = Math.max(0, form.hp - damage)
    player.hurt = 0.4

    effects.addShake(8)
    effects.burst(player.X, player.Y, '#ff5d73', 16)
    effects.float(player.X, player.Y - 45, '-' + damage, '#ff5d73')
    sfx.noise({ duration: 0.2, volume: 0.25 })

    if (form.fainted)
    {
        const next = nextAliveForm(active)
        if (next === null)
        {
            state = 'over'
            sfx.play({ type: 'sawtooth', from: 400, to: 50, duration: 0.8, volume: 0.15 })
        }
        else
        {
            effects.float(player.X, player.Y - 70, form.name.toUpperCase() + ' IS DOWN', '#ff5d73')
            switchTo(next)
        }
    }
}

function nextAliveForm(from)
{
    for (let i = 1; i <= forms.length; i++)
    {
        const index = (from + i) % forms.length
        if (!forms[index].fainted)
        {
            return index
        }
    }
    return null
}

function switchTo(index)
{
    if (index === null || index === active || forms[index].fainted)
    {
        return
    }
    active = index
    effects.burst(player.X, player.Y, TYPE_INFO[forms[index].type].light, 18, 140)
    sfx.play({ type: 'triangle', from: 300, to: 600, duration: 0.1, volume: 0.08 })
}

// ---------- Drawing ----------

function drawBackground()
{
    background('#10131c')
    noStroke()
    // Drifting starfield in three depths for a sense of motion.
    for (let layer = 1; layer <= 3; layer++)
    {
        fill(255, 40 * layer)
        for (let i = 0; i < 25; i++)
        {
            const X = ((i * 397 + layer * 131) % WIDTH - (millis() / 1000) * 25 * layer) % WIDTH
            const Y = (i * 211 + layer * 97) % (HEIGHT - 50)
            circle(X < 0 ? X + WIDTH : X, Y, layer)
        }
    }
    fill('#181c28')
    rect(0, HEIGHT - 50, WIDTH, 50)
}

function drawHud()
{
    noStroke()
    textAlign(LEFT, TOP)
    textSize(12)
    fill(255)
    text('SCORE ' + score, 20, 18)

    // Type chart reminder
    textAlign(RIGHT, TOP)
    textSize(8)
    const chart = [[Type.EMBER, Type.LEAF], [Type.LEAF, Type.TIDE], [Type.TIDE, Type.EMBER]]
    chart.forEach(([strong, weak], i) =>
    {
        fill(TYPE_INFO[strong].light)
        text(TYPE_INFO[strong].name.toUpperCase() + ' > ' + TYPE_INFO[weak].name.toUpperCase(), WIDTH - 20, 18 + i * 14)
    })

    // One card per form along the bottom
    forms.forEach((form, i) =>
    {
        const X = 20 + i * 210
        const Y = HEIGHT - 44
        const info = TYPE_INFO[form.type]
        fill(i === active ? '#262c3d' : '#181c28')
        stroke(i === active ? info.light : '#262c3d')
        strokeWeight(2)
        rect(X, Y, 196, 36, 6)
        noStroke()

        drawCreature(form.type, X + 20, Y + 20, 24, 1, form.fainted)

        fill(form.fainted ? 110 : 255)
        textAlign(LEFT, TOP)
        textSize(8)
        text((i + 1) + ' ' + form.name.toUpperCase(), X + 40, Y + 7)
        textAlign(RIGHT, TOP)
        text('LV' + form.level, X + 188, Y + 7)

        fill('#3a4150')
        rect(X + 40, Y + 22, 148, 6, 3)
        const ratio = form.hp / form.maxHP
        fill(ratio > 0.5 ? '#46a758' : ratio > 0.2 ? '#ffc53d' : '#e5484d')
        rect(X + 40, Y + 22, 148 * ratio, 6, 3)
    })
}

function drawTitle()
{
    fill(0, 150)
    noStroke()
    rect(0, 0, WIDTH, HEIGHT)

    textAlign(CENTER, CENTER)
    fill(255)
    textSize(34)
    text('ELEMENT SHOOTER', WIDTH / 2, 120)

    for (let i = 0; i < 3; i++)
    {
        const X = WIDTH / 2 + (i - 1) * 150
        drawCreature(i, X, 245 + Math.sin(millis() / 300 + i) * 6, 70)
        fill(TYPE_INFO[i].light)
        textSize(10)
        text(TYPE_INFO[i].name.toUpperCase(), X, 305)
    }

    fill(200)
    textSize(10)
    text('EMBER BURNS LEAF  ·  LEAF DRINKS TIDE  ·  TIDE DOUSES EMBER', WIDTH / 2, 360)
    text('SWITCH TO THE ELEMENT THAT BEATS EACH ENEMY', WIDTH / 2, 382)

    if (Math.floor(millis() / 500) % 2 === 0)
    {
        fill(255)
        textSize(14)
        text('PRESS ENTER OR CLICK TO PLAY', WIDTH / 2, 450)
    }
}

function drawGameOver()
{
    fill(0, 170)
    noStroke()
    rect(0, 0, WIDTH, HEIGHT)
    textAlign(CENTER, CENTER)
    fill(255)
    textSize(30)
    text('GAME OVER', WIDTH / 2, HEIGHT / 2 - 50)
    textSize(12)
    text('SCORE ' + score + '  ·  SURVIVED ' + Math.floor(elapsed) + 'S', WIDTH / 2, HEIGHT / 2)
    text('PRESS ENTER TO PLAY AGAIN', WIDTH / 2, HEIGHT / 2 + 40)
}

// ---------- Input ----------

function keyPressed()
{
    if (keyCode === ENTER && state !== 'playing')
    {
        newGame()
        return false
    }
    if (state !== 'playing')
    {
        return
    }
    if (key === 'x' || key === 'X')
    {
        switchTo(nextAliveForm(active))
    }
    else if (key === '1' || key === '2' || key === '3')
    {
        switchTo(Number(key) - 1)
    }
    if (key === ' ' || keyCode === UP_ARROW || keyCode === DOWN_ARROW || keyCode === LEFT_ARROW || keyCode === RIGHT_ARROW)
    {
        return false
    }
}

function mousePressed()
{
    if (state === 'title' && mouseX >= 0 && mouseX <= width && mouseY >= 0 && mouseY <= height)
    {
        newGame()
    }
}
