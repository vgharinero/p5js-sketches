const BALL_RADIUS = 15
const FRICTION = 0.991 // velocity kept per physics step
const MIN_SPEED = 0.02
const CUSHION_RESTITUTION = 0.8

const BALL_COLORS = {
    1: '#f2c230', 2: '#2b59c3', 3: '#d63a3a', 4: '#6b3fa0',
    5: '#f07f1d', 6: '#1f8a4c', 7: '#8b2323', 8: '#111111',
}

class Ball
{
    constructor(number, X, Y)
    {
        this.number = number // 0 is the cue ball
        this.X = X
        this.Y = Y
        this.velX = 0
        this.velY = 0
        this.potted = false
    }

    get moving()
    {
        return !this.potted && (this.velX !== 0 || this.velY !== 0)
    }

    get color()
    {
        return this.number === 0 ? '#f5f1e6' : BALL_COLORS[this.number > 8 ? this.number - 8 : this.number]
    }

    get striped()
    {
        return this.number > 8
    }

    move(step)
    {
        this.X += this.velX * step
        this.Y += this.velY * step

        const friction = Math.pow(FRICTION, step)
        this.velX *= friction
        this.velY *= friction
        if (Math.hypot(this.velX, this.velY) < MIN_SPEED)
        {
            this.velX = 0
            this.velY = 0
        }
    }

    // Bounces off the cushions of the playing area. Returns the impact speed (0 if none).
    bounceOffCushions(bounds)
    {
        let impact = 0
        if (this.X - BALL_RADIUS < bounds.left || this.X + BALL_RADIUS > bounds.right)
        {
            impact = Math.abs(this.velX)
            this.X = constrain(this.X, bounds.left + BALL_RADIUS, bounds.right - BALL_RADIUS)
            this.velX *= -CUSHION_RESTITUTION
        }
        if (this.Y - BALL_RADIUS < bounds.top || this.Y + BALL_RADIUS > bounds.bottom)
        {
            impact = Math.max(impact, Math.abs(this.velY))
            this.Y = constrain(this.Y, bounds.top + BALL_RADIUS, bounds.bottom - BALL_RADIUS)
            this.velY *= -CUSHION_RESTITUTION
        }
        return impact
    }

    // Elastic collision between two equal-mass balls. Returns the impact speed (0 if none).
    collideWith(other)
    {
        const dx = other.X - this.X
        const dy = other.Y - this.Y
        const distance = Math.hypot(dx, dy)
        if (distance === 0 || distance >= BALL_RADIUS * 2)
        {
            return 0
        }

        // Push the balls apart so they no longer overlap.
        const nx = dx / distance
        const ny = dy / distance
        const overlap = BALL_RADIUS * 2 - distance
        this.X -= nx * overlap / 2
        this.Y -= ny * overlap / 2
        other.X += nx * overlap / 2
        other.Y += ny * overlap / 2

        // Swap the velocity components along the line between the centres.
        const approach = (this.velX - other.velX) * nx + (this.velY - other.velY) * ny
        if (approach <= 0)
        {
            return 0
        }
        this.velX -= approach * nx
        this.velY -= approach * ny
        other.velX += approach * nx
        other.velY += approach * ny
        return approach
    }

    show()
    {
        if (this.potted)
        {
            return
        }
        push()
        translate(this.X, this.Y)
        noStroke()

        // Soft shadow
        fill(0, 60)
        circle(3, 4, BALL_RADIUS * 2)

        if (this.striped)
        {
            fill('#f5f1e6')
            circle(0, 0, BALL_RADIUS * 2)
            beginClip()
            circle(0, 0, BALL_RADIUS * 2)
            endClip()
            fill(this.color)
            rect(-BALL_RADIUS, -BALL_RADIUS * 0.55, BALL_RADIUS * 2, BALL_RADIUS * 1.1)
        }
        else
        {
            fill(this.color)
            circle(0, 0, BALL_RADIUS * 2)
        }

        if (this.number > 0)
        {
            fill('#f5f1e6')
            circle(0, 0, BALL_RADIUS)
            fill(20)
            textAlign(CENTER, CENTER)
            textSize(9)
            textStyle(BOLD)
            text(this.number, 0, 0.5)
        }

        // Highlight
        fill(255, 70)
        circle(-BALL_RADIUS * 0.35, -BALL_RADIUS * 0.4, BALL_RADIUS * 0.6)
        pop()
    }
}
