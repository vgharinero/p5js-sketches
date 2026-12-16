// Particles, floating text and screen shake.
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
                life: random(0.3, 0.6),
                size: random(3, 7),
                color: color_,
            })
        }
    },

    float(X, Y, text_, color_)
    {
        this.texts.push({ X, Y, text: text_, color: color_, life: 0.8 })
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
            p.velX *= 0.92
            p.velY *= 0.92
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
            translate(random(-this.shake, this.shake), random(-this.shake, this.shake))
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
            circle(p.X, p.Y, p.size)
        })

        textAlign(CENTER, CENTER)
        textSize(10)
        this.texts.forEach(t =>
        {
            const c = color(t.color)
            c.setAlpha(255 * Math.min(1, t.life * 2))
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
