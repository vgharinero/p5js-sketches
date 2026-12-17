// The player: a paper plane. Speeds are in pixels per second.
const GRAVITY = 1500
const FLAP_SPEED = 430
const MAX_FALL = 700
const HITBOX_RADIUS = 11

class Plane
{
    constructor(X, Y)
    {
        this.startX = X
        this.startY = Y
        this.reset()
    }

    reset()
    {
        this.X = this.startX
        this.Y = this.startY
        this.velY = 0
        this.trail = []
        this.puffs = []
        this.flapTime = -1
    }

    flap()
    {
        this.velY = -FLAP_SPEED
        this.flapTime = millis()
        for (let i = 0; i < 4; i++)
        {
            this.puffs.push({ X: this.X - 14, Y: this.Y + 4, velX: random(-90, -40), velY: random(-30, 50), life: 1 })
        }
    }

    get angle()
    {
        return constrain(this.velY / 900, -0.45, 0.85)
    }

    update(dt)
    {
        this.velY = Math.min(this.velY + GRAVITY * dt, MAX_FALL)
        this.Y += this.velY * dt
        if (this.Y < HITBOX_RADIUS)
        {
            this.Y = HITBOX_RADIUS
            this.velY = 0
        }
    }

    // Gentle bobbing on the title screen.
    hover(time)
    {
        this.Y = this.startY + Math.sin(time * 2.4) * 10
        this.velY = Math.cos(time * 2.4) * 60
    }

    // The wingtip trail drifts left with the world.
    updateEffects(scrollSpeed, dt)
    {
        const tail = this.localToWorld(-17, -6)
        this.trail.push({ X: tail.X, Y: tail.Y })
        if (this.trail.length > 22)
        {
            this.trail.shift()
        }
        this.trail.forEach(point => point.X -= scrollSpeed * dt)

        this.puffs.forEach(puff =>
        {
            puff.X += (puff.velX - scrollSpeed) * dt
            puff.Y += puff.velY * dt
            puff.life -= dt * 2.2
        })
        this.puffs = this.puffs.filter(puff => puff.life > 0)
    }

    localToWorld(x, y)
    {
        const a = this.angle
        const s = 1.35
        return {
            X: this.X + (x * Math.cos(a) - y * Math.sin(a)) * s,
            Y: this.Y + (x * Math.sin(a) + y * Math.cos(a)) * s,
        }
    }

    show(palette)
    {
        // Soft white trail behind the wing
        noFill()
        strokeCap(ROUND)
        for (let i = 1; i < this.trail.length; i++)
        {
            const a = this.trail[i - 1]
            const b = this.trail[i]
            stroke(255, 255, 255, (i / this.trail.length) * 120)
            strokeWeight((i / this.trail.length) * 3)
            line(a.X, a.Y, b.X, b.Y)
        }

        noStroke()
        this.puffs.forEach(puff =>
        {
            fill(255, 255, 255, 160 * puff.life)
            circle(puff.X, puff.Y, 10 * (1.4 - puff.life))
        })

        // A quick wing flex right after a flap
        const flex = this.flapTime > 0 ? Math.max(0, 1 - (millis() - this.flapTime) / 160) : 0

        push()
        translate(this.X, this.Y)
        rotate(this.angle)
        scale(1.35)

        stroke(withAlpha(palette.ink, 140))
        strokeWeight(1)
        strokeJoin(ROUND)

        // Far wing, in shadow
        fill('#cfd8e8')
        triangle(-15, -2, 18, 0, -9, -10 - flex * 3)

        // Body / keel
        fill('#e3e9f4')
        triangle(-16, 2, 18, 0, -7, 9)

        // Near wing with a coral stripe along its edge
        fill('#ffffff')
        triangle(-17, -6 - flex * 4, 18, 0, -16, 3)
        noStroke()
        fill('#ff7b72')
        triangle(-17, -6 - flex * 4, 18, 0, -16.5, -3.6 - flex * 3)

        // Centre fold
        stroke(withAlpha(palette.ink, 90))
        line(-16, 2, 18, 0)
        pop()
    }
}
