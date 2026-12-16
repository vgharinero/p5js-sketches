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
let backdrop
let overTime = 0

function setup()
{
    createCanvas(WIDTH, HEIGHT).parent('stage')
    // Rounded display font once it has loaded; system sans-serif until then.
    textFont('sans-serif')
    // Both weights are loaded up front: canvas text doesn't trigger font loading by itself.
    Promise.all([document.fonts.load('400 20px "Baloo 2"'), document.fonts.load('700 20px "Baloo 2"')]).then(([regular, bold]) =>
    {
        if (regular.length && bold.length)
        {
            textFont('Baloo 2')
        }
    })
    backdrop = makeBackdrop()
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
        if (player.hurt <= 0 || Math.floor(millis() / 60) % 2 === 0)
        {
            drawCreature(forms[active].type, player.X, player.Y, PLAYER_SIZE)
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
            effects.float(target.X, target.Y - target.size * 0.6, 'resisted', '#aab4c8', 15)
            effects.burst(bullet.X, bullet.Y, '#9aa3ad', 5, 60)
            sfx.play({ type: 'sine', from: 200, to: 150, duration: 0.06, volume: 0.06 })
            return
        }

        effects.burst(bullet.X, bullet.Y, info.light, multiplier === 2 ? 14 : 7)
        if (multiplier === 2)
        {
            effects.float(target.X, target.Y - target.size * 0.6, 'x2', info.light, 22)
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
        effects.float(player.X, player.Y - 50, 'Level ' + form.level + '!', '#ffd166', 22)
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
    effects.float(player.X, player.Y - 45, '-' + damage, '#ff5d73', 20)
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
            effects.float(player.X, player.Y - 70, form.name + ' is down', '#ff5d73', 18)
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

const UI_INK = '#0b0a1f'
const UI_PANEL = 'rgba(16, 14, 44, 0.72)'
const GOLD = '#ffd166'

// The sky never changes, so it is painted once into an offscreen buffer:
// a deep violet gradient with two soft nebula clouds and fixed dim stars.
function makeBackdrop()
{
    const g = createGraphics(WIDTH, HEIGHT)
    g.pixelDensity(1)
    const ctx = g.drawingContext
    const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT)
    sky.addColorStop(0, '#0b0a24')
    sky.addColorStop(0.55, '#1b1450')
    sky.addColorStop(1, '#3a1f6b')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, WIDTH, HEIGHT)

    const nebulas = [[WIDTH * 0.72, HEIGHT * 0.3, 360, '255, 95, 180'], [WIDTH * 0.2, HEIGHT * 0.62, 320, '80, 170, 255']]
    nebulas.forEach(([X, Y, r, rgb]) =>
    {
        const n = ctx.createRadialGradient(X, Y, 0, X, Y, r)
        n.addColorStop(0, 'rgba(' + rgb + ', 0.28)')
        n.addColorStop(0.5, 'rgba(' + rgb + ', 0.1)')
        n.addColorStop(1, 'rgba(' + rgb + ', 0)')
        ctx.fillStyle = n
        ctx.fillRect(0, 0, WIDTH, HEIGHT)
    })

    g.noStroke()
    randomSeed(11)
    for (let i = 0; i < 140; i++)
    {
        g.fill(255, 255, 255, random(30, 120))
        g.circle(random(WIDTH), random(HEIGHT * 0.85), random(0.8, 1.8))
    }
    randomSeed()
    return g
}

// A floating island: a grassy cap over a craggy rock that fades into the haze below.
function drawIsland(X, Y, w, top, rock)
{
    const ctx = drawingContext
    const fade = ctx.createLinearGradient(0, Y, 0, Y + w * 0.7)
    fade.addColorStop(0, color(rock).toString())
    fade.addColorStop(0.55, withAlpha(rock, 200).toString())
    fade.addColorStop(1, withAlpha(rock, 0).toString())

    noStroke()
    fill(rock)
    ctx.fillStyle = fade
    forgetFill()
    beginShape()
    vertex(X - w / 2, Y)
    vertex(X - w * 0.38, Y + w * 0.18)
    vertex(X - w * 0.22, Y + w * 0.26)
    vertex(X - w * 0.12, Y + w * 0.5)
    vertex(X + w * 0.02, Y + w * 0.38)
    vertex(X + w * 0.1, Y + w * 0.66)
    vertex(X + w * 0.22, Y + w * 0.3)
    vertex(X + w * 0.36, Y + w * 0.2)
    vertex(X + w / 2, Y)
    endShape(CLOSE)

    fill(top)
    ellipse(X, Y, w * 1.04, w * 0.16)
    fill(255, 255, 255, 40)
    ellipse(X - w * 0.06, Y - w * 0.03, w * 0.7, w * 0.06)
}

function drawBackground()
{
    image(backdrop, 0, 0)
    const time = millis() / 1000

    // Twinkling stars that drift slowly
    noStroke()
    for (let i = 0; i < 40; i++)
    {
        const X = ((i * 397) % WIDTH - time * 12 + WIDTH * 10) % WIDTH
        const Y = (i * 211) % (HEIGHT - 120)
        const twinkle = 0.5 + 0.5 * Math.sin(time * 2 + i * 1.7)
        fill(255, 255, 255, 80 + twinkle * 150)
        circle(X, Y, 1.5 + twinkle)
    }

    // Floating islands in three depths: further ones are smaller, slower and hazier.
    const layers = [
        { speed: 8, Y: 300, size: 60, top: '#3a2e7a', rock: '#171040', count: 4 },
        { speed: 18, Y: 360, size: 100, top: '#4a3b96', rock: '#150e3a', count: 3 },
        { speed: 34, Y: 430, size: 150, top: '#5e4bb0', rock: '#130c34', count: 2 },
    ]
    layers.forEach((layer, k) =>
    {
        const span = WIDTH + layer.size * 2
        for (let i = 0; i < layer.count; i++)
        {
            const X = ((i * span / layer.count + k * 230 - time * layer.speed) % span + span) % span - layer.size
            const Y = layer.Y + Math.sin(time * 0.6 + i * 2 + k) * 5 - ((i + k) % 2) * 50
            drawIsland(X, Y, layer.size * (0.85 + ((i + k) % 3) * 0.15), layer.top, layer.rock)
        }
    })

    // A band of glowing mist along the bottom, under the HUD
    const ctx = drawingContext
    const mist = ctx.createLinearGradient(0, HEIGHT - 140, 0, HEIGHT)
    mist.addColorStop(0, 'rgba(120, 90, 220, 0)')
    mist.addColorStop(1, 'rgba(120, 90, 220, 0.45)')
    ctx.fillStyle = mist
    ctx.fillRect(0, HEIGHT - 140, WIDTH, 140)
    forgetFill()
}

// Text with a dark rounded outline so it reads on any background.
function outlined(value, X, Y, size, fill_ = 255, weight = size / 5)
{
    textSize(size)
    drawingContext.lineJoin = 'round'
    stroke(UI_INK)
    strokeWeight(weight)
    fill(fill_)
    text(value, X, Y)
    noStroke()
}

function panel(X, Y, w, h, r, border)
{
    fill(UI_PANEL)
    if (border)
    {
        stroke(border)
        strokeWeight(2)
    }
    rect(X, Y, w, h, r)
    noStroke()
}

// The type loop as three emblems on a circle with arrows from strong to weak.
function drawTypeWheel(cX, cY, r, emblem)
{
    const angles = [-HALF_PI, -HALF_PI + TWO_PI / 3, -HALF_PI + TWO_PI * 2 / 3]
    const point = (type, radius) => [cX + Math.cos(angles[type]) * radius, cY + Math.sin(angles[type]) * radius]
    stroke(255, 255, 255, 120)
    strokeWeight(2)
    noFill()
    for (let type = 0; type < 3; type++)
    {
        const weak = STRONG_AGAINST[type]
        // Arc from this type to the one it beats, with an arrowhead
        const a0 = angles[type] + 0.5
        let a1 = angles[weak] - 0.5
        if (a1 < a0)
        {
            a1 += TWO_PI
        }
        arc(cX, cY, r * 2, r * 2, a0, a1)
        const tip = [cX + Math.cos(a1) * r, cY + Math.sin(a1) * r]
        const dir = a1 + HALF_PI
        fill(255, 255, 255, 160)
        noStroke()
        triangle(
            tip[0] + Math.cos(dir) * 5, tip[1] + Math.sin(dir) * 5,
            tip[0] + Math.cos(dir + 2.4) * 5, tip[1] + Math.sin(dir + 2.4) * 5,
            tip[0] + Math.cos(dir - 2.4) * 5, tip[1] + Math.sin(dir - 2.4) * 5,
        )
        noFill()
        stroke(255, 255, 255, 120)
    }
    noStroke()
    for (let type = 0; type < 3; type++)
    {
        const [X, Y] = point(type, r)
        drawEmblem(type, X, Y, emblem)
    }
}

function drawHud()
{
    textStyle(BOLD)

    // Score, top left
    textAlign(LEFT, CENTER)
    fill(255, 255, 255, 150)
    textSize(13)
    text('SCORE', 24, 22)
    outlined(score, 22, 50, 34)

    // Type loop, top right
    panel(WIDTH - 110, 12, 96, 96, 20)
    drawTypeWheel(WIDTH - 62, 62, 28, 12)

    // One card per form along the bottom
    const cardW = 220
    const gap = 12
    const startX = (WIDTH - cardW * 3 - gap * 2) / 2
    forms.forEach((form, i) =>
    {
        const info = TYPE_INFO[form.type]
        const isActive = i === active
        const X = startX + i * (cardW + gap)
        const Y = HEIGHT - 54 - (isActive ? 4 : 0)

        if (isActive)
        {
            drawGlow(X + cardW / 2, Y + 22, 260, info.glow, 0.18)
        }
        panel(X, Y, cardW, 44, 14, isActive ? info.color : 'rgba(255, 255, 255, 0.08)')
        drawCreature(form.type, X + 24, Y + 23, 30, { fainted: form.fainted, glow: false, time: isActive ? undefined : 0.5 })

        textAlign(LEFT, CENTER)
        textSize(16)
        fill(form.fainted ? 130 : 255)
        text(form.name, X + 48, Y + 15)
        textSize(12)
        fill(255, 255, 255, form.fainted ? 90 : 150)
        text('Lv ' + form.level, X + 48 + textWidth(form.name) * (16 / 12) + 8, Y + 16)

        textAlign(RIGHT, CENTER)
        textSize(12)
        fill(255, 255, 255, 120)
        text(i + 1, X + cardW - 12, Y + 15)

        // Health bar with an experience sliver under it
        const barX = X + 48
        const barW = cardW - 60
        fill(0, 0, 0, 120)
        rect(barX, Y + 26, barW, 7, 4)
        const ratio = form.hp / form.maxHP
        fill(ratio > 0.5 ? '#5ee08a' : ratio > 0.2 ? '#ffc53d' : '#ff5d73')
        if (ratio > 0)
        {
            rect(barX, Y + 26, Math.max(7, barW * ratio), 7, 4)
        }
        fill(withAlpha(GOLD, 200))
        rect(barX, Y + 36, barW * (form.experience / form.nextLevelAt), 2, 1)
    })
    textStyle(NORMAL)
}

function drawTitle()
{
    fill(8, 6, 28, 110)
    noStroke()
    rect(0, 0, WIDTH, HEIGHT)
    const time = millis() / 1000

    textAlign(CENTER, CENTER)
    textStyle(BOLD)
    drawingContext.shadowColor = 'rgba(255, 120, 200, 0.6)'
    drawingContext.shadowBlur = 30
    outlined('Element Shooter', WIDTH / 2, 92, 64, 255, 12)
    drawingContext.shadowBlur = 0
    drawingContext.shadowColor = 'transparent'
    textStyle(NORMAL)
    fill(255, 255, 255, 190)
    textSize(18)
    text('Switch to the element that beats each enemy', WIDTH / 2, 142)

    // The three heroes on little floating islands
    for (let i = 0; i < 3; i++)
    {
        const X = WIDTH / 2 + (i - 1) * 190
        const bob = Math.sin(time * 1.8 + i * 1.3) * 7
        drawIsland(X, 318 + bob * 0.4, 130, '#6a56bd', '#1a1246')
        drawCreature(i, X, 262 + bob, 86)
        textStyle(BOLD)
        outlined(TYPE_INFO[i].name, X, 356, 22, TYPE_INFO[i].light, 5)
        textStyle(NORMAL)
    }

    // The type loop in words
    textSize(16)
    const rules = ['Ember burns Leaf', 'Leaf drinks Tide', 'Tide douses Ember']
    const ruleTypes = [Type.EMBER, Type.LEAF, Type.TIDE]
    rules.forEach((rule, i) =>
    {
        const X = WIDTH / 2 + (i - 1) * 190
        drawEmblem(ruleTypes[i], X - textWidth(rule) / 2 - 14, 402, 9)
        fill(255, 255, 255, 200)
        text(rule, X + 6, 401)
    })

    // Play button
    const pulse = 1 + Math.sin(time * 4) * 0.025
    push()
    translate(WIDTH / 2, 466)
    scale(pulse)
    drawingContext.shadowColor = 'rgba(255, 140, 90, 0.7)'
    drawingContext.shadowBlur = 24
    fill('#ff7a59')
    rect(-130, -24, 260, 48, 24)
    drawingContext.shadowBlur = 0
    drawingContext.shadowColor = 'transparent'
    fill(255)
    textStyle(BOLD)
    textSize(20)
    text('Press Enter to play', 0, 1)
    textStyle(NORMAL)
    pop()
}

function drawGameOver()
{
    const t = Math.min(1, (millis() - overTime) / 400)
    const ease = 1 - (1 - t) ** 3
    fill(8, 6, 28, 150 * ease)
    noStroke()
    rect(0, 0, WIDTH, HEIGHT)

    push()
    translate(WIDTH / 2, HEIGHT / 2 - 30 + (1 - ease) * 40)
    drawingContext.globalAlpha = ease
    panel(-200, -110, 400, 220, 24, 'rgba(255, 255, 255, 0.12)')

    textAlign(CENTER, CENTER)
    textStyle(BOLD)
    outlined('Game over', 0, -70, 40, 255, 8)

    const stats = [['SCORE', score, -90], ['SURVIVED', Math.floor(elapsed) + 's', 90]]
    stats.forEach(([label, value, X]) =>
    {
        fill(255, 255, 255, 140)
        textSize(13)
        text(label, X, -20)
        fill(255)
        textSize(38)
        text(value, X, 14)
    })

    fill('#ff7a59')
    rect(-120, 52, 240, 40, 20)
    fill(255)
    textSize(17)
    text('Enter to play again', 0, 72)
    textStyle(NORMAL)
    pop()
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
