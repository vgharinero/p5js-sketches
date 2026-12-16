const PLAYER_SPEED = 300

// One of the three elemental forms the player can switch between.
// Each form has its own level and health, like a small team.
class Form
{
    constructor(type, maxHP)
    {
        this.type = type
        this.name = TYPE_INFO[type].name
        this.level = 1
        this.experience = 0
        this.maxHP = maxHP
        this.hp = maxHP
    }

    get fainted()
    {
        return this.hp <= 0
    }

    get nextLevelAt()
    {
        return 30 + this.level * 20
    }

    // Returns true when the form levels up.
    gainExperience(amount)
    {
        this.experience += amount
        if (this.experience < this.nextLevelAt)
        {
            return false
        }
        this.experience -= this.nextLevelAt
        this.level++
        this.maxHP += 10
        this.hp = Math.min(this.maxHP, this.hp + 25)
        return true
    }
}

// ---------- Creature drawing (shared by the player, the HUD and the title screen) ----------

// A pointed leaf shape from (0, 0) to (0, -length).
function leafShape(length, width_)
{
    beginShape()
    vertex(0, 0)
    bezierVertex(width_, -length * 0.25, width_ * 0.7, -length * 0.85, 0, -length)
    bezierVertex(-width_ * 0.7, -length * 0.85, -width_, -length * 0.25, 0, 0)
    endShape(CLOSE)
}

// A flame tongue from (0, 0) up to (0, -height).
function flameShape(height_, width_)
{
    beginShape()
    vertex(-width_, 0)
    bezierVertex(-width_, -height_ * 0.45, -width_ * 0.2, -height_ * 0.6, 0, -height_)
    bezierVertex(width_ * 0.3, -height_ * 0.55, width_, -height_ * 0.45, width_, 0)
    endShape(CLOSE)
}

function dropShape(s)
{
    beginShape()
    vertex(-s * 0.22, -s * 0.62)
    bezierVertex(-s * 0.02, -s * 0.42, s * 0.5, -s * 0.24, s * 0.5, s * 0.06)
    bezierVertex(s * 0.5, s * 0.34, s * 0.26, s * 0.46, 0, s * 0.46)
    bezierVertex(-s * 0.3, s * 0.46, -s * 0.5, s * 0.3, -s * 0.5, s * 0.06)
    bezierVertex(-s * 0.5, -s * 0.2, -s * 0.34, -s * 0.34, -s * 0.22, -s * 0.62)
    endShape(CLOSE)
}

// Draws one of the elemental creatures facing right, centred on (X, Y).
// options: { blink, fainted, glow, time }
function drawCreature(type, X, Y, size, options = {})
{
    const info = TYPE_INFO[type]
    const s = size
    const t = options.time !== undefined ? options.time : millis() / 1000
    const outline = Math.max(1.5, s * 0.04)

    if (options.glow !== false && !options.fainted)
    {
        drawGlow(X, Y, s * 2.6, info.glow, 0.32)
    }

    push()
    translate(X, Y)
    if (options.fainted)
    {
        drawingContext.filter = 'grayscale(1) brightness(0.7)'
    }
    stroke(info.dark)
    strokeWeight(outline)
    strokeJoin(ROUND)

    // Element features behind the body
    if (type === Type.LEAF)
    {
        const sway = Math.sin(t * 2.2) * 0.12
        fill(info.color)
        push()
        translate(-s * 0.08, -s * 0.36)
        rotate(-0.55 + sway)
        leafShape(s * 0.55, s * 0.2)
        pop()
        fill(info.light)
        push()
        translate(s * 0.06, -s * 0.38)
        rotate(0.3 + sway * 0.8)
        leafShape(s * 0.42, s * 0.16)
        pop()
        // a little leaf tail
        fill(info.color)
        push()
        translate(-s * 0.42, s * 0.12)
        rotate(-2.1 + sway)
        leafShape(s * 0.3, s * 0.11)
        pop()
    }
    else if (type === Type.EMBER)
    {
        for (let i = 0; i < 3; i++)
        {
            const flicker = 1 + Math.sin(t * 9 + i * 2.1) * 0.12
            const X_ = (i - 1) * s * 0.22 - s * 0.06
            const h = s * (i === 1 ? 0.78 : 0.56) * flicker
            push()
            translate(X_, -s * 0.18)
            rotate(-0.25 + (i - 1) * 0.25)
            fill(info.color)
            flameShape(h, s * 0.17)
            noStroke()
            fill(info.light)
            flameShape(h * 0.55, s * 0.08)
            pop()
        }
    }

    // Body
    if (type === Type.TIDE)
    {
        shadedFill(0, 0, s * 0.55, info.light, info.color, info.dark)
        dropShape(s)
    }
    else
    {
        shadedFill(0, 0, s * 0.55, info.light, info.color, info.dark)
        ellipse(0, 0, s, s * 0.94)
    }

    // Belly highlight
    noStroke()
    fill(255, 255, 255, 55)
    ellipse(-s * 0.04, s * 0.2, s * 0.56, s * 0.34)
    fill(255, 255, 255, 150)
    ellipse(-s * 0.24, -s * 0.22, s * 0.16, s * 0.1)

    if (type === Type.TIDE)
    {
        // Wave curl on its back
        noFill()
        stroke(info.light)
        strokeWeight(s * 0.05)
        strokeCap(ROUND)
        arc(-s * 0.2, s * 0.02, s * 0.36, s * 0.36, PI * 0.6, PI * 1.5)
        noStroke()
    }

    drawFace(s, info, options, t)
    pop()

    if (type === Type.TIDE && !options.fainted)
    {
        // Bubbles drifting up around it
        noFill()
        stroke(withAlpha(info.light, 200))
        strokeWeight(1.5)
        for (let i = 0; i < 3; i++)
        {
            const phase = (t * 0.6 + i / 3) % 1
            circle(X - s * 0.45 + i * s * 0.18, Y - s * 0.2 - phase * s * 0.6, s * (0.07 + i * 0.03) * (1 - phase * 0.4))
        }
        noStroke()
    }
}

function drawFace(s, info, options, t)
{
    const eyes = [[s * 0.1, -s * 0.04], [s * 0.34, -s * 0.03]]
    const blink = options.blink || (t % 3.2) < 0.12

    if (options.fainted)
    {
        stroke(info.dark)
        strokeWeight(s * 0.045)
        strokeCap(ROUND)
        eyes.forEach(([x, y]) =>
        {
            line(x - s * 0.06, y - s * 0.06, x + s * 0.06, y + s * 0.06)
            line(x - s * 0.06, y + s * 0.06, x + s * 0.06, y - s * 0.06)
        })
        noStroke()
        return
    }

    // Blush
    fill(255, 110, 140, 110)
    ellipse(s * 0.0, s * 0.13, s * 0.14, s * 0.08)
    ellipse(s * 0.42, s * 0.14, s * 0.12, s * 0.07)

    eyes.forEach(([x, y], i) =>
    {
        const w = s * (i === 0 ? 0.18 : 0.16)
        if (blink)
        {
            stroke(info.dark)
            strokeWeight(s * 0.04)
            strokeCap(ROUND)
            line(x - w * 0.4, y + s * 0.02, x + w * 0.4, y + s * 0.02)
            noStroke()
            return
        }
        fill(255)
        stroke(info.dark)
        strokeWeight(s * 0.025)
        ellipse(x, y, w, w * 1.25)
        noStroke()
        fill(28, 22, 48)
        ellipse(x + w * 0.14, y + w * 0.06, w * 0.62, w * 0.86)
        fill(255)
        circle(x + w * 0.02, y - w * 0.18, w * 0.26)
        circle(x + w * 0.3, y + w * 0.2, w * 0.12)
    })

    // Smile
    noFill()
    stroke(info.dark)
    strokeWeight(s * 0.03)
    strokeCap(ROUND)
    arc(s * 0.22, s * 0.1, s * 0.11, s * 0.08, 0.2, PI - 0.2)
    noStroke()
}

// A round badge with a white glyph for the element, used in the HUD.
function drawEmblem(type, X, Y, r)
{
    const info = TYPE_INFO[type]
    push()
    translate(X, Y)
    stroke(info.dark)
    strokeWeight(Math.max(1.5, r * 0.12))
    shadedFill(0, 0, r, info.light, info.color, info.dark)
    circle(0, 0, r * 2)
    noStroke()
    fill(255)
    if (type === Type.LEAF)
    {
        rotate(0.6)
        translate(0, r * 0.55)
        leafShape(r * 1.1, r * 0.42)
    }
    else if (type === Type.TIDE)
    {
        scale(r / 40)
        translate(-2, 4)
        dropShape(42)
    }
    else
    {
        translate(0, r * 0.5)
        flameShape(r * 1.15, r * 0.45)
    }
    pop()
}
