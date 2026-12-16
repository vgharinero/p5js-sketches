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
    }

    flap()
    {
        this.velY = -FLAP_SPEED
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

        this.trail.push({ X: this.X, Y: this.Y })
        if (this.trail.length > 14)
        {
            this.trail.shift()
        }
    }

    // Gentle bobbing on the title screen.
    hover(time)
    {
        this.Y = this.startY + Math.sin(time * 3) * 8
        this.velY = Math.cos(time * 3) * 40
    }

    show(scrollSpeed, dt)
    {
        // Dotted trail drifting left with the world.
        noStroke()
        this.trail.forEach((point, i) =>
        {
            point.X -= scrollSpeed * dt
            fill(255, 255, 255, 12 * i)
            circle(point.X - 10, point.Y + 2, 3 + i * 0.25)
        })

        push()
        translate(this.X, this.Y)
        rotate(constrain(this.velY / 900, -0.5, 0.9))
        scale(1.3)

        // Paper plane seen from the side: wing, red fold, and the lower body.
        stroke('#5b6478')
        strokeWeight(1)
        strokeJoin(ROUND)
        fill('#f4f6fb')
        triangle(-16, -9, 18, 0, -16, 5)
        fill('#ff5d73')
        triangle(-16, 2, 18, 0, -16, 5)
        fill('#c9d1e0')
        triangle(-16, 5, 18, 0, -6, 10)
        pop()
    }
}
