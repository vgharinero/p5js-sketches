// Glows, particles, floating text and screen shake.

// Soft round glow sprites, rendered once per colour and drawn with additive
// blending. Much cheaper than canvas shadowBlur, and they add up nicely.
const glowCache = {}

function glowSprite(color_)
{
    if (!glowCache[color_])
    {
        const size = 128
        const g = createGraphics(size, size)
        g.pixelDensity(1)
        const c = color(color_)
        const rgb = red(c) + ', ' + green(c) + ', ' + blue(c)
        const gradient = g.drawingContext.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
        gradient.addColorStop(0, 'rgba(' + rgb + ', 0.9)')
        gradient.addColorStop(0.25, 'rgba(' + rgb + ', 0.45)')
        gradient.addColorStop(1, 'rgba(' + rgb + ', 0)')
        g.drawingContext.fillStyle = gradient
        g.drawingContext.fillRect(0, 0, size, size)
        glowCache[color_] = g
    }
    return glowCache[color_]
}

function drawGlow(X, Y, size, color_, strength = 1)
{
    push()
    blendMode(ADD)
    drawingContext.globalAlpha = Math.max(0, Math.min(1, strength))
    imageMode(CENTER)
    image(glowSprite(color_), X, Y, size, size)
    pop()
}

// Returns a new colour with the given alpha (never mutates the input).
function withAlpha(color_, alpha)
{
    const c = color(color_)
    return color(red(c), green(c), blue(c), alpha)
}

// We sometimes paint with a canvas gradient by setting drawingContext.fillStyle
// directly. p5 remembers the last fill() colour and skips re-applying it when it
// hasn't changed, so after a gradient the next fill() could silently keep the
// gradient. Forgetting p5's cached value makes the next fill() apply again.
function forgetFill()
{
    if (window._renderer)
    {
        window._renderer._cachedFillStyle = undefined
    }
}

// Fills the current path with a radial gradient: light at the top-left, dark at the bottom-right.
function shadedFill(X, Y, radius, light, base, dark)
{
    fill(base) // turns filling on, in case noFill() was called before

    const gradient = drawingContext.createRadialGradient(X - radius * 0.35, Y - radius * 0.4, radius * 0.1, X, Y, radius * 1.15)
    gradient.addColorStop(0, color(light).toString())
    gradient.addColorStop(0.45, color(base).toString())
    gradient.addColorStop(1, color(dark).toString())
    drawingContext.fillStyle = gradient
    forgetFill()
}

const effects = {
    particles: [],
    texts: [],
    shake: 0,

    burst(X, Y, color_, count = 12, speed = 160)
    {
        for (let i = 0; i < count; i++)
        {
            const angle = random(TWO_PI)
            const velocity = random(0.3, 1) * speed
            this.particles.push({
                X, Y,
                velX: Math.cos(angle) * velocity,
                velY: Math.sin(angle) * velocity,
                life: random(0.35, 0.7),
                size: random(3, 7),
                color: color_,
            })
        }
    },

    // A small particle that drifts, used for trails.
    spark(X, Y, color_, velX = 0, velY = 0, size = 4, life = 0.35)
    {
        this.particles.push({ X, Y, velX, velY, life, size, color: color_ })
    },

    float(X, Y, text_, color_, size = 18)
    {
        this.texts.push({ X, Y, text: text_, color: color_, size, life: 0.9 })
    },

    addShake(amount)
    {
        this.shake = Math.max(this.shake, amount)
    },

    update(dt)
    {
        this.particles.forEach(p =>
        {
            p.X += p.velX * dt
            p.Y += p.velY * dt
            p.velX *= 0.9
            p.velY *= 0.9
            p.life -= dt
        })
        this.particles = this.particles.filter(p => p.life > 0)

        this.texts.forEach(t =>
        {
            t.Y -= 45 * dt
            t.life -= dt
        })
        this.texts = this.texts.filter(t => t.life > 0)

        this.shake = Math.max(0, this.shake - dt * 30)
    },

    applyShake()
    {
        if (this.shake > 0)
        {
            translate(random(-this.shake, this.shake), random(-this.shake, this.shake))
        }
    },

    show()
    {
        // Particles are light: draw them as glows with a bright core.
        this.particles.forEach(p =>
        {
            const fade = Math.min(1, p.life * 3)
            drawGlow(p.X, p.Y, p.size * 5, p.color, fade * 0.8)
        })
        push()
        blendMode(ADD)
        noStroke()
        this.particles.forEach(p =>
        {
            fill(255, 255, 255, 200 * Math.min(1, p.life * 3))
            circle(p.X, p.Y, p.size * 0.6)
        })
        pop()

        textAlign(CENTER, CENTER)
        textStyle(BOLD)
        this.texts.forEach(t =>
        {
            const alpha = 255 * Math.min(1, t.life * 2.5)
            const pop_ = 1 + Math.max(0, t.life - 0.75) * 3
            textSize(t.size * pop_)
            drawingContext.lineJoin = 'round'
            stroke(10, 8, 30, alpha)
            strokeWeight(5)
            fill(withAlpha(t.color, alpha))
            text(t.text, t.X, t.Y)
        })
        noStroke()
        textStyle(NORMAL)
    },

    clear()
    {
        this.particles = []
        this.texts = []
        this.shake = 0
    },
}
