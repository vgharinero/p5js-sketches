// Pixel sparks, floating text and screen shake. Sprite effects live in sprites.js.

const effects = {
    particles: [],
    texts: [],
    shake: 0,

    // Small square sparks, to match the pixel-art sprites.
    burst(X, Y, color_, count = 10, speed = 160)
    {
        for (let i = 0; i < count; i++)
        {
            const angle = random(TWO_PI)
            const velocity = random(0.3, 1) * speed
            this.particles.push({
                X, Y,
                velX: Math.cos(angle) * velocity,
                velY: Math.sin(angle) * velocity,
                life: random(0.3, 0.6),
                size: random([2, 3, 4]),
                color: color_,
            })
        }
    },

    float(X, Y, text_, color_, size = 10)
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
            t.Y -= 40 * dt
            t.life -= dt
        })
        this.texts = this.texts.filter(t => t.life > 0)

        this.shake = Math.max(0, this.shake - dt * 30)
    },

    applyShake()
    {
        if (this.shake > 0)
        {
            translate(Math.round(random(-this.shake, this.shake)), Math.round(random(-this.shake, this.shake)))
        }
    },

    show()
    {
        noStroke()
        this.particles.forEach(p =>
        {
            const c = color(p.color)
            c.setAlpha(255 * Math.min(1, p.life * 3))
            fill(c)
            rect(Math.round(p.X), Math.round(p.Y), p.size, p.size)
        })

        textAlign(CENTER, CENTER)
        this.texts.forEach(t =>
        {
            const alpha = 255 * Math.min(1, t.life * 2.5)
            textSize(t.size)
            // A hard 2px shadow, like old handheld games
            fill(16, 12, 32, alpha)
            text(t.text, t.X + 2, t.Y + 2)
            const c = color(t.color)
            c.setAlpha(alpha)
            fill(c)
            text(t.text, t.X, t.Y)
        })
    },

    clear()
    {
        this.particles = []
        this.texts = []
        this.shake = 0
    },
}
