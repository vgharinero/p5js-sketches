const WIDTH = 960
const HEIGHT = 540
const PADDING = 60
const FIRE_COOLDOWN = 0.2
const PLAYER_SIZE = 56

// Where each creature's shot leaves its sprite, relative to its centre
const MUZZLE = [[46, 2], [30, -12], [33, 9]]

const INK = '#100c20'
const GOLD = '#ffd166'
const HURT = '#ff5d73'

let forms = []
let active = 0
const player = { X: 120, Y: HEIGHT / 2, hurt: 0, shootTime: Infinity }

let enemies = []
let bullets = []

let score = 0
let elapsed = 0
let spawnTimer = 0
let fireTimer = 0

// 'title' | 'playing' | 'over'
let state = 'title'
let overTime = 0

function preload()
{
    loadSprites()
}

function setup()
{
    createCanvas(WIDTH, HEIGHT).parent('stage')
    // The 2019 pixel font once it has loaded; monospace until then, or if it can't be fetched.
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
    player.hurt = 0
    player.shootTime = Infinity
    enemies = []
    bullets = []
    score = 0
    elapsed = 0
    spawnTimer = 1
    effects.clear()
    animations.clear()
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
    animations.update(dt)
    player.shootTime += dt

    push()
    effects.applyShake()
    drawBackground()
    enemies.forEach(enemy => enemy.show())
    bullets.forEach(bullet => bullet.show())
    if (state !== 'title')
    {
        const form = forms[active]
        if (player.hurt <= 0 || Math.floor(millis() / 60) % 2 === 0)
        {
            drawHero(form.type, player.X, player.Y, { hurt: player.hurt, shootTime: player.shootTime, fainted: form.fainted })
        }
    }
    animations.show()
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
    const [dx, dy] = MUZZLE[type]
    bullets.push(new Bullet(type, player.X + dx, player.Y + dy))
    fireTimer = FIRE_COOLDOWN
    player.shootTime = 0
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
            effects.float(target.X, target.Y - target.size * 0.7, 'RESIST', '#aab4c8', 8)
            effects.burst(bullet.X, bullet.Y, '#9aa3ad', 6, 60)
            sfx.play({ type: 'sine', from: 200, to: 150, duration: 0.06, volume: 0.06 })
            return
        }

        animations.play('hit_' + info.key, bullet.X + 8, bullet.Y, { fps: 24, scale: multiplier === 2 ? 0.8 : 0.55 })
        if (multiplier === 2)
        {
            effects.float(target.X, target.Y - target.size * 0.7, 'x2', info.light, 12)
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
    animations.play('hit_' + TYPE_INFO[enemy.type].key, enemy.X, enemy.Y, { fps: 18, scale: 0.9 + enemy.tier * 0.35 })
    effects.burst(enemy.X, enemy.Y, TYPE_INFO[enemy.type].light, 12 + enemy.tier * 6, 200)
    effects.float(enemy.X, enemy.Y - 20, '+' + enemy.points, '#ffffff', 8)
    sfx.play({ type: 'square', from: 700, to: 200, duration: 0.15, volume: 0.06 })

    const form = forms[active]
    if (form.gainExperience(enemy.points))
    {
        effects.float(player.X, player.Y - 70, 'LEVEL UP!', GOLD, 10)
        animations.play('level_up', 0, -30, { fps: 14, follow: player })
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
    animations.play('player_hurt', player.X, player.Y, { fps: 24, scale: 0.9 })
    effects.float(player.X, player.Y - 50, '-' + damage, HURT, 12)
    sfx.noise({ duration: 0.2, volume: 0.25 })

    if (form.fainted)
    {
        const next = nextAliveForm(active)
        if (next === null)
        {
            state = 'over'
            overTime = millis()
            sfx.play({ type: 'sawtooth', from: 400, to: 50, duration: 0.8, volume: 0.15 })
        }
        else
        {
            effects.float(player.X, player.Y - 80, form.name.toUpperCase() + ' IS DOWN', HURT, 8)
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
    player.shootTime = Infinity
    effects.burst(player.X, player.Y, TYPE_INFO[forms[index].type].light, 16, 140)
    sfx.play({ type: 'triangle', from: 300, to: 600, duration: 0.1, volume: 0.08 })
}

// ---------- Drawing ----------

// Draws a background layer tiled horizontally, mirroring every other copy so
// the edges always match. It scrolls left at `speed` pixels per second.
function drawLayer(name, speed, Y)
{
    const sheet = sprites[name]
    const span = sheet.w * 2
    const offset = (millis() / 1000 * speed) % span
    for (let X = -offset; X < WIDTH; X += span)
    {
        image(sheet.img, X, Y, sheet.w, sheet.h)
        push()
        translate(X + span, Y)
        scale(-1, 1)
        image(sheet.img, 0, 0, sheet.w, sheet.h)
        pop()
    }
}

function drawBackground()
{
    const sky = sprites.bg_sky
    image(sky.img, 0, 0, sky.w, sky.h)
    drawLayer('bg_far', 12, HEIGHT - sprites.bg_far.h + 40)
    drawLayer('bg_near', 40, HEIGHT - sprites.bg_near.h + 90)
}

// Pixel-font text with a hard drop shadow.
function shadowText(value, X, Y, size, color_ = 255, depth = 2)
{
    textSize(size)
    fill(INK)
    text(value, X + depth, Y + depth)
    fill(color_)
    text(value, X, Y)
}

function panel(X, Y, w, h, border = 'rgba(255, 255, 255, 0.18)')
{
    fill(16, 12, 32, 200)
    stroke(border)
    strokeWeight(2)
    rect(X, Y, w, h, 4)
    noStroke()
}

function hpColor(ratio)
{
    return ratio > 0.5 ? '#5ee08a' : ratio > 0.2 ? '#ffc53d' : HURT
}

// A thin HP bar with an "HP" tag, as in the 2019 version.
function hpBar(X, Y, w, ratio)
{
    fill(INK)
    rect(X, Y, w, 8, 2)
    textAlign(LEFT, CENTER)
    textSize(6)
    fill(GOLD)
    text('HP', X + 3, Y + 4.5)
    const inner = w - 20
    fill('#3a3450')
    rect(X + 17, Y + 2, inner, 4)
    if (ratio > 0)
    {
        fill(hpColor(ratio))
        rect(X + 17, Y + 2, Math.max(2, Math.round(inner * ratio)), 4)
    }
}

// The name, level and health box that floats above the active creature.
function drawInfoBox(form)
{
    const sheet = sprites[heroSheet(form.type)]
    const w = 118
    const X = Math.round(player.X - w / 2)
    const Y = Math.max(4, Math.round(player.Y - sheet.h / 2 - 34))
    panel(X, Y, w, 30, TYPE_INFO[form.type].color)
    textAlign(LEFT, TOP)
    textSize(8)
    fill(255)
    text(form.name.toUpperCase(), X + 6, Y + 6)
    textAlign(RIGHT, TOP)
    fill(GOLD)
    text('Lv' + form.level, X + w - 6, Y + 6)
    hpBar(X + 4, Y + 18, w - 8, form.hp / form.maxHP)
}

// The type loop as a wheel: each element points clockwise at the one it beats.
const WHEEL_ICON_SCALE = [0.72, 0.5, 0.58] // leaf, tide, ember shots fit a 24px circle

function drawTypeWheel(cX, cY)
{
    const r = 30
    // Ember at the top, then clockwise Leaf and Tide, so the arrows follow Ember > Leaf > Tide > Ember.
    const angles = { [Type.EMBER]: -HALF_PI, [Type.LEAF]: -HALF_PI + TWO_PI / 3, [Type.TIDE]: -HALF_PI + TWO_PI * 2 / 3 }

    fill(16, 12, 32, 200)
    stroke('rgba(255, 255, 255, 0.18)')
    strokeWeight(2)
    circle(cX, cY, (r + 22) * 2)

    // Arrows between the icons
    const gap = 0.55
    for (let type = 0; type < 3; type++)
    {
        const from = angles[type] + gap
        let to = angles[STRONG_AGAINST[type]] - gap
        if (to < from)
        {
            to += TWO_PI
        }
        noFill()
        stroke(255, 255, 255, 150)
        strokeWeight(2)
        arc(cX, cY, r * 2, r * 2, from, to)

        const tipX = cX + Math.cos(to) * r
        const tipY = cY + Math.sin(to) * r
        const dir = to + HALF_PI
        noStroke()
        fill(255, 255, 255, 190)
        triangle(
            tipX + Math.cos(dir) * 5, tipY + Math.sin(dir) * 5,
            tipX + Math.cos(dir + 2.3) * 5, tipY + Math.sin(dir + 2.3) * 5,
            tipX + Math.cos(dir - 2.3) * 5, tipY + Math.sin(dir - 2.3) * 5,
        )
    }

    // One icon per element, on a dark disc ringed in its colour
    for (let type = 0; type < 3; type++)
    {
        const X = cX + Math.cos(angles[type]) * r
        const Y = cY + Math.sin(angles[type]) * r
        fill(INK)
        stroke(TYPE_INFO[type].color)
        strokeWeight(2)
        circle(X, Y, 28)
        noStroke()
        drawSprite('shot_' + TYPE_INFO[type].key, 0, X, Y, { scale: WHEEL_ICON_SCALE[type] })
    }
}

function drawHud()
{
    noStroke()
    textAlign(LEFT, TOP)
    shadowText('SCORE', 20, 18, 8, '#aab4c8')
    shadowText(String(score).padStart(6, '0'), 20, 32, 16)

    drawTypeWheel(WIDTH - 64, 64)

    if (state === 'playing')
    {
        drawInfoBox(forms[active])
    }

    // The team along the bottom: number key, creature, level and health
    const slotW = 200
    const gap = 10
    const startX = (WIDTH - slotW * 3 - gap * 2) / 2
    forms.forEach((form, i) =>
    {
        const info = TYPE_INFO[form.type]
        const X = startX + i * (slotW + gap)
        const Y = HEIGHT - 50
        panel(X, Y, slotW, 42, i === active ? info.color : 'rgba(255, 255, 255, 0.18)')

        push()
        if (form.fainted)
        {
            tint(120, 120, 140)
        }
        drawHero(form.type, X + 26, Y + 21, { fainted: form.fainted }, { scale: 0.46 })
        pop()

        textAlign(LEFT, TOP)
        textSize(8)
        fill(form.fainted ? 120 : 255)
        text(form.name.toUpperCase(), X + 52, Y + 8)
        textAlign(RIGHT, TOP)
        fill(form.fainted ? 120 : GOLD)
        text('Lv' + form.level, X + slotW - 24, Y + 8)
        fill(255, 255, 255, 110)
        text(i + 1, X + slotW - 8, Y + 8)
        hpBar(X + 50, Y + 24, slotW - 58, form.hp / form.maxHP)
    })
}

function drawTitle()
{
    noStroke()
    fill(8, 6, 24, 120)
    rect(0, 0, WIDTH, HEIGHT)
    textAlign(CENTER, CENTER)

    // Logo: one line per word, each with a chunky stacked shadow
    const words = [['ELEMENT', 96], ['SHOOTER', 150]]
    words.forEach(([word, Y]) =>
    {
        textSize(word === 'ELEMENT' ? 44 : 34)
        for (let d = 6; d > 0; d -= 2)
        {
            fill(d > 3 ? INK : '#3a2a6a')
            text(word, WIDTH / 2 + d, Y + d)
        }
        fill(word === 'ELEMENT' ? '#ffffff' : GOLD)
        text(word, WIDTH / 2, Y)
    })

    // The three creatures, each over its element's name
    for (let i = 0; i < 3; i++)
    {
        const X = WIDTH / 2 + (i - 1) * 220
        const info = TYPE_INFO[i]
        drawHero(i, X, 278, {}, { scale: 1.5 })
        shadowText(info.creature.toUpperCase(), X, 352, 10)
        shadowText(info.name.toUpperCase() + ' TYPE', X, 372, 8, info.light)
    }

    textSize(8)
    fill(220)
    text('EMBER BURNS LEAF  -  LEAF DRINKS TIDE  -  TIDE DOUSES EMBER', WIDTH / 2, 420)
    fill(170)
    text('SWITCH TO THE ELEMENT THAT BEATS EACH ENEMY', WIDTH / 2, 440)

    if (Math.floor(millis() / 500) % 2 === 0)
    {
        shadowText('PRESS ENTER OR CLICK TO PLAY', WIDTH / 2, 492, 12)
    }
}

function drawGameOver()
{
    noStroke()
    fill(8, 6, 24, 170)
    rect(0, 0, WIDTH, HEIGHT)
    textAlign(CENTER, CENTER)
    shadowText('GAME OVER', WIDTH / 2, HEIGHT / 2 - 70, 32, '#ffffff', 4)
    shadowText('SCORE ' + score, WIDTH / 2, HEIGHT / 2 - 10, 12, GOLD)
    shadowText('SURVIVED ' + Math.floor(elapsed) + 'S', WIDTH / 2, HEIGHT / 2 + 14, 10, '#aab4c8')
    if (millis() - overTime > 600 && Math.floor(millis() / 500) % 2 === 0)
    {
        shadowText('PRESS ENTER TO PLAY AGAIN', WIDTH / 2, HEIGHT / 2 + 64, 10)
    }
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
